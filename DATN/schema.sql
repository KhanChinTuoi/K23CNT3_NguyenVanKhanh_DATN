-- ==============================================================================
-- ĐỒ ÁN TỐT NGHIỆP: HỆ THỐNG QUẢN LÝ BÃI ĐỖ XE THÔNG MINH (SMART PARKING)
-- HỆ QUẢN TRỊ CƠ SỞ DỮ LIỆU: PostgreSQL 14+
-- TẬP TIN: schema.sql (Tạo cấu trúc bảng, ràng buộc & chỉ mục)
-- ==============================================================================

-- 1. KÍCH HOẠT EXTENSIONS CẦN THIẾT
-- btree_gist: Cần thiết để tạo EXCLUDE CONSTRAINT chống trùng lấn thời gian đặt chỗ
CREATE EXTENSION IF NOT EXISTS "btree_gist";
-- pgcrypto: Cung cấp hàm sinh UUID ngẫu nhiên gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================================================
-- 2. PHÂN HỆ TÀI KHOẢN & PHÂN QUYỀN (A01 - A10)
-- ==============================================================================

-- Bảng Vai trò (Roles)
CREATE TABLE IF NOT EXISTS roles (
    id SERIAL PRIMARY KEY,
    code VARCHAR(50) NOT NULL UNIQUE,          -- 'ADMIN', 'STAFF', 'CUSTOMER'
    name VARCHAR(100) NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Bảng Người dùng (Users)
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

-- Bảng liên kết Người dùng - Vai trò (User Roles)
CREATE TABLE IF NOT EXISTS user_roles (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id INT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, role_id)
);

-- ==============================================================================
-- 3. PHÂN HỆ HẠ TẦNG BÃI XE, TẦNG, KHU VỰC & Ô ĐỖ (B01 - B10, C01 - C10)
-- ==============================================================================

-- Bảng Bãi xe (Parking Lots)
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

-- Bảng Tầng thuộc bãi xe (Parking Floors)
CREATE TABLE IF NOT EXISTS parking_floors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    parking_lot_id UUID NOT NULL REFERENCES parking_lots(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,                    -- Ví dụ: 'Tầng Hầm B1', 'Tầng Trệt'
    floor_number INT NOT NULL,                     -- -1, 0, 1, 2...
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_floor_lot_number UNIQUE (parking_lot_id, floor_number)
);

-- Bảng Khu vực thuộc tầng (Parking Zones)
CREATE TABLE IF NOT EXISTS parking_zones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    floor_id UUID NOT NULL REFERENCES parking_floors(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,                    -- Ví dụ: 'Khu A', 'Khu B'
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_zone_floor_name UNIQUE (floor_id, name)
);

-- Bảng Ô đỗ xe (Parking Slots)
CREATE TABLE IF NOT EXISTS parking_slots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    zone_id UUID NOT NULL REFERENCES parking_zones(id) ON DELETE CASCADE,
    code VARCHAR(50) NOT NULL,                     -- Ví dụ: 'A-01', 'B-12'
    vehicle_type VARCHAR(50) NOT NULL,             -- 'MOTORBIKE', 'CAR_4_SEAT', 'CAR_7_SEAT', 'ELECTRIC_CAR'
    status VARCHAR(30) NOT NULL DEFAULT 'AVAILABLE', -- 'AVAILABLE', 'RESERVED', 'OCCUPIED', 'MAINTENANCE'
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_slot_zone_code UNIQUE (zone_id, code)
);

-- ==============================================================================
-- 4. PHÂN HỆ QUẢN LÝ PHƯƠNG TIỆN (D01 - D10)
-- ==============================================================================

