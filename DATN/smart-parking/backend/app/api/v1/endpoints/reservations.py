import uuid
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.models import Reservation, User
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
    reservation_service.expire_stale_reservations(db)
    query = db.query(Reservation).filter(Reservation.user_id == current_user.id)
    if status_filter:
        query = query.filter(Reservation.status == status_filter.upper())
    return query.order_by(Reservation.created_at.desc()).all()


@router.get("/reservations/{reservation_id}", response_model=ReservationOut)
def get_reservation_detail(
    reservation_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("CUSTOMER")),
):
    """Lấy chi tiết một đặt chỗ theo ID."""
    reservation_service.expire_stale_reservations(db)
    reservation = db.query(Reservation).filter(
        Reservation.id == reservation_id,
        Reservation.user_id == current_user.id,
    ).first()
    if not reservation:
        raise HTTPException(status_code=404, detail="Không tìm thấy đặt chỗ")
    return reservation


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
