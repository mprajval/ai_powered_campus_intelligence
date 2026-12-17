from app.core.security import hash_password, verify_password
from app.database.models import RoleName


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

    refreshed = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": refresh_token},
    )
    assert refreshed.status_code == 200

    logout = client.post(
        "/api/v1/auth/logout",
        json={"refresh_token": refresh_token},
        headers={"Authorization": f"Bearer {refreshed.json()['access_token']}"},
    )
    assert logout.status_code == 204
