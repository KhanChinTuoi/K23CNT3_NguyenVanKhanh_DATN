from typing import Optional, List
from datetime import datetime
import uuid
from pydantic import BaseModel


class ParkingSlotOut(BaseModel):
    id: uuid.UUID
    zone_id: uuid.UUID
    code: str
    vehicle_type: str
    status: str
    created_at: datetime

    class Config:
        from_attributes = True


class ParkingZoneOut(BaseModel):
    id: uuid.UUID
    floor_id: uuid.UUID
    name: str
    description: Optional[str] = None
    slots: List[ParkingSlotOut] = []

    class Config:
        from_attributes = True


class ParkingFloorOut(BaseModel):
    id: uuid.UUID
    parking_lot_id: uuid.UUID
    name: str
    floor_number: int
    status: str
    zones: List[ParkingZoneOut] = []

    class Config:
        from_attributes = True


class ParkingLotOut(BaseModel):
    id: uuid.UUID
    name: str
    address: str
    description: Optional[str] = None
    total_capacity: int
    status: str
    available_slots: Optional[int] = 0

    class Config:
        from_attributes = True
