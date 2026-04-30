from __future__ import annotations

import datetime as dt

import pytest
from fastapi import HTTPException

from app.models import RefreshSession, User
from app.security import create_refresh_token, hash_password
from app.services.auth_service import AuthService


class FakeAuthRepo:
    def __init__(self):
        self.users: list[User] = []
        self.refresh_sessions: dict[str, RefreshSession] = {}
        self.revoked_user_ids: list[int] = []
        self.revoked_jtis: list[str] = []
        self._next_id = 1

    def get_user_by_username(self, username: str) -> User | None:
        return next((user for user in self.users if user.username == username), None)

    def get_user_by_id(self, user_id: int) -> User | None:
        return next((user for user in self.users if user.id == user_id), None)

    def list_users(self) -> list[User]:
        return list(self.users)

    def count_users(self) -> int:
        return len(self.users)

    def count_admins(self, *, admin_role_value: str) -> int:
        return sum(1 for user in self.users if user.role == admin_role_value)

    def save_user(self, user: User) -> User:
        if getattr(user, "id", None) is None:
            user.id = self._next_id
            self._next_id += 1
        if not getattr(user, "created_at", None):
            user.created_at = dt.datetime.utcnow()
        if user not in self.users:
            self.users.append(user)
        return user

    def create_refresh_session(self, *, jti: str, user_id: int, expires_at: dt.datetime) -> RefreshSession:
        session = RefreshSession(jti=jti, user_id=user_id, expires_at=expires_at, revoked=False)
        self.refresh_sessions[jti] = session
        return session

    def revoke_all_user_refresh_sessions(self, *, user_id: int) -> None:
        self.revoked_user_ids.append(user_id)
        for session in self.refresh_sessions.values():
            if session.user_id == user_id:
                session.revoked = True

    def get_refresh_session(self, *, jti: str) -> RefreshSession | None:
        return self.refresh_sessions.get(jti)

    def is_refresh_active(self, *, jti: str) -> bool:
        session = self.refresh_sessions.get(jti)
        return bool(session and not session.revoked and session.expires_at > dt.datetime.utcnow())

    def revoke_refresh(self, *, jti: str) -> None:
        session = self.refresh_sessions.get(jti)
        if session:
            session.revoked = True
            self.revoked_jtis.append(jti)


@pytest.mark.unit
def test_register_makes_first_user_admin_and_next_user_regular() -> None:
    repo = FakeAuthRepo()
    service = AuthService(repo)

    first = service.register(type("Payload", (), {"username": "admin", "password": "password123"})())
    second = service.register(type("Payload", (), {"username": "user", "password": "password123"})())

    assert first.role == "admin"
    assert second.role == "user"
    assert repo.count_users() == 2


@pytest.mark.unit
def test_login_revokes_previous_refresh_sessions_and_returns_user_payload() -> None:
    repo = FakeAuthRepo()
    user = User(
        id=1,
        username="anna",
        hashed_password=hash_password("password123"),
        role="user",
        created_at=dt.datetime.utcnow(),
    )
    repo.save_user(user)
    service = AuthService(repo)

    access, refresh, serialized_user = service.login(
        type("Payload", (), {"username": "anna", "password": "password123"})()
    )

    assert access
    assert refresh
    assert serialized_user.username == "anna"
    assert repo.revoked_user_ids == [1]
    assert len(repo.refresh_sessions) == 1


@pytest.mark.unit
def test_rotate_refresh_revokes_old_token_and_issues_new_pair() -> None:
    repo = FakeAuthRepo()
    user = User(
        id=10,
        username="kate",
        hashed_password=hash_password("password123"),
        role="manager",
        created_at=dt.datetime.utcnow(),
    )
    repo.save_user(user)

    refresh_token, jti = create_refresh_token(str(user.id))
    repo.create_refresh_session(
        jti=jti,
        user_id=user.id,
        expires_at=dt.datetime.utcnow() + dt.timedelta(days=7),
    )

    service = AuthService(repo)
    access, new_refresh = service.rotate_refresh(refresh_token)

    assert access
    assert new_refresh
    assert repo.refresh_sessions[jti].revoked is True
    assert len(repo.refresh_sessions) == 2


@pytest.mark.unit
def test_rotate_refresh_requires_cookie() -> None:
    service = AuthService(FakeAuthRepo())

    with pytest.raises(HTTPException) as error:
        service.rotate_refresh(None)

    assert error.value.status_code == 401
    assert error.value.detail == "Missing refresh cookie"


@pytest.mark.unit
def test_cannot_demote_last_admin() -> None:
    repo = FakeAuthRepo()
    admin = User(
        id=7,
        username="boss",
        hashed_password=hash_password("password123"),
        role="admin",
        created_at=dt.datetime.utcnow(),
    )
    repo.save_user(admin)
    service = AuthService(repo)

    with pytest.raises(HTTPException) as error:
        service.update_user_role(admin.id, "manager")

    assert error.value.status_code == 400
    assert error.value.detail == "Cannot demote the last admin"