-- Bảng Phương tiện của khách hàng (Vehicles)
CREATE TABLE IF NOT EXISTS vehicles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    plate_number VARCHAR(30) NOT NULL,             -- Biển số hiển thị: '30A-123.45'
    plate_normalized VARCHAR(30) NOT NULL UNIQUE,  -- Chuẩn hóa: '30A12345' để truy vấn
    type VARCHAR(50) NOT NULL,                     -- 'MOTORBIKE', 'CAR_4_SEAT', 'CAR_7_SEAT', 'ELECTRIC_CAR'
    brand_model VARCHAR(100),                      -- Ví dụ: 'Honda SH', 'Mazda CX-5'
    color VARCHAR(50),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 5. PHÂN HỆ TÍNH PHÍ VÀ BIỂU GIÁ (H01 - H10)
-- ==============================================================================

-- Bảng Quy tắc giá (Pricing Rules)
CREATE TABLE IF NOT EXISTS pricing_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    parking_lot_id UUID NOT NULL REFERENCES parking_lots(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,                    -- Ví dụ: 'Giá tiêu chuẩn Ô tô 4 chỗ'
    vehicle_type VARCHAR(50) NOT NULL,             -- Loại xe áp dụng
    calculation_type VARCHAR(30) NOT NULL DEFAULT 'HOURLY', -- 'HOURLY', 'BLOCK', 'DAILY'
    rate NUMERIC(12, 2) NOT NULL,                  -- Đơn giá (VNĐ)
    block_minutes INT NOT NULL DEFAULT 60,         -- Độ dài 1 block tính tiền (phút)
    grace_period_minutes INT NOT NULL DEFAULT 15,  -- Thời gian ân hạn miễn phí (phút)
    min_fee NUMERIC(12, 2) NOT NULL DEFAULT 0,     -- Phí tối thiểu
    max_fee_per_day NUMERIC(12, 2),                -- Mức giá trần theo chu kỳ 24h
    effective_from TIMESTAMPTZ NOT NULL,           -- Thời gian bắt đầu có hiệu lực
    effective_to TIMESTAMPTZ,                      -- NULL nếu vô thời hạn
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 6. PHÂN HỆ ĐẶT CHỖ TRƯỚC (E01 - E10)
-- ==============================================================================

-- Bảng Đặt chỗ (Reservations)
CREATE TABLE IF NOT EXISTS reservations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_code VARCHAR(32) NOT NULL UNIQUE,  -- Mã đặt chỗ / QR demo: 'RSV-20261031-XXXX'
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE RESTRICT,
    slot_id UUID NOT NULL REFERENCES parking_slots(id) ON DELETE RESTRICT,
    start_at TIMESTAMPTZ NOT NULL,
    end_at TIMESTAMPTZ NOT NULL,
    check_in_deadline TIMESTAMPTZ,                 -- Hạn chót xe phải vào trước khi hủy
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING', -- 'PENDING', 'CONFIRMED', 'CANCELLED', 'EXPIRED', 'CHECKED_IN'
    cancellation_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    -- RÀNG BUỘC NGHIỆP VỤ 1: Thời điểm kết thúc phải sau thời điểm bắt đầu
    CONSTRAINT chk_reservation_time_valid CHECK (end_at > start_at),

    -- RÀNG BUỘC NGHIỆP VỤ 2: Chống 2 lượt đặt chỗ trùng ô & đè khoảng thời gian (PostgreSQL GiST)
    CONSTRAINT exclude_overlapping_reservations
    EXCLUDE USING gist (
        slot_id WITH =,
        tstzrange(start_at, end_at) WITH &&
    ) WHERE (status IN ('PENDING', 'CONFIRMED'))
);

-- ==============================================================================
-- 7. PHÂN HỆ XE VÀO/RA VÀ PHIÊN GỬI XE (F01 - F10)
-- ==============================================================================

