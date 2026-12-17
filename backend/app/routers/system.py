from datetime import datetime, timezone
from pydantic import BaseModel, Field

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, require_roles
from app.database.models import Announcement, Notification, RoleName, User
from app.database.session import get_db

router = APIRouter(tags=["Announcements and Notifications"])


class AnnouncementCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    body: str = Field(min_length=1)
    audience: str = "ALL"


@router.get("/announcements")
def announcements(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    audience_names = {role.name.value for role in user.roles}
    items = db.scalars(
        select(Announcement).where(Announcement.published.is_(True))
        .order_by(Announcement.created_at.desc())
    ).all()
    return [
        {
            "id": str(item.id),
            "title": item.title,
            "body": item.body,
            "audience": item.audience,
            "published_at": item.published_at,
        }
        for item in items
        if item.audience == "ALL" or item.audience in audience_names
    ]


@router.post("/announcements")
def create_announcement(
    payload: AnnouncementCreate,
    user: User = Depends(require_roles(RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    item = Announcement(
        title=payload.title,
        body=payload.body,
        audience=payload.audience,
        published=True,
        published_at=datetime.now(timezone.utc),
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return {"id": str(item.id), "title": item.title, "body": item.body, "audience": item.audience}


@router.get("/notifications")
def notifications(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    items = db.scalars(
        select(Notification).where(Notification.user_id == user.id)
        .order_by(Notification.created_at.desc())
    ).all()
    return [
        {
            "id": str(item.id),
            "title": item.title,
            "body": item.body,
            "read_at": item.read_at,
        }
        for item in items
    ]
