"""Nghiệp vụ thông báo (Notifications)."""
import uuid
from typing import List

from sqlalchemy.orm import Session

from app.models.models import Notification, User
from app.services.exceptions import ServiceError


def list_my_notifications(
    db: Session,
    *,
    current_user: User,
    unread_only: bool = False,
) -> List[Notification]:
    """Danh sách thông báo của chính người dùng đang đăng nhập."""
    query = db.query(Notification).filter(Notification.user_id == current_user.id)
    if unread_only:
        query = query.filter(Notification.is_read.is_(False))
    return query.order_by(Notification.created_at.desc()).all()


def mark_notification_read(
    db: Session,
    *,
    current_user: User,
    notification_id: uuid.UUID,
) -> Notification:
    """Đánh dấu một thông báo đã đọc (chỉ thông báo thuộc người dùng hiện tại)."""
    notification = (
        db.query(Notification)
        .filter(Notification.id == notification_id, Notification.user_id == current_user.id)
        .first()
    )
    if not notification:
        raise ServiceError(404, "Không tìm thấy thông báo.")
    notification.is_read = True
    db.commit()
    db.refresh(notification)
    return notification


def mark_all_notifications_read(db: Session, *, current_user: User) -> int:
    """Đánh dấu tất cả thông báo chưa đọc của người dùng hiện tại; trả về số bản ghi."""
    updated = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id, Notification.is_read.is_(False))
        .update({Notification.is_read: True}, synchronize_session=False)
    )
    db.commit()
    return updated


def create_notification(
    db: Session,
    *,
    user_id: uuid.UUID,
    title: str,
    content: str,
    type: str = "INFO",
) -> Notification:
    """Tạo thông báo cho một người dùng (dùng cho hệ thống/ADMIN)."""
    if not db.query(User).filter(User.id == user_id).first():
        raise ServiceError(404, "Không tìm thấy người dùng.")
    notification = Notification(
        user_id=user_id,
        title=title.strip(),
        content=content.strip(),
        type=type.strip().upper() if type else "INFO",
    )
    db.add(notification)
    db.commit()
    db.refresh(notification)
    return notification
