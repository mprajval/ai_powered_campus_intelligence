from app.database.models import RoleName
from app.routers import ai
from app.services.auth_service import ensure_roles, register_user
from app.core.security import create_access_token
from app.services.gemini_service import GeminiUnavailableError


def auth_headers(user):
    token = create_access_token(str(user.id), user.primary_role().value)
    return {"Authorization": f"Bearer {token}"}


def test_ai_chat_mocked_for_student(client, db, monkeypatch):
    ensure_roles(db)
    student = register_user(
        db,
        "AI Student",
        "ai.student@campusiq.test",
        "StrongPassword123!",
        RoleName.STUDENT,
    )

    async def mocked_generate(prompt: str) -> str:
        assert "Verified CampusIQ data" in prompt
        assert "ai.student@campusiq.test" not in prompt
        return "Use regular practice and keep attendance above 75%."

    monkeypatch.setattr(ai.gemini_service, "generate_async", mocked_generate)

    response = client.post(
        "/api/v1/ai/chat",
        headers=auth_headers(student),
        json={"message": "How can I improve attendance?"},
    )
    assert response.status_code == 200
    assert response.json()["fallback"] is False
    assert "attendance" in response.json()["message"]["content"].lower()

    conversations = client.get(
        "/api/v1/ai/conversations",
        headers=auth_headers(student),
    )
    assert conversations.status_code == 200
    assert len(conversations.json()) == 1


def test_ai_conversation_isolation(client, db):
    ensure_roles(db)
    first = register_user(
        db,
        "First AI Student",
        "first.ai@campusiq.test",
        "StrongPassword123!",
        RoleName.STUDENT,
    )
    second = register_user(
        db,
        "Second AI Student",
        "second.ai@campusiq.test",
        "StrongPassword123!",
        RoleName.STUDENT,
    )

    created = client.post(
        "/api/v1/ai/conversations",
        headers=auth_headers(first),
        json={"title": "Private chat"},
    )
    assert created.status_code == 201
    conversation_id = created.json()["id"]

    denied = client.get(
        f"/api/v1/ai/conversations/{conversation_id}",
        headers=auth_headers(second),
    )
    assert denied.status_code == 404


def test_ai_empty_message_validation(client, db):
    ensure_roles(db)
    student = register_user(
        db,
        "Validation Student",
        "validation.ai@campusiq.test",
        "StrongPassword123!",
        RoleName.STUDENT,
    )
    response = client.post(
        "/api/v1/ai/chat",
        headers=auth_headers(student),
        json={"message": ""},
    )
    assert response.status_code == 422


def test_ai_unavailable_fallback(client, db, monkeypatch):
    ensure_roles(db)
    student = register_user(
        db,
        "Fallback Student",
        "fallback.ai@campusiq.test",
        "StrongPassword123!",
        RoleName.STUDENT,
    )

    async def unavailable(prompt: str) -> str:
        raise GeminiUnavailableError("Gemini is unavailable.")

    monkeypatch.setattr(ai.gemini_service, "generate_async", unavailable)
    response = client.post(
        "/api/v1/ai/chat",
        headers=auth_headers(student),
        json={"message": "Explain DBMS normalization"},
    )
    assert response.status_code == 200
    assert response.json()["fallback"] is True
