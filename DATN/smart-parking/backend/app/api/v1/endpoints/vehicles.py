from typing import List, Optional
import uuid
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.models.models import User
from app.schemas.vehicle import VehicleCreate, VehicleOut
from app.api.v1.endpoints.auth import get_current_user, require_roles
from app.services import vehicle_service

router = APIRouter()


@router.get("/vehicles", response_model=List[VehicleOut])
def get_vehicles(
    user_id: Optional[uuid.UUID] = Query(None, description="Lọc theo mã người dùng"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Tra cứu danh sách phương tiện đã đăng ký trong hệ thống.
    """
    return vehicle_service.list_vehicles(db, current_user=current_user, user_id=user_id)


@router.post("/vehicles", response_model=VehicleOut, status_code=status.HTTP_201_CREATED)
def create_vehicle(
    vehicle_in: VehicleCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("CUSTOMER", "ADMIN")),
):
    """
    Đăng ký phương tiện mới cho khách hàng (Chuẩn hóa biển số chống trùng lặp).
    """
    return vehicle_service.create_vehicle(
        db,
        current_user=current_user,
        plate_number=vehicle_in.plate_number,
        type=vehicle_in.type,
        brand_model=vehicle_in.brand_model,
        color=vehicle_in.color,
    )


@router.patch("/vehicles/{vehicle_id}", response_model=VehicleOut)
def update_vehicle(
    vehicle_id: uuid.UUID,
    vehicle_in: VehicleCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("CUSTOMER", "ADMIN")),
):
    return vehicle_service.update_vehicle(
        db,
        current_user=current_user,
        vehicle_id=vehicle_id,
        plate_number=vehicle_in.plate_number,
        type=vehicle_in.type,
        brand_model=vehicle_in.brand_model,
        color=vehicle_in.color,
    )


@router.delete("/vehicles/{vehicle_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_vehicle(
    vehicle_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("CUSTOMER", "ADMIN")),
):
    vehicle_service.delete_vehicle(db, current_user=current_user, vehicle_id=vehicle_id)
