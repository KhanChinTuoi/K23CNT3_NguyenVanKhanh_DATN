from typing import List, Optional
import uuid
from datetime import datetime
from decimal import Decimal

from fastapi import APIRouter, Depends, status
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.models import User
from app.api.v1.endpoints.auth import require_roles
from app.services import pricing_rule_service

router = APIRouter()

VALID_VEHICLE_TYPES = {"MOTORBIKE", "CAR_4_SEAT", "CAR_7_SEAT"}
VALID_CALC_TYPES = {"HOURLY", "BLOCK", "DAILY"}


class PricingRuleCreate(BaseModel):
    parking_lot_id: uuid.UUID
    name: str = Field(min_length=1, max_length=150)
    vehicle_type: str
    calculation_type: str = "HOURLY"
    rate: Decimal = Field(ge=0)
    block_minutes: int = Field(default=60, ge=1)
    grace_period_minutes: int = Field(default=15, ge=0)
    min_fee: Decimal = Field(default=Decimal("0.00"), ge=0)
    max_fee_per_day: Optional[Decimal] = Field(default=None, ge=0)
    effective_from: Optional[datetime] = None
    effective_to: Optional[datetime] = None
    is_active: bool = True

    @field_validator("vehicle_type")
    @classmethod
    def validate_vehicle_type(cls, value: str) -> str:
        value = value.strip().upper()
        if value not in VALID_VEHICLE_TYPES:
            raise ValueError("Loại xe không hợp lệ (MOTORBIKE, CAR_4_SEAT, CAR_7_SEAT).")
        return value

    @field_validator("calculation_type")
    @classmethod
    def validate_calc_type(cls, value: str) -> str:
        value = value.strip().upper()
        if value not in VALID_CALC_TYPES:
            raise ValueError("Kiểu tính phí không hợp lệ (HOURLY, BLOCK, DAILY).")
        return value

    @model_validator(mode="after")
    def validate_fee_consistency(self) -> "PricingRuleCreate":
        pricing_rule_service.validate_pricing_bounds(
            self.calculation_type, self.rate, self.min_fee, self.max_fee_per_day
        )
        return self


class PricingRuleUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=150)
    vehicle_type: Optional[str] = None
    calculation_type: Optional[str] = None
    rate: Optional[Decimal] = Field(default=None, ge=0)
    block_minutes: Optional[int] = Field(default=None, ge=1)
    grace_period_minutes: Optional[int] = Field(default=None, ge=0)
    min_fee: Optional[Decimal] = Field(default=None, ge=0)
    max_fee_per_day: Optional[Decimal] = Field(default=None, ge=0)
    effective_from: Optional[datetime] = None
    effective_to: Optional[datetime] = None
    is_active: Optional[bool] = None

    @field_validator("vehicle_type")
    @classmethod
    def validate_vehicle_type(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return value
        value = value.strip().upper()
        if value not in VALID_VEHICLE_TYPES:
            raise ValueError("Loại xe không hợp lệ (MOTORBIKE, CAR_4_SEAT, CAR_7_SEAT).")
        return value

    @field_validator("calculation_type")
    @classmethod
    def validate_calc_type(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return value
        value = value.strip().upper()
        if value not in VALID_CALC_TYPES:
            raise ValueError("Kiểu tính phí không hợp lệ (HOURLY, BLOCK, DAILY).")
        return value


class PricingRuleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    parking_lot_id: uuid.UUID
    name: str
    vehicle_type: str
    calculation_type: str
    rate: Decimal
    block_minutes: int
    grace_period_minutes: int
    min_fee: Decimal
    max_fee_per_day: Optional[Decimal] = None
    effective_from: datetime
    effective_to: Optional[datetime] = None
    is_active: bool


@router.get("/pricing-rules", response_model=List[PricingRuleOut])
def list_pricing_rules(
    parking_lot_id: Optional[uuid.UUID] = None,
    active_only: bool = False,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles("ADMIN")),
):
    """Lấy danh sách biểu giá (lọc theo bãi xe nếu cần)."""
    return pricing_rule_service.list_pricing_rules(
        db, parking_lot_id=parking_lot_id, active_only=active_only
    )


@router.post("/pricing-rules", response_model=PricingRuleOut, status_code=status.HTTP_201_CREATED)
def create_pricing_rule(
    body: PricingRuleCreate,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles("ADMIN")),
):
    return pricing_rule_service.create_pricing_rule(
        db,
        parking_lot_id=body.parking_lot_id,
        name=body.name,
        vehicle_type=body.vehicle_type,
        calculation_type=body.calculation_type,
        rate=body.rate,
        block_minutes=body.block_minutes,
        grace_period_minutes=body.grace_period_minutes,
        min_fee=body.min_fee,
        max_fee_per_day=body.max_fee_per_day,
        effective_from=body.effective_from,
        effective_to=body.effective_to,
        is_active=body.is_active,
    )


@router.patch("/pricing-rules/{rule_id}", response_model=PricingRuleOut)
def update_pricing_rule(
    rule_id: uuid.UUID,
    body: PricingRuleUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles("ADMIN")),
):
    return pricing_rule_service.update_pricing_rule(
        db, rule_id=rule_id, changes=body.model_dump(exclude_unset=True)
    )


@router.delete("/pricing-rules/{rule_id}")
def delete_pricing_rule(
    rule_id: uuid.UUID,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles("ADMIN")),
):
    """Xóa biểu giá. Nếu đã từng dùng cho hóa đơn thì chỉ vô hiệu hóa để giữ lịch sử."""
    return pricing_rule_service.delete_pricing_rule(db, rule_id=rule_id)
