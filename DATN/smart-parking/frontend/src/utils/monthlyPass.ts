import { MonthlyPass, MonthlyPassPlan, VehicleType } from '../types';

// Số ngày của một kỳ vé tháng (dùng chung cho mọi luồng đăng ký/gia hạn)
export const MONTHLY_PASS_DAYS = 30;

// Chuẩn hóa biển số để so khớp (bỏ ký tự phân cách, viết hoa)
export const normalizePlate = (plate?: string): string =>
  (plate || '').replace(/[^A-Z0-9]/gi, '').toUpperCase();

// Trạng thái sống của vé tại thời điểm `at`: vé hủy giữ nguyên, còn lại suy ra theo ngày hiệu lực
export function resolvePassStatus(pass: MonthlyPass, at: Date = new Date()): MonthlyPass['status'] {
  if (pass.status === 'CANCELLED') return 'CANCELLED';
  const t = at.getTime();
  const end = new Date(pass.end_date).getTime();
  if (t > end) return 'EXPIRED';
  return 'ACTIVE';
}

// Vé đang hiệu lực của một xe (ưu tiên vé có ngày kết thúc xa nhất)
export function getActiveMonthlyPass(
  vehicleId: string | undefined,
  passes: MonthlyPass[],
  at: Date = new Date()
): MonthlyPass | undefined {
  if (!vehicleId) return undefined;
  const active = passes.filter(
    (p) => p.vehicle_id === vehicleId && resolvePassStatus(p, at) === 'ACTIVE'
  );
  if (active.length === 0) return undefined;
  return active.reduce((best, p) =>
    new Date(p.end_date).getTime() > new Date(best.end_date).getTime() ? p : best
  );
}

// Kiểm tra nhanh xe có vé tháng đang hiệu lực hay không
export function hasActiveMonthlyPass(
  vehicleId: string | undefined,
  passes: MonthlyPass[],
  at: Date = new Date()
): boolean {
  return !!getActiveMonthlyPass(vehicleId, passes, at);
}

// Vé đang hiệu lực tra theo biển số — dùng cho phiên xe vãng lai / khách không khớp vehicle_id
export function getActivePassByPlate(
  plate: string | undefined,
  passes: MonthlyPass[],
  at: Date = new Date()
): MonthlyPass | undefined {
  const key = normalizePlate(plate);
  if (!key) return undefined;
  const active = passes.filter(
    (p) => normalizePlate(p.plate_number) === key && resolvePassStatus(p, at) === 'ACTIVE'
  );
  if (active.length === 0) return undefined;
  return active.reduce((best, p) =>
    new Date(p.end_date).getTime() > new Date(best.end_date).getTime() ? p : best
  );
}

// Giá vé tháng theo loại xe lấy từ bảng giá Admin cấu hình (bỏ qua gói đã tắt)
export function getMonthlyPassPrice(
  vehicleType: VehicleType | undefined,
  plans: MonthlyPassPlan[]
): number {
  if (!vehicleType) return 0;
  const plan = plans.find((p) => p.vehicle_type === vehicleType && p.is_active !== false);
  return plan?.price_per_month ?? 0;
}

// Mốc kết thúc mới khi mua/gia hạn `months` tháng kể từ `fromAt`.
// Nếu xe đang còn vé hiệu lực thì cộng dồn tiếp từ ngày hết hạn cũ.
export function computePassEndDate(fromAt: Date, months: number): string {
  const end = new Date(fromAt);
  end.setDate(end.getDate() + MONTHLY_PASS_DAYS * Math.max(1, months));
  return end.toISOString();
}

// Sinh mã vé tháng duy nhất theo ngày (MP-YYYYMMDD-XXXX)
export function genMonthlyPassCode(at: Date = new Date()): string {
  const datePart = at.toISOString().slice(0, 10).replace(/-/g, '');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `MP-${datePart}-${rand}`;
}
