import React, { useState } from 'react';
import {
  CircleDollarSign, Car, Bike, Clock, Calculator,
  Info, CheckCircle2, AlertCircle, ChevronDown, ChevronUp, Zap,
  Ticket, Percent
} from 'lucide-react';
import { PricingRule, Promotion, VehicleType } from '../../types';

interface CustomerPricingViewProps {
  pricingRules: PricingRule[];
  promotions: Promotion[];
}

const VEHICLE_TYPE_LABELS: Record<VehicleType, string> = {
  MOTORBIKE: 'Xe máy / Mô tô',
  CAR_4_SEAT: 'Ô tô 4 chỗ',
  CAR_7_SEAT: 'Ô tô 7 chỗ',
};

const VEHICLE_ICONS: Record<VehicleType, React.ReactNode> = {
  MOTORBIKE: <Bike className="w-5 h-5" />,
  CAR_4_SEAT: <Car className="w-5 h-5" />,
  CAR_7_SEAT: <Car className="w-5 h-5" />,
};

const RATE_COLORS: Record<VehicleType, { bg: string; border: string; badge: string; text: string }> = {
  MOTORBIKE: {
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    badge: 'bg-emerald-100 text-emerald-700 border-emerald-300',
    text: 'text-emerald-700',
  },
  CAR_4_SEAT: {
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    badge: 'bg-blue-100 text-blue-700 border-blue-300',
    text: 'text-blue-700',
  },
  CAR_7_SEAT: {
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    badge: 'bg-amber-100 text-amber-700 border-amber-300',
    text: 'text-amber-700',
  },
};

// Default pricing if no rules loaded
const DEFAULT_RULES: { type: VehicleType; rate: number; daily_cap?: number }[] = [
  { type: 'MOTORBIKE', rate: 5000, daily_cap: 50000 },
  { type: 'CAR_4_SEAT', rate: 20000, daily_cap: 180000 },
  { type: 'CAR_7_SEAT', rate: 25000, daily_cap: 220000 },
];

function formatVND(amount: number): string {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
}

