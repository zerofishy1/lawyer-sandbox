import datetime as dt

from fastapi import HTTPException, status

from app.config import REFRESH_TTL_DAYS
from app.models import User
from app.rbac import ASSIGNABLE_ROLES, DEFAULT_ROLE, Role, list_permission_values, normalize_role
from app.repositories.auth_repository import AuthRepository
from app.schemas import UserCreate, UserOut
from app.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)


class AuthService:
    def __init__(self, repo: AuthRepository):
        self.repo = repo

    def serialize_user(self, user: User) -> UserOut:
        role = normalize_role(user.role)
        if role not in ASSIGNABLE_ROLES:
            role = DEFAULT_ROLE
        return UserOut(
            id=user.id,
            username=user.username,
            role=role.value,
            permissions=list_permission_values(role.value),
            created_at=user.created_at,
        )

    def register(self, payload: UserCreate) -> UserOut:
        exists = self.repo.get_user_by_username(payload.username)
        if exists:
            raise HTTPException(status_code=409, detail="Username already taken")

        role = Role.ADMIN.value if self.repo.count_users() == 0 else DEFAULT_ROLE.value
        user = User(username=payload.username, hashed_password=hash_password(payload.password), role=role)
        self.repo.save_user(user)
        return self.serialize_user(user)

    def login(self, payload: UserCreate) -> tuple[str, str, UserOut]:
        user = self.repo.get_user_by_username(payload.username)
        if not user or not verify_password(payload.password, user.hashed_password):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")

        # Политика повторного входа: новые креды отзывают предыдущие refresh-сессии пользователя.
        self.repo.revoke_all_user_refresh_sessions(user_id=user.id)

        access = create_access_token(str(user.id), user.role)
        refresh, jti = create_refresh_token(str(user.id))
        expires = dt.datetime.utcnow() + dt.timedelta(days=REFRESH_TTL_DAYS)
        self.repo.create_refresh_session(jti=jti, user_id=user.id, expires_at=expires)
        return access, refresh, self.serialize_user(user)

    def rotate_refresh(self, refresh_token: str | None) -> tuple[str, str]:
        if not refresh_token:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing refresh cookie")

        try:
            payload = decode_token(refresh_token)
        except Exception:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")

        if payload.get("typ") != "refresh":
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Wrong token type")

        jti = payload.get("jti")
        sub = payload.get("sub")
        try:
            user_id = int(sub) if sub is not None else 0
        except (TypeError, ValueError):
            user_id = 0

        if not jti or not self.repo.is_refresh_active(jti=jti):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh revoked or expired")

        user = self.repo.get_user_by_id(user_id)
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

        self.repo.revoke_refresh(jti=jti)
        access = create_access_token(str(user.id), user.role)
        new_refresh, new_jti = create_refresh_token(str(user.id))
        expires = dt.datetime.utcnow() + dt.timedelta(days=REFRESH_TTL_DAYS)
        self.repo.create_refresh_session(jti=new_jti, user_id=user.id, expires_at=expires)
        return access, new_refresh

    def logout(self, refresh_token: str | None) -> None:
        if not refresh_token:
            return
        try:
            payload = decode_token(refresh_token)
        except Exception:
            return
        if payload.get("typ") != "refresh":
            return
        jti = payload.get("jti")
        if jti:
            self.repo.revoke_refresh(jti=jti)

    def get_current_user_from_access_token(self, access_token: str) -> User:
        try:
            payload = decode_token(access_token)
        except Exception:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")

        if payload.get("typ") != "access":
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Wrong token type")

        sub = payload.get("sub")
        try:
            user_id = int(sub) if sub is not None else 0
        except (TypeError, ValueError):
            user_id = 0

        user = self.repo.get_user_by_id(user_id)
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
        return user

    def list_users(self) -> list[UserOut]:
        return [self.serialize_user(user) for user in self.repo.list_users()]

    def update_user_role(self, user_id: int, role_value: str) -> UserOut:
        user = self.repo.get_user_by_id(user_id)
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

        if user.role == Role.ADMIN.value and role_value != Role.ADMIN.value:
            if self.repo.count_admins(admin_role_value=Role.ADMIN.value) <= 1:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot demote the last admin")

        user.role = role_value
        self.repo.save_user(user)
        return self.serialize_user(user)
