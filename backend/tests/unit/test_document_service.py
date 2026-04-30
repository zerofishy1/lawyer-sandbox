from __future__ import annotations

import datetime as dt
from io import BytesIO

import pytest
from fastapi import HTTPException, UploadFile
from starlette.datastructures import Headers

from app.models import Document, DocumentFile, User
from app.rbac import Permission
from app.services.document_service import DocumentService


class FakeDocumentRepo:
    def __init__(self, doc: Document | None = None):
        self.doc = doc
        self.files: dict[int, DocumentFile] = {}
        self.last_list_kwargs: dict | None = None

    def create_document(self, *, name: str, text: str, owner_id: int) -> Document:
        return Document(
            id=99,
            name=name,
            text=text,
            blocks=[text],
            owner_id=owner_id,
            created_at=dt.datetime.utcnow(),
            updated_at=dt.datetime.utcnow(),
        )

    def list_documents(self, **kwargs):
        self.last_list_kwargs = kwargs
        return [], 0

    def get_document(self, doc_id: int) -> Document | None:
        if self.doc and self.doc.id == doc_id:
            return self.doc
        return None

    def assert_document_access(self, doc: Document, user: User, permission: Permission) -> None:
        return None

    def update_document(self, doc: Document, *, name: str | None = None, text: str | None = None) -> Document:
        if name is not None:
            doc.name = name
        if text is not None:
            doc.text = text
        return doc

    def delete_document(self, doc: Document) -> None:
        self.doc = None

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
        file_row = DocumentFile(
            id=len(self.files) + 1,
            document_id=document_id,
            filename=filename,
            content_type=content_type,
            size_bytes=size_bytes,
            s3_key=s3_key,
            uploaded_by=uploaded_by,
            created_at=dt.datetime.utcnow(),
        )
        self.files[file_row.id] = file_row
        return file_row

    def count_document_files(self, *, document_id: int) -> int:
        return sum(1 for item in self.files.values() if item.document_id == document_id)

    def list_document_files(self, *, document_id: int):
        return [item for item in self.files.values() if item.document_id == document_id]

    def get_document_file(self, *, document_id: int, file_id: int) -> DocumentFile | None:
        file_row = self.files.get(file_id)
        if file_row and file_row.document_id == document_id:
            return file_row
        return None

    def delete_document_file(self, file_row: DocumentFile) -> None:
        self.files.pop(file_row.id, None)


@pytest.fixture()
def current_user() -> User:
    return User(
        id=5,
        username="owner",
        hashed_password="hash",
        role="user",
        created_at=dt.datetime.utcnow(),
    )


@pytest.mark.unit
def test_list_documents_rejects_invalid_ranges(current_user: User) -> None:
    service = DocumentService(FakeDocumentRepo())

    with pytest.raises(HTTPException) as error:
        service.list_documents(
            page=1,
            size=10,
            q=None,
            min_blocks=5,
            max_blocks=2,
            created_from=None,
            created_to=None,
            has_files=None,
            sort_by="created_at",
            sort_order="desc",
            current=current_user,
        )

    assert error.value.status_code == 422
    assert error.value.detail == "min_blocks cannot be greater than max_blocks"


@pytest.mark.unit
async def test_upload_document_file_rejects_unsupported_extension(current_user: User) -> None:
    doc = Document(
        id=11,
        name="Doc",
        text="Text",
        blocks=["Text"],
        owner_id=current_user.id,
        created_at=dt.datetime.utcnow(),
        updated_at=dt.datetime.utcnow(),
    )
    service = DocumentService(FakeDocumentRepo(doc))
    upload = UploadFile(
        filename="virus.exe",
        file=BytesIO(b"boom"),
        headers=Headers({"content-type": "application/octet-stream"}),
    )

    with pytest.raises(HTTPException) as error:
        await service.upload_document_file(doc_id=11, file=upload, current=current_user)

    assert error.value.status_code == 400
    assert "Unsupported file extension" in error.value.detail


@pytest.mark.unit
async def test_upload_document_file_stores_in_document_prefix(monkeypatch, current_user: User) -> None:
    stored: dict[str, bytes] = {}
    doc = Document(
        id=21,
        name="Agreement",
        text="Clause",
        blocks=["Clause"],
        owner_id=current_user.id,
        created_at=dt.datetime.utcnow(),
        updated_at=dt.datetime.utcnow(),
    )
    repo = FakeDocumentRepo(doc)
    service = DocumentService(repo)

    monkeypatch.setattr(
        "app.services.document_service.put_bytes",
        lambda key, data, content_type="application/octet-stream": stored.__setitem__(key, data),
    )

    upload = UploadFile(
        filename="evidence.txt",
        file=BytesIO(b"hello"),
        headers=Headers({"content-type": "text/plain"}),
    )

    created = await service.upload_document_file(doc_id=21, file=upload, current=current_user)

    assert created.document_id == 21
    assert created.filename == "evidence.txt"
    assert created.id == 1
    assert len(stored) == 1
    key = next(iter(stored))
    assert key.startswith("documents/21/attachments/")
    assert key.endswith("_evidence.txt")


@pytest.mark.unit
def test_download_link_returns_presigned_url(monkeypatch, current_user: User) -> None:
    doc = Document(
        id=30,
        name="Doc",
        text="Text",
        blocks=["Text"],
        owner_id=current_user.id,
        created_at=dt.datetime.utcnow(),
        updated_at=dt.datetime.utcnow(),
        s3_key="documents/30/source/file.txt",
    )
    service = DocumentService(FakeDocumentRepo(doc))
    monkeypatch.setattr("app.services.document_service.presigned_get", lambda key, expiry=600: f"signed:{key}:{expiry}")

    payload = service.get_download_link(doc_id=30, current=current_user)

    assert payload == {"url": "signed:documents/30/source/file.txt:600"}


@pytest.mark.unit
def test_download_document_file_raises_when_file_missing(current_user: User) -> None:
    doc = Document(
        id=41,
        name="Doc",
        text="Text",
        blocks=["Text"],
        owner_id=current_user.id,
        created_at=dt.datetime.utcnow(),
        updated_at=dt.datetime.utcnow(),
    )
    service = DocumentService(FakeDocumentRepo(doc))

    with pytest.raises(HTTPException) as error:
        service.get_document_file_download_link(doc_id=41, file_id=999, current=current_user)

    assert error.value.status_code == 404
    assert error.value.detail == "File not found"
