"""Nghiệp vụ quản lý người dùng (Users) dành cho ADMIN."""
import uuid
from datetime import datetime, timezone
from typing import List, Optional

from sqlalchemy.orm import Session

from app.models.models import Notification, ParkingSession, Reservation, Role, User, UserRole, Vehicle
from app.services.exceptions import ServiceError

VALID_ROLE_CODES = {"ADMIN", "STAFF", "CUSTOMER"}
VALID_STATUSES = {"ACTIVE", "INACTIVE", "LOCKED"}


def list_users(
    db: Session,
    *,
    role: Optional[str] = None,
    status: Optional[str] = None,
) -> List[User]:
    """Danh sách người dùng kèm vai trò, lọc tùy chọn theo mã vai trò và trạng thái."""
    query = db.query(User)
    if role:
        query = (
            query.join(UserRole, UserRole.user_id == User.id)
            .join(Role, Role.id == UserRole.role_id)
            .filter(Role.code == role.strip().upper())
        )
    if status:
        query = query.filter(User.status == status.strip().upper())
    return query.order_by(User.created_at.desc()).all()


def update_user_roles(db: Session, *, user_id: uuid.UUID, role_codes: List[str]) -> User:
    """Gán lại toàn bộ vai trò của một người dùng (thay thế tập vai trò cũ)."""
    user = db.query(User).filter(User.id == user_id).with_for_update().first()
    if not user:
        raise ServiceError(404, "Không tìm thấy người dùng.")

    codes = {code.strip().upper() for code in role_codes if code and code.strip()}
    invalid = codes - VALID_ROLE_CODES
    if invalid:
        raise ServiceError(400, f"Vai trò không hợp lệ: {', '.join(sorted(invalid))}.")

    roles = db.query(Role).filter(Role.code.in_(codes)).all()
    if len(roles) != len(codes):
        raise ServiceError(400, "Một hoặc nhiều vai trò không tồn tại trong hệ thống.")

    db.query(UserRole).filter(UserRole.user_id == user_id).delete(synchronize_session=False)
    for role in roles:
        db.add(UserRole(user_id=user_id, role_id=role.id))
    db.commit()
    db.refresh(user)
    return user


def update_user_status(db: Session, *, user_id: uuid.UUID, status: str) -> User:
    """Khóa / mở / vô hiệu hóa tài khoản người dùng."""
    new_status = status.strip().upper()
    if new_status not in VALID_STATUSES:
        raise ServiceError(400, "Trạng thái chỉ có thể là ACTIVE, INACTIVE hoặc LOCKED.")

    user = db.query(User).filter(User.id == user_id).with_for_update().first()
    if not user:
        raise ServiceError(404, "Không tìm thấy người dùng.")

    user.status = new_status
    user.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(user)
    return user


def delete_user(
    db: Session,
    *,
    user_id: uuid.UUID,
    actor_id: Optional[uuid.UUID] = None,
) -> None:
    """Xóa vĩnh viễn một tài khoản người dùng (chỉ ADMIN).

    Chặn xóa khi tài khoản còn dữ liệu nghiệp vụ ràng buộc (đặt chỗ, lịch sử gửi xe)
    để bảo toàn lịch sử giao dịch và tránh vi phạm khóa ngoại RESTRICT.
    Xe và phân quyền của tài khoản được xóa theo quan hệ cascade; nhật ký audit
    được giữ lại với actor_id = NULL.
    """
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise ServiceError(404, "Không tìm thấy người dùng.")

    if actor_id is not None and user.id == actor_id:
        raise ServiceError(400, "Bạn không thể xóa tài khoản đang đăng nhập của chính mình.")

    if db.query(Reservation).filter(Reservation.user_id == user.id).first():
        raise ServiceError(409, "Không thể xóa tài khoản đã có dữ liệu đặt chỗ.")

    vehicle_ids = [row[0] for row in db.query(Vehicle.id).filter(Vehicle.user_id == user.id).all()]
    if vehicle_ids and db.query(ParkingSession).filter(ParkingSession.vehicle_id.in_(vehicle_ids)).first():
        raise ServiceError(409, "Không thể xóa tài khoản đã có lịch sử gửi xe.")

    # Thông báo có khóa ngoại NOT NULL nên phải dọn trước khi xóa tài khoản.
    db.query(Notification).filter(Notification.user_id == user.id).delete(synchronize_session=False)
    db.delete(user)
    db.commit()
