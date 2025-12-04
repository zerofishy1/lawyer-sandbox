from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status, Security  # ← добавили Security
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app import crud
from app.deps import get_db, get_current_user, bearer_scheme  # ← добавили bearer_scheme
from app.schemas import DocumentCreate, DocumentUpdate, DocumentOut, Page, PageMeta
from app.models import User

router = APIRouter(
    prefix="/api/v1/documents",
    tags=["documents"],
    dependencies=[Security(bearer_scheme)]   # ← добавь эту строку
)

@router.post("", response_model=DocumentOut, status_code=status.HTTP_201_CREATED)
def create_document(
    payload: DocumentCreate,
    db: Session = Depends(get_db),
    current: User = Depends(get_current_user),
):
    try:
        return crud.create_document(db, name=payload.name, text=payload.text, owner_id=current.id)
    except IntegrityError:
        raise HTTPException(
            status_code=409,
            detail={"code": "conflict", "message": "Document with this name already exists"},
        )


@router.get("", response_model=Page)
def list_documents(
    page: int = 1,
    size: int = 20,
    q: Optional[str] = None,
    min_blocks: Optional[int] = None,
    db: Session = Depends(get_db),
    current: User = Depends(get_current_user),
):
    items, total = crud.list_documents(
        db,
        owner_id=current.id,
        is_admin=(current.role == "admin"),
        page=page,
        size=size,
        q=q,
        min_blocks=min_blocks,
    )
    return {"items": items, "meta": PageMeta(page=page, size=size, total=total)}


@router.get("/{doc_id}", response_model=DocumentOut)
def get_document(doc_id: int, db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    doc = crud.get_document(db, doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    crud.assert_owner_or_admin(doc, current)
    return doc


@router.put("/{doc_id}", response_model=DocumentOut)
def update_document(
    doc_id: int,
    payload: DocumentCreate,
    db: Session = Depends(get_db),
    current: User = Depends(get_current_user),
):
    doc = crud.get_document(db, doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    crud.assert_owner_or_admin(doc, current)
    try:
        return crud.update_document(db, doc, name=payload.name, text=payload.text)
    except IntegrityError:
        raise HTTPException(
            status_code=409,
            detail={"code": "conflict", "message": "Document with this name already exists"},
        )


@router.patch("/{doc_id}", response_model=DocumentOut)
def patch_document(
    doc_id: int,
    payload: DocumentUpdate,
    db: Session = Depends(get_db),
    current: User = Depends(get_current_user),
):
    doc = crud.get_document(db, doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    crud.assert_owner_or_admin(doc, current)
    try:
        return crud.update_document(db, doc, name=payload.name, text=payload.text)
    except IntegrityError:
        raise HTTPException(
            status_code=409,
            detail={"code": "conflict", "message": "Document with this name already exists"},
        )


@router.delete("/{doc_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(doc_id: int, db: Session = Depends(get_db), current: User = Depends(get_current_user)):
    doc = crud.get_document(db, doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    crud.assert_owner_or_admin(doc, current)
    crud.delete_document(db, doc)
    return