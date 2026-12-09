from typing import List, Optional
import uuid
from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.models.models import User
from app.schemas.parking import ParkingLotOut, ParkingSlotOut, ParkingFloorOut, ParkingZoneOut
from app.api.v1.endpoints.auth import require_roles
from app.services import parking_service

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
    return parking_service.create_parking_lot(
        db, name=body.name, address=body.address, description=body.description
    )


@router.patch("/parking-lots/{lot_id}", response_model=ParkingLotOut)
def update_parking_lot(
    lot_id: uuid.UUID,
    body: LotUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles("ADMIN")),
):
    """Cập nhật thông tin bãi xe và/hoặc đổi trạng thái hoạt động (ACTIVE / INACTIVE)."""
    return parking_service.update_parking_lot(
        db,
        lot_id=lot_id,
        name=body.name,
        address=body.address,
        description=body.description,
        status=body.status,
    )


@router.post("/parking-lots/{lot_id}/floors", status_code=status.HTTP_201_CREATED)
def create_floor(lot_id: uuid.UUID, body: FloorCreate, db: Session = Depends(get_db), _admin: User = Depends(require_roles("ADMIN"))):
    return parking_service.create_floor(db, lot_id=lot_id, name=body.name, floor_number=body.floor_number)


@router.post("/floors/{floor_id}/zones", status_code=status.HTTP_201_CREATED)
def create_zone(floor_id: uuid.UUID, body: ZoneCreate, db: Session = Depends(get_db), _admin: User = Depends(require_roles("ADMIN"))):
    return parking_service.create_zone(db, floor_id=floor_id, name=body.name, description=body.description)


@router.post("/zones/{zone_id}/slots", response_model=ParkingSlotOut, status_code=status.HTTP_201_CREATED)
def create_slot(zone_id: uuid.UUID, body: SlotCreate, db: Session = Depends(get_db), _admin: User = Depends(require_roles("ADMIN"))):
    return parking_service.create_slot(db, zone_id=zone_id, code=body.code, vehicle_type=body.vehicle_type)


@router.patch("/slots/{slot_id}/status", response_model=ParkingSlotOut)
def update_slot_status(slot_id: uuid.UUID, body: SlotStatusUpdate, db: Session = Depends(get_db), _admin: User = Depends(require_roles("ADMIN"))):
    return parking_service.update_slot_status(db, slot_id=slot_id, new_status=body.status)


@router.get("/parking-lots", response_model=List[ParkingLotOut])
def get_parking_lots(db: Session = Depends(get_db)):
    """
    Lấy danh sách các bãi đỗ xe trong hệ thống và số ô còn trống.
    """
    results = []
    for lot, avail_count in parking_service.list_active_lots(db):
        lot_data = ParkingLotOut.model_validate(lot)
        lot_data.available_slots = avail_count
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
    return parking_service.list_slots_by_lot(
        db,
        lot_id=lot_id,
        vehicle_type=vehicle_type,
        slot_status=slot_status,
        floor_number=floor_number,
    )


@router.get("/parking-lots/{lot_id}/floors", response_model=List[ParkingFloorOut])
def get_floors_by_lot(lot_id: uuid.UUID, db: Session = Depends(get_db)):
    """Lấy danh sách tầng của một bãi xe."""
    return parking_service.list_floors_by_lot(db, lot_id=lot_id)


@router.get("/floors/{floor_id}/zones", response_model=List[ParkingZoneOut])
def get_zones_by_floor(floor_id: uuid.UUID, db: Session = Depends(get_db)):
    """Lấy danh sách khu vực (zone) của một tầng."""
    return parking_service.list_zones_by_floor(db, floor_id=floor_id)
