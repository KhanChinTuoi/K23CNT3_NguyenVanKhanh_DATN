"""Nghiệp vụ hạ tầng bãi đỗ xe (Parking infra: lot / floor / zone / slot)."""
import uuid
from typing import List, Optional, Tuple

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.models import ParkingFloor, ParkingLot, ParkingSlot, ParkingZone
from app.services.exceptions import ServiceError
from app.services.reservation_service import expire_stale_reservations


def create_parking_lot(
    db: Session,
    *,
    name: str,
    address: str,
    description: Optional[str] = None,
) -> ParkingLot:
    lot = ParkingLot(name=name.strip(), address=address.strip(), description=description)
    db.add(lot)
    db.commit()
    db.refresh(lot)
    return lot


def update_parking_lot(
    db: Session,
    *,
    lot_id: uuid.UUID,
    name: Optional[str] = None,
    address: Optional[str] = None,
    description: Optional[str] = None,
    status: Optional[str] = None,
) -> ParkingLot:
    """Cập nhật thông tin bãi xe và/hoặc đổi trạng thái hoạt động (ACTIVE / INACTIVE)."""
    lot = db.query(ParkingLot).filter(ParkingLot.id == lot_id).with_for_update().first()
    if not lot:
        raise ServiceError(404, "Không tìm thấy bãi xe.")
    if name is not None:
        lot.name = name.strip()
    if address is not None:
        lot.address = address.strip()
    if description is not None:
        lot.description = description
    if status is not None:
        new_status = status.strip().upper()
        if new_status not in {"ACTIVE", "INACTIVE"}:
            raise ServiceError(400, "Trạng thái bãi xe chỉ có thể là ACTIVE hoặc INACTIVE.")
        lot.status = new_status
    db.commit()
    db.refresh(lot)
    return lot


def create_floor(db: Session, *, lot_id: uuid.UUID, name: str, floor_number: int) -> ParkingFloor:
    if not db.query(ParkingLot).filter(ParkingLot.id == lot_id).first():
        raise ServiceError(404, "Không tìm thấy bãi xe.")
    floor = ParkingFloor(parking_lot_id=lot_id, name=name.strip(), floor_number=floor_number)
    db.add(floor)
    db.commit()
    db.refresh(floor)
    return floor


def create_zone(db: Session, *, floor_id: uuid.UUID, name: str, description: Optional[str] = None) -> ParkingZone:
    if not db.query(ParkingFloor).filter(ParkingFloor.id == floor_id).first():
        raise ServiceError(404, "Không tìm thấy tầng.")
    zone = ParkingZone(floor_id=floor_id, name=name.strip(), description=description)
    db.add(zone)
    db.commit()
    db.refresh(zone)
    return zone


def create_slot(db: Session, *, zone_id: uuid.UUID, code: str, vehicle_type: str) -> ParkingSlot:
    """Tạo ô đỗ mới và tự động tăng tổng sức chứa của bãi xe tương ứng."""
    if not db.query(ParkingZone).filter(ParkingZone.id == zone_id).first():
        raise ServiceError(404, "Không tìm thấy khu vực.")

    slot = ParkingSlot(
        zone_id=zone_id,
        code=code.strip().upper(),
        vehicle_type=vehicle_type.upper(),
        status="AVAILABLE",
    )
    db.add(slot)
    db.flush()

    lot_id = (
        db.query(ParkingFloor.parking_lot_id)
        .join(ParkingZone, ParkingZone.floor_id == ParkingFloor.id)
        .filter(ParkingZone.id == zone_id)
        .scalar()
    )
    db.query(ParkingLot).filter(ParkingLot.id == lot_id).update(
        {ParkingLot.total_capacity: ParkingLot.total_capacity + 1}
    )
    db.commit()
    db.refresh(slot)
    return slot


def update_slot_status(db: Session, *, slot_id: uuid.UUID, new_status: str) -> ParkingSlot:
    """Đổi trạng thái ô đỗ (chỉ AVAILABLE / MAINTENANCE), chặn đổi khi ô đang có xe hoặc đặt chỗ."""
    normalized = new_status.strip().upper()
    if normalized not in {"AVAILABLE", "MAINTENANCE"}:
        raise ServiceError(400, "Chỉ có thể chuyển ô sang AVAILABLE hoặc MAINTENANCE qua thao tác này.")
    slot = db.query(ParkingSlot).filter(ParkingSlot.id == slot_id).with_for_update().first()
    if not slot:
        raise ServiceError(404, "Không tìm thấy ô đỗ.")
    if slot.status in {"OCCUPIED", "RESERVED"} and normalized != slot.status:
        raise ServiceError(409, "Không thể đổi trạng thái ô đang có phiên gửi xe hoặc đặt chỗ.")
    slot.status = normalized
    db.commit()
    db.refresh(slot)
    return slot


def list_active_lots(db: Session) -> List[Tuple[ParkingLot, int]]:
    """Danh sách bãi xe đang ACTIVE kèm số ô còn trống (AVAILABLE)."""
    lots = db.query(ParkingLot).filter(ParkingLot.status == "ACTIVE").all()
    results: List[Tuple[ParkingLot, int]] = []
    for lot in lots:
        avail_count = (
            db.query(func.count(ParkingSlot.id))
            .join(ParkingZone, ParkingSlot.zone_id == ParkingZone.id)
            .join(ParkingFloor, ParkingZone.floor_id == ParkingFloor.id)
            .filter(ParkingFloor.parking_lot_id == lot.id)
            .filter(ParkingSlot.status == "AVAILABLE")
            .scalar()
        )
        results.append((lot, avail_count or 0))
    return results


def list_slots_by_lot(
    db: Session,
    *,
    lot_id: uuid.UUID,
    vehicle_type: Optional[str] = None,
    slot_status: Optional[str] = None,
    floor_number: Optional[int] = None,
) -> List[ParkingSlot]:
    """Sơ đồ ô đỗ thời gian thực của một bãi xe (dọn đặt chỗ hết hạn trước khi trả)."""
    expire_stale_reservations(db)
    query = (
        db.query(ParkingSlot)
        .join(ParkingZone, ParkingSlot.zone_id == ParkingZone.id)
        .join(ParkingFloor, ParkingZone.floor_id == ParkingFloor.id)
        .filter(ParkingFloor.parking_lot_id == lot_id)
    )
    if vehicle_type:
        query = query.filter(ParkingSlot.vehicle_type == vehicle_type)
    if slot_status:
        query = query.filter(ParkingSlot.status == slot_status)
    if floor_number is not None:
        query = query.filter(ParkingFloor.floor_number == floor_number)
    return query.order_by(ParkingSlot.code).all()


def list_floors_by_lot(db: Session, *, lot_id: uuid.UUID) -> List[ParkingFloor]:
    if not db.query(ParkingLot).filter(ParkingLot.id == lot_id).first():
        raise ServiceError(404, "Không tìm thấy bãi xe.")
    return (
        db.query(ParkingFloor)
        .filter(ParkingFloor.parking_lot_id == lot_id)
        .order_by(ParkingFloor.floor_number)
        .all()
    )


def list_zones_by_floor(db: Session, *, floor_id: uuid.UUID) -> List[ParkingZone]:
    if not db.query(ParkingFloor).filter(ParkingFloor.id == floor_id).first():
        raise ServiceError(404, "Không tìm thấy tầng.")
    return (
        db.query(ParkingZone)
        .filter(ParkingZone.floor_id == floor_id)
        .order_by(ParkingZone.name)
        .all()
    )
