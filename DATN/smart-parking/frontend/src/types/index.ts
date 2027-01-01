export interface Role {
  id: number;
  code: 'ADMIN' | 'STAFF' | 'CUSTOMER';
  name: string;
  description?: string;
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  phone_number?: string;
  status: 'ACTIVE' | 'INACTIVE' | 'LOCKED';
  roles: Role[];
  created_at: string;
  last_login_at?: string;
  // Số dư ví Smart Parking (VND) — nạp qua mock chuyển khoản / PayPal sandbox
  balance?: number;
}

export interface AuthToken {
  access_token: string;
  token_type: string;
  user: User;
}

export interface HealthStatus {
  status: string;
  app_name: string;
  environment: string;
  database_connected: boolean;
  version: string;
}

export type VehicleType = 'MOTORBIKE' | 'CAR_4_SEAT' | 'CAR_7_SEAT';

export interface ParkingLot {
  id: string;
  name: string;
  address: string;
  description?: string;
  total_capacity: number;
  status: 'ACTIVE' | 'SUSPENDED' | 'MAINTENANCE';
  available_slots?: number;
  created_at?: string;
}

export interface ParkingFloor {
  id: string;
  parking_lot_id: string;
  name: string;
  floor_number: number;
  status: 'ACTIVE' | 'SUSPENDED';
}

export interface ParkingZone {
  id: string;
  floor_id: string;
  name: string;
  description?: string;
}

// Trạng thái ô đỗ:
// - AVAILABLE: Trống, có thể nhận xe / đặt chỗ
// - RESERVED: Đã được giữ chỗ cho một lượt đặt trước (tự động có hiệu lực)
// - OCCUPIED: Đã có xe — xe đã check-in vào ô
// - MAINTENANCE: Đang bảo trì
export type SlotStatus = 'AVAILABLE' | 'OCCUPIED' | 'RESERVED' | 'MAINTENANCE';

export interface ParkingSlot {
  id: string;
  zone_id: string;
  code: string;
  vehicle_type: VehicleType;
  status: SlotStatus;
  zone_name?: string;
  floor_name?: string;
  current_session_code?: string;
  current_plate_number?: string;
}

export interface Vehicle {
  id: string;
  user_id: string;
  plate_number: string;
  plate_normalized: string;
  type: VehicleType;
  brand_model?: string;
  color?: string;
  owner_name?: string;
  owner_email?: string;
  created_at: string;
}

export interface Reservation {
  id: string;
  reservation_code: string;
  // Mã QR vào cổng (quét tại barrier vào để check-in: ô RESERVED → OCCUPIED)
  entry_code?: string;
  user_id: string;
  vehicle_id: string;
  slot_id: string;
  start_at: string;
  end_at: string;
  check_in_deadline?: string;
  // Vòng đời: CONFIRMED (tự động có hiệu lực ngay khi đặt) → CHECKED_IN → CANCELLED / EXPIRED
  status: 'CONFIRMED' | 'CHECKED_IN' | 'CANCELLED' | 'EXPIRED';
  cancellation_reason?: string;
  user_name?: string;
  plate_number?: string;
  slot_code?: string;
  created_at: string;
}

export interface ParkingSession {
  id: string;
  session_code: string;
  vehicle_id: string;
  slot_id: string;
  reservation_id?: string;
  entry_at: string;
  exit_at?: string;
  status: 'OPEN' | 'AWAITING_PAYMENT' | 'CLOSED' | 'EXCEPTION';
  plate_number?: string;
  slot_code?: string;
  vehicle_type?: VehicleType;
  duration_minutes?: number;
  notes?: string;
  // Phiên của khách vãng lai (không có tài khoản): vehicle_id là mã tổng hợp 'veh-guest'
  is_guest?: boolean;
}

// Trạng thái sống của xe theo dòng đặt chỗ/phiên gửi:
// - IDLE: Chưa có hoạt động
// - CONFIRMED: Đã có lượt đặt chỗ giữ ô (chưa vào bãi)
// - PARKED: Đang gửi xe trong bãi
export type VehicleLiveStatus = 'IDLE' | 'CONFIRMED' | 'PARKED';

export interface VehicleStateInfo {
  status: VehicleLiveStatus;
  slot_code?: string;
  session_code?: string;
  reservation?: Reservation;
}

// Phân loại mã QR theo từng bước nghiệp vụ:
// - ENTRY: QR vào cổng (quét tại barrier vào để check-in: ô RESERVED → OCCUPIED)
// - EXIT: QR ra cổng (quét tại barrier ra khi xe đang gửi)
export type QRKind = 'ENTRY' | 'EXIT';

