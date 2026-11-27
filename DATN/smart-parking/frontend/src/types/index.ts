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
// - PENDING: Đang xác nhận — khách vừa đặt trước, chờ nhân viên duyệt mã đặt chỗ
// - CONFIRMED: Đã xác nhận — mã đặt chỗ đã được duyệt tại quầy, giữ ô cho xe
// - OCCUPIED: Đã có xe — xe đã check-in vào ô
// - MAINTENANCE: Đang bảo trì
export type SlotStatus = 'AVAILABLE' | 'OCCUPIED' | 'PENDING' | 'CONFIRMED' | 'MAINTENANCE';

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
  // QR xác nhận đặt chỗ (xuất trình tại quầy để nhân viên duyệt: ô PENDING → CONFIRMED)
  confirm_code?: string;
  // QR vào cổng (quét tại barrier vào, chỉ hợp lệ khi đặt chỗ ĐÃ được duyệt: ô CONFIRMED → OCCUPIED)
  entry_code?: string;
  user_id: string;
  vehicle_id: string;
  slot_id: string;
  start_at: string;
  end_at: string;
  check_in_deadline?: string;
  status: 'PENDING' | 'CONFIRMED' | 'CHECKED_IN' | 'CANCELLED' | 'EXPIRED';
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
}

// Trạng thái sống của xe theo dòng đặt chỗ/phiên gửi:
// - IDLE: Chưa có hoạt động
// - PENDING: Đang xác nhận đặt chỗ (chờ nhân viên duyệt mã)
// - CONFIRMED: Đã xác nhận giữ chỗ (đã duyệt tại quầy, chưa vào bãi)
// - PARKED: Đã giữ chỗ / đang gửi xe trong bãi
export type VehicleLiveStatus = 'IDLE' | 'PENDING' | 'CONFIRMED' | 'PARKED';

export interface VehicleStateInfo {
  status: VehicleLiveStatus;
  slot_code?: string;
  session_code?: string;
  reservation?: Reservation;
}

// Phân loại mã QR theo từng bước nghiệp vụ:
// - CONFIRM: QR xác nhận đặt chỗ (xuất trình tại quầy để duyệt)
// - ENTRY: QR vào cổng (quét tại barrier vào sau khi đã duyệt)
// - EXIT: QR ra cổng (quét tại barrier ra khi xe đang gửi)
export type QRKind = 'CONFIRM' | 'ENTRY' | 'EXIT';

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
  payment_method?: 'CASH' | 'MOCK_QR' | 'MOCK_VNPAY';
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
}
