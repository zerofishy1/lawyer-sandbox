from typing import Optional, Sequence, Tuple
import datetime as dt

from fastapi import HTTPException
from sqlalchemy import exists, func, or_, select
from sqlalchemy.orm import Session

from app.models import Document, DocumentFile, RefreshSession, User
from app.rbac import Permission, can_access_document
from app.utils import split_text_into_blocks
from app.errors import DomainError
from app.storage import put_text, delete_object


def create_refresh_session(db: Session, *, jti: str, user_id: int, expires_at: dt.datetime) -> RefreshSession:
    rs = RefreshSession(jti=jti, user_id=user_id, expires_at=expires_at)
    db.add(rs)
    db.flush()
    return rs


def revoke_refresh(db: Session, *, jti: str) -> None:
    rs = db.execute(select(RefreshSession).where(RefreshSession.jti == jti)).scalar_one_or_none()
    if rs:
        rs.revoked = True
        db.flush()


def is_refresh_active(db: Session, *, jti: str) -> bool:
    rs = db.execute(select(RefreshSession).where(RefreshSession.jti == jti)).scalar_one_or_none()
    return bool(rs and not rs.revoked and rs.expires_at > dt.datetime.utcnow())


def create_document(db: Session, *, name: str, text: str, owner_id: int) -> Document:
    blocks = split_text_into_blocks(text)
    if not blocks:
        raise DomainError("NO_BLOCKS", "После нормализации не осталось непустых блоков")
    doc = Document(name=name, text=text, blocks=blocks, owner_id=owner_id)
    db.add(doc)
    db.flush()

    key = f"documents/{doc.id}.txt"
    try:
        put_text(key, text)
        doc.s3_key = key
    except Exception:
        pass

    setattr(doc, "files_count", 0)
    return doc


def assert_document_access(doc: Document, user: User, permission: Permission) -> None:
    is_owner = getattr(doc, "owner_id", None) == user.id
    if not can_access_document(user.role, permission, is_owner=is_owner):
        raise HTTPException(status_code=403, detail="Forbidden")


def get_document(db: Session, doc_id: int) -> Optional[Document]:
    doc = db.get(Document, doc_id)
    if doc:
        setattr(doc, "files_count", count_document_files(db, document_id=doc_id))
    return doc


def _apply_document_filters(
    stmt,
    *,
    owner_id: Optional[int],
    is_admin: bool,
    q: Optional[str],
    min_blocks: Optional[int],
    max_blocks: Optional[int],
    created_from: Optional[dt.datetime],
    created_to: Optional[dt.datetime],
    has_files: Optional[bool],
):
    if not is_admin:
        stmt = stmt.where(Document.owner_id == owner_id)

    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(Document.name.ilike(like), Document.text.ilike(like)))

    if min_blocks is not None:
        stmt = stmt.where(func.json_array_length(Document.blocks) >= min_blocks)

    if max_blocks is not None:
        stmt = stmt.where(func.json_array_length(Document.blocks) <= max_blocks)

    if created_from is not None:
        stmt = stmt.where(Document.created_at >= created_from)

    if created_to is not None:
        stmt = stmt.where(Document.created_at <= created_to)

    if has_files is not None:
        has_files_expr = exists(
            select(1).where(DocumentFile.document_id == Document.id)
        )
        stmt = stmt.where(has_files_expr if has_files else ~has_files_expr)

    return stmt


