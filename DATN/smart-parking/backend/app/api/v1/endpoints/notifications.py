from typing import List
import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.models import User
from app.api.v1.endpoints.auth import get_current_user
from app.services import notification_service

router = APIRouter()


class NotificationCreate(BaseModel):
    user_id: uuid.UUID
    title: str = Field(min_length=1, max_length=200)
    content: str = Field(min_length=1)
    type: str = "INFO"


class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    title: str
    content: str
    type: str
    is_read: bool
    created_at: datetime


@router.get("/notifications", response_model=List[NotificationOut])
def list_my_notifications(
    unread_only: bool = Query(False),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Danh sách thông báo của chính người dùng đang đăng nhập."""
    return notification_service.list_my_notifications(
        db, current_user=current_user, unread_only=unread_only
    )


@router.patch("/notifications/{notification_id}/read", response_model=NotificationOut)
def mark_notification_read(
    notification_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return notification_service.mark_notification_read(
        db, current_user=current_user, notification_id=notification_id
    )


@router.patch("/notifications/read-all")
def mark_all_notifications_read(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    updated = notification_service.mark_all_notifications_read(db, current_user=current_user)
    return {"success": True, "updated": updated}


@router.post("/notifications", response_model=NotificationOut, status_code=status.HTTP_201_CREATED)
def create_notification(
    body: NotificationCreate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
):
    """Tạo thông báo cho một người dùng (dùng cho hệ thống/ADMIN)."""
    return notification_service.create_notification(
        db,
        user_id=body.user_id,
        title=body.title,
        content=body.content,
        type=body.type,
    )