-- Bảng Phiên gửi xe (Parking Sessions)
CREATE TABLE IF NOT EXISTS parking_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_code VARCHAR(32) NOT NULL UNIQUE,      -- Mã phiên / Mã vé: 'SES-20261031-XXXX'
    vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE RESTRICT,
    slot_id UUID NOT NULL REFERENCES parking_slots(id) ON DELETE RESTRICT,
    reservation_id UUID REFERENCES reservations(id) ON DELETE SET NULL, -- NULL nếu xe vãng lai
    entry_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    exit_at TIMESTAMPTZ,
    entry_plate_photo_url TEXT,                    -- Mô phỏng URL ảnh chụp camera lúc vào
    exit_plate_photo_url TEXT,                     -- Mô phỏng URL ảnh chụp camera lúc ra
    status VARCHAR(30) NOT NULL DEFAULT 'OPEN',    -- 'OPEN', 'AWAITING_PAYMENT', 'CLOSED', 'EXCEPTION'
    notes TEXT,                                    -- Ghi chú ngoại lệ của nhân viên
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    -- RÀNG BUỘC NGHIỆP VỤ 3: Giờ ra không được sớm hơn giờ vào
    CONSTRAINT chk_session_time_valid CHECK (exit_at IS NULL OR exit_at >= entry_at)
);

-- RÀNG BUỘC NGHIỆP VỤ 4: Partial Unique Index - Không cho phép 2 phiên OPEN cùng đỗ trên 1 ô
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_open_session_slot 
ON parking_sessions (slot_id) 
WHERE status = 'OPEN';

-- ==============================================================================
-- 8. PHÂN HỆ HÓA ĐƠN & THANH TOÁN (I01 - I10)
-- ==============================================================================

-- Bảng Hóa đơn (Invoices)
CREATE TABLE IF NOT EXISTS invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_code VARCHAR(32) NOT NULL UNIQUE,      -- 'INV-20261031-XXXX'
    session_id UUID NOT NULL UNIQUE REFERENCES parking_sessions(id) ON DELETE RESTRICT,
    pricing_rule_id UUID REFERENCES pricing_rules(id) ON DELETE SET NULL,
    -- Snapshot toàn bộ cách tính tiền để thay đổi biểu giá sau này không làm lệch lịch sử
    pricing_snapshot JSONB NOT NULL,
    duration_minutes INT NOT NULL DEFAULT 0,       -- Tổng thời gian gửi thực tế
    subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0,    -- Tiền trước giảm giá
    discount NUMERIC(12, 2) NOT NULL DEFAULT 0,    -- Giảm trừ
    total_amount NUMERIC(12, 2) NOT NULL,          -- Tổng tiền phải trả
    status VARCHAR(30) NOT NULL DEFAULT 'UNPAID',  -- 'UNPAID', 'PAID', 'CANCELLED', 'REFUNDED'
    issued_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    paid_at TIMESTAMPTZ
);

-- Bảng Giao dịch Thanh toán giả lập (Payments)
CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE RESTRICT,
    transaction_ref VARCHAR(100) NOT NULL UNIQUE,  -- Mã giao dịch giả lập / Idempotency Key
    amount NUMERIC(12, 2) NOT NULL,
    payment_method VARCHAR(50) NOT NULL,           -- 'CASH', 'MOCK_QR', 'MOCK_VNPAY'
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING', -- 'PENDING', 'SUCCESS', 'FAILED', 'REFUNDED'
    provider_response JSONB,                       -- Dữ liệu phản hồi mô phỏng
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 9. PHÂN HỆ THIẾT BỊ IOT MÔ PHỎNG & SỰ KIỆN (G01 - G06)
-- ==============================================================================