export const CustomerPricingView: React.FC<CustomerPricingViewProps> = ({ pricingRules, promotions }) => {
  const [calcType, setCalcType] = useState<VehicleType>('CAR_4_SEAT');
  const [calcHours, setCalcHours] = useState<number>(2);
  const [calcMinutes, setCalcMinutes] = useState<number>(0);
  const [showFAQ, setShowFAQ] = useState<number | null>(null);

  const activePromotions = promotions.filter((p) => p.is_active !== false);

  const fmtHour = (h: number): string => `${String(h).padStart(2, '0')}:00`;

  // Build effective rate table from rules or defaults
  const effectiveRates = DEFAULT_RULES.map((def) => {
    const rule = pricingRules.find((r) => r.vehicle_type === def.type);
    return {
      type: def.type,
      rate: rule ? Number(rule.rate) : def.rate,
      daily_cap: rule?.max_fee_per_day ? Number(rule.max_fee_per_day) : def.daily_cap,
    };
  });

  // Calculator logic
  const selectedRate = effectiveRates.find((r) => r.type === calcType);
  const GRACE_MINUTES = 15;
  const totalMinutes = calcHours * 60 + calcMinutes;
  const billableMinutes = Math.max(0, totalMinutes - GRACE_MINUTES);
  const billableHours = billableMinutes / 60;
  const rawFee = selectedRate ? Math.ceil(billableHours) * selectedRate.rate : 0;
  const finalFee = selectedRate?.daily_cap ? Math.min(rawFee, selectedRate.daily_cap) : rawFee;
  const isCapped = selectedRate?.daily_cap ? rawFee > selectedRate.daily_cap : false;
  const isGracePeriod = totalMinutes <= GRACE_MINUTES;

  const faqs = [
    {
      q: 'Tính phí theo giờ hay theo block thời gian?',
      a: 'Phí được tính theo từng giờ hoàn chỉnh (làm tròn lên). Ví dụ: đỗ 1 giờ 10 phút → tính 2 giờ. Áp dụng sau khi trừ 15 phút ân hạn.',
    },
    {
      q: '15 phút ân hạn được tính như thế nào?',
      a: '15 phút đầu tiên kể từ khi xe vào bãi hoặc check-in là miễn phí. Từ phút 16 trở đi, bắt đầu tính phí bình thường.',
    },
    {
      q: 'Mức trần phí ngày (daily cap) là gì?',
      a: 'Đây là mức phí tối đa cho một lần gửi xe trong 24 giờ, nhằm bảo vệ khách hàng gửi xe qua đêm khỏi phí quá cao.',
    },
    {
      q: 'Thanh toán bằng phương thức nào?',
      a: 'Hệ thống hỗ trợ thanh toán qua MoMo, VNPay và thanh toán tiền mặt tại quầy. Hóa đơn điện tử được gửi ngay sau khi thanh toán.',
    },
    {
      q: 'Đặt chỗ trước có phụ thu không?',
      a: 'Không. Đặt chỗ trước không tính phí đặt thêm. Phí tính theo thời gian thực tế xe lưu trong bãi, không phải thời gian đặt chỗ.',
    },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Page Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center space-x-2">
            <CircleDollarSign className="w-6 h-6 text-blue-600" />
            <span>Bảng giá & Phí đỗ xe</span>
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Niêm yết công khai — Áp dụng từ ngày 01/01/2025
          </p>
        </div>
        <span className="inline-flex items-center px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold">
          <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
          Minh bạch 100%
        </span>
      </div>

      {/* Grace Period Banner */}
      <div className="flex items-start space-x-3 p-4 bg-blue-50 border border-blue-200 rounded-xl">
        <Zap className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-blue-900">Miễn phí 15 phút đầu — cho mọi loại xe</p>
          <p className="text-xs text-blue-700 mt-0.5">
            15 phút ân hạn áp dụng ngay từ lần vào bãi đầu tiên, giúp bạn linh hoạt khi cần dừng
            ngắn hoặc xử lý thủ tục.
          </p>
        </div>
      </div>

      {/* Hourly Promotions */}
      {activePromotions.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center space-x-2">
            <Ticket className="w-5 h-5 text-emerald-600" />
            <h2 className="font-bold text-slate-900 text-sm">Ưu đãi theo khung giờ</h2>
            <span className="ml-auto inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <Percent className="w-3 h-3 mr-0.5" />
              Giảm giá
            </span>
          </div>
          <div className="divide-y divide-slate-100">
            {activePromotions.map((promo) => (
              <div key={promo.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">{promo.name}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {VEHICLE_TYPE_LABELS[promo.vehicle_type] ?? promo.vehicle_type} ·{' '}
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {promo.start_hour === promo.end_hour
                        ? 'Cả ngày'
                        : `${fmtHour(promo.start_hour)} – ${fmtHour(promo.end_hour)}${promo.end_hour < promo.start_hour ? ' (qua đêm)' : ''}`}
                    </span>
                  </p>
                </div>
                <span className="shrink-0 inline-flex items-center rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1.5 text-sm font-extrabold">
                  -{promo.discount_percent}%
                </span>
              </div>
            ))}
          </div>
          <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-500">
            Giảm trực tiếp trên tổng phí khi xe ra, áp theo giờ ra thực tế.
          </div>
        </div>
      )}

      {/* Rate Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {effectiveRates.map(({ type, rate, daily_cap }) => {
          const colors = RATE_COLORS[type];
          return (
            <div
              key={type}
              className={`rounded-2xl border-2 ${colors.border} ${colors.bg} p-5 flex flex-col space-y-3`}
            >
              {/* Badge */}
              <span className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full border text-xs font-bold w-fit ${colors.badge}`}>
                <span>{VEHICLE_ICONS[type]}</span>
                <span>{VEHICLE_TYPE_LABELS[type]}</span>
              </span>

              {/* Rate */}
              <div>
                <div className={`text-2xl font-extrabold tracking-tight ${colors.text}`}>
                  {formatVND(rate)}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">mỗi giờ (sau 15 phút ân hạn)</div>
              </div>

              {/* Daily cap */}
              {daily_cap && (
                <div className="pt-3 border-t border-slate-200/60">
                  <div className="text-xs text-slate-600">
                    <span className="font-semibold">Trần phí ngày:</span>{' '}
                    <span className={`font-bold ${colors.text}`}>{formatVND(daily_cap)}</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">tối đa 1 lần gửi xe / 24h</div>
                </div>
              )}

              {/* Zones */}
              <div className="pt-2 border-t border-slate-200/60">
                <div className="text-[11px] text-slate-500">
                  <span className="font-semibold">Tầng áp dụng:</span> B1 & B2
                </div>
                <div className="text-[11px] text-slate-500">
                  <span className="font-semibold">Thanh toán:</span> MoMo · VNPay · Tiền mặt
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Fee Calculator */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center space-x-2">
          <Calculator className="w-5 h-5 text-blue-600" />
          <h2 className="font-bold text-slate-900 text-sm">Máy tính phí đỗ xe</h2>
          <span className="ml-auto text-[11px] text-slate-400 font-medium">Ước tính tham khảo</span>
        </div>

        <div className="p-5 space-y-5">
          {/* Vehicle Type Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">Loại xe</label>
            <div className="grid grid-cols-3 gap-2">
              {effectiveRates.map(({ type }) => {
                const isActive = calcType === type;
                const colors = RATE_COLORS[type];
                return (
                  <button
                    key={type}
                    onClick={() => setCalcType(type)}
                    className={`flex flex-col items-center justify-center p-3 rounded-xl border-2 text-xs font-semibold transition-all min-h-[64px] cursor-pointer ${
                      isActive
                        ? `${colors.border} ${colors.bg} ${colors.text}`
                        : 'border-slate-200 text-slate-500 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span className="mb-1">{VEHICLE_ICONS[type]}</span>
                    <span className="text-center leading-tight">{VEHICLE_TYPE_LABELS[type]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Duration Input */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2 flex items-center space-x-1">
              <Clock className="w-3.5 h-3.5" />
              <span>Thời gian dự kiến đỗ xe</span>
            </label>
            <div className="flex items-center space-x-3">
              <div className="flex-1">
                <label className="text-[11px] text-slate-500 mb-1 block">Giờ</label>
                <input
                  type="number"
                  min={0}
                  max={72}
                  value={calcHours}
                  onChange={(e) => setCalcHours(Math.max(0, parseInt(e.target.value) || 0))}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold text-slate-900"
                />
              </div>
              <div className="text-slate-400 font-bold pt-5">:</div>
              <div className="flex-1">
                <label className="text-[11px] text-slate-500 mb-1 block">Phút</label>
                <input
                  type="number"
                  min={0}
                  max={59}
                  value={calcMinutes}
                  onChange={(e) => setCalcMinutes(Math.min(59, Math.max(0, parseInt(e.target.value) || 0)))}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold text-slate-900"
                />
              </div>
              {/* Quick presets */}
              <div className="flex flex-col space-y-1 pt-5">
                {[1, 2, 4, 8].map((h) => (
                  <button
                    key={h}
                    onClick={() => { setCalcHours(h); setCalcMinutes(0); }}
                    className="px-2 py-0.5 text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-600 rounded cursor-pointer"
                  >
                    {h}h
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Result */}
          <div
            className={`rounded-xl p-4 border-2 ${
              isGracePeriod
                ? 'bg-emerald-50 border-emerald-200'
                : isCapped
                ? 'bg-amber-50 border-amber-200'
                : 'bg-slate-50 border-slate-200'
            }`}
          >
            {isGracePeriod ? (
              <div className="flex items-center space-x-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                <div>
                  <div className="font-bold text-emerald-800 text-sm">Nằm trong 15 phút ân hạn</div>
                  <div className="text-xs text-emerald-700 mt-0.5">
                    Miễn phí hoàn toàn — không tính phí đỗ xe
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-600 font-medium">Phí ước tính</span>
                  <span className="text-xl font-extrabold text-slate-900 tracking-tight">
                    {formatVND(finalFee)}
                  </span>
                </div>

                {isCapped && (
                  <div className="flex items-start space-x-1.5 pt-2 border-t border-amber-200">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-600 flex-shrink-0 mt-0.5" />
                    <p className="text-xs text-amber-700">
                      Áp dụng mức trần ngày {formatVND(selectedRate?.daily_cap || 0)} — tiết kiệm{' '}
                      {formatVND(rawFee - finalFee)} so với tính theo giờ
                    </p>
                  </div>
                )}

                <div className="pt-2 border-t border-slate-200 space-y-1 text-[11px] text-slate-500">
                  <div className="flex justify-between">
                    <span>Thời gian tổng:</span>
                    <span className="font-semibold text-slate-700">{calcHours}h {calcMinutes}p</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Trừ ân hạn 15 phút:</span>
                    <span className="font-semibold text-emerald-600">-15 phút</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Thời gian tính phí:</span>
                    <span className="font-semibold text-slate-700">
                      {Math.ceil(billableMinutes / 60)} giờ (làm tròn lên)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Đơn giá:</span>
                    <span className="font-semibold text-slate-700">
                      {formatVND(selectedRate?.rate || 0)} / giờ
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <p className="text-[11px] text-slate-400 flex items-start space-x-1">
            <Info className="w-3 h-3 flex-shrink-0 mt-0.5" />
            <span>Phí thực tế được tính chính xác tại thời điểm xuất bãi, dựa trên biểu giá đang hiệu lực.</span>
          </p>
        </div>
      </div>

      {/* FAQ */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="font-bold text-slate-900 text-sm">Câu hỏi thường gặp về phí đỗ xe</h2>
        </div>
        <div className="divide-y divide-slate-100">
          {faqs.map((faq, idx) => (
            <div key={idx}>
              <button
                onClick={() => setShowFAQ(showFAQ === idx ? null : idx)}
                className="w-full flex items-center justify-between px-5 py-4 text-left text-sm font-semibold text-slate-800 hover:bg-slate-50 transition cursor-pointer"
              >
                <span>{faq.q}</span>
                {showFAQ === idx
                  ? <ChevronUp className="w-4 h-4 text-slate-400 flex-shrink-0 ml-3" />
                  : <ChevronDown className="w-4 h-4 text-slate-400 flex-shrink-0 ml-3" />
                }
              </button>
              {showFAQ === idx && (
                <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed">
                  {faq.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Footer note */}
      <p className="text-xs text-slate-400 text-center pb-2">
        Biểu giá có thể điều chỉnh theo thời điểm và chính sách của bãi đỗ. Mọi thay đổi sẽ được thông báo
        trước ít nhất 7 ngày.
      </p>
    </div>
  );
};
