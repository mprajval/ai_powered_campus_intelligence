import argparse

from sqlalchemy import select

from app.core.config import get_settings
from app.core.security import hash_password
from app.database.models import AdminProfile, Role, RoleName, User
from app.database.session import SessionLocal


def bootstrap_admin() -> None:
    settings = get_settings()
    if not settings.bootstrap_admin_password:
        raise RuntimeError("BOOTSTRAP_ADMIN_PASSWORD must be configured")

    db = SessionLocal()
    try:
        user = db.scalar(
            select(User).where(User.email == settings.bootstrap_admin_email.lower())
        )
        role = db.scalar(select(Role).where(Role.name == RoleName.ADMIN))
        if role is None:
            role = Role(name=RoleName.ADMIN)
            db.add(role)
            db.flush()

        if user is None:
            user = User(
                name=settings.bootstrap_admin_name,
                email=settings.bootstrap_admin_email.lower(),
                password_hash=hash_password(settings.bootstrap_admin_password),
                is_active=True,
                roles=[role],
            )
            db.add(user)
            db.flush()
            db.add(
                AdminProfile(
                    user_id=user.id,
                    staff_code=f"ADM-{str(user.id)[:8].upper()}",
                )
            )
            db.commit()
            print("Administrator created.")
        else:
            if role not in user.roles:
                user.roles.append(role)
                db.commit()
            print("Administrator already exists; role ensured.")
    finally:
        db.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.parse_args()
    bootstrap_admin()
