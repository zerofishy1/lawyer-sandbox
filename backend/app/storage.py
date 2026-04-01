from __future__ import annotations
from io import BytesIO
from typing import Optional
from minio import Minio
from minio.error import S3Error
from app.config import MINIO_ENDPOINT, MINIO_ACCESS_KEY, MINIO_SECRET_KEY, MINIO_BUCKET, MINIO_SECURE

_client: Optional[Minio] = None

def client() -> Minio:
    global _client
    if _client is None:
        _client = Minio(
            MINIO_ENDPOINT,
            access_key=MINIO_ACCESS_KEY,
            secret_key=MINIO_SECRET_KEY,
            secure=MINIO_SECURE,
        )
    return _client

def ensure_bucket() -> None:
    c = client()
    if not c.bucket_exists(MINIO_BUCKET):
        c.make_bucket(MINIO_BUCKET)

def put_text(key: str, text: str) -> None:
    data = text.encode("utf-8")
    client().put_object(
        MINIO_BUCKET, key, data=BytesIO(data), length=len(data),
        content_type="text/plain; charset=utf-8"
    )

def put_bytes(key: str, data: bytes, content_type: str = "application/octet-stream") -> None:
    client().put_object(
        MINIO_BUCKET, key, data=BytesIO(data), length=len(data),
        content_type=content_type
    )

def get_text(key: str) -> str:
    resp = client().get_object(MINIO_BUCKET, key)
    try:
        return resp.read().decode("utf-8")
    finally:
        resp.close(); resp.release_conn()

def delete_object(key: str) -> None:
    try:
        client().remove_object(MINIO_BUCKET, key)
    except S3Error:
        pass

def presigned_get(key: str, expiry: int = 600) -> str:
    return client().presigned_get_object(MINIO_BUCKET, key, expires=expiry)