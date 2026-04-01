import datetime as dt
from typing import Optional, Sequence, Tuple

from sqlalchemy.orm import Session

from app import crud
from app.models import Document, DocumentFile, User
from app.rbac import Permission


class DocumentRepository:
    def __init__(self, db: Session):
        self.db = db

    def create_document(self, *, name: str, text: str, owner_id: int) -> Document:
        return crud.create_document(self.db, name=name, text=text, owner_id=owner_id)

    def get_document(self, doc_id: int) -> Optional[Document]:
        return crud.get_document(self.db, doc_id)

    def list_documents(
        self,
        *,
        owner_id: Optional[int],
        is_admin: bool,
        page: int,
        size: int,
        q: Optional[str],
        min_blocks: Optional[int],
        max_blocks: Optional[int],
        created_from: Optional[dt.datetime],
        created_to: Optional[dt.datetime],
        has_files: Optional[bool],
        sort_by: str,
        sort_order: str,
    ) -> Tuple[Sequence[Document], int]:
        return crud.list_documents(
            self.db,
            owner_id=owner_id,
            is_admin=is_admin,
            page=page,
            size=size,
            q=q,
            min_blocks=min_blocks,
            max_blocks=max_blocks,
            created_from=created_from,
            created_to=created_to,
            has_files=has_files,
            sort_by=sort_by,
            sort_order=sort_order,
        )

    def update_document(self, doc: Document, *, name: Optional[str] = None, text: Optional[str] = None) -> Document:
        return crud.update_document(self.db, doc, name=name, text=text)

    def delete_document(self, doc: Document) -> None:
        crud.delete_document(self.db, doc)

    def list_document_files(self, *, document_id: int) -> Sequence[DocumentFile]:
        return crud.list_document_files(self.db, document_id=document_id)

    def get_document_file(self, *, document_id: int, file_id: int) -> Optional[DocumentFile]:
        return crud.get_document_file(self.db, document_id=document_id, file_id=file_id)

    def create_document_file(
        self,
        *,
        document_id: int,
        filename: str,
        content_type: str,
        size_bytes: int,
        s3_key: str,
        uploaded_by: int,
    ) -> DocumentFile:
        return crud.create_document_file(
            self.db,
            document_id=document_id,
            filename=filename,
            content_type=content_type,
            size_bytes=size_bytes,
            s3_key=s3_key,
            uploaded_by=uploaded_by,
        )

    def delete_document_file(self, file_row: DocumentFile) -> None:
        crud.delete_document_file(self.db, file_row)

    def count_document_files(self, *, document_id: int) -> int:
        return crud.count_document_files(self.db, document_id=document_id)

    def assert_document_access(self, doc: Document, user: User, permission: Permission) -> None:
        crud.assert_document_access(doc, user, permission)
