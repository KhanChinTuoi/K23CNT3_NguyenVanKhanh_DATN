-- ==============================================================================
-- ĐỒ ÁN TỐT NGHIỆP: HỆ THỐNG QUẢN LÝ BÃI ĐỖ XE THÔNG MINH (SMART PARKING)
-- HỆ QUẢN TRỊ CƠ SỞ DỮ LIỆU: PostgreSQL 14+
-- TẬP TIN: schema.sql (Tạo cấu trúc bảng, ràng buộc & chỉ mục)
-- ==============================================================================

-- 1. KÍCH HOẠT EXTENSIONS CẦN THIẾT
CREATE EXTENSION IF NOT EXISTS "btree_gist";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================================================
-- 2. PHÂN HỆ TÀI KHOẢN & PHÂN QUYỀN (A01 - A10)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS roles (
    id SERIAL PRIMARY KEY,
    code VARCHAR(50) NOT NULL UNIQUE,          -- 'ADMIN', 'STAFF', 'CUSTOMER'
    name VARCHAR(100) NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    phone_number VARCHAR(20),
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE', -- 'ACTIVE', 'INACTIVE', 'LOCKED'
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_roles (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id INT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, role_id)
);

-- ==============================================================================
-- 3. PHÂN HỆ HẠ TẦNG BÃI XE, TẦNG, KHU VỰC & Ô ĐỖ (B01 - B10, C01 - C10)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS parking_lots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    address TEXT NOT NULL,
    description TEXT,
    total_capacity INT NOT NULL DEFAULT 0,
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE', -- 'ACTIVE', 'SUSPENDED', 'MAINTENANCE'
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS parking_floors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    parking_lot_id UUID NOT NULL REFERENCES parking_lots(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    floor_number INT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_floor_lot_number UNIQUE (parking_lot_id, floor_number)
);

CREATE TABLE IF NOT EXISTS parking_zones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    floor_id UUID NOT NULL REFERENCES parking_floors(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_zone_floor_name UNIQUE (floor_id, name)
);

CREATE TABLE IF NOT EXISTS parking_slots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    zone_id UUID NOT NULL REFERENCES parking_zones(id) ON DELETE CASCADE,
    code VARCHAR(50) NOT NULL,
    vehicle_type VARCHAR(50) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'AVAILABLE',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_slot_zone_code UNIQUE (zone_id, code)
);

-- ==============================================================================
-- 4. PHÂN HỆ QUẢN LÝ PHƯƠNG TIỆN (D01 - D10)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS vehicles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    plate_number VARCHAR(30) NOT NULL,
    plate_normalized VARCHAR(30) NOT NULL UNIQUE,
    type VARCHAR(50) NOT NULL,
    brand_model VARCHAR(100),
    color VARCHAR(50),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 5. PHÂN HỆ TÍNH PHÍ VÀ BIỂU GIÁ (H01 - H10)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS pricing_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    parking_lot_id UUID NOT NULL REFERENCES parking_lots(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    vehicle_type VARCHAR(50) NOT NULL,
    calculation_type VARCHAR(30) NOT NULL DEFAULT 'HOURLY',
    rate NUMERIC(12, 2) NOT NULL,
    block_minutes INT NOT NULL DEFAULT 60,
    grace_period_minutes INT NOT NULL DEFAULT 15,
    min_fee NUMERIC(12, 2) NOT NULL DEFAULT 0,
    max_fee_per_day NUMERIC(12, 2),
    effective_from TIMESTAMPTZ NOT NULL,
    effective_to TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 6. PHÂN HỆ ĐẶT CHỖ TRƯỚC (E01 - E10)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS reservations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_code VARCHAR(32) NOT NULL UNIQUE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE RESTRICT,
    slot_id UUID NOT NULL REFERENCES parking_slots(id) ON DELETE RESTRICT,
    start_at TIMESTAMPTZ NOT NULL,
    end_at TIMESTAMPTZ NOT NULL,
    check_in_deadline TIMESTAMPTZ,
    status VARCHAR(30) NOT NULL DEFAULT 'CONFIRMED',
    cancellation_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT chk_reservation_time_valid CHECK (end_at > start_at),
    CONSTRAINT exclude_overlapping_reservations
    EXCLUDE USING gist (
        slot_id WITH =,
        tstzrange(start_at, end_at) WITH &&
    ) WHERE (status = 'CONFIRMED')
);

