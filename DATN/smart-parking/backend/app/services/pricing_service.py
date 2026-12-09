"""Nghiệp vụ tính phí đỗ xe (Pricing)."""
from datetime import datetime
from decimal import Decimal
from typing import Any, Dict, Optional, Tuple

from sqlalchemy.orm import Session

from app.models.models import ParkingFloor, ParkingSlot, ParkingZone, PricingRule


def calculate_fee(pricing_rule: PricingRule, duration_minutes: int) -> Decimal:
    """
    Tính phí đỗ xe dựa trên pricing rule và thời gian đỗ.
    Hỗ trợ: HOURLY (theo giờ), BLOCK (theo khối thời gian), DAILY (theo ngày).
    Luôn dùng Decimal để đảm bảo độ chính xác tiền tệ.
    """
    if duration_minutes <= pricing_rule.grace_period_minutes:
        return Decimal("0.00")

    fee = Decimal("0.00")

    if pricing_rule.calculation_type == "HOURLY":
        hours = Decimal(str((duration_minutes + 59) // 60))
        fee = hours * pricing_rule.rate

    elif pricing_rule.calculation_type == "BLOCK":
        block_size = pricing_rule.block_minutes or 60
        blocks = Decimal(str((duration_minutes + block_size - 1) // block_size))
        fee = blocks * pricing_rule.rate

    elif pricing_rule.calculation_type == "DAILY":
        days = Decimal(str((duration_minutes + 1439) // 1440))
        fee = days * pricing_rule.rate

    fee = max(fee, pricing_rule.min_fee)

    if pricing_rule.max_fee_per_day:
        days_count = max(1, (duration_minutes + 1439) // 1440)
        max_total = pricing_rule.max_fee_per_day * days_count
        fee = min(fee, max_total)

    return fee.quantize(Decimal("0.01"))


def build_pricing_snapshot(pricing_rule: PricingRule) -> Dict[str, Any]:
    """Bản chụp biểu giá áp dụng tại thời điểm tính phí (lưu vào hóa đơn)."""
    return {
        "rule_name": pricing_rule.name,
        "vehicle_type": pricing_rule.vehicle_type,
        "calculation_type": pricing_rule.calculation_type,
        "rate": str(pricing_rule.rate),
        "block_minutes": pricing_rule.block_minutes,
        "grace_period_minutes": pricing_rule.grace_period_minutes,
        "min_fee": str(pricing_rule.min_fee),
        "max_fee_per_day": (
            str(pricing_rule.max_fee_per_day)
            if pricing_rule.max_fee_per_day is not None
            else None
        ),
    }


def resolve_pricing_rule(
    db: Session,
    slot: ParkingSlot,
    vehicle_type: str,
    at: datetime,
) -> Optional[PricingRule]:
    """
    Tìm biểu giá đang hiệu lực phù hợp với ô đỗ (suy ra bãi xe qua tầng/khu vực) và loại xe.
    Trả về None nếu chưa cấu hình biểu giá.
    """
    zone = db.query(ParkingZone).filter(ParkingZone.id == slot.zone_id).first()
    if not zone:
        return None
    floor = db.query(ParkingFloor).filter(ParkingFloor.id == zone.floor_id).first()
    if not floor:
        return None

    return (
        db.query(PricingRule)
        .filter(
            PricingRule.parking_lot_id == floor.parking_lot_id,
            PricingRule.vehicle_type == vehicle_type,
            PricingRule.is_active == True,
            PricingRule.effective_from <= at,
            (PricingRule.effective_to.is_(None) | (PricingRule.effective_to > at)),
        )
        .order_by(PricingRule.effective_from.desc())
        .first()
    )


def resolve_pricing_for_slot(
    db: Session,
    slot: ParkingSlot,
    vehicle_type: str,
    at: datetime,
) -> Tuple[Optional[PricingRule], Dict[str, Any], Optional[Any]]:
    """
    Trả về (pricing_rule, snapshot, pricing_rule_id) cho một ô đỗ.
    Nếu không tìm thấy biểu giá, snapshot ghi chú miễn phí.
    """
    pricing_rule = resolve_pricing_rule(db, slot, vehicle_type, at)
    if not pricing_rule:
        return None, {"note": "Không tìm thấy bảng giá — miễn phí"}, None
    return pricing_rule, build_pricing_snapshot(pricing_rule), pricing_rule.id
