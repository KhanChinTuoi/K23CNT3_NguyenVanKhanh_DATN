import uuid
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.models import Invoice, ParkingSession, Vehicle, User
from app.schemas.session import (
    CheckInCreate, SessionOut, InvoiceOut, PaymentCreate, PaymentOut, InvoiceDiscountUpdate
)
from app.api.v1.endpoints.auth import get_current_user, require_roles
from app.services import reservation_service, session_service

router = APIRouter()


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
    return session_service.check_in(
        db,
        slot_id=body.slot_id,
        vehicle_id=body.vehicle_id,
        reservation_id=body.reservation_id,
    )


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
    return session_service.check_out(db, session_id=session_id, actor=current_user)


@router.get("/sessions", response_model=List[SessionOut])
def get_my_sessions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Lấy danh sách phiên gửi xe của người dùng hiện tại."""
    # Dọn các đặt chỗ quá hạn trước khi trả dữ liệu để trạng thái luôn chính xác.
    reservation_service.expire_stale_reservations(db)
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
    return session_service.pay_invoice(
        db,
        invoice_id=invoice_id,
        payment_method=body.payment_method,
        actor=current_user,
    )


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
    return session_service.apply_invoice_discount(
        db,
        invoice_id=invoice_id,
        discount_amount=body.discount_amount,
        reason=body.reason,
        actor=current_user,
    )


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
