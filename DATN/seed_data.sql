-- ==============================================================================
-- ĐỒ ÁN TỐT NGHIỆP: HỆ THỐNG QUẢN LÝ BÃI ĐỖ XE THÔNG MINH (SMART PARKING)
-- TẬP TIN: seed_data.sql (Dữ liệu mẫu khởi tạo phục vụ phát triển & bảo vệ đồ án)
-- ==============================================================================

-- 1. KHỞI TẠO VAI TRÒ HỆ THỐNG
INSERT INTO roles (id, code, name, description) VALUES 
(1, 'ADMIN', 'Quản trị viên', 'Toàn quyền cấu hình hệ thống, bãi xe, biểu giá và xem báo cáo'),
(2, 'STAFF', 'Nhân viên vận hành', 'Kiểm soát xe vào/ra, thu phí, xử lý sự cố tại cổng'),
(3, 'CUSTOMER', 'Khách hàng', 'Đăng ký xe, tìm kiếm chỗ, đặt chỗ và thanh toán hóa đơn')
ON CONFLICT (code) DO NOTHING;

-- 2. KHỞI TẠO TÀI KHOẢN MẪU
-- Mật khẩu mặc định cho tất cả tài khoản mẫu là: "Admin@123" hoặc "Password@123"
-- (Mã băm bcrypt chuẩn: $2b$12$K8yR2u/74u1YFq71dZf3s.z645ZJ57MszR10Mh2LdKxT1eF8vV8dK)
INSERT INTO users (id, email, password_hash, full_name, phone_number, status) VALUES 
('11111111-1111-1111-1111-111111111111', 'admin@parking.vn', '$2b$12$K8yR2u/74u1YFq71dZf3s.z645ZJ57MszR10Mh2LdKxT1eF8vV8dK', 'Trần Quản Trị (Admin)', '0901234567', 'ACTIVE'),
('22222222-2222-2222-2222-222222222222', 'staff01@parking.vn', '$2b$12$K8yR2u/74u1YFq71dZf3s.z645ZJ57MszR10Mh2LdKxT1eF8vV8dK', 'Nguyễn Văn An (Staff Cổng 1)', '0912345678', 'ACTIVE'),
('33333333-3333-3333-3333-333333333333', 'customer01@gmail.com', '$2b$12$K8yR2u/74u1YFq71dZf3s.z645ZJ57MszR10Mh2LdKxT1eF8vV8dK', 'Lê Khách Hàng (Xe Ô tô)', '0988888888', 'ACTIVE'),
('44444444-4444-4444-4444-444444444444', 'customer02@gmail.com', '$2b$12$K8yR2u/74u1YFq71dZf3s.z645ZJ57MszR10Mh2LdKxT1eF8vV8dK', 'Phạm Thị Mai (Xe máy)', '0977777777', 'ACTIVE')
ON CONFLICT (email) DO NOTHING;

-- Gán vai trò cho người dùng
INSERT INTO user_roles (user_id, role_id) VALUES 
('11111111-1111-1111-1111-111111111111', 1), -- Admin
('22222222-2222-2222-2222-222222222222', 2), -- Staff
('33333333-3333-3333-3333-333333333333', 3), -- Customer 1
('44444444-4444-4444-4444-444444444444', 3)  -- Customer 2
ON CONFLICT DO NOTHING;

-- 3. KHỞI TẠO HẠ TẦNG BÃI ĐỖ XE
-- Bãi xe trung tâm
INSERT INTO parking_lots (id, name, address, description, total_capacity, status) VALUES 
('aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Bãi Đỗ Xe Thông Minh Bách Khoa', 'Số 1 Đại Cồ Việt, Hai Bà Trưng, Hà Nội', 'Bãi đỗ xe thông minh mô phỏng IoT 2 tầng hầm hiện đại', 100, 'ACTIVE')
ON CONFLICT DO NOTHING;

-- Tầng hầm B1 và B2
INSERT INTO parking_floors (id, parking_lot_id, name, floor_number, status) VALUES 
('bbbbbbb1-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Tầng Hầm B1', -1, 'ACTIVE'),
('bbbbbbb2-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Tầng Hầm B2', -2, 'ACTIVE')
ON CONFLICT DO NOTHING;

