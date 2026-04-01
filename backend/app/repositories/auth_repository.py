import datetime as dt

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import RefreshSession, User


class AuthRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_user_by_username(self, username: str) -> User | None:
        return self.db.execute(select(User).where(User.username == username)).scalar_one_or_none()

    def get_user_by_id(self, user_id: int) -> User | None:
        return self.db.get(User, user_id)

    def list_users(self) -> list[User]:
        return self.db.execute(select(User).order_by(User.id.asc())).scalars().all()

    def count_users(self) -> int:
        return int(self.db.execute(select(func.count()).select_from(User)).scalar_one())

    def count_admins(self, *, admin_role_value: str) -> int:
        stmt = select(func.count()).select_from(User).where(User.role == admin_role_value)
        return int(self.db.execute(stmt).scalar_one())

    def save_user(self, user: User) -> User:
        self.db.add(user)
        self.db.flush()
        return user

    def create_refresh_session(self, *, jti: str, user_id: int, expires_at: dt.datetime) -> RefreshSession:
        session = RefreshSession(jti=jti, user_id=user_id, expires_at=expires_at)
        self.db.add(session)
        self.db.flush()
        return session

    def get_refresh_session(self, *, jti: str) -> RefreshSession | None:
        return self.db.execute(select(RefreshSession).where(RefreshSession.jti == jti)).scalar_one_or_none()

    def revoke_refresh(self, *, jti: str) -> None:
        session = self.get_refresh_session(jti=jti)
        if session:
            session.revoked = True
            self.db.flush()

    def revoke_all_user_refresh_sessions(self, *, user_id: int) -> None:
        sessions = self.db.execute(
            select(RefreshSession).where(RefreshSession.user_id == user_id, RefreshSession.revoked.is_(False))
        ).scalars().all()
        changed = False
        for session in sessions:
            session.revoked = True
            changed = True
        if changed:
            self.db.flush()

    def is_refresh_active(self, *, jti: str) -> bool:
        session = self.get_refresh_session(jti=jti)
        if not session:
            return False
        return bool(not session.revoked and session.expires_at > dt.datetime.utcnow())
