from typing import List, Optional
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.db.database import get_db
from app.models.models import ParkingLot, ParkingFloor, ParkingZone, ParkingSlot
from app.schemas.parking import ParkingLotOut, ParkingSlotOut, ParkingFloorOut, ParkingZoneOut
from app.api.v1.endpoints.auth import require_roles
from app.models.models import User
from app.api.v1.endpoints.reservations import expire_stale_reservations

router = APIRouter()


class LotCreate(BaseModel):
    name: str = Field(min_length=1, max_length=150)
    address: str = Field(min_length=1)
    description: Optional[str] = None


class FloorCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    floor_number: int


class ZoneCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    description: Optional[str] = None


class SlotCreate(BaseModel):
    code: str = Field(min_length=1, max_length=50)
    vehicle_type: str = Field(min_length=1, max_length=50)


class SlotStatusUpdate(BaseModel):
    status: str


class LotUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=150)
    address: Optional[str] = Field(default=None, min_length=1)
    description: Optional[str] = None
    status: Optional[str] = None


@router.post("/parking-lots", status_code=status.HTTP_201_CREATED)
def create_parking_lot(body: LotCreate, db: Session = Depends(get_db), _admin: User = Depends(require_roles("ADMIN"))):
    lot = ParkingLot(name=body.name.strip(), address=body.address.strip(), description=body.description)
    db.add(lot)
    db.commit()
    db.refresh(lot)
    return lot


@router.patch("/parking-lots/{lot_id}", response_model=ParkingLotOut)
def update_parking_lot(
    lot_id: uuid.UUID,
    body: LotUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles("ADMIN")),
):
    """Cập nhật thông tin bãi xe và/hoặc đổi trạng thái hoạt động (ACTIVE / INACTIVE)."""
    lot = db.query(ParkingLot).filter(ParkingLot.id == lot_id).with_for_update().first()
    if not lot:
        raise HTTPException(status_code=404, detail="Không tìm thấy bãi xe.")
    if body.name is not None:
        lot.name = body.name.strip()
    if body.address is not None:
        lot.address = body.address.strip()
    if body.description is not None:
        lot.description = body.description
    if body.status is not None:
        new_status = body.status.strip().upper()
        if new_status not in {"ACTIVE", "INACTIVE"}:
            raise HTTPException(status_code=400, detail="Trạng thái bãi xe chỉ có thể là ACTIVE hoặc INACTIVE.")
        lot.status = new_status
    db.commit()
    db.refresh(lot)
    return lot


@router.post("/parking-lots/{lot_id}/floors", status_code=status.HTTP_201_CREATED)
def create_floor(lot_id: uuid.UUID, body: FloorCreate, db: Session = Depends(get_db), _admin: User = Depends(require_roles("ADMIN"))):
    if not db.query(ParkingLot).filter(ParkingLot.id == lot_id).first():
        raise HTTPException(status_code=404, detail="Không tìm thấy bãi xe.")
    floor = ParkingFloor(parking_lot_id=lot_id, name=body.name.strip(), floor_number=body.floor_number)
    db.add(floor)
    db.commit()
    db.refresh(floor)
    return floor


@router.post("/floors/{floor_id}/zones", status_code=status.HTTP_201_CREATED)
def create_zone(floor_id: uuid.UUID, body: ZoneCreate, db: Session = Depends(get_db), _admin: User = Depends(require_roles("ADMIN"))):
    if not db.query(ParkingFloor).filter(ParkingFloor.id == floor_id).first():
        raise HTTPException(status_code=404, detail="Không tìm thấy tầng.")
    zone = ParkingZone(floor_id=floor_id, name=body.name.strip(), description=body.description)
    db.add(zone)
    db.commit()
    db.refresh(zone)
    return zone


@router.post("/zones/{zone_id}/slots", response_model=ParkingSlotOut, status_code=status.HTTP_201_CREATED)
def create_slot(zone_id: uuid.UUID, body: SlotCreate, db: Session = Depends(get_db), _admin: User = Depends(require_roles("ADMIN"))):
    if not db.query(ParkingZone).filter(ParkingZone.id == zone_id).first():
        raise HTTPException(status_code=404, detail="Không tìm thấy khu vực.")
    slot = ParkingSlot(zone_id=zone_id, code=body.code.strip().upper(), vehicle_type=body.vehicle_type.upper(), status="AVAILABLE")
    db.add(slot)
    db.flush()
    lot_id = db.query(ParkingFloor.parking_lot_id).join(ParkingZone, ParkingZone.floor_id == ParkingFloor.id).filter(ParkingZone.id == zone_id).scalar()
    db.query(ParkingLot).filter(ParkingLot.id == lot_id).update({ParkingLot.total_capacity: ParkingLot.total_capacity + 1})
    db.commit()
    db.refresh(slot)
    return slot


