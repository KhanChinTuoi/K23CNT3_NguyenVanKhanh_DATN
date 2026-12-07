from typing import Optional
from pydantic import BaseModel, ConfigDict, Field


class SystemSettingsOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    max_reservation_lead_hours: int
    check_in_grace_period_minutes: int
    exit_grace_period_minutes: int
    company_name: str
    hotline: str
    address: str
    tax_code: Optional[str] = None


class SystemSettingsUpdate(BaseModel):
    max_reservation_lead_hours: Optional[int] = Field(default=None, ge=1, le=72)
    check_in_grace_period_minutes: Optional[int] = Field(default=None, ge=0, le=120)
    exit_grace_period_minutes: Optional[int] = Field(default=None, ge=0, le=60)
    company_name: Optional[str] = Field(default=None, min_length=1, max_length=200)
    hotline: Optional[str] = Field(default=None, min_length=1, max_length=50)
    address: Optional[str] = None
    tax_code: Optional[str] = None
