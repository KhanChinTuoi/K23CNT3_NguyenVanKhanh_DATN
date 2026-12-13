"""Nghiệp vụ phiên gửi xe & thanh toán (Sessions, Invoices, Payments)."""
import secrets
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import List

from sqlalchemy.orm import Session

from app.models.models import (
    AuditLog,
    Invoice,
    Notification,
    ParkingSession,
    ParkingSlot,
    Payment,
    Reservation,
    User,
    Vehicle,
)
from app.services.exceptions import ServiceError
from app.services.pricing_service import calculate_fee, resolve_pricing_for_slot
from app.services.reservation_service import expire_stale_reservations


def check_in(
    db: Session,
    *,
    slot_id: uuid.UUID,
    vehicle_id: uuid.UUID,
    reservation_id: uuid.UUID | None = None,
) -> ParkingSession:
    """
    Check-in: Bắt đầu phiên gửi xe.
    - Nếu có reservation_id: chuyển đặt chỗ sang trạng thái CHECKED_IN.
    - Nếu không có: check-in trực tiếp (walk-in).
    Cập nhật trạng thái ô đỗ thành OCCUPIED.
    """
    slot = db.query(ParkingSlot).filter(ParkingSlot.id == slot_id).with_for_update().first()
    if not slot:
        raise ServiceError(404, "Không tìm thấy ô đỗ xe")
    if slot.status == "OCCUPIED":
        raise ServiceError(400, "Ô đỗ xe đang có xe, không thể check-in")
    if slot.status == "MAINTENANCE":
        raise ServiceError(400, "Ô đỗ xe đang bảo trì")
    if slot.status == "RESERVED" and not reservation_id:
        raise ServiceError(409, "Ô đỗ đang được giữ cho một lượt đặt chỗ.")

    vehicle = db.query(Vehicle).filter(Vehicle.id == vehicle_id).first()
    if not vehicle:
        raise ServiceError(404, "Không tìm thấy phương tiện")
    if vehicle.type != slot.vehicle_type:
        raise ServiceError(400, "Loại phương tiện không phù hợp với ô đỗ.")
    if db.query(ParkingSession).filter(
        ParkingSession.vehicle_id == vehicle.id,
        ParkingSession.status == "OPEN",
    ).first():
        raise ServiceError(409, "Phương tiện đã có một phiên gửi xe đang mở.")

    if reservation_id:
        # Nhân viên cổng (STAFF/ADMIN) thao tác check-in thay cho khách,
        # nên không lọc theo current_user mà chỉ cần đặt chỗ đang hiệu lực.
        reservation = db.query(Reservation).filter(
            Reservation.id == reservation_id,
            Reservation.status == "CONFIRMED",
        ).first()
        if not reservation:
            raise ServiceError(404, "Không tìm thấy đặt chỗ hợp lệ")
        if reservation.slot_id != slot_id:
            raise ServiceError(400, "Ô đỗ không khớp với đặt chỗ")
        if reservation.vehicle_id != vehicle_id:
            raise ServiceError(400, "Phương tiện không khớp với đặt chỗ.")
        now = datetime.now(timezone.utc)
        if now < reservation.start_at or (
            reservation.check_in_deadline and now > reservation.check_in_deadline
        ):
            raise ServiceError(400, "Đặt chỗ chưa đến giờ hoặc đã quá hạn check-in.")
        reservation.status = "CHECKED_IN"

    session = ParkingSession(
        session_code="SES" + secrets.token_hex(4).upper(),
        vehicle_id=vehicle_id,
        slot_id=slot_id,
        reservation_id=reservation_id,
        status="OPEN",
    )
    db.add(session)
    slot.status = "OCCUPIED"

    db.commit()
    db.refresh(session)
    return session


