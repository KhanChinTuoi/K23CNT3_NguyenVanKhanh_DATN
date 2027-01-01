import { PricingRule, Promotion } from '../types';

// Biểu giá + khuyến mãi dùng chung cho mọi luồng tính phí (khách có tài khoản,
// khách vãng lai, nhân viên cổng, admin mô phỏng).

// Chọn biểu giá đang hiệu lực ĐÚNG loại xe — không rơi về biểu giá loại xe khác
// (tránh xe máy bị tính theo tiền ô tô khi ra bãi).
export function resolvePricingRule(
  vehicleType: string | undefined,
  rules: PricingRule[]
): PricingRule | undefined {
  const now = Date.now();
  return rules.find(
    (r) =>
      r.vehicle_type === vehicleType &&
      r.is_active !== false &&
      (!r.effective_from || new Date(r.effective_from).getTime() <= now) &&
      (!r.effective_to || new Date(r.effective_to).getTime() > now)
  );
}

// Khung giờ [start, end) theo giờ địa phương. end < start → khung qua đêm.
export function isWithinHourWindow(startHour: number, endHour: number, at: Date = new Date()): boolean {
  const h = at.getHours();
  if (startHour === endHour) return true; // khung cả ngày
  if (startHour < endHour) return h >= startHour && h < endHour;
  return h >= startHour || h < endHour; // qua đêm, vd 22 → 6
}

// Khuyến mãi đang hiệu lực cho loại xe tại thời điểm `at`.
// Trùng nhiều khuyến mãi → lấy mức giảm cao nhất (không cộng dồn).
export function resolveActivePromotion(
  vehicleType: string | undefined,
  promotions: Promotion[],
  at: Date = new Date()
): Promotion | undefined {
  const matches = promotions.filter(
    (p) => p.is_active !== false && p.vehicle_type === vehicleType && isWithinHourWindow(p.start_hour, p.end_hour, at)
  );
  if (matches.length === 0) return undefined;
  return matches.reduce((best, p) => (p.discount_percent > best.discount_percent ? p : best), matches[0]);
}

export interface ParkingCharge {
  durationMin: number;
  rule?: PricingRule;
  promotion?: Promotion;
  subtotal: number; // phí gốc trước khuyến mãi
  discount: number; // số tiền được giảm
  total: number; // phí phải trả
}

// Tính phí đỗ xe = phí gốc (theo biểu giá đúng loại xe) − khuyến mãi theo khung giờ.
// Khuyến mãi áp theo thời điểm `at` (mặc định là lúc xe RA cổng).
export function calcSessionCharge(
  entryAt: string,
  vehicleType: string | undefined,
  rules: PricingRule[],
  promotions: Promotion[] = [],
  at: Date = new Date()
): ParkingCharge {
  const durationMin = Math.max(1, Math.floor((at.getTime() - new Date(entryAt).getTime()) / 60000));
  const rule = resolvePricingRule(vehicleType, rules);

  let subtotal = 0;
  if (rule && durationMin > rule.grace_period_minutes) {
    if (rule.calculation_type === 'BLOCK') {
      subtotal = Math.ceil(durationMin / (rule.block_minutes || 60)) * rule.rate;
    } else if (rule.calculation_type === 'DAILY') {
      subtotal = Math.ceil(durationMin / 1440) * rule.rate;
    } else {
      subtotal = Math.ceil(durationMin / 60) * rule.rate;
    }
    subtotal = Math.max(subtotal, rule.min_fee);
    if (rule.max_fee_per_day) {
      const days = Math.max(1, Math.ceil(durationMin / 1440));
      subtotal = Math.min(subtotal, rule.max_fee_per_day * days);
    }
  }

  const promotion = resolveActivePromotion(vehicleType, promotions, at);
  const discount = promotion ? Math.round((subtotal * promotion.discount_percent) / 100) : 0;
  const total = Math.max(0, subtotal - discount);

  return { durationMin, rule, promotion, subtotal, discount, total };
}
