import uuid
import secrets
from datetime import datetime, timezone
from decimal import Decimal
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.models import (
    ParkingSession, ParkingSlot, Vehicle, Reservation,
    Invoice, Payment, PricingRule, User, AuditLog, Notification
)
from app.schemas.session import (
    CheckInCreate, SessionOut, InvoiceOut, PaymentCreate, PaymentOut, InvoiceDiscountUpdate
)
from app.api.v1.endpoints.auth import get_current_user, require_roles
from app.api.v1.endpoints.reservations import expire_stale_reservations

router = APIRouter()


def _calculate_fee(pricing_rule: PricingRule, duration_minutes: int) -> Decimal:
    """
    Tính phí đỗ xe dựa trên pricing rule và thời gian đỗ.
    Hỗ trợ: HOURLY (theo giờ), BLOCK (theo khối thời gian), DAILY (theo ngày).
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


@router.post("/sessions/check-in", response_model=SessionOut, status_code=status.HTTP_201_CREATED)
def check_in(
    body: CheckInCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("STAFF", "ADMIN")),
):
    """
    Check-in: Bắt đầu phiên gửi xe.
    - Nếu có reservation_id: chuyển đặt chỗ sang trạng thái CHECKED_IN.
    - Nếu không có: check-in trực tiếp (walk-in).
    Cập nhật trạng thái ô đỗ thành OCCUPIED.
    """
    slot = db.query(ParkingSlot).filter(ParkingSlot.id == body.slot_id).with_for_update().first()
    if not slot:
        raise HTTPException(status_code=404, detail="Không tìm thấy ô đỗ xe")
    if slot.status == "OCCUPIED":
        raise HTTPException(status_code=400, detail="Ô đỗ xe đang có xe, không thể check-in")
    if slot.status == "MAINTENANCE":
        raise HTTPException(status_code=400, detail="Ô đỗ xe đang bảo trì")
    if slot.status == "RESERVED" and not body.reservation_id:
        raise HTTPException(status_code=409, detail="Ô đỗ đang được giữ cho một lượt đặt chỗ.")

    vehicle = db.query(Vehicle).filter(Vehicle.id == body.vehicle_id).first()
    if not vehicle:
        raise HTTPException(status_code=404, detail="Không tìm thấy phương tiện")
    if vehicle.type != slot.vehicle_type:
        raise HTTPException(status_code=400, detail="Loại phương tiện không phù hợp với ô đỗ.")
    if db.query(ParkingSession).filter(ParkingSession.vehicle_id == vehicle.id, ParkingSession.status == "OPEN").first():
        raise HTTPException(status_code=409, detail="Phương tiện đã có một phiên gửi xe đang mở.")

    reservation = None
    if body.reservation_id:
        # Nhân viên cổng (STAFF/ADMIN) thao tác check-in thay cho khách,
        # nên không lọc theo current_user mà chỉ cần đặt chỗ đang hiệu lực.
        reservation = db.query(Reservation).filter(
            Reservation.id == body.reservation_id,
            Reservation.status == "CONFIRMED",
        ).first()
        if not reservation:
            raise HTTPException(status_code=404, detail="Không tìm thấy đặt chỗ hợp lệ")
        if reservation.slot_id != body.slot_id:
            raise HTTPException(status_code=400, detail="Ô đỗ không khớp với đặt chỗ")
        if reservation.vehicle_id != body.vehicle_id:
            raise HTTPException(status_code=400, detail="Phương tiện không khớp với đặt chỗ.")
        now = datetime.now(timezone.utc)
        if now < reservation.start_at or (reservation.check_in_deadline and now > reservation.check_in_deadline):
            raise HTTPException(status_code=400, detail="Đặt chỗ chưa đến giờ hoặc đã quá hạn check-in.")
        reservation.status = "CHECKED_IN"

    session_code = "SES" + secrets.token_hex(4).upper()
    session = ParkingSession(
        session_code=session_code,
        vehicle_id=body.vehicle_id,
        slot_id=body.slot_id,
        reservation_id=body.reservation_id,
        status="OPEN",
    )
    db.add(session)
    slot.status = "OCCUPIED"

    db.commit()
    db.refresh(session)
    return session


@router.post("/sessions/{session_id}/check-out", response_model=InvoiceOut)
def check_out(
    session_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("STAFF", "ADMIN")),
):
    """
    Check-out: Kết thúc phiên gửi xe và tạo hóa đơn tính phí tự động.
    Tìm pricing rule phù hợp theo loại xe và tính phí dựa trên thời gian thực tế.
    """
    session = db.query(ParkingSession).filter(
        ParkingSession.id == session_id,
        ParkingSession.status == "OPEN",
    ).first()
    if not session:
        raise HTTPException(status_code=404, detail="Không tìm thấy phiên gửi xe đang mở")

    vehicle = db.query(Vehicle).filter(Vehicle.id == session.vehicle_id).first()
    user_roles = [r.code for r in current_user.roles]
    if vehicle.user_id != current_user.id and "STAFF" not in user_roles and "ADMIN" not in user_roles:
        raise HTTPException(status_code=403, detail="Không có quyền thực hiện thao tác này")

    now = datetime.now(timezone.utc)
    exit_at = now
    duration_minutes = max(0, int((exit_at - session.entry_at).total_seconds() // 60))

    slot = db.query(ParkingSlot).filter(ParkingSlot.id == session.slot_id).first()
    vehicle_obj = db.query(Vehicle).filter(Vehicle.id == session.vehicle_id).first()

    from app.models.models import ParkingZone, ParkingFloor
    zone = db.query(ParkingZone).filter(ParkingZone.id == slot.zone_id).first()
    floor = db.query(ParkingFloor).filter(ParkingFloor.id == zone.floor_id).first()

    pricing_rule = db.query(PricingRule).filter(
        PricingRule.parking_lot_id == floor.parking_lot_id,
        PricingRule.vehicle_type == vehicle_obj.type,
        PricingRule.is_active == True,
        PricingRule.effective_from <= now,
        (PricingRule.effective_to.is_(None) | (PricingRule.effective_to > now)),
    ).order_by(PricingRule.effective_from.desc()).first()

    fee = Decimal("0.00")
    pricing_snapshot = {}
    pricing_rule_id = None

    if pricing_rule:
        fee = _calculate_fee(pricing_rule, duration_minutes)
        pricing_rule_id = pricing_rule.id
        pricing_snapshot = {
            "rule_name": pricing_rule.name,
            "vehicle_type": pricing_rule.vehicle_type,
            "calculation_type": pricing_rule.calculation_type,
            "rate": str(pricing_rule.rate),
            "block_minutes": pricing_rule.block_minutes,
            "grace_period_minutes": pricing_rule.grace_period_minutes,
            "min_fee": str(pricing_rule.min_fee),
            "max_fee_per_day": str(pricing_rule.max_fee_per_day) if pricing_rule.max_fee_per_day is not None else None,
        }
    else:
        pricing_snapshot = {"note": "Không tìm thấy bảng giá — miễn phí"}

    session.exit_at = exit_at
    session.status = "AWAITING_PAYMENT" if fee > 0 else "CLOSED"

    invoice_code = "INV" + secrets.token_hex(4).upper()
    invoice = Invoice(
        invoice_code=invoice_code,
        session_id=session.id,
        pricing_rule_id=pricing_rule_id,
        pricing_snapshot=pricing_snapshot,
        duration_minutes=duration_minutes,
        subtotal=fee,
        discount=Decimal("0.00"),
        total_amount=fee,
        status="UNPAID" if fee > 0 else "PAID",
        paid_at=now if fee == 0 else None,
    )
    db.add(invoice)

    if fee == 0:
        session.status = "CLOSED"
        if slot:
            slot.status = "AVAILABLE"

    db.commit()
    db.refresh(invoice)
    return invoice


@router.get("/sessions", response_model=List[SessionOut])
def get_my_sessions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Lấy danh sách phiên gửi xe của người dùng hiện tại."""
    # Dọn các đặt chỗ quá hạn trước khi trả dữ liệu để trạng thái luôn chính xác.
    expire_stale_reservations(db)
    query = db.query(ParkingSession).join(Vehicle, ParkingSession.vehicle_id == Vehicle.id)
    if not {role.code for role in current_user.roles}.intersection({"STAFF", "ADMIN"}):
        query = query.filter(Vehicle.user_id == current_user.id)
    sessions = query.order_by(ParkingSession.entry_at.desc()).all()
    return sessions


