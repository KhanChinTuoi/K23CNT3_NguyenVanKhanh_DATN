"""Nghiệp vụ quản lý biểu giá (Pricing Rules) — CRUD cấu hình giá.

Khác với `pricing_service.py` (tính phí & tra cứu biểu giá khi check-out),
module này quản lý vòng đời cấu hình biểu giá do ADMIN thiết lập.
"""
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import List, Optional

from sqlalchemy.orm import Session

from app.models.models import Invoice, ParkingLot, PricingRule
from app.services.exceptions import ServiceError


def validate_pricing_bounds(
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


def list_pricing_rules(
    db: Session,
    *,
    parking_lot_id: Optional[uuid.UUID] = None,
    active_only: bool = False,
) -> List[PricingRule]:
    """Lấy danh sách biểu giá (lọc theo bãi xe nếu cần)."""
    query = db.query(PricingRule)
    if parking_lot_id:
        query = query.filter(PricingRule.parking_lot_id == parking_lot_id)
    if active_only:
        query = query.filter(PricingRule.is_active.is_(True))
    return query.order_by(PricingRule.created_at.desc()).all()


def create_pricing_rule(
    db: Session,
    *,
    parking_lot_id: uuid.UUID,
    name: str,
    vehicle_type: str,
    calculation_type: str,
    rate: Decimal,
    block_minutes: int,
    grace_period_minutes: int,
    min_fee: Decimal,
    max_fee_per_day: Optional[Decimal],
    effective_from: Optional[datetime] = None,
    effective_to: Optional[datetime] = None,
    is_active: bool = True,
) -> PricingRule:
    """Tạo biểu giá mới cho một bãi xe."""
    if not db.query(ParkingLot).filter(ParkingLot.id == parking_lot_id).first():
        raise ServiceError(404, "Không tìm thấy bãi xe.")
    rule = PricingRule(
        parking_lot_id=parking_lot_id,
        name=name.strip(),
        vehicle_type=vehicle_type,
        calculation_type=calculation_type,
        rate=rate,
        block_minutes=block_minutes,
        grace_period_minutes=grace_period_minutes,
        min_fee=min_fee,
        max_fee_per_day=max_fee_per_day,
        effective_from=effective_from or datetime.now(timezone.utc),
        effective_to=effective_to,
        is_active=is_active,
    )
    db.add(rule)
    db.commit()
    db.refresh(rule)
    return rule


def update_pricing_rule(db: Session, *, rule_id: uuid.UUID, changes: dict) -> PricingRule:
    """Cập nhật một phần biểu giá (chỉ các trường được gửi lên) và kiểm tra ràng buộc giá."""
    rule = db.query(PricingRule).filter(PricingRule.id == rule_id).with_for_update().first()
    if not rule:
        raise ServiceError(404, "Không tìm thấy biểu giá.")
    if "name" in changes and changes["name"] is not None:
        changes["name"] = changes["name"].strip()
    for field, value in changes.items():
        setattr(rule, field, value)
    try:
        validate_pricing_bounds(
            rule.calculation_type,
            Decimal(str(rule.rate)),
            Decimal(str(rule.min_fee)),
            Decimal(str(rule.max_fee_per_day)) if rule.max_fee_per_day is not None else None,
        )
    except ValueError as exc:
        raise ServiceError(400, str(exc))
    db.commit()
    db.refresh(rule)
    return rule


def delete_pricing_rule(db: Session, *, rule_id: uuid.UUID) -> dict:
    """Xóa biểu giá. Nếu đã từng dùng cho hóa đơn thì chỉ vô hiệu hóa để giữ lịch sử."""
    rule = db.query(PricingRule).filter(PricingRule.id == rule_id).with_for_update().first()
    if not rule:
        raise ServiceError(404, "Không tìm thấy biểu giá.")
    referenced = db.query(Invoice).filter(Invoice.pricing_rule_id == rule_id).count()
    if referenced:
        rule.is_active = False
        db.commit()
        return {
            "success": True,
            "message": "Biểu giá đã được dùng cho hóa đơn nên chỉ vô hiệu hóa (giữ lịch sử).",
            "soft_deleted": True,
        }
    db.delete(rule)
    db.commit()
    return {"success": True, "message": "Đã xóa biểu giá.", "soft_deleted": False}