@router.patch("/slots/{slot_id}/status", response_model=ParkingSlotOut)
def update_slot_status(slot_id: uuid.UUID, body: SlotStatusUpdate, db: Session = Depends(get_db), _admin: User = Depends(require_roles("ADMIN"))):
    new_status = body.status.strip().upper()
    if new_status not in {"AVAILABLE", "MAINTENANCE"}:
        raise HTTPException(status_code=400, detail="Chỉ có thể chuyển ô sang AVAILABLE hoặc MAINTENANCE qua thao tác này.")
    slot = db.query(ParkingSlot).filter(ParkingSlot.id == slot_id).with_for_update().first()
    if not slot:
        raise HTTPException(status_code=404, detail="Không tìm thấy ô đỗ.")
    if slot.status in {"OCCUPIED", "RESERVED"} and new_status != slot.status:
        raise HTTPException(status_code=409, detail="Không thể đổi trạng thái ô đang có phiên gửi xe hoặc đặt chỗ.")
    slot.status = new_status
    db.commit()
    db.refresh(slot)
    return slot


@router.get("/parking-lots", response_model=List[ParkingLotOut])
def get_parking_lots(db: Session = Depends(get_db)):
    """
    Lấy danh sách các bãi đỗ xe trong hệ thống và số ô còn trống.
    """
    lots = db.query(ParkingLot).filter(ParkingLot.status == "ACTIVE").all()
    results = []
    for lot in lots:
        # Đếm số ô AVAILABLE
        avail_count = (
            db.query(func.count(ParkingSlot.id))
            .join(ParkingZone, ParkingSlot.zone_id == ParkingZone.id)
            .join(ParkingFloor, ParkingZone.floor_id == ParkingFloor.id)
            .filter(ParkingFloor.parking_lot_id == lot.id)
            .filter(ParkingSlot.status == "AVAILABLE")
            .scalar()
        )
        lot_data = ParkingLotOut.model_validate(lot)
        lot_data.available_slots = avail_count or 0
        results.append(lot_data)
    return results


@router.get("/parking-lots/{lot_id}/slots", response_model=List[ParkingSlotOut])
def get_slots_by_lot(
    lot_id: uuid.UUID,
    vehicle_type: Optional[str] = Query(None, description="Lọc theo loại xe: MOTORBIKE, CAR_4_SEAT..."),
    slot_status: Optional[str] = Query(None, description="Lọc theo trạng thái: AVAILABLE, OCCUPIED..."),
    floor_number: Optional[int] = Query(None, description="Lọc theo tầng: -1, -2..."),
    db: Session = Depends(get_db),
):
    """
    Lấy sơ đồ và danh sách các ô đỗ xe thời gian thực của bãi xe.
    """
    # Dọn các đặt chỗ quá hạn để ô đỗ RESERVED hết hiệu lực được mở lại AVAILABLE.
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


@router.get("/parking-lots/{lot_id}/floors", response_model=List[ParkingFloorOut])
def get_floors_by_lot(lot_id: uuid.UUID, db: Session = Depends(get_db)):
    """Lấy danh sách tầng của một bãi xe."""
    if not db.query(ParkingLot).filter(ParkingLot.id == lot_id).first():
        raise HTTPException(status_code=404, detail="Không tìm thấy bãi xe.")
    return (
        db.query(ParkingFloor)
        .filter(ParkingFloor.parking_lot_id == lot_id)
        .order_by(ParkingFloor.floor_number)
        .all()
    )


@router.get("/floors/{floor_id}/zones", response_model=List[ParkingZoneOut])
def get_zones_by_floor(floor_id: uuid.UUID, db: Session = Depends(get_db)):
    """Lấy danh sách khu vực (zone) của một tầng."""
    if not db.query(ParkingFloor).filter(ParkingFloor.id == floor_id).first():
        raise HTTPException(status_code=404, detail="Không tìm thấy tầng.")
    return (
        db.query(ParkingZone)
        .filter(ParkingZone.floor_id == floor_id)
        .order_by(ParkingZone.name)
        .all()
    )
