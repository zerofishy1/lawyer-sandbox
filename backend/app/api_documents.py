from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Body, Depends, File, Form, Query, Security, UploadFile, status

from app.deps import bearer_scheme, get_document_service, require_permission
from app.models import User
from app.rbac import Permission
from app.schemas import DocumentCreate, DocumentFileOut, DocumentOut, DocumentSortBy, DocumentUpdate, Page, PageMeta, SortOrder
from app.services.document_service import DocumentService

router = APIRouter(
    prefix="/api/v1/documents",
    tags=["documents"],
    dependencies=[Security(bearer_scheme)],
)


@router.post(
    "",
    response_model=DocumentOut,
    status_code=status.HTTP_201_CREATED,
    responses={401: {"description": "Unauthorized"}, 403: {"description": "Forbidden"}},
)
def create_document(
    payload: DocumentCreate,
    current: User = Depends(require_permission(Permission.DOCUMENT_CREATE)),
    documents: DocumentService = Depends(get_document_service),
):
    return documents.create_document(payload, current)


@router.get(
    "",
    response_model=Page,
    responses={401: {"description": "Unauthorized"}, 403: {"description": "Forbidden"}},
)
def list_documents(
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=100),
    q: Optional[str] = Query(default=None, max_length=120),
    min_blocks: Optional[int] = Query(default=None, ge=0),
    max_blocks: Optional[int] = Query(default=None, ge=0),
    has_files: Optional[bool] = Query(default=None),
    created_from: Optional[datetime] = Query(default=None),
    created_to: Optional[datetime] = Query(default=None),
    sort_by: DocumentSortBy = Query(default="created_at"),
    sort_order: SortOrder = Query(default="desc"),
    current: User = Depends(require_permission(Permission.DOCUMENT_READ)),
    documents: DocumentService = Depends(get_document_service),
):
    items, total = documents.list_documents(
        page=page,
        size=size,
        q=q,
        min_blocks=min_blocks,
        max_blocks=max_blocks,
        has_files=has_files,
        created_from=created_from,
        created_to=created_to,
        sort_by=sort_by,
        sort_order=sort_order,
        current=current,
    )
    return {"items": items, "meta": PageMeta(page=page, size=size, total=total)}


@router.get(
    "/{doc_id}",
    response_model=DocumentOut,
    responses={
        401: {"description": "Unauthorized"},
        403: {"description": "Forbidden"},
        404: {"description": "Not Found"},
    },
)
def get_document(
    doc_id: int,
    current: User = Depends(require_permission(Permission.DOCUMENT_READ)),
    documents: DocumentService = Depends(get_document_service),
):
    return documents.get_document_with_access(
        doc_id=doc_id,
        current=current,
        permission=Permission.DOCUMENT_READ,
    )


@router.put(
    "/{doc_id}",
    response_model=DocumentOut,
    responses={
        401: {"description": "Unauthorized"},
        403: {"description": "Forbidden"},
        404: {"description": "Not Found"},
        409: {"description": "Conflict"},
    },
)
def update_document(
    doc_id: int,
    payload: DocumentCreate,
    current: User = Depends(require_permission(Permission.DOCUMENT_UPDATE)),
    documents: DocumentService = Depends(get_document_service),
):
    return documents.update_document(doc_id=doc_id, payload=payload, current=current)


@router.patch(
    "/{doc_id}",
    response_model=DocumentOut,
    responses={
        401: {"description": "Unauthorized"},
        403: {"description": "Forbidden"},
        404: {"description": "Not Found"},
        409: {"description": "Conflict"},
    },
)
def patch_document(
    doc_id: int,
    payload: DocumentUpdate,
    current: User = Depends(require_permission(Permission.DOCUMENT_UPDATE)),
    documents: DocumentService = Depends(get_document_service),
):
    return documents.patch_document(doc_id=doc_id, payload=payload, current=current)


