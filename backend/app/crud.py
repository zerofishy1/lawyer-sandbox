from typing import Optional, Sequence
from sqlalchemy import select, func, or_
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from .models import Document
from .utils import split_text_into_blocks
from .errors import DomainError

def create_document(db: Session, *, name: str, text: str) -> Document:
    blocks = split_text_into_blocks(text)
    if not blocks: raise DomainError("NO_BLOCKS","После нормализации не осталось непустых блоков")
    doc = Document(name=name, text=text, blocks=blocks)
    db.add(doc); db.flush(); return doc

def get_document(db: Session, doc_id: int) -> Optional[Document]:
    return db.get(Document, doc_id)

def list_documents(db: Session, *, page: int=1, size: int=20, q: Optional[str]=None, min_blocks: Optional[int]=None):
    stmt = select(Document); count_stmt = select(func.count()).select_from(Document)
    if q:
        like=f"%{q}%"; cond=or_(Document.name.ilike(like), Document.text.ilike(like))
        stmt=stmt.where(cond); count_stmt=count_stmt.where(cond)
    if min_blocks is not None:
        cond2 = func.json_array_length(Document.blocks) >= min_blocks
        stmt=stmt.where(cond2); count_stmt=count_stmt.where(cond2)
    total = db.execute(count_stmt).scalar_one()
    items = db.execute(stmt.order_by(Document.id.desc()).offset((page-1)*size).limit(size)).scalars().all()
    return items, total

def update_document(db: Session, doc: Document, *, name: Optional[str]=None, text: Optional[str]=None) -> Document:
    if name is not None: doc.name = name
    if text is not None:
        blocks = split_text_into_blocks(text)
        if not blocks: raise DomainError("NO_BLOCKS","После нормализации не осталось непустых блоков")
        doc.text = text; doc.blocks = blocks
    db.flush(); return doc

def delete_document(db: Session, doc: Document) -> None:
    db.delete(doc); db.flush()
