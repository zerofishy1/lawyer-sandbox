from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import (
    String, Text, JSON, Integer, DateTime, func,
    UniqueConstraint, ForeignKey, Boolean    # ← эти двое требуются
)
from .database import Base

class User(Base):
    __tablename__ = "users"
    __table_args__ = (UniqueConstraint("username", name="uq_user_username"),)
    id = mapped_column(Integer, primary_key=True, index=True)
    username = mapped_column(String(64), nullable=False, index=True)
    hashed_password = mapped_column(String(255), nullable=False)
    role = mapped_column(String(16), nullable=False, default="user")  # user|admin
    created_at = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

class RefreshSession(Base):
    __tablename__ = "refresh_sessions"
    __table_args__ = (UniqueConstraint("jti", name="uq_refresh_jti"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    jti: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    revoked: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped["DateTime"] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    expires_at: Mapped["DateTime"] = mapped_column(DateTime(timezone=True), nullable=False)


class Document(Base):
    __tablename__ = "documents"
    __table_args__ = (UniqueConstraint("name", name="uq_document_name"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    text: Mapped[str] = mapped_column(Text, nullable=False)
    blocks: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    created_at: Mapped["DateTime"] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped["DateTime"] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)