-- ==============================================================================
-- 7. PHÂN HỆ XE VÀO/RA VÀ PHIÊN GỬI XE (F01 - F10)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS parking_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_code VARCHAR(32) NOT NULL UNIQUE,
    vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE RESTRICT,
    slot_id UUID NOT NULL REFERENCES parking_slots(id) ON DELETE RESTRICT,
    reservation_id UUID REFERENCES reservations(id) ON DELETE SET NULL,
    entry_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    exit_at TIMESTAMPTZ,
    entry_plate_photo_url TEXT,
    exit_plate_photo_url TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'OPEN',
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_session_time_valid CHECK (exit_at IS NULL OR exit_at >= entry_at)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_open_session_slot 
ON parking_sessions (slot_id) 
WHERE status = 'OPEN';

-- ==============================================================================
-- 8. PHÂN HỆ HÓA ĐƠN & THANH TOÁN (I01 - I10)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_code VARCHAR(32) NOT NULL UNIQUE,
    session_id UUID NOT NULL UNIQUE REFERENCES parking_sessions(id) ON DELETE RESTRICT,
    pricing_rule_id UUID REFERENCES pricing_rules(id) ON DELETE SET NULL,
    pricing_snapshot JSONB NOT NULL,
    duration_minutes INT NOT NULL DEFAULT 0,
    subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0,
    discount NUMERIC(12, 2) NOT NULL DEFAULT 0,
    total_amount NUMERIC(12, 2) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'UNPAID',
    issued_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    paid_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE RESTRICT,
    transaction_ref VARCHAR(100) NOT NULL UNIQUE,
    amount NUMERIC(12, 2) NOT NULL,
    payment_method VARCHAR(50) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    provider_response JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 9. PHÂN HỆ THIẾT BỊ IOT MÔ PHỎNG & SỰ KIỆN (G01 - G06)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    parking_lot_id UUID NOT NULL REFERENCES parking_lots(id) ON DELETE CASCADE,
    slot_id UUID REFERENCES parking_slots(id) ON DELETE SET NULL,
    name VARCHAR(100) NOT NULL,
    device_type VARCHAR(50) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'ONLINE',
    ip_address VARCHAR(50),
    last_heartbeat_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sensor_events (
    id BIGSERIAL PRIMARY KEY,
    device_id UUID NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
    slot_id UUID REFERENCES parking_slots(id) ON DELETE SET NULL,
    event_type VARCHAR(50) NOT NULL,
    payload JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 10. PHÂN HỆ AUDIT LOG, THÔNG BÁO & HỖ TRỢ (K01 - K10, L04 - L05)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGSERIAL PRIMARY KEY,
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id VARCHAR(100),
    old_values JSONB,
    new_values JSONB,
    reason TEXT,
    ip_address VARCHAR(50),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    content TEXT NOT NULL,
    type VARCHAR(50) NOT NULL DEFAULT 'INFO',
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 11. PHÂN HỆ CẤU HÌNH HỆ THỐNG (tham số nghiệp vụ dùng chung)
-- Quy ước: chỉ tồn tại duy nhất một bản ghi (id = 1).
-- ==============================================================================

CREATE TABLE IF NOT EXISTS system_settings (
    id INT PRIMARY KEY DEFAULT 1,
    max_reservation_lead_hours INT NOT NULL DEFAULT 24,
    check_in_grace_period_minutes INT NOT NULL DEFAULT 15,
    exit_grace_period_minutes INT NOT NULL DEFAULT 10,
    company_name VARCHAR(200) NOT NULL DEFAULT 'Smart Parking',
    hotline VARCHAR(50) NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    tax_code VARCHAR(50),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_system_settings_singleton CHECK (id = 1)
);

-- ==============================================================================
-- 12. CÁC CHỈ MỤC TỐI ƯU HIỆU NĂNG TRUY VẤN (INDEXES)
-- ==============================================================================

CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
CREATE INDEX IF NOT EXISTS idx_users_status ON users (status);
CREATE INDEX IF NOT EXISTS idx_vehicles_plate_norm ON vehicles (plate_normalized);
CREATE INDEX IF NOT EXISTS idx_vehicles_user_id ON vehicles (user_id);
CREATE INDEX IF NOT EXISTS idx_slots_zone_status_type ON parking_slots (zone_id, status, vehicle_type);
CREATE INDEX IF NOT EXISTS idx_reservations_user_status ON reservations (user_id, status);
CREATE INDEX IF NOT EXISTS idx_reservations_slot_time ON reservations (slot_id, start_at, end_at);
CREATE INDEX IF NOT EXISTS idx_sessions_vehicle_status ON parking_sessions (vehicle_id, status);
CREATE INDEX IF NOT EXISTS idx_sessions_entry_time ON parking_sessions (entry_at);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices (status);
CREATE INDEX IF NOT EXISTS idx_payments_invoice ON payments (invoice_id);
CREATE INDEX IF NOT EXISTS idx_payments_transaction_ref ON payments (transaction_ref);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON audit_logs (actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sensor_events_device ON sensor_events (device_id, created_at DESC);
