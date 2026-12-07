from typing import List, Optional
import uuid
from datetime import datetime, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.models import PricingRule, ParkingLot, Invoice, User
from app.api.v1.endpoints.auth import require_roles

router = APIRouter()

VALID_VEHICLE_TYPES = {"MOTORBIKE", "CAR_4_SEAT", "CAR_7_SEAT"}
VALID_CALC_TYPES = {"HOURLY", "BLOCK", "DAILY"}


def _validate_pricing_bounds(
    calculation_type: str,
    rate: Decimal,
    min_fee: Decimal,
    max_fee_per_day: Optional[Decimal],
) -> None:
    """Đảm bảo giá trần ngày không mâu thuẫn với phí tối thiểu và đơn giá cơ bản."""
    if max_fee_per_day is None:
        return
    if max_fee_per_day < min_fee:
        raise ValueError("Giá trần ngày (max_fee_per_day) không được nhỏ hơn phí tối thiểu (min_fee).")
    if calculation_type in {"HOURLY", "BLOCK"} and max_fee_per_day < rate:
        raise ValueError("Giá trần ngày (max_fee_per_day) không được nhỏ hơn đơn giá cơ bản (rate).")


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
        _validate_pricing_bounds(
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
    query = db.query(PricingRule)
    if parking_lot_id:
        query = query.filter(PricingRule.parking_lot_id == parking_lot_id)
    if active_only:
        query = query.filter(PricingRule.is_active.is_(True))
    return query.order_by(PricingRule.created_at.desc()).all()


@router.post("/pricing-rules", response_model=PricingRuleOut, status_code=status.HTTP_201_CREATED)
def create_pricing_rule(
    body: PricingRuleCreate,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles("ADMIN")),
):
    if not db.query(ParkingLot).filter(ParkingLot.id == body.parking_lot_id).first():
        raise HTTPException(status_code=404, detail="Không tìm thấy bãi xe.")
    rule = PricingRule(
        parking_lot_id=body.parking_lot_id,
        name=body.name.strip(),
        vehicle_type=body.vehicle_type,
        calculation_type=body.calculation_type,
        rate=body.rate,
        block_minutes=body.block_minutes,
        grace_period_minutes=body.grace_period_minutes,
        min_fee=body.min_fee,
        max_fee_per_day=body.max_fee_per_day,
        effective_from=body.effective_from or datetime.now(timezone.utc),
        effective_to=body.effective_to,
        is_active=body.is_active,
    )
    db.add(rule)
    db.commit()
    db.refresh(rule)
    return rule


@router.patch("/pricing-rules/{rule_id}", response_model=PricingRuleOut)
def update_pricing_rule(
    rule_id: uuid.UUID,
    body: PricingRuleUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles("ADMIN")),
):
    rule = db.query(PricingRule).filter(PricingRule.id == rule_id).with_for_update().first()
    if not rule:
        raise HTTPException(status_code=404, detail="Không tìm thấy biểu giá.")
    payload = body.model_dump(exclude_unset=True)
    if "name" in payload and payload["name"] is not None:
        payload["name"] = payload["name"].strip()
    for field, value in payload.items():
        setattr(rule, field, value)
    try:
        _validate_pricing_bounds(
            rule.calculation_type,
            Decimal(str(rule.rate)),
            Decimal(str(rule.min_fee)),
            Decimal(str(rule.max_fee_per_day)) if rule.max_fee_per_day is not None else None,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    db.commit()
    db.refresh(rule)
    return rule


@router.delete("/pricing-rules/{rule_id}")
def delete_pricing_rule(
    rule_id: uuid.UUID,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles("ADMIN")),
):
    """Xóa biểu giá. Nếu đã từng dùng cho hóa đơn thì chỉ vô hiệu hóa để giữ lịch sử."""
    rule = db.query(PricingRule).filter(PricingRule.id == rule_id).with_for_update().first()
    if not rule:
        raise HTTPException(status_code=404, detail="Không tìm thấy biểu giá.")
    referenced = db.query(Invoice).filter(Invoice.pricing_rule_id == rule_id).count()
    if referenced:
        rule.is_active = False
        db.commit()
        return {"success": True, "message": "Biểu giá đã được dùng cho hóa đơn nên chỉ vô hiệu hóa (giữ lịch sử).", "soft_deleted": True}
    db.delete(rule)
    db.commit()
    return {"success": True, "message": "Đã xóa biểu giá.", "soft_deleted": False}
