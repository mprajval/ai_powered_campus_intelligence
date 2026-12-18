from functools import lru_cache
from pathlib import Path
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "CampusIQ API"
    environment: str = "development"
    api_v1_prefix: str = "/api/v1"
    backend_cors_origins: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ]
    database_url: str = "sqlite+pysqlite:///./campusiq.db"
    test_database_url: str = "sqlite:///./test_campusiq.db"
    jwt_secret_key: str = "change-me-in-production"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    refresh_token_expire_days: int = 14
    auth_refresh_cookie_secure: bool = False
    upload_directory: str = "backend/uploads"
    max_upload_size_mb: int = 20
    bootstrap_admin_name: str = "Campus Administrator"
    bootstrap_admin_email: str = "admin@example.com"
    bootstrap_admin_password: str = ""
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_timeout_seconds: int = 20
    ai_rate_limit_per_minute: int = 20
    attendance_alert_live_delivery: bool = False
    attendance_alert_policy_confirmed: bool = False
    attendance_alert_test_recipient: str = ""
    attendance_alert_scheduler_enabled: bool = False
    attendance_alert_schedule_minutes: int = Field(default=60, ge=1)
    attendance_alert_max_attempts: int = Field(default=5, ge=1)
    attendance_alert_student_contact_updates_enabled: bool = True
    faculty_attendance_email_live_delivery: bool = False
    faculty_attendance_email_policy_confirmed: bool = False
    faculty_attendance_email_test_recipient: str = ""
    smtp_host: str = ""
    smtp_port: int = Field(default=587, ge=1, le=65535)
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_from_email: str = ""
    smtp_use_tls: bool = True
    smtp_timeout_seconds: int = Field(default=10, ge=1)

    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[2] / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()
