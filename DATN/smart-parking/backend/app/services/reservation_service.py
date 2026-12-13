"""Nghiệp vụ đặt chỗ trước (Reservations)."""
import secrets
import uuid
from datetime import datetime, timedelta, timezone
from typing import List, Optional

from sqlalchemy import and_, or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.models import (
    ParkingSession,
    ParkingSlot,
    Reservation,
    User,
    Vehicle,
)
from app.services.exceptions import ServiceError
from app.services.system_settings_service import get_or_create_settings


def check_slot_conflict(
    db: Session,
    slot_id: uuid.UUID,
    start_at: datetime,
    end_at: datetime,
    exclude_reservation_id: Optional[uuid.UUID] = None,
) -> bool:
    """
    Kiểm tra xem ô đỗ có bị đặt trùng thời gian không.
    Trả về True nếu có xung đột, False nếu không.
    """
    query = db.query(Reservation).filter(
        Reservation.slot_id == slot_id,
        Reservation.status == "CONFIRMED",
        # Kiểm tra overlap: (start1 < end2) AND (end1 > start2)
        Reservation.start_at < end_at,
        Reservation.end_at > start_at,
    )
    if exclude_reservation_id:
        query = query.filter(Reservation.id != exclude_reservation_id)
    return db.query(query.exists()).scalar()


def expire_stale_reservations(db: Session) -> None:
    """
    Chuyển các đặt chỗ CONFIRMED đã quá hạn check-in (hoặc đã qua giờ kết thúc)
    sang EXPIRED, đồng thời mở lại ô đỗ về AVAILABLE nếu không còn đặt chỗ hiệu lực khác.
    Được gọi trước các thao tác đọc/ghi để trạng thái đặt chỗ luôn phản ánh đúng.
    """
    now = datetime.now(timezone.utc)
    stale = db.query(Reservation).filter(
        Reservation.status == "CONFIRMED",
        or_(
            and_(Reservation.check_in_deadline.isnot(None), Reservation.check_in_deadline < now),
            Reservation.end_at < now,
        ),
    ).all()
    if not stale:
        return

    for res in stale:
        res.status = "EXPIRED"
        slot = db.query(ParkingSlot).filter(ParkingSlot.id == res.slot_id).first()
        if slot and slot.status == "RESERVED":
            still_active = db.query(Reservation).filter(
                Reservation.slot_id == slot.id,
                Reservation.status == "CONFIRMED",
                Reservation.id != res.id,
            ).count()
            if still_active == 0:
                slot.status = "AVAILABLE"

    db.commit()


