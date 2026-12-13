import uuid
from typing import List, Optional

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.models import User
from app.schemas.reservation import ReservationCreate, ReservationOut, ReservationCancel
from app.api.v1.endpoints.auth import require_roles
from app.services import reservation_service

router = APIRouter()


@router.post("/reservations", response_model=ReservationOut, status_code=status.HTTP_201_CREATED)
def create_reservation(
    body: ReservationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("CUSTOMER")),
):
    """
    Đặt chỗ trước: Khách hàng chọn ô đỗ, xe và khung giờ muốn đặt.
    Hệ thống kiểm tra xung đột thời gian và tạo đặt chỗ mới.
    """
    return reservation_service.create_reservation(
        db,
        user=current_user,
        slot_id=body.slot_id,
        vehicle_id=body.vehicle_id,
        start_at=body.start_at,
        end_at=body.end_at,
    )


@router.get("/reservations", response_model=List[ReservationOut])
def get_my_reservations(
    status_filter: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("CUSTOMER")),
):
    """
    Lấy danh sách đặt chỗ của người dùng hiện tại.
    Có thể lọc theo status: CONFIRMED, CANCELLED, EXPIRED, CHECKED_IN
    """
    return reservation_service.list_my_reservations(
        db, current_user=current_user, status_filter=status_filter
    )


@router.get("/reservations/{reservation_id}", response_model=ReservationOut)
def get_reservation_detail(
    reservation_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("CUSTOMER")),
):
    """Lấy chi tiết một đặt chỗ theo ID."""
    return reservation_service.get_reservation_detail(
        db, current_user=current_user, reservation_id=reservation_id
    )


@router.delete("/reservations/{reservation_id}", response_model=ReservationOut)
def cancel_reservation(
    reservation_id: uuid.UUID,
    body: ReservationCancel = ReservationCancel(),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("CUSTOMER")),
):
    """
    Hủy đặt chỗ. Chỉ hủy được khi trạng thái là CONFIRMED.
    """
    return reservation_service.cancel_reservation(
        db,
        user=current_user,
        reservation_id=reservation_id,
        reason=body.reason,
    )
