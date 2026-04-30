from __future__ import annotations

import pytest


@pytest.mark.integration
def test_register_login_refresh_logout_flow(client) -> None:
    register = client.post("/auth/register", json={"username": "admin", "password": "password123"})
    assert register.status_code == 201
    assert register.json()["role"] == "admin"

    login = client.post("/auth/login", json={"username": "admin", "password": "password123"})
    assert login.status_code == 200
    assert "refresh_token=" in login.headers.get("set-cookie", "")

    access = login.json()["access"]["access_token"]
    me = client.get("/auth/me", headers={"Authorization": f"Bearer {access}"})
    assert me.status_code == 200
    assert me.json()["username"] == "admin"

    refreshed = client.post("/auth/refresh")
    assert refreshed.status_code == 200
    assert refreshed.json()["token_type"] == "bearer"

    logout = client.post("/auth/logout")
    assert logout.status_code == 204

    after_logout = client.post("/auth/refresh")
    assert after_logout.status_code == 401
    assert after_logout.json()["detail"] == "Missing refresh cookie"


@pytest.mark.integration
def test_admin_can_manage_roles_but_regular_user_is_forbidden(client) -> None:
    client.post("/auth/register", json={"username": "root", "password": "password123"})
    client.post("/auth/register", json={"username": "kate", "password": "password123"})

    user_login = client.post("/auth/login", json={"username": "kate", "password": "password123"})
    user_access = user_login.json()["access"]["access_token"]

    forbidden = client.get("/auth/users", headers={"Authorization": f"Bearer {user_access}"})
    assert forbidden.status_code == 403

    admin_login = client.post("/auth/login", json={"username": "root", "password": "password123"})
    admin_access = admin_login.json()["access"]["access_token"]

    users = client.get("/auth/users", headers={"Authorization": f"Bearer {admin_access}"})
    assert users.status_code == 200
    kate = next(item for item in users.json() if item["username"] == "kate")

    updated = client.patch(
        f"/auth/users/{kate['id']}/role",
        json={"role": "manager"},
        headers={"Authorization": f"Bearer {admin_access}"},
    )
    assert updated.status_code == 200
    assert updated.json()["role"] == "manager"
    assert "documents:delete" not in updated.json()["permissions"]
