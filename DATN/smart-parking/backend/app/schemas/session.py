from typing import Optional
from datetime import datetime
from decimal import Decimal
import uuid
from pydantic import BaseModel, field_validator


class CheckInCreate(BaseModel):
    """Schema để check-in (bắt đầu phiên gửi xe)."""
    slot_id: uuid.UUID
    vehicle_id: uuid.UUID
    reservation_id: Optional[uuid.UUID] = None  # Nếu đã đặt chỗ trước


class SessionOut(BaseModel):
    """Schema trả về thông tin phiên gửi xe."""
    id: uuid.UUID
    session_code: str
    vehicle_id: uuid.UUID
    slot_id: uuid.UUID
    reservation_id: Optional[uuid.UUID] = None
    entry_at: datetime
    exit_at: Optional[datetime] = None
    status: str
    created_at: datetime

    class Config:
        from_attributes = True


class InvoiceOut(BaseModel):
    """Schema trả về thông tin hóa đơn sau check-out."""
    id: uuid.UUID
    invoice_code: str
    session_id: uuid.UUID
    duration_minutes: int
    subtotal: Decimal
    discount: Decimal
    total_amount: Decimal
    status: str
    issued_at: datetime
    paid_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class PaymentCreate(BaseModel):
    """Schema để thanh toán hóa đơn."""
    payment_method: str = "CASH"  # CASH, MOCK_QR, MOCK_VNPAY

    @field_validator("payment_method")
    @classmethod
    def validate_payment_method(cls, value: str) -> str:
        value = value.strip().upper()
        if value not in {"CASH", "MOCK_QR", "MOCK_VNPAY", "MOCK_FAIL"}:
            raise ValueError("Phương thức thanh toán không được hỗ trợ.")
        return value


class PaymentOut(BaseModel):
    """Schema trả về thông tin thanh toán."""
    id: uuid.UUID
    invoice_id: uuid.UUID
    transaction_ref: str
    amount: Decimal
    payment_method: str
    status: str
    created_at: datetime

    class Config:
        from_attributes = True
