import uuid
from datetime import datetime
from decimal import Decimal
from typing import List, Optional

from sqlalchemy import (
    String, Integer, Numeric, Boolean, DateTime, ForeignKey, 
    Text, CheckConstraint, Index, func, UniqueConstraint
)
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base


# ==============================================================================
# 1. TÀI KHOẢN & PHÂN QUYỀN (ROLES, USERS, USER_ROLES)
# ==============================================================================

class Role(Base):
    __tablename__ = "roles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True) # ADMIN, STAFF, CUSTOMER
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    users: Mapped[List["User"]] = relationship(
        "User", secondary="user_roles", back_populates="roles"
    )


class UserRole(Base):
    __tablename__ = "user_roles"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    role_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True
    )
    assigned_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    phone_number: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    status: Mapped[str] = mapped_column(String(30), default="ACTIVE", nullable=False) # ACTIVE, INACTIVE, LOCKED
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    # Relationships
    roles: Mapped[List[Role]] = relationship(
        "Role", secondary="user_roles", back_populates="users"
    )
    vehicles: Mapped[List["Vehicle"]] = relationship("Vehicle", back_populates="owner", cascade="all, delete-orphan")
    reservations: Mapped[List["Reservation"]] = relationship("Reservation", back_populates="user")
    notifications: Mapped[List["Notification"]] = relationship("Notification", back_populates="user")
    audit_logs: Mapped[List["AuditLog"]] = relationship("AuditLog", back_populates="actor")


# ==============================================================================
# 2. HẠ TẦNG BÃI XE, TẦNG, KHU VỰC, Ô ĐỖ (PARKING INFRASTRUCTURE)
# ==============================================================================

class ParkingLot(Base):
    __tablename__ = "parking_lots"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    address: Mapped[str] = mapped_column(Text, nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    total_capacity: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="ACTIVE", nullable=False) # ACTIVE, SUSPENDED, MAINTENANCE
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    # Relationships
    floors: Mapped[List["ParkingFloor"]] = relationship("ParkingFloor", back_populates="parking_lot", cascade="all, delete-orphan")
    pricing_rules: Mapped[List["PricingRule"]] = relationship("PricingRule", back_populates="parking_lot")
    devices: Mapped[List["Device"]] = relationship("Device", back_populates="parking_lot")