@router.get("/invoices", response_model=List[InvoiceOut])
def list_invoices(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    query = db.query(Invoice).join(ParkingSession).join(Vehicle)
    if not {role.code for role in current_user.roles}.intersection({"STAFF", "ADMIN"}):
        query = query.filter(Vehicle.user_id == current_user.id)
    return query.order_by(Invoice.issued_at.desc()).all()


@router.post("/invoices/{invoice_id}/pay", response_model=PaymentOut)
def pay_invoice(
    invoice_id: uuid.UUID,
    body: PaymentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Thanh toán hóa đơn.
    Phương thức hỗ trợ: CASH, MOCK_QR, MOCK_VNPAY.
    Sau khi thanh toán thành công, phiên gửi xe chuyển sang CLOSED.
    """
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id).with_for_update().first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Không tìm thấy hóa đơn")
    invoice_owner = db.query(ParkingSession).join(Vehicle).filter(ParkingSession.id == invoice.session_id).first()
    if not invoice_owner:
        raise HTTPException(status_code=404, detail="Không tìm thấy phiên gửi xe của hóa đơn.")
    roles = {role.code for role in current_user.roles}
    if invoice_owner.vehicle.user_id != current_user.id and not roles.intersection({"STAFF", "ADMIN"}):
        raise HTTPException(status_code=403, detail="Bạn không có quyền thanh toán hóa đơn này.")
    if invoice.status != "UNPAID":
        raise HTTPException(
            status_code=400,
            detail=f"Hóa đơn ở trạng thái '{invoice.status}', không thể thanh toán"
        )

    transaction_ref = "TXN" + secrets.token_hex(6).upper()
    succeeded = body.payment_method != "MOCK_FAIL"
    payment = Payment(
        invoice_id=invoice.id,
        transaction_ref=transaction_ref,
        amount=invoice.total_amount,
        payment_method=body.payment_method.upper(),
        status="SUCCESS" if succeeded else "FAILED",
        provider_response={"mock": True, "method": body.payment_method, "result": "SUCCESS" if succeeded else "FAILED"},
    )
    db.add(payment)

    if succeeded:
        invoice.status = "PAID"
        invoice.paid_at = datetime.now(timezone.utc)

        session = db.query(ParkingSession).filter(ParkingSession.id == invoice.session_id).first()
        if session:
            session.status = "CLOSED"
            paid_slot = db.query(ParkingSlot).filter(ParkingSlot.id == session.slot_id).with_for_update().first()
            if paid_slot and paid_slot.status == "OCCUPIED":
                paid_slot.status = "AVAILABLE"

            # Biên lai điện tử gửi chủ xe (Nhóm B4)
            owner_vehicle = db.query(Vehicle).filter(Vehicle.id == session.vehicle_id).first()
            if owner_vehicle:
                db.add(Notification(
                    user_id=owner_vehicle.user_id,
                    title=f"Biên lai thanh toán {invoice.invoice_code}",
                    content=(
                        f"Phiên gửi xe {session.session_code} đã thanh toán "
                        f"{invoice.total_amount} VND qua {payment.payment_method}."
                    ),
                    type="RECEIPT",
                ))

    db.commit()
    db.refresh(payment)
    return payment


@router.post("/invoices/{invoice_id}/discount", response_model=InvoiceOut)
def apply_invoice_discount(
    invoice_id: uuid.UUID,
    body: InvoiceDiscountUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("STAFF", "ADMIN")),
):
    """
    Áp dụng giảm giá / khuyến mãi cho hóa đơn CHƯA thanh toán.
    Tổng thanh toán được tính lại = tiền gốc - số tiền giảm giá.
    Hành động được ghi vào nhật ký audit (audit_logs).
    """
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id).with_for_update().first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Không tìm thấy hóa đơn")
    if invoice.status != "UNPAID":
        raise HTTPException(
            status_code=400,
            detail=f"Chỉ áp dụng giảm giá cho hóa đơn chưa thanh toán (hiện tại: {invoice.status})."
        )

    subtotal = Decimal(str(invoice.subtotal))
    discount = Decimal(body.discount_amount).quantize(Decimal("0.01"))
    if discount > subtotal:
        raise HTTPException(status_code=400, detail="Số tiền giảm giá không được lớn hơn tiền gốc.")

    old_discount = Decimal(str(invoice.discount))
    old_total = Decimal(str(invoice.total_amount))
    new_total = (subtotal - discount).quantize(Decimal("0.01"))

    invoice.discount = discount
    invoice.total_amount = new_total

    db.add(AuditLog(
        actor_id=current_user.id,
        action="ÁP_DỤNG_GIẢM_GIÁ",
        entity_type="Invoice",
        entity_id=str(invoice.id),
        old_values={"discount": str(old_discount), "total_amount": str(old_total)},
        new_values={"discount": str(discount), "total_amount": str(new_total)},
        reason=body.reason or "Giảm giá thủ công",
    ))

    db.commit()
    db.refresh(invoice)
    return invoice


@router.get("/invoices/{invoice_id}", response_model=InvoiceOut)
def get_invoice(
    invoice_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Lấy chi tiết hóa đơn theo ID."""
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Không tìm thấy hóa đơn")
    session = db.query(ParkingSession).filter(ParkingSession.id == invoice.session_id).first()
    vehicle = db.query(Vehicle).filter(Vehicle.id == session.vehicle_id).first() if session else None
    roles = {role.code for role in current_user.roles}
    if not vehicle or (vehicle.user_id != current_user.id and not roles.intersection({"STAFF", "ADMIN"})):
        raise HTTPException(status_code=403, detail="Bạn không có quyền xem hóa đơn này.")
    return invoice