def list_documents(
    db: Session,
    *,
    owner_id: Optional[int],
    is_admin: bool,
    page: int = 1,
    size: int = 20,
    q: Optional[str] = None,
    min_blocks: Optional[int] = None,
    max_blocks: Optional[int] = None,
    created_from: Optional[dt.datetime] = None,
    created_to: Optional[dt.datetime] = None,
    has_files: Optional[bool] = None,
    sort_by: str = "created_at",
    sort_order: str = "desc",
) -> Tuple[Sequence[Document], int]:
    files_count_expr = (
        select(func.count(DocumentFile.id))
        .where(DocumentFile.document_id == Document.id)
        .correlate(Document)
        .scalar_subquery()
    )

    stmt = select(Document, files_count_expr.label("files_count"))
    count_stmt = select(func.count()).select_from(Document)

    stmt = _apply_document_filters(
        stmt,
        owner_id=owner_id,
        is_admin=is_admin,
        q=q,
        min_blocks=min_blocks,
        max_blocks=max_blocks,
        created_from=created_from,
        created_to=created_to,
        has_files=has_files,
    )
    count_stmt = _apply_document_filters(
        count_stmt,
        owner_id=owner_id,
        is_admin=is_admin,
        q=q,
        min_blocks=min_blocks,
        max_blocks=max_blocks,
        created_from=created_from,
        created_to=created_to,
        has_files=has_files,
    )

    if sort_by == "name":
        sort_expr = func.lower(Document.name)
    elif sort_by == "updated_at":
        sort_expr = Document.updated_at
    elif sort_by == "blocks":
        sort_expr = func.json_array_length(Document.blocks)
    else:
        sort_expr = Document.created_at

    stmt = stmt.order_by(sort_expr.asc() if sort_order == "asc" else sort_expr.desc(), Document.id.desc())

    total = db.execute(count_stmt).scalar_one()
    rows = db.execute(stmt.offset((page - 1) * size).limit(size)).all()

    items: list[Document] = []
    for doc, files_count in rows:
        setattr(doc, "files_count", int(files_count or 0))
        items.append(doc)
    return items, int(total)


def update_document(db: Session, doc: Document, *, name: Optional[str] = None, text: Optional[str] = None) -> Document:
    if name is not None:
        doc.name = name
    if text is not None:
        blocks = split_text_into_blocks(text)
        if not blocks:
            raise DomainError("NO_BLOCKS", "После нормализации не осталось непустых блоков")
        doc.text = text
        doc.blocks = blocks

        key = doc.s3_key or f"documents/{doc.id}.txt"
        try:
            put_text(key, text)
            doc.s3_key = key
        except Exception:
            pass

    setattr(doc, "files_count", count_document_files(db, document_id=doc.id))
    db.flush()
    return doc


def count_document_files(db: Session, *, document_id: int) -> int:
    stmt = select(func.count()).select_from(DocumentFile).where(DocumentFile.document_id == document_id)
    return int(db.execute(stmt).scalar_one())


def list_document_files(db: Session, *, document_id: int) -> Sequence[DocumentFile]:
    stmt = (
        select(DocumentFile)
        .where(DocumentFile.document_id == document_id)
        .order_by(DocumentFile.created_at.desc(), DocumentFile.id.desc())
    )
    return db.execute(stmt).scalars().all()


def get_document_file(db: Session, *, document_id: int, file_id: int) -> Optional[DocumentFile]:
    stmt = select(DocumentFile).where(
        DocumentFile.id == file_id,
        DocumentFile.document_id == document_id,
    )
    return db.execute(stmt).scalar_one_or_none()


def create_document_file(
    db: Session,
    *,
    document_id: int,
    filename: str,
    content_type: str,
    size_bytes: int,
    s3_key: str,
    uploaded_by: int,
) -> DocumentFile:
    file_row = DocumentFile(
        document_id=document_id,
        filename=filename,
        content_type=content_type,
        size_bytes=size_bytes,
        s3_key=s3_key,
        uploaded_by=uploaded_by,
    )
    db.add(file_row)
    db.flush()
    return file_row


def delete_document_file(db: Session, file_row: DocumentFile) -> None:
    try:
        delete_object(file_row.s3_key)
    except Exception:
        pass
    db.delete(file_row)
    db.flush()


def delete_document(db: Session, doc: Document) -> None:
    if getattr(doc, "s3_key", None):
        try:
            delete_object(doc.s3_key)  # type: ignore[arg-type]
        except Exception:
            pass

    files = list_document_files(db, document_id=doc.id)
    for file_row in files:
        try:
            delete_object(file_row.s3_key)
        except Exception:
            pass
        db.delete(file_row)

    db.delete(doc)
    db.flush()