-- Phân khu ô đỗ
INSERT INTO parking_zones (id, floor_id, name, description) VALUES 
('ccccccc1-cccc-cccc-cccc-cccccccccccc', 'bbbbbbb1-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Khu A - Ô tô 4 chỗ', 'Dành riêng cho xe con dưới 5 chỗ'),
('ccccccc2-cccc-cccc-cccc-cccccccccccc', 'bbbbbbb1-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Khu B - Xe máy & Xe điện', 'Khu vực đỗ xe máy hai bánh'),
('ccccccc3-cccc-cccc-cccc-cccccccccccc', 'bbbbbbb2-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Khu C - Ô tô 7 chỗ & SUV', 'Dành cho xe kích thước lớn'),
('ccccccc4-cccc-cccc-cccc-cccccccccccc', 'bbbbbbb2-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Khu D - Trạm sạc Ô tô điện', 'Trang bị trụ sạc mô phỏng')
ON CONFLICT DO NOTHING;

-- Khởi tạo danh sách Ô đỗ mẫu
INSERT INTO parking_slots (id, zone_id, code, vehicle_type, status) VALUES 
-- Khu A: Ô tô 4 chỗ
('ddddddd1-dddd-dddd-dddd-dddddddddddd', 'ccccccc1-cccc-cccc-cccc-cccccccccccc', 'A-01', 'CAR_4_SEAT', 'OCCUPIED'),
('ddddddd2-dddd-dddd-dddd-dddddddddddd', 'ccccccc1-cccc-cccc-cccc-cccccccccccc', 'A-02', 'CAR_4_SEAT', 'RESERVED'),
('ddddddd3-dddd-dddd-dddd-dddddddddddd', 'ccccccc1-cccc-cccc-cccc-cccccccccccc', 'A-03', 'CAR_4_SEAT', 'AVAILABLE'),
('ddddddd4-dddd-dddd-dddd-dddddddddddd', 'ccccccc1-cccc-cccc-cccc-cccccccccccc', 'A-04', 'CAR_4_SEAT', 'AVAILABLE'),
('ddddddd5-dddd-dddd-dddd-dddddddddddd', 'ccccccc1-cccc-cccc-cccc-cccccccccccc', 'A-05', 'CAR_4_SEAT', 'MAINTENANCE'),

-- Khu B: Xe máy
('ddddddd6-dddd-dddd-dddd-dddddddddddd', 'ccccccc2-cccc-cccc-cccc-cccccccccccc', 'B-01', 'MOTORBIKE', 'AVAILABLE'),
('ddddddd7-dddd-dddd-dddd-dddddddddddd', 'ccccccc2-cccc-cccc-cccc-cccccccccccc', 'B-02', 'MOTORBIKE', 'AVAILABLE'),
('ddddddd8-dddd-dddd-dddd-dddddddddddd', 'ccccccc2-cccc-cccc-cccc-cccccccccccc', 'B-03', 'MOTORBIKE', 'AVAILABLE'),

-- Khu C: Ô tô 7 chỗ
('ddddddd9-dddd-dddd-dddd-dddddddddddd', 'ccccccc3-cccc-cccc-cccc-cccccccccccc', 'C-01', 'CAR_7_SEAT', 'AVAILABLE'),
('dddddda0-dddd-dddd-dddd-dddddddddddd', 'ccccccc3-cccc-cccc-cccc-cccccccccccc', 'C-02', 'CAR_7_SEAT', 'AVAILABLE')
ON CONFLICT DO NOTHING;

