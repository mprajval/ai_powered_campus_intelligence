from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.responses import JSONResponse

from app.core.config import get_settings
from app.core.dependencies import get_current_user
from app.database.models import RoleName, User
from app.database.session import get_db
from app.schemas.auth import (
    LoginRequest,
    RefreshRequest,
    RegisterRequest,
    TokenResponse,
    UserResponse,
)
from app.services.auth_service import (
    authenticate,
    issue_tokens,
    refresh_tokens,
    register_user,
    revoke_refresh_token,
)
from sqlalchemy.orm import Session

router = APIRouter(prefix="/auth", tags=["Authentication"])
REFRESH_COOKIE_NAME = "campusiq_refresh"


def _refresh_cookie_path() -> str:
    return f"{get_settings().api_v1_prefix.rstrip('/')}/auth"


def _set_refresh_cookie(response: Response, refresh_token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=refresh_token,
        httponly=True,
        secure=settings.auth_refresh_cookie_secure,
        samesite="lax",
        max_age=settings.refresh_token_expire_days * 24 * 60 * 60,
        path=_refresh_cookie_path(),
    )


def _clear_refresh_cookie(response: Response) -> None:
    settings = get_settings()
    response.delete_cookie(
        key=REFRESH_COOKIE_NAME,
        path=_refresh_cookie_path(),
        httponly=True,
        secure=settings.auth_refresh_cookie_secure,
        samesite="lax",
    )


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    if payload.role == RoleName.ADMIN:
        raise HTTPException(status_code=403, detail="Public registration cannot create an ADMIN")
    try:
        user = register_user(db, payload.name, payload.email, payload.password, payload.role)
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return _user_response(user)


@router.post("/login", response_model=TokenResponse)
def login(
    payload: LoginRequest,
    response: Response,
    db: Session = Depends(get_db),
):
    try:
        user = authenticate(db, payload.email, payload.password)
    except ValueError as exc:
        raise HTTPException(status_code=401, detail=str(exc)) from exc
    access, refresh = issue_tokens(db, user)
    _set_refresh_cookie(response, refresh)
    return TokenResponse(access_token=access, refresh_token=refresh)


@router.post("/refresh", response_model=TokenResponse)
def refresh(
    request: Request,
    response: Response,
    payload: RefreshRequest | None = None,
    db: Session = Depends(get_db),
):
    refresh_token = request.cookies.get(REFRESH_COOKIE_NAME)
    if refresh_token is None and payload is not None:
        refresh_token = payload.refresh_token
    if refresh_token is None:
        unauthorized = JSONResponse(
            status_code=401,
            content={"detail": "Refresh token required"},
        )
        _clear_refresh_cookie(unauthorized)
        return unauthorized

    try:
        access, refresh = refresh_tokens(db, refresh_token)
    except ValueError as exc:
        unauthorized = JSONResponse(
            status_code=401,
            content={"detail": str(exc)},
        )
        _clear_refresh_cookie(unauthorized)
        return unauthorized
    _set_refresh_cookie(response, refresh)
    return TokenResponse(access_token=access, refresh_token=refresh)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    request: Request,
    response: Response,
    payload: RefreshRequest | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    refresh_token = request.cookies.get(REFRESH_COOKIE_NAME)
    if refresh_token is None and payload is not None:
        refresh_token = payload.refresh_token
    if refresh_token is not None:
        revoke_refresh_token(db, refresh_token, user.id)
    _clear_refresh_cookie(response)
    return None


@router.get("/me", response_model=UserResponse)
def current_user(user: User = Depends(get_current_user)):
    return _user_response(user)


def _user_response(user: User) -> UserResponse:
    return UserResponse(
        id=user.id,
        name=user.name,
        email=user.email,
        is_active=user.is_active,
        is_demo=user.is_demo,
        roles=[role.name.value for role in user.roles],
        created_at=user.created_at,
    )
