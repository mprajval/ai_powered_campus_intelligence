import pytest

from app.core.security import hash_password, verify_password
from app.database.models import RoleName, User
from app.services.auth_service import role_for


def test_password_hashing():
    password_hash = hash_password("StrongPassword123!")
    assert password_hash != "StrongPassword123!"
    assert verify_password("StrongPassword123!", password_hash)
    assert not verify_password("wrong-password", password_hash)


def test_register_login_and_me(client):
    registration = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Test Student",
            "email": "student@example.com",
            "password": "StrongPassword123!",
            "role": "STUDENT",
        },
    )
    assert registration.status_code == 201

    login = client.post(
        "/api/v1/auth/login",
        json={
            "email": "student@example.com",
            "password": "StrongPassword123!",
        },
    )
    assert login.status_code == 200
    access = login.json()["access_token"]

    me = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {access}"},
    )
    assert me.status_code == 200
    assert me.json()["roles"] == ["STUDENT"]


def test_public_registration_rejects_admin(client):
    response = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Unauthorized Admin",
            "email": "admin@example.com",
            "password": "StrongPassword123!",
            "role": "ADMIN",
        },
    )
    assert response.status_code in (403, 422)


def test_refresh_and_logout(client):
    client.post(
        "/api/v1/auth/register",
        json={
            "name": "Refresh Student",
            "email": "refresh@example.com",
            "password": "StrongPassword123!",
            "role": "STUDENT",
        },
    )
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "refresh@example.com", "password": "StrongPassword123!"},
    )
    refresh_token = login.json()["refresh_token"]
    assert "httponly" in login.headers["set-cookie"].lower()

    refreshed = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": refresh_token},
    )
    assert refreshed.status_code == 200

    logout = client.post(
        "/api/v1/auth/logout",
        headers={"Authorization": f"Bearer {refreshed.json()['access_token']}"},
    )
    assert logout.status_code == 204
    assert "max-age=0" in logout.headers["set-cookie"].lower()

    refresh_after_logout = client.post("/api/v1/auth/refresh")
    assert refresh_after_logout.status_code == 401


@pytest.mark.parametrize("role_name", list(RoleName))
def test_logout_available_to_all_roles(client, db, role_name):
    user = User(
        name=f"{role_name.value} Test",
        email=f"{role_name.value.lower()}-logout@example.com",
        password_hash=hash_password("StrongPassword123!"),
        roles=[role_for(db, role_name)],
    )
    db.add(user)
    db.commit()

    login = client.post(
        "/api/v1/auth/login",
        json={
            "email": user.email,
            "password": "StrongPassword123!",
        },
    )
    assert login.status_code == 200

    logout = client.post(
        "/api/v1/auth/logout",
        headers={"Authorization": f"Bearer {login.json()['access_token']}"},
    )
    assert logout.status_code == 204


def test_invalid_refresh_clears_refresh_cookie(client):
    client.cookies.set(
        "campusiq_refresh",
        "invalid-refresh-token",
        path="/api/v1/auth",
    )

    response = client.post("/api/v1/auth/refresh")

    assert response.status_code == 401
    assert "max-age=0" in response.headers["set-cookie"].lower()
