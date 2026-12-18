import os
import uuid
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

os.environ["DATABASE_URL"] = "sqlite+pysqlite://"
os.environ["JWT_SECRET_KEY"] = "test-only-secret-key-not-for-production"
os.environ["ATTENDANCE_ALERT_LIVE_DELIVERY"] = "false"
os.environ["ATTENDANCE_ALERT_POLICY_CONFIRMED"] = "false"
os.environ["ATTENDANCE_ALERT_TEST_RECIPIENT"] = ""
os.environ["ATTENDANCE_ALERT_SCHEDULER_ENABLED"] = "false"
os.environ["ATTENDANCE_ALERT_STUDENT_CONTACT_UPDATES_ENABLED"] = "true"
os.environ["SMTP_HOST"] = ""
os.environ["SMTP_FROM_EMAIL"] = ""

from app.database.base import Base
from app.database import models as _models
from app.database.session import get_db
from app.main import app
from app.services import attendance_alert_service


engine = create_engine(
    "sqlite+pysqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


@pytest.fixture(autouse=True)
def reset_database(monkeypatch):
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    monkeypatch.setattr(attendance_alert_service, "SessionLocal", TestingSessionLocal)
    monkeypatch.setattr(
        attendance_alert_service,
        "get_settings",
        lambda: SimpleNamespace(
            attendance_alert_live_delivery=False,
            attendance_alert_policy_confirmed=False,
            attendance_alert_test_recipient="",
            smtp_host="",
            smtp_from_email="",
            smtp_port=587,
            smtp_username="",
            smtp_password="",
            smtp_use_tls=True,
            smtp_timeout_seconds=5,
            attendance_alert_max_attempts=3,
        ),
    )
    yield
    Base.metadata.drop_all(bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def db():
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
