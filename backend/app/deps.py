from typing import Generator

from fastapi import Depends, HTTPException, Security, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import User
from app.rbac import Permission, has_permission
from app.repositories.auth_repository import AuthRepository
from app.repositories.document_repository import DocumentRepository
from app.services.auth_service import AuthService
from app.services.document_service import DocumentService
from app.services.legal_updates_service import LegalUpdatesService
from app.services.news_api_adapter import NewsApiAdapter

bearer_scheme = HTTPBearer(
    bearerFormat="JWT",
    description="Вставь ACCESS-токен (без слова 'Bearer')",
)


def get_db() -> Generator:
    db = SessionLocal()
    try:
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def get_auth_repository(db: Session = Depends(get_db)) -> AuthRepository:
    return AuthRepository(db)


def get_document_repository(db: Session = Depends(get_db)) -> DocumentRepository:
    return DocumentRepository(db)


def get_auth_service(repo: AuthRepository = Depends(get_auth_repository)) -> AuthService:
    return AuthService(repo)


def get_document_service(repo: DocumentRepository = Depends(get_document_repository)) -> DocumentService:
    return DocumentService(repo)


_news_api_adapter: NewsApiAdapter | None = None
_legal_updates_service: LegalUpdatesService | None = None


def get_news_api_adapter() -> NewsApiAdapter:
    global _news_api_adapter
    if _news_api_adapter is None:
        _news_api_adapter = NewsApiAdapter()
    return _news_api_adapter


def get_legal_updates_service() -> LegalUpdatesService:
    global _legal_updates_service
    if _legal_updates_service is None:
        _legal_updates_service = LegalUpdatesService(get_news_api_adapter())
    return _legal_updates_service


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Security(bearer_scheme),
    auth_service: AuthService = Depends(get_auth_service),
) -> User:
    return auth_service.get_current_user_from_access_token(credentials.credentials)


def require_permission(permission: Permission):
    def checker(current: User = Depends(get_current_user)) -> User:
        if not has_permission(current.role, permission):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Forbidden")
        return current

    return checker