def check_out(db: Session, *, session_id: uuid.UUID, actor: User) -> Invoice:
    """
    Check-out: Kết thúc phiên gửi xe và tạo hóa đơn tính phí tự động.
    Tìm pricing rule phù hợp theo loại xe và tính phí dựa trên thời gian thực tế.
    """
    session = db.query(ParkingSession).filter(
        ParkingSession.id == session_id,
        ParkingSession.status == "OPEN",
    ).first()
    if not session:
        raise ServiceError(404, "Không tìm thấy phiên gửi xe đang mở")

    vehicle = db.query(Vehicle).filter(Vehicle.id == session.vehicle_id).first()
    actor_roles = {r.code for r in actor.roles}
    if vehicle.user_id != actor.id and not actor_roles.intersection({"STAFF", "ADMIN"}):
        raise ServiceError(403, "Không có quyền thực hiện thao tác này")

    now = datetime.now(timezone.utc)
    duration_minutes = max(0, int((now - session.entry_at).total_seconds() // 60))

    slot = db.query(ParkingSlot).filter(ParkingSlot.id == session.slot_id).first()

    fee = Decimal("0.00")
    pricing_rule_id = None
    pricing_snapshot = {"note": "Không tìm thấy bảng giá — miễn phí"}

    if slot:
        pricing_rule, pricing_snapshot, pricing_rule_id = resolve_pricing_for_slot(
            db, slot, vehicle.type, now
        )
        if pricing_rule:
            fee = calculate_fee(pricing_rule, duration_minutes)

    session.exit_at = now
    session.status = "AWAITING_PAYMENT" if fee > 0 else "CLOSED"

    invoice = Invoice(
        invoice_code="INV" + secrets.token_hex(4).upper(),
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


def pay_invoice(
    db: Session,
    *,
    invoice_id: uuid.UUID,
    payment_method: str,
    actor: User,
) -> Payment:
    """
    Thanh toán hóa đơn.
    Phương thức hỗ trợ: CASH, MOCK_QR, MOCK_VNPAY.
    Sau khi thanh toán thành công, phiên gửi xe chuyển sang CLOSED và gửi biên lai cho chủ xe.
    """
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id).with_for_update().first()
    if not invoice:
        raise ServiceError(404, "Không tìm thấy hóa đơn")
    invoice_owner = (
        db.query(ParkingSession).join(Vehicle).filter(ParkingSession.id == invoice.session_id).first()
    )
    if not invoice_owner:
        raise ServiceError(404, "Không tìm thấy phiên gửi xe của hóa đơn.")
    roles = {role.code for role in actor.roles}
    if invoice_owner.vehicle.user_id != actor.id and not roles.intersection({"STAFF", "ADMIN"}):
        raise ServiceError(403, "Bạn không có quyền thanh toán hóa đơn này.")
    if invoice.status != "UNPAID":
        raise ServiceError(400, f"Hóa đơn ở trạng thái '{invoice.status}', không thể thanh toán")

    transaction_ref = "TXN" + secrets.token_hex(6).upper()
    succeeded = payment_method != "MOCK_FAIL"
    payment = Payment(
        invoice_id=invoice.id,
        transaction_ref=transaction_ref,
        amount=invoice.total_amount,
        payment_method=payment_method.upper(),
        status="SUCCESS" if succeeded else "FAILED",
        provider_response={
            "mock": True,
            "method": payment_method,
            "result": "SUCCESS" if succeeded else "FAILED",
        },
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

            # Biên lai điện tử gửi chủ xe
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


def apply_invoice_discount(
    db: Session,
    *,
    invoice_id: uuid.UUID,
    discount_amount: Decimal,
    reason: str | None,
    actor: User,
) -> Invoice:
    """
    Áp dụng giảm giá / khuyến mãi cho hóa đơn CHƯA thanh toán.
    Tổng thanh toán được tính lại = tiền gốc - số tiền giảm giá.
    Hành động được ghi vào nhật ký audit (audit_logs).
    """
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id).with_for_update().first()
    if not invoice:
        raise ServiceError(404, "Không tìm thấy hóa đơn")
    if invoice.status != "UNPAID":
        raise ServiceError(
            400,
            f"Chỉ áp dụng giảm giá cho hóa đơn chưa thanh toán (hiện tại: {invoice.status}).",
        )

    subtotal = Decimal(str(invoice.subtotal))
    discount = Decimal(discount_amount).quantize(Decimal("0.01"))
    if discount > subtotal:
        raise ServiceError(400, "Số tiền giảm giá không được lớn hơn tiền gốc.")

    old_discount = Decimal(str(invoice.discount))
    old_total = Decimal(str(invoice.total_amount))
    new_total = (subtotal - discount).quantize(Decimal("0.01"))

    invoice.discount = discount
    invoice.total_amount = new_total

    db.add(AuditLog(
        actor_id=actor.id,
        action="ÁP_DỤNG_GIẢM_GIÁ",
        entity_type="Invoice",
        entity_id=str(invoice.id),
        old_values={"discount": str(old_discount), "total_amount": str(old_total)},
        new_values={"discount": str(discount), "total_amount": str(new_total)},
        reason=reason or "Giảm giá thủ công",
    ))

    db.commit()
    db.refresh(invoice)
    return invoice


def _is_staff_or_admin(user: User) -> bool:
    """Kiểm tra người dùng có vai trò STAFF hoặc ADMIN (xem toàn bộ)."""
    return any(role.code in {"STAFF", "ADMIN"} for role in user.roles)


def list_my_sessions(db: Session, *, current_user: User) -> List[ParkingSession]:
    """Danh sách phiên gửi xe; CUSTOMER chỉ thấy phiên của mình, STAFF/ADMIN thấy toàn bộ."""
    # Dọn các đặt chỗ quá hạn trước khi trả dữ liệu để trạng thái luôn chính xác.
    expire_stale_reservations(db)
    query = db.query(ParkingSession).join(Vehicle, ParkingSession.vehicle_id == Vehicle.id)
    if not _is_staff_or_admin(current_user):
        query = query.filter(Vehicle.user_id == current_user.id)
    return query.order_by(ParkingSession.entry_at.desc()).all()


def list_invoices(db: Session, *, current_user: User) -> List[Invoice]:
    """Danh sách hóa đơn; CUSTOMER chỉ thấy hóa đơn của mình, STAFF/ADMIN thấy toàn bộ."""
    query = db.query(Invoice).join(ParkingSession).join(Vehicle)
    if not _is_staff_or_admin(current_user):
        query = query.filter(Vehicle.user_id == current_user.id)
    return query.order_by(Invoice.issued_at.desc()).all()


def get_invoice(db: Session, *, current_user: User, invoice_id: uuid.UUID) -> Invoice:
    """Lấy chi tiết hóa đơn theo ID; CUSTOMER chỉ xem được hóa đơn thuộc về mình."""
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not invoice:
        raise ServiceError(404, "Không tìm thấy hóa đơn")
    session = db.query(ParkingSession).filter(ParkingSession.id == invoice.session_id).first()
    vehicle = db.query(Vehicle).filter(Vehicle.id == session.vehicle_id).first() if session else None
    if not vehicle or (vehicle.user_id != current_user.id and not _is_staff_or_admin(current_user)):
        raise ServiceError(403, "Bạn không có quyền xem hóa đơn này.")
    return invoice
