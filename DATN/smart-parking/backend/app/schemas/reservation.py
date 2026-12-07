from typing import Optional, List
from datetime import datetime
import uuid
from pydantic import BaseModel, ConfigDict, field_validator


class ReservationCreate(BaseModel):
    """Schema để tạo đặt chỗ mới."""
    slot_id: uuid.UUID
    vehicle_id: uuid.UUID
    start_at: datetime
    end_at: datetime

    @field_validator("start_at", "end_at")
    @classmethod
    def require_timezone(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("Thời gian phải bao gồm múi giờ.")
        return value

    @field_validator("end_at")
    @classmethod
    def end_must_be_after_start(cls, v, info):
        if "start_at" in info.data and v <= info.data["start_at"]:
            raise ValueError("Thời gian kết thúc phải sau thời gian bắt đầu")
        return v


class ReservationOut(BaseModel):
    """Schema trả về thông tin đặt chỗ."""
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    reservation_code: str
    user_id: uuid.UUID
    vehicle_id: uuid.UUID
    slot_id: uuid.UUID
    start_at: datetime
    end_at: datetime
    check_in_deadline: Optional[datetime] = None
    status: str
    cancellation_reason: Optional[str] = None
    created_at: datetime


class ReservationCancel(BaseModel):
    """Schema để hủy đặt chỗ."""
    reason: Optional[str] = None
