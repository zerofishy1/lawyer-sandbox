from typing import Optional, List
from pydantic import BaseModel, Field, field_validator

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

class DocumentCreate(DocumentBase): pass

class DocumentUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    text: Optional[str] = Field(None, min_length=1, max_length=100_000)

class DocumentOut(BaseModel):
    id: int
    name: str
    text: str
    blocks: List[str]
    created_at: str
    updated_at: str
    class Config: from_attributes = True

class PageMeta(BaseModel):
    page: int; size: int; total: int

class Page(BaseModel):
    items: list[DocumentOut]; meta: PageMeta
