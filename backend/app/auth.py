from typing import Optional

from fastapi import APIRouter, Cookie, Depends, Response

from app.config import REFRESH_TTL_DAYS, SECURE_COOKIES
from app.deps import get_auth_service, get_current_user, require_permission
from app.models import User
from app.rbac import Permission
from app.schemas import AuthResponse, Token, UserCreate, UserOut, UserRoleUpdate
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["auth"])

COOKIE_NAME = "refresh_token"
COOKIE_PATH = "/auth/refresh"


def set_refresh_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        httponly=True,
        secure=SECURE_COOKIES,
        samesite="strict",
        path=COOKIE_PATH,
        max_age=REFRESH_TTL_DAYS * 24 * 3600,
    )


def clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(key=COOKIE_NAME, path=COOKIE_PATH)


@router.post("/register", response_model=UserOut, status_code=201)
def register(payload: UserCreate, auth_service: AuthService = Depends(get_auth_service)):
    return auth_service.register(payload)


@router.post("/login", response_model=AuthResponse)
def login(
    payload: UserCreate,
    response: Response,
    auth_service: AuthService = Depends(get_auth_service),
):
    access, refresh, user = auth_service.login(payload)
    set_refresh_cookie(response, refresh)
    return {"access": {"access_token": access, "token_type": "bearer"}, "user": user}


@router.post("/refresh", response_model=Token)
def refresh(
    response: Response,
    refresh_token: Optional[str] = Cookie(default=None, alias=COOKIE_NAME),
    auth_service: AuthService = Depends(get_auth_service),
):
    access, new_refresh = auth_service.rotate_refresh(refresh_token)
    set_refresh_cookie(response, new_refresh)
    return {"access_token": access, "token_type": "bearer"}


@router.post("/logout", status_code=204)
def logout(
    response: Response,
    refresh_token: Optional[str] = Cookie(default=None, alias=COOKIE_NAME),
    auth_service: AuthService = Depends(get_auth_service),
):
    auth_service.logout(refresh_token)
    clear_refresh_cookie(response)
    return


@router.get("/me", response_model=UserOut)
def me(
    current: User = Depends(get_current_user),
    auth_service: AuthService = Depends(get_auth_service),
):
    return auth_service.serialize_user(current)


@router.get("/users", response_model=list[UserOut])
def list_users(
    _: User = Depends(require_permission(Permission.USER_ROLE_MANAGE)),
    auth_service: AuthService = Depends(get_auth_service),
):
    return auth_service.list_users()


@router.patch("/users/{user_id}/role", response_model=UserOut)
def update_user_role(
    user_id: int,
    payload: UserRoleUpdate,
    _: User = Depends(require_permission(Permission.USER_ROLE_MANAGE)),
    auth_service: AuthService = Depends(get_auth_service),
):
    return auth_service.update_user_role(user_id, payload.role)