def create_reservation(
    db: Session,
    *,
    user: User,
    slot_id: uuid.UUID,
    vehicle_id: uuid.UUID,
    start_at: datetime,
    end_at: datetime,
) -> Reservation:
    """
    Đặt chỗ trước: kiểm tra ô đỗ, phương tiện, khung giờ và xung đột thời gian
    rồi tạo đặt chỗ mới. Mọi ràng buộc được thực thi ở tầng nghiệp vụ này.
    """
    # Dọn các đặt chỗ đã hết hạn trước khi kiểm tra xung đột/khả dụng.
    expire_stale_reservations(db)

    # 1. Kiểm tra ô đỗ tồn tại và khả dụng
    slot = db.query(ParkingSlot).filter(ParkingSlot.id == slot_id).with_for_update().first()
    if not slot:
        raise ServiceError(404, "Không tìm thấy ô đỗ xe")
    if slot.status == "MAINTENANCE":
        raise ServiceError(400, "Ô đỗ xe đang bảo trì, không thể đặt")
    if db.query(ParkingSession).filter(
        ParkingSession.slot_id == slot.id,
        ParkingSession.status.in_(["OPEN", "AWAITING_PAYMENT"]),
    ).first():
        raise ServiceError(409, "Ô đỗ hiện đang được một phương tiện sử dụng.")

    # 2. Kiểm tra xe thuộc về user hiện tại
    vehicle = db.query(Vehicle).filter(
        Vehicle.id == vehicle_id,
        Vehicle.user_id == user.id,
    ).first()
    if not vehicle:
        raise ServiceError(404, "Không tìm thấy phương tiện hoặc xe không thuộc về bạn")

    # 3. Kiểm tra loại xe phù hợp với ô đỗ
    if vehicle.type != slot.vehicle_type:
        raise ServiceError(
            400,
            f"Loại xe '{vehicle.type}' không phù hợp với ô đỗ loại '{slot.vehicle_type}'",
        )

    # 4. Mỗi xe chỉ được có 1 lượt đặt chỗ / phiên gửi hoạt động tại một thời điểm
    if db.query(Reservation).filter(
        Reservation.vehicle_id == vehicle_id,
        Reservation.status == "CONFIRMED",
    ).first():
        raise ServiceError(
            409,
            "Phương tiện này đã có một lượt đặt chỗ đang hoạt động. Vui lòng hủy lượt đặt chỗ hiện tại trước khi đặt ô khác.",
        )
    if db.query(ParkingSession).filter(
        ParkingSession.vehicle_id == vehicle_id,
        ParkingSession.status.in_(["OPEN", "AWAITING_PAYMENT"]),
    ).first():
        raise ServiceError(
            409,
            "Phương tiện đang có phiên gửi xe chưa kết thúc. Vui lòng hoàn tất ra cổng trước khi đặt chỗ mới.",
        )

    # 5. Kiểm tra thời gian đặt hợp lệ (phải trong tương lai)
    now = datetime.now(timezone.utc)
    if start_at <= now:
        raise ServiceError(400, "Thời gian bắt đầu phải ở trong tương lai")

    # 5b. Giới hạn đặt trước tối đa theo cấu hình hệ thống
    sys_settings = get_or_create_settings(db)
    max_lead = timedelta(hours=sys_settings.max_reservation_lead_hours)
    if start_at > now + max_lead:
        raise ServiceError(
            400,
            f"Chỉ được đặt chỗ trước tối đa {sys_settings.max_reservation_lead_hours} giờ kể từ hiện tại",
        )

    # 6. Kiểm tra xung đột đặt chỗ trùng thời gian
    if check_slot_conflict(db, slot.id, start_at, end_at):
        raise ServiceError(
            409,
            "Ô đỗ xe đã được đặt trong khoảng thời gian này. Vui lòng chọn thời gian hoặc ô đỗ khác.",
        )

    # 7. Tạo mã đặt chỗ duy nhất (RSV + 8 ký tự hex)
    reservation_code = "RSV" + secrets.token_hex(4).upper()

    # 8. Deadline check-in = start_at + ân hạn check-in (theo cấu hình hệ thống)
    check_in_deadline = start_at + timedelta(minutes=sys_settings.check_in_grace_period_minutes)

    # 9. Tạo bản ghi đặt chỗ
    reservation = Reservation(
        reservation_code=reservation_code,
        user_id=user.id,
        vehicle_id=vehicle_id,
        slot_id=slot.id,
        start_at=start_at,
        end_at=end_at,
        check_in_deadline=check_in_deadline,
        status="CONFIRMED",
    )
    db.add(reservation)

    # 10. Cập nhật trạng thái ô đỗ thành RESERVED
    slot.status = "RESERVED"

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ServiceError(409, "Ô đỗ vừa được đặt trong khoảng thời gian này. Vui lòng chọn khung giờ khác.")
    db.refresh(reservation)
    return reservation


def cancel_reservation(
    db: Session,
    *,
    user: User,
    reservation_id: uuid.UUID,
    reason: Optional[str] = None,
) -> Reservation:
    """Hủy đặt chỗ. Chỉ hủy được khi trạng thái là CONFIRMED."""
    expire_stale_reservations(db)
    reservation = db.query(Reservation).filter(
        Reservation.id == reservation_id,
        Reservation.user_id == user.id,
    ).first()
    if not reservation:
        raise ServiceError(404, "Không tìm thấy đặt chỗ")

    if reservation.status != "CONFIRMED":
        raise ServiceError(400, f"Không thể hủy đặt chỗ ở trạng thái '{reservation.status}'")

    reservation.status = "CANCELLED"
    reservation.cancellation_reason = reason or "Khách hàng hủy"

    slot = db.query(ParkingSlot).filter(ParkingSlot.id == reservation.slot_id).first()
    if slot and slot.status == "RESERVED":
        other_active = db.query(Reservation).filter(
            Reservation.slot_id == slot.id,
            Reservation.status == "CONFIRMED",
            Reservation.id != reservation_id,
        ).count()
        if other_active == 0:
            slot.status = "AVAILABLE"

    db.commit()
    db.refresh(reservation)
    return reservation


def list_my_reservations(
    db: Session,
    *,
    current_user: User,
    status_filter: Optional[str] = None,
) -> List[Reservation]:
    """Danh sách đặt chỗ của người dùng hiện tại (lọc theo status nếu có)."""
    expire_stale_reservations(db)
    query = db.query(Reservation).filter(Reservation.user_id == current_user.id)
    if status_filter:
        query = query.filter(Reservation.status == status_filter.upper())
    return query.order_by(Reservation.created_at.desc()).all()


def get_reservation_detail(
    db: Session,
    *,
    current_user: User,
    reservation_id: uuid.UUID,
) -> Reservation:
    """Lấy chi tiết một đặt chỗ thuộc về người dùng hiện tại."""
    expire_stale_reservations(db)
    reservation = db.query(Reservation).filter(
        Reservation.id == reservation_id,
        Reservation.user_id == current_user.id,
    ).first()
    if not reservation:
        raise ServiceError(404, "Không tìm thấy đặt chỗ")
    return reservation
