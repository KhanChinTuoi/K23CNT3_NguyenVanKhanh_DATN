from typing import Optional
from datetime import datetime
import uuid
from pydantic import BaseModel, ConfigDict


class VehicleBase(BaseModel):
    plate_number: str
    type: str  # MOTORBIKE, CAR_4_SEAT, CAR_7_SEAT, ELECTRIC_CAR
    brand_model: Optional[str] = None
    color: Optional[str] = None


class VehicleCreate(VehicleBase):
    pass


class VehicleOut(VehicleBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    plate_normalized: str
    created_at: datetime
