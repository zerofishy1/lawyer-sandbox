from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator

RoleName = Literal["user", "manager", "admin"]
DocumentSortBy = Literal["created_at", "updated_at", "name", "blocks"]
SortOrder = Literal["asc", "desc"]


class UserCreate(BaseModel):
    username: str = Field(..., min_length=3, max_length=64)
    password: str = Field(..., min_length=6, max_length=128)


class UserOut(BaseModel):
    id: int
    username: str
    role: RoleName
    permissions: list[str] = Field(default_factory=list)
    created_at: datetime


class UserRoleUpdate(BaseModel):
    role: RoleName


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class AuthResponse(BaseModel):
    access: Token
    user: UserOut


class DocumentBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    text: str = Field(..., min_length=1, max_length=100_000)

    @field_validator("name")
    @classmethod
    def name_strip(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("name must not be blank")
        return v

    @field_validator("text")
    @classmethod
    def text_strip(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("text must not be blank")
        return v


class DocumentCreate(DocumentBase):
    pass


class DocumentUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    text: Optional[str] = Field(None, min_length=1, max_length=100_000)

    @field_validator("name")
    @classmethod
    def name_strip(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        v = v.strip()
        if not v:
            raise ValueError("name must not be blank")
        return v

    @field_validator("text")
    @classmethod
    def text_strip(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        v = v.strip()
        if not v:
            raise ValueError("text must not be blank")
        return v


class DocumentOut(BaseModel):
    id: int
    name: str
    text: str
    blocks: list[str]
    owner_id: int
    files_count: int = 0
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class DocumentFileOut(BaseModel):
    id: int
    document_id: int
    filename: str
    content_type: str
    size_bytes: int
    created_at: datetime

    class Config:
        from_attributes = True


class PageMeta(BaseModel):
    page: int
    size: int
    total: int


class Page(BaseModel):
    items: list[DocumentOut]
    meta: PageMeta


class LegalUpdateOut(BaseModel):
    title: str
    summary: str
    source: str
    url: Optional[str] = None
    image_url: Optional[str] = None
    published_at: Optional[datetime] = None


class LegalUpdatesResponse(BaseModel):
    items: list[LegalUpdateOut]
    source: Literal["live", "cache", "stale-cache", "fallback"]
    degraded: bool = False
    message: Optional[str] = None
    fetched_at: datetime
