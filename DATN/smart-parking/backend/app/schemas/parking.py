from typing import Optional, List
from datetime import datetime
import uuid
from pydantic import BaseModel, ConfigDict


class ParkingSlotOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    zone_id: uuid.UUID
    code: str
    vehicle_type: str
    status: str
    created_at: datetime


class ParkingZoneOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    floor_id: uuid.UUID
    name: str
    description: Optional[str] = None
    slots: List[ParkingSlotOut] = []


class ParkingFloorOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    parking_lot_id: uuid.UUID
    name: str
    floor_number: int
    status: str
    zones: List[ParkingZoneOut] = []


class ParkingLotOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    address: str
    description: Optional[str] = None
    total_capacity: int
    status: str
    available_slots: Optional[int] = 0
