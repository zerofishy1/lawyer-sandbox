from __future__ import annotations

import datetime as dt
from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.database import Base
from app.deps import get_db
from app.models import User
from app.security import create_access_token, hash_password


@pytest.fixture()
def db_session(tmp_path) -> Generator[Session, None, None]:
    db_path = tmp_path / "test.db"
    engine = create_engine(
        f"sqlite:///{db_path}",
        connect_args={"check_same_thread": False},
        future=True,
    )
    testing_session_local = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)

    Base.metadata.create_all(bind=engine)
    session = testing_session_local()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.fixture()
def storage_spy(monkeypatch):
    uploaded: dict[str, bytes | str] = {}
    deleted: list[str] = []

    import app.crud as crud
    import app.services.document_service as document_service
    import app.storage as storage

    monkeypatch.setattr(storage, "ensure_bucket", lambda: None)
    monkeypatch.setattr(crud, "put_text", lambda key, text: uploaded.__setitem__(key, text))
    monkeypatch.setattr(crud, "delete_object", lambda key: deleted.append(key))
    monkeypatch.setattr(document_service, "put_bytes", lambda key, data, content_type="application/octet-stream": uploaded.__setitem__(key, data))
    monkeypatch.setattr(document_service, "presigned_get", lambda key, expiry=600: f"https://storage.test/{key}?exp={expiry}")

    return {"uploaded": uploaded, "deleted": deleted}


@pytest.fixture()
def client(db_session: Session, storage_spy) -> Generator[TestClient, None, None]:
    import app.main as main

    def override_get_db() -> Generator[Session, None, None]:
        yield db_session

    main.app.dependency_overrides[get_db] = override_get_db
    with TestClient(main.app) as test_client:
        yield test_client
    main.app.dependency_overrides.clear()


@pytest.fixture()
def make_user(db_session: Session):
    def factory(username: str, *, role: str = "user", password: str = "password123") -> User:
        user = User(
            username=username,
            hashed_password=hash_password(password),
            role=role,
            created_at=dt.datetime.utcnow(),
        )
        db_session.add(user)
        db_session.flush()
        return user

    return factory


@pytest.fixture()
def auth_headers():
    def factory(user: User) -> dict[str, str]:
        token = create_access_token(str(user.id), user.role)
        return {"Authorization": f"Bearer {token}"}

    return factory
