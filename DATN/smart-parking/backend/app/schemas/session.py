from typing import Optional
from datetime import datetime
from decimal import Decimal
import uuid
from pydantic import BaseModel, ConfigDict, field_validator


class CheckInCreate(BaseModel):
    """Schema để check-in (bắt đầu phiên gửi xe)."""
    slot_id: uuid.UUID
    vehicle_id: uuid.UUID
    reservation_id: Optional[uuid.UUID] = None  # Nếu đã đặt chỗ trước


class SessionOut(BaseModel):
    """Schema trả về thông tin phiên gửi xe."""
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    session_code: str
    vehicle_id: uuid.UUID
    slot_id: uuid.UUID
    reservation_id: Optional[uuid.UUID] = None
    entry_at: datetime
    exit_at: Optional[datetime] = None
    status: str
    created_at: datetime


class InvoiceOut(BaseModel):
    """Schema trả về thông tin hóa đơn sau check-out."""
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    invoice_code: str
    session_id: uuid.UUID
    pricing_rule_id: Optional[uuid.UUID] = None
    # Bản chụp biểu giá áp dụng tại thời điểm tính phí (JSONB snapshot)
    pricing_snapshot: dict = {}
    duration_minutes: int
    subtotal: Decimal
    discount: Decimal
    total_amount: Decimal
    status: str
    issued_at: datetime
    paid_at: Optional[datetime] = None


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
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    invoice_id: uuid.UUID
    transaction_ref: str
    amount: Decimal
    payment_method: str
    status: str
    created_at: datetime


class InvoiceDiscountUpdate(BaseModel):
    """Schema để áp dụng giảm giá cho hóa đơn chưa thanh toán."""
    discount_amount: Decimal
    reason: Optional[str] = None

    @field_validator("discount_amount")
    @classmethod
    def validate_discount_amount(cls, value: Decimal) -> Decimal:
        if value < 0:
            raise ValueError("Số tiền giảm giá không được âm.")
        return value
