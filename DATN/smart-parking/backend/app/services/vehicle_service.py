"""Nghiệp vụ quản lý phương tiện (Vehicles)."""
import re
import uuid
from typing import List, Optional

from sqlalchemy.orm import Session

from app.models.models import User, Vehicle
from app.services.exceptions import ServiceError


def normalize_plate_number(plate: str) -> str:
    """Chuẩn hóa biển số xe: loại bỏ dấu cách, gạch nối, dấu chấm và viết hoa."""
    return re.sub(r"[^A-Za-z0-9]", "", plate).upper()


def list_vehicles(db: Session, *, current_user: User, user_id: Optional[uuid.UUID] = None) -> List[Vehicle]:
    """Danh sách phương tiện; CUSTOMER chỉ thấy xe của mình, STAFF/ADMIN thấy toàn bộ."""
    roles = {role.code for role in current_user.roles}
    if not roles.intersection({"ADMIN", "STAFF"}):
        user_id = current_user.id
    query = db.query(Vehicle)
    if user_id:
        query = query.filter(Vehicle.user_id == user_id)
    return query.order_by(Vehicle.created_at.desc()).all()


def create_vehicle(
    db: Session,
    *,
    current_user: User,
    plate_number: str,
    type: str,
    brand_model: Optional[str] = None,
    color: Optional[str] = None,
) -> Vehicle:
    """Đăng ký phương tiện mới (chuẩn hóa biển số chống trùng lặp)."""
    if not db.query(User).filter(User.id == current_user.id).first():
        raise ServiceError(404, "Không tìm thấy người dùng sở hữu phương tiện này.")

    norm_plate = normalize_plate_number(plate_number)
    if not norm_plate:
        raise ServiceError(400, "Biển số xe không hợp lệ.")

    if db.query(Vehicle).filter(Vehicle.plate_normalized == norm_plate).first():
        raise ServiceError(
            400,
            f"Biển số xe '{plate_number}' (chuẩn hóa: {norm_plate}) đã được đăng ký trên hệ thống.",
        )

    vehicle = Vehicle(
        user_id=current_user.id,
        plate_number=plate_number.strip().upper(),
        plate_normalized=norm_plate,
        type=type,
        brand_model=brand_model,
        color=color,
    )
    db.add(vehicle)
    db.commit()
    db.refresh(vehicle)
    return vehicle


def update_vehicle(
    db: Session,
    *,
    current_user: User,
    vehicle_id: uuid.UUID,
    plate_number: str,
    type: str,
    brand_model: Optional[str] = None,
    color: Optional[str] = None,
) -> Vehicle:
    vehicle = db.query(Vehicle).filter(Vehicle.id == vehicle_id).first()
    if not vehicle:
        raise ServiceError(404, "Không tìm thấy phương tiện.")
    if vehicle.user_id != current_user.id and "ADMIN" not in {r.code for r in current_user.roles}:
        raise ServiceError(403, "Bạn không có quyền sửa phương tiện này.")

    normalized = normalize_plate_number(plate_number)
    if not normalized:
        raise ServiceError(400, "Biển số xe không hợp lệ.")
    if db.query(Vehicle).filter(
        Vehicle.plate_normalized == normalized,
        Vehicle.id != vehicle.id,
    ).first():
        raise ServiceError(409, "Biển số xe đã được đăng ký.")

    vehicle.plate_number = plate_number.strip().upper()
    vehicle.plate_normalized = normalized
    vehicle.type = type
    vehicle.brand_model = brand_model
    vehicle.color = color
    db.commit()
    db.refresh(vehicle)
    return vehicle


def delete_vehicle(db: Session, *, current_user: User, vehicle_id: uuid.UUID) -> None:
    vehicle = db.query(Vehicle).filter(Vehicle.id == vehicle_id).first()
    if not vehicle:
        raise ServiceError(404, "Không tìm thấy phương tiện.")
    if vehicle.user_id != current_user.id and "ADMIN" not in {r.code for r in current_user.roles}:
        raise ServiceError(403, "Bạn không có quyền xóa phương tiện này.")
    if vehicle.reservations or vehicle.sessions:
        raise ServiceError(409, "Không thể xóa phương tiện đã có đặt chỗ hoặc lịch sử gửi xe.")
    db.delete(vehicle)
    db.commit()
