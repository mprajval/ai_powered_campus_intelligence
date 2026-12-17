from collections.abc import Callable
from uuid import UUID
from fastapi import Depends, Header, HTTPException, status

from app.core.security import decode_access_token
from app.database.models import RoleName, User
from app.database.session import get_db
from sqlalchemy.orm import Session


async def get_current_user(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> User:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")
    token = authorization.removeprefix("Bearer ").strip()
    try:
        payload = decode_access_token(token)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc)) from exc

    try:
        subject = UUID(str(payload["sub"]))
    except ValueError as exc:
        raise HTTPException(status_code=401, detail="Invalid access token subject") from exc
    user = db.get(User, subject)
    if user is None or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Inactive or unknown user")
    return user


def require_roles(*allowed_roles: RoleName) -> Callable:
    def dependency(current_user: User = Depends(get_current_user)) -> User:
        role_names = {role.name for role in current_user.roles}
        if not role_names.intersection(set(allowed_roles)):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient role permissions",
            )
        return current_user
    return dependency
