from typing import List, Optional
import re
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.models.models import Vehicle, User
from app.schemas.vehicle import VehicleCreate, VehicleOut
from app.api.v1.endpoints.auth import get_current_user, require_roles

router = APIRouter()


def normalize_plate_number(plate: str) -> str:
    """Chuẩn hóa biển số xe: loại bỏ dấu cách, gạch nối, dấu chấm và viết hoa"""
    return re.sub(r"[^A-Za-z0-9]", "", plate).upper()


@router.get("/vehicles", response_model=List[VehicleOut])
def get_vehicles(
    user_id: Optional[uuid.UUID] = Query(None, description="Lọc theo mã người dùng"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Tra cứu danh sách phương tiện đã đăng ký trong hệ thống.
    """
    roles = {role.code for role in current_user.roles}
    if not roles.intersection({"ADMIN", "STAFF"}):
        user_id = current_user.id
    query = db.query(Vehicle)
    if user_id:
        query = query.filter(Vehicle.user_id == user_id)
    return query.order_by(Vehicle.created_at.desc()).all()


@router.post("/vehicles", response_model=VehicleOut, status_code=status.HTTP_201_CREATED)
def create_vehicle(
    vehicle_in: VehicleCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("CUSTOMER", "ADMIN")),
):
    """
    Đăng ký phương tiện mới cho khách hàng (Chuẩn hóa biển số chống trùng lặp).
    """
    user_id = current_user.id
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy người dùng sở hữu phương tiện này."
        )

    norm_plate = normalize_plate_number(vehicle_in.plate_number)
    if not norm_plate:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Biển số xe không hợp lệ."
        )

    existing = db.query(Vehicle).filter(Vehicle.plate_normalized == norm_plate).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Biển số xe '{vehicle_in.plate_number}' (chuẩn hóa: {norm_plate}) đã được đăng ký trên hệ thống."
        )

    new_vehicle = Vehicle(
        user_id=user_id,
        plate_number=vehicle_in.plate_number.strip().upper(),
        plate_normalized=norm_plate,
        type=vehicle_in.type,
        brand_model=vehicle_in.brand_model,
        color=vehicle_in.color
    )
    db.add(new_vehicle)
    db.commit()
    db.refresh(new_vehicle)
    return new_vehicle


@router.patch("/vehicles/{vehicle_id}", response_model=VehicleOut)
def update_vehicle(
    vehicle_id: uuid.UUID,
    vehicle_in: VehicleCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("CUSTOMER", "ADMIN")),
):
    vehicle = db.query(Vehicle).filter(Vehicle.id == vehicle_id).first()
    if not vehicle:
        raise HTTPException(status_code=404, detail="Không tìm thấy phương tiện.")
    if vehicle.user_id != current_user.id and "ADMIN" not in {r.code for r in current_user.roles}:
        raise HTTPException(status_code=403, detail="Bạn không có quyền sửa phương tiện này.")
    normalized = normalize_plate_number(vehicle_in.plate_number)
    if not normalized:
        raise HTTPException(status_code=400, detail="Biển số xe không hợp lệ.")
    duplicate = db.query(Vehicle).filter(Vehicle.plate_normalized == normalized, Vehicle.id != vehicle.id).first()
    if duplicate:
        raise HTTPException(status_code=409, detail="Biển số xe đã được đăng ký.")
    vehicle.plate_number = vehicle_in.plate_number.strip().upper()
    vehicle.plate_normalized = normalized
    vehicle.type = vehicle_in.type
    vehicle.brand_model = vehicle_in.brand_model
    vehicle.color = vehicle_in.color
    db.commit()
    db.refresh(vehicle)
    return vehicle


@router.delete("/vehicles/{vehicle_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_vehicle(
    vehicle_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("CUSTOMER", "ADMIN")),
):
    vehicle = db.query(Vehicle).filter(Vehicle.id == vehicle_id).first()
    if not vehicle:
        raise HTTPException(status_code=404, detail="Không tìm thấy phương tiện.")
    if vehicle.user_id != current_user.id and "ADMIN" not in {r.code for r in current_user.roles}:
        raise HTTPException(status_code=403, detail="Bạn không có quyền xóa phương tiện này.")
    if vehicle.reservations or vehicle.sessions:
        raise HTTPException(status_code=409, detail="Không thể xóa phương tiện đã có đặt chỗ hoặc lịch sử gửi xe.")
    db.delete(vehicle)
    db.commit()