-- Bảng Thiết bị mô phỏng (Devices)
CREATE TABLE IF NOT EXISTS devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    parking_lot_id UUID NOT NULL REFERENCES parking_lots(id) ON DELETE CASCADE,
    slot_id UUID REFERENCES parking_slots(id) ON DELETE SET NULL, -- NULL nếu là Barrier/Camera cổng
    name VARCHAR(100) NOT NULL,                    -- Ví dụ: 'Barrier Cổng Vào 1', 'Cảm biến Ô A-01'
    device_type VARCHAR(50) NOT NULL,              -- 'SLOT_SENSOR', 'BARRIER_ENTRY', 'BARRIER_EXIT', 'LPR_CAMERA'
    status VARCHAR(30) NOT NULL DEFAULT 'ONLINE',  -- 'ONLINE', 'OFFLINE', 'ERROR', 'MAINTENANCE'
    ip_address VARCHAR(50),
    last_heartbeat_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Bảng Sự kiện thiết bị / Cảm biến (Sensor Events)
CREATE TABLE IF NOT EXISTS sensor_events (
    id BIGSERIAL PRIMARY KEY,
    device_id UUID NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
    slot_id UUID REFERENCES parking_slots(id) ON DELETE SET NULL,
    event_type VARCHAR(50) NOT NULL,               -- 'OCCUPIED', 'VACATED', 'BARRIER_OPEN', 'BARRIER_CLOSE'
    payload JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 10. PHÂN HỆ AUDIT LOG, THÔNG BÁO & HỖ TRỢ (K01 - K10, L04 - L05)
-- ==============================================================================

-- Bảng Nhật ký thao tác quản trị & nghiệp vụ nhạy cảm (Audit Logs)
CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGSERIAL PRIMARY KEY,
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,                  -- Ví dụ: 'ADJUST_FEE', 'FORCE_OPEN_BARRIER', 'LOCK_USER'
    entity_type VARCHAR(50) NOT NULL,              -- 'INVOICE', 'PARKING_SESSION', 'USER', 'DEVICE'
    entity_id VARCHAR(100),
    old_values JSONB,
    new_values JSONB,
    reason TEXT,
    ip_address VARCHAR(50),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Bảng Thông báo người dùng (Notifications)
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    content TEXT NOT NULL,
    type VARCHAR(50) NOT NULL DEFAULT 'INFO',      -- 'INFO', 'RESERVATION', 'PAYMENT', 'ALERT'
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 11. CÁC CHỈ MỤC TỐI ƯU HIỆU NĂNG TRUY VẤN (INDEXES)
-- ==============================================================================

-- Tối ưu tìm kiếm và đăng nhập người dùng
CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
CREATE INDEX IF NOT EXISTS idx_users_status ON users (status);

-- Tối ưu tra cứu phương tiện và biển số xe
CREATE INDEX IF NOT EXISTS idx_vehicles_plate_norm ON vehicles (plate_normalized);
CREATE INDEX IF NOT EXISTS idx_vehicles_user_id ON vehicles (user_id);

-- Tối ưu tra cứu ô đỗ trống theo phân khu và loại xe
CREATE INDEX IF NOT EXISTS idx_slots_zone_status_type ON parking_slots (zone_id, status, vehicle_type);

-- Tối ưu tìm kiếm đặt chỗ theo khoảng thời gian và người dùng
CREATE INDEX IF NOT EXISTS idx_reservations_user_status ON reservations (user_id, status);
CREATE INDEX IF NOT EXISTS idx_reservations_slot_time ON reservations (slot_id, start_at, end_at);

-- Tối ưu kiểm tra phiên gửi xe đang mở và tra cứu theo xe
CREATE INDEX IF NOT EXISTS idx_sessions_vehicle_status ON parking_sessions (vehicle_id, status);
CREATE INDEX IF NOT EXISTS idx_sessions_entry_time ON parking_sessions (entry_at);

-- Tối ưu tra cứu hóa đơn và thanh toán
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices (status);
CREATE INDEX IF NOT EXISTS idx_payments_invoice ON payments (invoice_id);
CREATE INDEX IF NOT EXISTS idx_payments_transaction_ref ON payments (transaction_ref);

-- Tối ưu nhật ký audit và sự kiện thiết bị
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON audit_logs (actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sensor_events_device ON sensor_events (device_id, created_at DESC);