// Phương thức thanh toán dùng chung cho hóa đơn & vé tháng.
// WALLET = trả bằng số dư ví Smart Parking (nạp trước).
export type PaymentMethod = 'CASH' | 'MOCK_QR' | 'MOCK_VNPAY' | 'WALLET';

export interface Invoice {
  id: string;
  invoice_code: string;
  session_id: string;
  pricing_rule_id?: string;
  pricing_snapshot: any;
  duration_minutes: number;
  subtotal: number;
  discount: number;
  total_amount: number;
  status: 'UNPAID' | 'PAID' | 'CANCELLED';
  issued_at: string;
  paid_at?: string;
  plate_number?: string;
  session_code?: string;
  payment_method?: PaymentMethod;
  transaction_ref?: string;
}

export interface PricingRule {
  id: string;
  parking_lot_id: string;
  name: string;
  vehicle_type: VehicleType;
  calculation_type: 'HOURLY' | 'BLOCK' | 'DAILY';
  rate: number;
  block_minutes: number;
  grace_period_minutes: number;
  min_fee: number;
  max_fee_per_day?: number;
  effective_from: string;
  effective_to?: string;
  is_active: boolean;
}

// Khuyến mãi theo khung giờ: trong khoảng [start_hour, end_hour) giảm discount_percent%
// cho một loại xe cụ thể. Nếu end_hour < start_hour → khung qua đêm (vd 22 → 6).
export interface Promotion {
  id: string;
  name: string;
  vehicle_type: VehicleType;
  start_hour: number; // 0-23
  end_hour: number; // 0-23
  discount_percent: number; // 0-100
  is_active: boolean;
}

// Bảng giá vé tháng theo loại xe (Admin cấu hình được)
export interface MonthlyPassPlan {
  id: string;
  vehicle_type: VehicleType;
  price_per_month: number;
  is_active: boolean;
}

// Vé tháng: gói đỗ xe trả trước theo tháng, gắn với 1 xe cụ thể.
// Khi xe còn vé hiệu lực (now trong [start_date, end_date]) thì phí ra cổng = 0.
export interface MonthlyPass {
  id: string;
  pass_code: string;
  user_id: string;
  vehicle_id: string;
  vehicle_type: VehicleType;
  plate_number: string;
  start_date: string; // ISO
  end_date: string; // ISO
  price: number;
  status: 'ACTIVE' | 'EXPIRED' | 'CANCELLED';
  created_at: string;
  payment_method?: PaymentMethod;
  user_name?: string;
  // 'CUSTOMER' khi khách tự đăng ký, 'ADMIN'/'STAFF' khi nhân viên bán vé tại quầy
  sold_by?: 'CUSTOMER' | 'ADMIN' | 'STAFF';
}

// Phương thức nạp tiền vào ví Smart Parking.
// MOCK_BANK = chuyển khoản ngân hàng mô phỏng; PAYPAL = PayPal Sandbox (USD quy đổi).
export type WalletTopUpMethod = 'MOCK_BANK' | 'CASH' | 'PAYPAL';

// Giao dịch ví: TOPUP (nạp tiền, amount > 0) hoặc PAYMENT (chi trả, amount < 0).
export interface WalletTransaction {
  id: string;
  user_id: string;
  type: 'TOPUP' | 'PAYMENT';
  amount: number; // VND: dương khi nạp, âm khi chi
  method: WalletTopUpMethod | 'WALLET';
  ref: string; // mã giao dịch hiển thị cho người dùng
  balance_after: number;
  description: string;
  created_at: string;
}


export interface AuditLog {
  id: number | string;
  actor_name: string;
  actor_email: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: string;
  ip_address: string;
  created_at: string;
}

export interface AdminDashboardMetrics {
  total_slots: number;
  available_slots: number;
  occupied_slots: number;
  maintenance_slots: number;
  reserved_slots: number;
  currently_parked: number;
  today_revenue: number;
  entries_today: number;
  exits_today: number;
  occupancy_rate: number;
}

export interface SystemSettings {
  max_reservation_lead_hours: number;
  check_in_grace_period_minutes: number;
  exit_grace_period_minutes: number;
  company_name: string;
  hotline: string;
  address: string;
  tax_code: string;
  // PayPal Sandbox: Client ID do Admin cấu hình để bật cổng nạp tiền quốc tế.
  paypal_client_id: string;
  // Tỷ giá quy đổi VND → USD khi thanh toán PayPal (số VND cho 1 USD).
  usd_exchange_rate: number;
}

// Thông báo cá nhân hiển thị ở chuông của CustomerNavbar (sinh động từ sự kiện thật)
export type NotificationKind = 'success' | 'info' | 'warning' | 'danger';

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  desc: string;
  created_at: string;
}
