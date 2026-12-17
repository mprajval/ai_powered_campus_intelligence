from hashlib import sha256
from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    create_refresh_token,
    hash_password,
    verify_password,
)
from app.database.models import (
    RefreshToken,
    Role,
    RoleName,
    StudentProfile,
    FacultyProfile,
    AdminProfile,
    User,
)


def role_for(db: Session, name: RoleName) -> Role:
    role = db.scalar(select(Role).where(Role.name == name))
    if role is None:
        role = Role(name=name)
        db.add(role)
        db.flush()
    return role


def ensure_roles(db: Session) -> None:
    for name in RoleName:
        role_for(db, name)
    db.commit()


def register_user(db: Session, name: str, email: str, password: str, role: RoleName) -> User:
    if role == RoleName.ADMIN:
        raise PermissionError("Public registration cannot create an administrator")
    existing = db.scalar(select(User).where(User.email == email.lower()))
    if existing:
        raise ValueError("A user with this email already exists")

    user = User(
        name=name,
        email=email.lower(),
        password_hash=hash_password(password),
        is_active=True,
        roles=[role_for(db, role)],
    )
    db.add(user)
    db.flush()

    if role == RoleName.STUDENT:
        db.add(StudentProfile(user_id=user.id, usn=f"STU-{str(user.id)[:8].upper()}"))
    elif role == RoleName.FACULTY:
        db.add(FacultyProfile(user_id=user.id, employee_code=f"FAC-{str(user.id)[:8].upper()}"))

    db.commit()
    db.refresh(user)
    return user


def authenticate(db: Session, email: str, password: str) -> User:
    user = db.scalar(select(User).where(User.email == email.lower()))
    if user is None or not verify_password(password, user.password_hash) or not user.is_active:
        raise ValueError("Invalid email or password")
    return user


def issue_tokens(db: Session, user: User) -> tuple[str, str]:
    role = user.primary_role().value
    access = create_access_token(str(user.id), role)
    refresh = create_refresh_token()
    settings = get_settings()
    db.add(
        RefreshToken(
            user_id=user.id,
            token_hash=sha256(refresh.encode()).hexdigest(),
            expires_at=datetime.now(timezone.utc)
            + timedelta(days=settings.refresh_token_expire_days),
        )
    )
    db.commit()
    return access, refresh


def refresh_tokens(db: Session, refresh_token: str) -> tuple[str, str]:
    token_hash = sha256(refresh_token.encode()).hexdigest()
    stored = db.scalar(
        select(RefreshToken).where(
            RefreshToken.token_hash == token_hash,
            RefreshToken.revoked_at.is_(None),
        )
    )
    if stored is None:
        raise ValueError("Invalid refresh token")
    expires = stored.expires_at
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if expires <= datetime.now(timezone.utc):
        raise ValueError("Refresh token expired")

    stored.revoked_at = datetime.now(timezone.utc)
    db.flush()
    user = db.get(User, stored.user_id)
    if user is None or not user.is_active:
        raise ValueError("User account unavailable")
    access, new_refresh = issue_tokens(db, user)
    return access, new_refresh


def revoke_refresh_token(db: Session, refresh_token: str, user_id: UUID | None = None) -> None:
    token_hash = sha256(refresh_token.encode()).hexdigest()
    statement = select(RefreshToken).where(RefreshToken.token_hash == token_hash)
    if user_id is not None:
        statement = statement.where(RefreshToken.user_id == user_id)
    stored = db.scalar(statement)
    if stored:
        stored.revoked_at = datetime.now(timezone.utc)
        db.commit()
