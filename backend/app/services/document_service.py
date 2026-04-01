import datetime as dt
import os
from uuid import uuid4
from typing import Optional

from fastapi import HTTPException, UploadFile, status
from sqlalchemy.exc import IntegrityError

from app.models import Document, DocumentFile, User
from app.rbac import Permission, can_access_all_documents
from app.repositories.document_repository import DocumentRepository
from app.schemas import DocumentCreate, DocumentUpdate
from app.storage import presigned_get, put_bytes

from .ai_service import analyze_document_blocks


class DocumentService:
    ALLOWED_FILE_TYPES = {
        "text/plain",
        "text/markdown",
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/msword",
        "application/octet-stream",
    }
    ALLOWED_EXTENSIONS = {".txt", ".md", ".pdf", ".doc", ".docx"}
    MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024

    def __init__(self, repo: DocumentRepository):
        self.repo = repo

    def _validate_file(self, *, filename: str, content_type: Optional[str], size_bytes: int) -> None:
        if not filename.strip():
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="File name is empty")

        ext = os.path.splitext(filename.lower())[1]
        if ext not in self.ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unsupported file extension: {ext or 'none'}",
            )

        if content_type and content_type not in self.ALLOWED_FILE_TYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unsupported file type: {content_type}",
            )

        if size_bytes <= 0:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="File is empty")

        if size_bytes > self.MAX_FILE_SIZE_BYTES:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"File is too large. Max size is {self.MAX_FILE_SIZE_BYTES} bytes",
            )

    def create_document(self, payload: DocumentCreate, current: User) -> Document:
        try:
            return self.repo.create_document(name=payload.name, text=payload.text, owner_id=current.id)
        except IntegrityError:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={"code": "conflict", "message": "Document with this name already exists"},
            )

    def list_documents(
        self,
        *,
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
        current: User,
    ) -> tuple[list[Document], int]:
        if created_from and created_to and created_from > created_to:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="created_from cannot be greater than created_to",
            )
        if min_blocks is not None and max_blocks is not None and min_blocks > max_blocks:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="min_blocks cannot be greater than max_blocks",
            )

        can_read_all = can_access_all_documents(current.role, Permission.DOCUMENT_READ)
        items, total = self.repo.list_documents(
            owner_id=None if can_read_all else current.id,
            is_admin=can_read_all,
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
        return list(items), int(total)

    def get_document_with_access(self, *, doc_id: int, current: User, permission: Permission) -> Document:
        doc = self.repo.get_document(doc_id)
        if not doc:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
        self.repo.assert_document_access(doc, current, permission)
        return doc

    def update_document(self, *, doc_id: int, payload: DocumentCreate, current: User) -> Document:
        doc = self.get_document_with_access(
            doc_id=doc_id,
            current=current,
            permission=Permission.DOCUMENT_UPDATE,
        )
        try:
            return self.repo.update_document(doc, name=payload.name, text=payload.text)
        except IntegrityError:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={"code": "conflict", "message": "Document with this name already exists"},
            )

    def patch_document(self, *, doc_id: int, payload: DocumentUpdate, current: User) -> Document:
        doc = self.get_document_with_access(
            doc_id=doc_id,
            current=current,
            permission=Permission.DOCUMENT_UPDATE,
        )
        try:
            return self.repo.update_document(doc, name=payload.name, text=payload.text)
        except IntegrityError:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={"code": "conflict", "message": "Document with this name already exists"},
            )

    def delete_document(self, *, doc_id: int, current: User) -> None:
        doc = self.get_document_with_access(
            doc_id=doc_id,
            current=current,
            permission=Permission.DOCUMENT_DELETE,
        )
        self.repo.delete_document(doc)

    def get_download_link(self, *, doc_id: int, current: User) -> dict[str, str]:
        doc = self.get_document_with_access(
            doc_id=doc_id,
            current=current,
            permission=Permission.DOCUMENT_DOWNLOAD,
        )
        if not getattr(doc, "s3_key", None):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No file in storage")
        return {"url": presigned_get(doc.s3_key, expiry=600)}

    async def upload_document(
        self,
        *,
        file: UploadFile,
        name: Optional[str],
        current: User,
    ) -> Document:
        filename = os.path.basename(file.filename or "document.txt")
        data = await file.read()
        content_type = file.content_type or "application/octet-stream"
        self._validate_file(filename=filename, content_type=content_type, size_bytes=len(data))

        text = data.decode("utf-8", errors="ignore")

        doc_name = (name.strip() if name else "") or filename
        doc = self.repo.create_document(name=doc_name, text=text, owner_id=current.id)

        s3_key = f"documents/{doc.id}/source/{uuid4().hex}_{filename}"
        try:
            put_bytes(s3_key, data, content_type=content_type)
            doc.s3_key = s3_key
            self.repo.create_document_file(
                document_id=doc.id,
                filename=filename,
                content_type=content_type,
                size_bytes=len(data),
                s3_key=s3_key,
                uploaded_by=current.id,
            )
            setattr(doc, "files_count", self.repo.count_document_files(document_id=doc.id))
        except Exception:
            pass
        return doc

    def list_document_files(self, *, doc_id: int, current: User) -> list[DocumentFile]:
        self.get_document_with_access(
            doc_id=doc_id,
            current=current,
            permission=Permission.DOCUMENT_READ,
        )
        return list(self.repo.list_document_files(document_id=doc_id))

    async def upload_document_file(
        self,
        *,
        doc_id: int,
        file: UploadFile,
        current: User,
    ) -> DocumentFile:
        doc = self.get_document_with_access(
            doc_id=doc_id,
            current=current,
            permission=Permission.DOCUMENT_UPDATE,
        )
        filename = os.path.basename(file.filename or "attachment.bin")
        data = await file.read()
        content_type = file.content_type or "application/octet-stream"
        self._validate_file(filename=filename, content_type=content_type, size_bytes=len(data))

        s3_key = f"documents/{doc.id}/attachments/{uuid4().hex}_{filename}"
        try:
            put_bytes(s3_key, data, content_type=content_type)
        except Exception:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Failed to store file in object storage",
            )

        return self.repo.create_document_file(
            document_id=doc.id,
            filename=filename,
            content_type=content_type,
            size_bytes=len(data),
            s3_key=s3_key,
            uploaded_by=current.id,
        )

    def get_document_file_download_link(self, *, doc_id: int, file_id: int, current: User) -> dict[str, str]:
        self.get_document_with_access(
            doc_id=doc_id,
            current=current,
            permission=Permission.DOCUMENT_DOWNLOAD,
        )
        file_row = self.repo.get_document_file(document_id=doc_id, file_id=file_id)
        if not file_row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")
        return {"url": presigned_get(file_row.s3_key, expiry=600)}

    def delete_document_file(self, *, doc_id: int, file_id: int, current: User) -> None:
        self.get_document_with_access(
            doc_id=doc_id,
            current=current,
            permission=Permission.DOCUMENT_UPDATE,
        )
        file_row = self.repo.get_document_file(document_id=doc_id, file_id=file_id)
        if not file_row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")
        self.repo.delete_document_file(file_row)

    def analyze_document(self, *, doc_id: int, rules: dict, current: User) -> dict:
        doc = self.get_document_with_access(
            doc_id=doc_id,
            current=current,
            permission=Permission.DOCUMENT_ANALYZE,
        )
        issues = analyze_document_blocks(doc.blocks, rules or {})
        for item in issues:
            refs = item.get("refs", [])
            normalized_refs: list[str] = []
            for ref in refs:
                try:
                    idx = str(ref).split(":")[1]
                    normalized_refs.append(f"{doc_id}:{idx}")
                except Exception:
                    continue
            item["refs"] = normalized_refs
        return {"doc_id": doc_id, "issues": issues}