class ParkingFloor(Base):
    __tablename__ = "parking_floors"
    __table_args__ = (
        UniqueConstraint("parking_lot_id", "floor_number", name="uq_floor_lot_number"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    parking_lot_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("parking_lots.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False) # Tầng B1, Tầng 1
    floor_number: Mapped[int] = mapped_column(Integer, nullable=False) # -1, 1, 2
    status: Mapped[str] = mapped_column(String(30), default="ACTIVE", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    parking_lot: Mapped[ParkingLot] = relationship("ParkingLot", back_populates="floors")
    zones: Mapped[List["ParkingZone"]] = relationship("ParkingZone", back_populates="floor", cascade="all, delete-orphan")


class ParkingZone(Base):
    __tablename__ = "parking_zones"
    __table_args__ = (
        UniqueConstraint("floor_id", "name", name="uq_zone_floor_name"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    floor_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("parking_floors.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False) # Khu A, Khu B
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    floor: Mapped[ParkingFloor] = relationship("ParkingFloor", back_populates="zones")
    slots: Mapped[List["ParkingSlot"]] = relationship("ParkingSlot", back_populates="zone", cascade="all, delete-orphan")


class ParkingSlot(Base):
    __tablename__ = "parking_slots"
    __table_args__ = (
        UniqueConstraint("zone_id", "code", name="uq_slot_zone_code"),
        Index("idx_slots_zone_status_type", "zone_id", "status", "vehicle_type"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    zone_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("parking_zones.id", ondelete="CASCADE"), nullable=False
    )
    code: Mapped[str] = mapped_column(String(50), nullable=False) # A-01, B-12
    vehicle_type: Mapped[str] = mapped_column(String(50), nullable=False) # MOTORBIKE, CAR_4_SEAT, CAR_7_SEAT, ELECTRIC_CAR
    status: Mapped[str] = mapped_column(String(30), default="AVAILABLE", nullable=False) # AVAILABLE, RESERVED, OCCUPIED, MAINTENANCE
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    # Relationships
    zone: Mapped[ParkingZone] = relationship("ParkingZone", back_populates="slots")
    reservations: Mapped[List["Reservation"]] = relationship("Reservation", back_populates="slot")
    sessions: Mapped[List["ParkingSession"]] = relationship("ParkingSession", back_populates="slot")
    devices: Mapped[List["Device"]] = relationship("Device", back_populates="slot")


# ==============================================================================
# 3. QUẢN LÝ PHƯƠNG TIỆN (VEHICLES)
# ==============================================================================

class Vehicle(Base):
    __tablename__ = "vehicles"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    plate_number: Mapped[str] = mapped_column(String(30), nullable=False) # 30A-123.45
    plate_normalized: Mapped[str] = mapped_column(String(30), unique=True, nullable=False, index=True) # 30A12345
    type: Mapped[str] = mapped_column(String(50), nullable=False) # MOTORBIKE, CAR_4_SEAT, CAR_7_SEAT, ELECTRIC_CAR
    brand_model: Mapped[Optional[str]] = mapped_column(String(100), nullable=True) # Honda Vision, Mazda 3
    color: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    # Relationships
    owner: Mapped[User] = relationship("User", back_populates="vehicles")
    reservations: Mapped[List["Reservation"]] = relationship("Reservation", back_populates="vehicle")
    sessions: Mapped[List["ParkingSession"]] = relationship("ParkingSession", back_populates="vehicle")


# ==============================================================================
# 4. QUY TẮC GIÁ (PRICING RULES)
# ==============================================================================

class PricingRule(Base):
    __tablename__ = "pricing_rules"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    parking_lot_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("parking_lots.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    vehicle_type: Mapped[str] = mapped_column(String(50), nullable=False)
    calculation_type: Mapped[str] = mapped_column(String(30), default="HOURLY", nullable=False) # HOURLY, BLOCK, DAILY
    rate: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    block_minutes: Mapped[int] = mapped_column(Integer, default=60, nullable=False)
    grace_period_minutes: Mapped[int] = mapped_column(Integer, default=15, nullable=False)
    min_fee: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    max_fee_per_day: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2), nullable=True)
    effective_from: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    effective_to: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    parking_lot: Mapped[ParkingLot] = relationship("ParkingLot", back_populates="pricing_rules")
    invoices: Mapped[List["Invoice"]] = relationship("Invoice", back_populates="pricing_rule")


# ==============================================================================
# 5. ĐẶT CHỖ (RESERVATIONS)
# ==============================================================================

class Reservation(Base):
    __tablename__ = "reservations"
    __table_args__ = (
        CheckConstraint("end_at > start_at", name="chk_reservation_time_valid"),
        Index("idx_reservations_user_status", "user_id", "status"),
        Index("idx_reservations_slot_time", "slot_id", "start_at", "end_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    reservation_code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    vehicle_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("vehicles.id", ondelete="RESTRICT"), nullable=False
    )
    slot_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("parking_slots.id", ondelete="RESTRICT"), nullable=False
    )
    start_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    end_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    check_in_deadline: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    status: Mapped[str] = mapped_column(String(30), default="PENDING", nullable=False) # PENDING, CONFIRMED, CANCELLED, EXPIRED, CHECKED_IN
    cancellation_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    # Relationships
    user: Mapped[User] = relationship("User", back_populates="reservations")
    vehicle: Mapped[Vehicle] = relationship("Vehicle", back_populates="reservations")
    slot: Mapped[ParkingSlot] = relationship("ParkingSlot", back_populates="reservations")
    session: Mapped[Optional["ParkingSession"]] = relationship("ParkingSession", back_populates="reservation")


# ==============================================================================
# 6. PHIÊN GỬI XE (PARKING SESSIONS)
# ==============================================================================

class ParkingSession(Base):
    __tablename__ = "parking_sessions"
    __table_args__ = (
        CheckConstraint("exit_at IS NULL OR exit_at >= entry_at", name="chk_session_time_valid"),
        Index("idx_sessions_vehicle_status", "vehicle_id", "status"),
        Index("idx_sessions_entry_time", "entry_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    session_code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)
    vehicle_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("vehicles.id", ondelete="RESTRICT"), nullable=False
    )
    slot_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("parking_slots.id", ondelete="RESTRICT"), nullable=False
    )
    reservation_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("reservations.id", ondelete="SET NULL"), nullable=True, unique=True
    )
    entry_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    exit_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    entry_plate_photo_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    exit_plate_photo_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(30), default="OPEN", nullable=False) # OPEN, AWAITING_PAYMENT, CLOSED, EXCEPTION
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    # Relationships
    vehicle: Mapped[Vehicle] = relationship("Vehicle", back_populates="sessions")
    slot: Mapped[ParkingSlot] = relationship("ParkingSlot", back_populates="sessions")
    reservation: Mapped[Optional[Reservation]] = relationship("Reservation", back_populates="session")
    invoice: Mapped[Optional["Invoice"]] = relationship("Invoice", back_populates="session", uselist=False)


# ==============================================================================
# 7. HÓA ĐƠN & THANH TOÁN (INVOICES & PAYMENTS)
# ==============================================================================

class Invoice(Base):
    __tablename__ = "invoices"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    invoice_code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)
    session_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("parking_sessions.id", ondelete="RESTRICT"), unique=True, nullable=False
    )
    pricing_rule_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("pricing_rules.id", ondelete="SET NULL"), nullable=True
    )
    pricing_snapshot: Mapped[dict] = mapped_column(JSONB, nullable=False)
    duration_minutes: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    subtotal: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    discount: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    total_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="UNPAID", nullable=False, index=True) # UNPAID, PAID, CANCELLED, REFUNDED
    issued_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    paid_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    # Relationships
    session: Mapped[ParkingSession] = relationship("ParkingSession", back_populates="invoice")
    pricing_rule: Mapped[Optional[PricingRule]] = relationship("PricingRule", back_populates="invoices")
    payments: Mapped[List["Payment"]] = relationship("Payment", back_populates="invoice")


class Payment(Base):
    __tablename__ = "payments"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    invoice_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("invoices.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    transaction_ref: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    payment_method: Mapped[str] = mapped_column(String(50), nullable=False) # CASH, MOCK_QR, MOCK_VNPAY
    status: Mapped[str] = mapped_column(String(30), default="PENDING", nullable=False) # PENDING, SUCCESS, FAILED, REFUNDED
    provider_response: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    invoice: Mapped[Invoice] = relationship("Invoice", back_populates="payments")


# ==============================================================================
# 8. THIẾT BỊ MÔ PHỎNG & SỰ KIỆN (IOT DEVICES & SENSOR EVENTS)
# ==============================================================================

class Device(Base):
    __tablename__ = "devices"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    parking_lot_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("parking_lots.id", ondelete="CASCADE"), nullable=False
    )
    slot_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("parking_slots.id", ondelete="SET NULL"), nullable=True
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    device_type: Mapped[str] = mapped_column(String(50), nullable=False) # SLOT_SENSOR, BARRIER_ENTRY, BARRIER_EXIT, LPR_CAMERA
    status: Mapped[str] = mapped_column(String(30), default="ONLINE", nullable=False) # ONLINE, OFFLINE, ERROR, MAINTENANCE
    ip_address: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    last_heartbeat_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    parking_lot: Mapped[ParkingLot] = relationship("ParkingLot", back_populates="devices")
    slot: Mapped[Optional[ParkingSlot]] = relationship("ParkingSlot", back_populates="devices")
    events: Mapped[List["SensorEvent"]] = relationship("SensorEvent", back_populates="device", cascade="all, delete-orphan")


class SensorEvent(Base):
    __tablename__ = "sensor_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    device_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("devices.id", ondelete="CASCADE"), nullable=False, index=True
    )
    slot_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("parking_slots.id", ondelete="SET NULL"), nullable=True
    )
    event_type: Mapped[str] = mapped_column(String(50), nullable=False) # OCCUPIED, VACATED, BARRIER_OPEN, BARRIER_CLOSE
    payload: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    device: Mapped[Device] = relationship("Device", back_populates="events")


# ==============================================================================
# 9. NHẬT KÝ THAO TÁC & THÔNG BÁO (AUDIT LOGS & NOTIFICATIONS)
# ==============================================================================

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    actor_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    action: Mapped[str] = mapped_column(String(100), nullable=False)
    entity_type: Mapped[str] = mapped_column(String(50), nullable=False) # INVOICE, PARKING_SESSION, USER
    entity_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    old_values: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True)
    new_values: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True)
    reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    ip_address: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    actor: Mapped[Optional[User]] = relationship("User", back_populates="audit_logs")


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    type: Mapped[str] = mapped_column(String(50), default="INFO", nullable=False) # INFO, RESERVATION, PAYMENT, ALERT
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    user: Mapped[User] = relationship("User", back_populates="notifications")