@router.delete(
    "/{doc_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={
        401: {"description": "Unauthorized"},
        403: {"description": "Forbidden"},
        404: {"description": "Not Found"},
    },
)
def delete_document(
    doc_id: int,
    current: User = Depends(require_permission(Permission.DOCUMENT_DELETE)),
    documents: DocumentService = Depends(get_document_service),
):
    documents.delete_document(doc_id=doc_id, current=current)
    return


@router.get(
    "/{doc_id}/download",
    responses={
        200: {"description": "Presigned URL"},
        401: {"description": "Unauthorized"},
        403: {"description": "Forbidden"},
        404: {"description": "Not Found"},
    },
)
def download_document(
    doc_id: int,
    current: User = Depends(require_permission(Permission.DOCUMENT_DOWNLOAD)),
    documents: DocumentService = Depends(get_document_service),
):
    return documents.get_download_link(doc_id=doc_id, current=current)


@router.post(
    "/upload",
    response_model=DocumentOut,
    status_code=201,
    responses={401: {"description": "Unauthorized"}, 403: {"description": "Forbidden"}},
)
async def upload_document(
    file: UploadFile = File(...),
    name: Optional[str] = Form(None),
    current: User = Depends(require_permission(Permission.DOCUMENT_CREATE)),
    documents: DocumentService = Depends(get_document_service),
):
    return await documents.upload_document(file=file, name=name, current=current)


@router.get(
    "/{doc_id}/files",
    response_model=list[DocumentFileOut],
    responses={
        200: {"description": "OK"},
        401: {"description": "Unauthorized"},
        403: {"description": "Forbidden"},
        404: {"description": "Not Found"},
    },
)
def list_document_files(
    doc_id: int,
    current: User = Depends(require_permission(Permission.DOCUMENT_READ)),
    documents: DocumentService = Depends(get_document_service),
):
    return documents.list_document_files(doc_id=doc_id, current=current)


@router.post(
    "/{doc_id}/files",
    response_model=DocumentFileOut,
    status_code=status.HTTP_201_CREATED,
    responses={
        201: {"description": "Created"},
        400: {"description": "Bad Request"},
        401: {"description": "Unauthorized"},
        403: {"description": "Forbidden"},
        404: {"description": "Not Found"},
        413: {"description": "Payload Too Large"},
    },
)
async def upload_document_file(
    doc_id: int,
    file: UploadFile = File(...),
    current: User = Depends(require_permission(Permission.DOCUMENT_UPDATE)),
    documents: DocumentService = Depends(get_document_service),
):
    return await documents.upload_document_file(doc_id=doc_id, file=file, current=current)


@router.get(
    "/{doc_id}/files/{file_id}/download",
    responses={
        200: {"description": "Presigned URL"},
        401: {"description": "Unauthorized"},
        403: {"description": "Forbidden"},
        404: {"description": "Not Found"},
    },
)
def download_document_file(
    doc_id: int,
    file_id: int,
    current: User = Depends(require_permission(Permission.DOCUMENT_DOWNLOAD)),
    documents: DocumentService = Depends(get_document_service),
):
    return documents.get_document_file_download_link(doc_id=doc_id, file_id=file_id, current=current)


@router.delete(
    "/{doc_id}/files/{file_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={
        204: {"description": "Deleted"},
        401: {"description": "Unauthorized"},
        403: {"description": "Forbidden"},
        404: {"description": "Not Found"},
    },
)
def delete_document_file(
    doc_id: int,
    file_id: int,
    current: User = Depends(require_permission(Permission.DOCUMENT_UPDATE)),
    documents: DocumentService = Depends(get_document_service),
):
    documents.delete_document_file(doc_id=doc_id, file_id=file_id, current=current)
    return


@router.post(
    "/{doc_id}/analyze",
    responses={
        200: {"description": "OK"},
        401: {"description": "Unauthorized"},
        403: {"description": "Forbidden"},
        404: {"description": "Not Found"},
    },
)
def ai_analyze(
    doc_id: int,
    rules: dict = Body(default={}),
    current: User = Depends(require_permission(Permission.DOCUMENT_ANALYZE)),
    documents: DocumentService = Depends(get_document_service),
):
    return documents.analyze_document(doc_id=doc_id, rules=rules or {}, current=current)