-- 4. KHỞI TẠO QUY TẮC BIỂU GIÁ (PRICING RULES)
INSERT INTO pricing_rules (id, parking_lot_id, name, vehicle_type, calculation_type, rate, block_minutes, grace_period_minutes, min_fee, max_fee_per_day, effective_from, is_active) VALUES 
('eeeeeee1-eeee-eeee-eeee-eeeeeeeeeeee', 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Biểu giá Xe máy tiêu chuẩn', 'MOTORBIKE', 'HOURLY', 5000.00, 60, 15, 5000.00, 30000.00, '2026-01-01 00:00:00+07', TRUE),
('eeeeeee2-eeee-eeee-eeee-eeeeeeeeeeee', 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Biểu giá Ô tô 4 chỗ tiêu chuẩn', 'CAR_4_SEAT', 'HOURLY', 20000.00, 60, 15, 20000.00, 150000.00, '2026-01-01 00:00:00+07', TRUE),
('eeeeeee3-eeee-eeee-eeee-eeeeeeeeeeee', 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Biểu giá Ô tô 7 chỗ & SUV', 'CAR_7_SEAT', 'HOURLY', 25000.00, 60, 15, 25000.00, 20000.00, '2026-01-01 00:00:00+07', TRUE)
ON CONFLICT DO NOTHING;

-- 5. KHỞI TẠO PHƯƠNG TIỆN CỦA KHÁCH HÀNG
INSERT INTO vehicles (id, user_id, plate_number, plate_normalized, type, brand_model, color) VALUES 
('fffffff1-ffff-ffff-ffff-ffffffffffff', '33333333-3333-3333-3333-333333333333', '30A-888.88', '30A88888', 'CAR_4_SEAT', 'Mazda 3', 'Trắng'),
('fffffff2-ffff-ffff-ffff-ffffffffffff', '33333333-3333-3333-3333-333333333333', '29V1-678.90', '29V167890', 'MOTORBIKE', 'Honda SH 150i', 'Đen'),
('fffffff3-ffff-ffff-ffff-ffffffffffff', '44444444-4444-4444-4444-444444444444', '30E-123.45', '30E12345', 'CAR_4_SEAT', 'Toyota Vios', 'Bạc')
ON CONFLICT DO NOTHING;

-- 6. KHỞI TẠO THIẾT BỊ MÔ PHỎNG (IOT DEVICES)
INSERT INTO devices (id, parking_lot_id, slot_id, name, device_type, status, ip_address, last_heartbeat_at) VALUES 
('10101010-1010-1010-1010-101010101010', 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', NULL, 'Barrier Cổng Vào 01', 'BARRIER_ENTRY', 'ONLINE', '192.168.1.101', CURRENT_TIMESTAMP),
('20202020-2020-2020-2020-202020202020', 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', NULL, 'Camera Nhận Diện Biển Vào', 'LPR_CAMERA', 'ONLINE', '192.168.1.102', CURRENT_TIMESTAMP),
('30303030-3030-3030-3030-303030303030', 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', NULL, 'Barrier Cổng Ra 01', 'BARRIER_EXIT', 'ONLINE', '192.168.1.103', CURRENT_TIMESTAMP),
('40404040-4040-4040-4040-404040404040', 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'ddddddd1-dddd-dddd-dddd-dddddddddddd', 'Cảm biến Ô A-01', 'SLOT_SENSOR', 'ONLINE', '192.168.1.201', CURRENT_TIMESTAMP),
('50505050-5050-5050-5050-505050505050', 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'ddddddd2-dddd-dddd-dddd-dddddddddddd', 'Cảm biến Ô A-02', 'SLOT_SENSOR', 'ONLINE', '192.168.1.202', CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;

-- 7. KHỞI TẠO 1 ĐẶT CHỖ MẪU (RESERVATION)
INSERT INTO reservations (id, reservation_code, user_id, vehicle_id, slot_id, start_at, end_at, check_in_deadline, status) VALUES 
('77777777-7777-7777-7777-777777777777', 'RSV-20261031-8888', '33333333-3333-3333-3333-333333333333', 'fffffff1-ffff-ffff-ffff-ffffffffffff', 'ddddddd2-dddd-dddd-dddd-dddddddddddd', 
 CURRENT_TIMESTAMP + INTERVAL '1 hour', CURRENT_TIMESTAMP + INTERVAL '4 hour', CURRENT_TIMESTAMP + INTERVAL '1 hour 30 minute', 'CONFIRMED')
ON CONFLICT DO NOTHING;

-- 8. KHỞI TẠO 1 PHIÊN ĐANG GỬI (OPEN SESSION TẠI Ô A-01)
INSERT INTO parking_sessions (id, session_code, vehicle_id, slot_id, reservation_id, entry_at, status) VALUES 
('88888888-8888-8888-8888-888888888888', 'SES-20261031-0001', 'fffffff3-ffff-ffff-ffff-ffffffffffff', 'ddddddd1-dddd-dddd-dddd-dddddddddddd', NULL, 
 CURRENT_TIMESTAMP - INTERVAL '2 hour 30 minute', 'OPEN')
ON CONFLICT DO NOTHING;
