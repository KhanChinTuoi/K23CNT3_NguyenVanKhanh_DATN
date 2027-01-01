import React, { useState } from 'react';
import { Plus, X, Percent, Clock, Trash2, Pencil } from 'lucide-react';
import { PricingRule, Promotion, VehicleType } from '../../types';

interface PricingRulesViewProps {
  rules: PricingRule[];
  onAddRule: (rule: Omit<PricingRule, 'id'>) => void;
  onUpdateRule: (ruleId: string, rule: Omit<PricingRule, 'id'>) => void;
  onToggleRuleStatus: (ruleId: string) => void;
  promotions: Promotion[];
  onAddPromotion: (promotion: Omit<Promotion, 'id'>) => void;
  onUpdatePromotion: (promotionId: string, promotion: Omit<Promotion, 'id'>) => void;
  onTogglePromotionStatus: (promotionId: string) => void;
  onDeletePromotion: (promotionId: string) => void;
}

const VEHICLE_LABEL: Record<VehicleType, string> = {
  MOTORBIKE: 'Xe máy',
  CAR_4_SEAT: 'Ô tô 4-5 chỗ',
  CAR_7_SEAT: 'Ô tô 7 chỗ / SUV',
};

const fmtHour = (h: number): string => `${String(h).padStart(2, '0')}:00`;

const fmtWindow = (start: number, end: number): string => {
  if (start === end) return 'Cả ngày (00:00 – 24:00)';
  return `${fmtHour(start)} – ${fmtHour(end)}${end < start ? ' (qua đêm)' : ''}`;
};

export const PricingRulesView: React.FC<PricingRulesViewProps> = ({
  rules,
  onAddRule,
  onUpdateRule,
  onToggleRuleStatus,
  promotions,
  onAddPromotion,
  onUpdatePromotion,
  onTogglePromotionStatus,
  onDeletePromotion,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);

  // Form state — biểu giá
  const [ruleName, setRuleName] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('CAR_4_SEAT');
  const [calcType, setCalcType] = useState<'HOURLY' | 'BLOCK' | 'DAILY'>('HOURLY');
  const [rate, setRate] = useState(20000);
  const [blockMinutes, setBlockMinutes] = useState(60);
  const [gracePeriod, setGracePeriod] = useState(15);
  const [minFee, setMinFee] = useState(20000);
  const [maxFeePerDay, setMaxFeePerDay] = useState(150000);

  // Form state — khuyến mãi theo khung giờ
  const [isPromoModalOpen, setIsPromoModalOpen] = useState(false);
  const [editingPromoId, setEditingPromoId] = useState<string | null>(null);
  const [promoName, setPromoName] = useState('');
  const [promoVehicleType, setPromoVehicleType] = useState<VehicleType>('CAR_4_SEAT');
  const [promoStart, setPromoStart] = useState(11);
  const [promoEnd, setPromoEnd] = useState(14);
  const [promoDiscount, setPromoDiscount] = useState(20);
  const [promoError, setPromoError] = useState<string | null>(null);

  const formatVND = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
  };

  // ── Mở modal thêm mới (reset form về giá trị mặc định) ──────────────────────
  const openAddRule = () => {
    setEditingRuleId(null);
    setRuleName('');
    setVehicleType('CAR_4_SEAT');
    setCalcType('HOURLY');
    setRate(20000);
    setBlockMinutes(60);
    setGracePeriod(15);
    setMinFee(20000);
    setMaxFeePerDay(150000);
    setIsModalOpen(true);
  };

  // ── Mở modal chỉnh sửa (điền sẵn dữ liệu quy tắc đang có) ───────────────────
  const openEditRule = (rule: PricingRule) => {
    setEditingRuleId(rule.id);
    setRuleName(rule.name);
    setVehicleType(rule.vehicle_type);
    setCalcType(rule.calculation_type);
    setRate(Number(rule.rate));
    setBlockMinutes(Number(rule.block_minutes) || 60);
    setGracePeriod(Number(rule.grace_period_minutes));
    setMinFee(Number(rule.min_fee));
    setMaxFeePerDay(rule.max_fee_per_day ? Number(rule.max_fee_per_day) : 0);
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleName.trim()) return;

    const existing = editingRuleId ? rules.find((r) => r.id === editingRuleId) : undefined;
    const payload: Omit<PricingRule, 'id'> = {
      parking_lot_id: existing?.parking_lot_id || 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      name: ruleName.trim(),
      vehicle_type: vehicleType,
      calculation_type: calcType,
      rate: Number(rate),
      block_minutes: Number(blockMinutes),
      grace_period_minutes: Number(gracePeriod),
      min_fee: Number(minFee),
      max_fee_per_day: Number(maxFeePerDay) || undefined,
      effective_from: existing?.effective_from || new Date().toISOString(),
      effective_to: existing?.effective_to,
      is_active: existing?.is_active ?? true,
    };

    if (editingRuleId) {
      onUpdateRule(editingRuleId, payload);
    } else {
      onAddRule(payload);
    }

    setIsModalOpen(false);
    setEditingRuleId(null);
  };

  const openAddPromotion = () => {
    setEditingPromoId(null);
    setPromoName('');
    setPromoVehicleType('CAR_4_SEAT');
    setPromoStart(11);
    setPromoEnd(14);
    setPromoDiscount(20);
    setPromoError(null);
    setIsPromoModalOpen(true);
  };

  const openEditPromotion = (promo: Promotion) => {
    setEditingPromoId(promo.id);
    setPromoName(promo.name);
    setPromoVehicleType(promo.vehicle_type);
    setPromoStart(promo.start_hour);
    setPromoEnd(promo.end_hour);
    setPromoDiscount(promo.discount_percent);
    setPromoError(null);
    setIsPromoModalOpen(true);
  };

  const handlePromoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoName.trim()) {
      setPromoError('Vui lòng nhập tên khuyến mãi.');
      return;
    }
    if (promoStart < 0 || promoStart > 23 || promoEnd < 0 || promoEnd > 23) {
      setPromoError('Giờ phải trong khoảng 0 – 23.');
      return;
    }
    if (promoDiscount < 1 || promoDiscount > 100) {
      setPromoError('Mức giảm phải trong khoảng 1 – 100%.');
      return;
    }

    const existing = editingPromoId ? promotions.find((p) => p.id === editingPromoId) : undefined;
    const payload: Omit<Promotion, 'id'> = {
      name: promoName.trim(),
      vehicle_type: promoVehicleType,
      start_hour: Number(promoStart),
      end_hour: Number(promoEnd),
      discount_percent: Number(promoDiscount),
      is_active: existing?.is_active ?? true,
    };

    if (editingPromoId) {
      onUpdatePromotion(editingPromoId, payload);
    } else {
      onAddPromotion(payload);
    }

    setPromoError(null);
    setIsPromoModalOpen(false);
    setEditingPromoId(null);
  };

  const HOURS = Array.from({ length: 24 }, (_, i) => i);


  return (
    <div className="space-y-6">
      {/* Control Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
            Cấu Hình Biểu Giá Tính Phí Tự Động
          </h2>
          <p className="text-xs text-slate-500">
            Hỗ trợ tính phí linh hoạt (Theo giờ, theo block hoặc theo ngày) kèm thời gian ân hạn
          </p>
        </div>

        <button
          onClick={openAddRule}
          className="flex items-center space-x-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm Quy Tắc Giá</span>
        </button>
      </div>

      {/* Cards List */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {rules.map((rule) => (
          <div
            key={rule.id}
            className={`bg-white rounded-xl border p-5 shadow-sm space-y-4 transition ${
              rule.is_active ? 'border-slate-200' : 'border-slate-200 opacity-60 bg-slate-50'
            }`}
          >
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">
                  {rule.vehicle_type}
                </span>
                <h3 className="font-bold text-slate-900 text-sm mt-0.5">{rule.name}</h3>
              </div>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                  rule.is_active
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-slate-200 text-slate-600 border-slate-300'
                }`}
              >
                {rule.is_active ? 'Đang áp dụng' : 'Đã tắt'}
              </span>
            </div>

            <div className="p-3 bg-slate-50 rounded-lg space-y-2 text-xs border border-slate-100">
              <div className="flex justify-between items-baseline">
                <span className="text-slate-500">Đơn giá định mức:</span>
                <span className="text-base font-extrabold text-slate-900 font-mono">
                  {formatVND(rule.rate)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Kiểu tính:</span>
                <span className="font-semibold text-slate-800">
                  {rule.calculation_type === 'HOURLY'
                    ? 'Theo giờ (60 phút)'
                    : rule.calculation_type === 'BLOCK'
                    ? `Theo block (${rule.block_minutes} phút)`
                    : 'Theo ngày (24h)'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Thời gian ân hạn miễn phí:</span>
                <span className="font-semibold text-emerald-600">{rule.grace_period_minutes} phút</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Mức tối đa/ngày:</span>
                <span className="font-semibold text-slate-800">
                  {rule.max_fee_per_day ? formatVND(rule.max_fee_per_day) : 'Không giới hạn'}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => onToggleRuleStatus(rule.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition cursor-pointer ${
                  rule.is_active
                    ? 'text-rose-700 bg-rose-50 border-rose-200 hover:bg-rose-100'
                    : 'text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
                }`}
              >
                {rule.is_active ? 'Tạm ngưng quy tắc' : 'Kích hoạt lại'}
              </button>
              <button
                onClick={() => openEditRule(rule)}
                title="Chỉnh sửa quy tắc"
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 transition cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                Sửa
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* ── Khuyến mãi theo khung giờ ─────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
            Khung Giờ Khuyến Mãi
          </h2>
          <p className="text-xs text-slate-500">
            Từ giờ A đến giờ B giảm giá gửi xe theo % — giảm trên tổng phí khi xe ra, áp riêng theo từng loại xe.
            Trùng khung thì lấy mức giảm cao nhất.
          </p>
        </div>

        <button
          onClick={openAddPromotion}
          className="flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-sm transition cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm Khung Giờ</span>
        </button>
      </div>

      {promotions.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-8 text-center">
          <Percent className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-600">Chưa có khung giờ khuyến mãi nào</p>
          <p className="text-xs text-slate-400 mt-0.5">
            Thêm khung giờ để tự động giảm giá gửi xe trong giờ thấp điểm.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {promotions.map((promo) => (
            <div
              key={promo.id}
              className={`bg-white rounded-xl border p-5 shadow-sm space-y-4 transition ${
                promo.is_active ? 'border-emerald-200' : 'border-slate-200 opacity-60 bg-slate-50'
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">
                    {VEHICLE_LABEL[promo.vehicle_type] ?? promo.vehicle_type}
                  </span>
                  <h3 className="font-bold text-slate-900 text-sm mt-0.5">{promo.name}</h3>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                    promo.is_active
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-slate-200 text-slate-600 border-slate-300'
                  }`}
                >
                  {promo.is_active ? 'Đang áp dụng' : 'Đã tắt'}
                </span>
              </div>

              <div className="p-3 bg-slate-50 rounded-lg space-y-2 text-xs border border-slate-100">
                <div className="flex justify-between items-baseline">
                  <span className="text-slate-500">Mức giảm:</span>
                  <span className="text-lg font-extrabold text-emerald-600 font-mono">
                    -{promo.discount_percent}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Khung giờ:</span>
                  <span className="font-semibold text-slate-800 inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    {fmtWindow(promo.start_hour, promo.end_hour)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <button
                  onClick={() => onTogglePromotionStatus(promo.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition cursor-pointer ${
                    promo.is_active
                      ? 'text-rose-700 bg-rose-50 border-rose-200 hover:bg-rose-100'
                      : 'text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
                  }`}
                >
                  {promo.is_active ? 'Tạm ngưng' : 'Kích hoạt lại'}
                </button>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => openEditPromotion(promo)}
                    title="Chỉnh sửa khung giờ"
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 transition cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Sửa
                  </button>
                  <button
                    onClick={() => onDeletePromotion(promo.id)}
                    title="Xóa khung giờ"
                    className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Add Rule */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-sm">
                {editingRuleId ? 'Chỉnh Sửa Quy Tắc Giá' : 'Thêm Quy Tắc Giá Mới'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tên quy tắc *</label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: Giá Ngày Lễ Ô tô"
                  value={ruleName}
                  onChange={(e) => setRuleName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Loại phương tiện *</label>
                <select
                  value={vehicleType}
                  onChange={(e) => setVehicleType(e.target.value as VehicleType)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="CAR_4_SEAT">Ô tô 4-5 chỗ</option>
                  <option value="CAR_7_SEAT">Ô tô 7 chỗ / SUV</option>
                  <option value="MOTORBIKE">Xe máy</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Đơn giá (VND) *</label>
                  <input
                    type="number"
                    step="1000"
                    required
                    value={rate}
                    onChange={(e) => setRate(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Ân hạn miễn phí (phút)</label>
                  <input
                    type="number"
                    required
                    value={gracePeriod}
                    onChange={(e) => setGracePeriod(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Kiểu tính cước</label>
                <select
                  value={calcType}
                  onChange={(e) => setCalcType(e.target.value as any)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="HOURLY">Theo giờ (HOURLY)</option>
                  <option value="BLOCK">Theo khối block phút (BLOCK)</option>
                  <option value="DAILY">Theo ngày 24h (DAILY)</option>
                </select>
              </div>

              {calcType === 'BLOCK' && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Số phút mỗi block</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={blockMinutes}
                    onChange={(e) => setBlockMinutes(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mức thu tối thiểu (VND)</label>
                  <input
                    type="number"
                    step="1000"
                    min={0}
                    required
                    value={minFee}
                    onChange={(e) => setMinFee(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tối đa/ngày (VND)</label>
                  <input
                    type="number"
                    step="1000"
                    min={0}
                    value={maxFeePerDay}
                    onChange={(e) => setMaxFeePerDay(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">Để 0 = không giới hạn</p>
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3 py-2 border border-slate-200 text-slate-600 rounded-lg"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700"
                >
                  {editingRuleId ? 'Lưu Thay Đổi' : 'Lưu Bảng Giá'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Add Promotion */}
      {isPromoModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-sm">
                {editingPromoId ? 'Chỉnh Sửa Khung Giờ Khuyến Mãi' : 'Thêm Khung Giờ Khuyến Mãi'}
              </h3>
              <button
                onClick={() => setIsPromoModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {promoError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700">{promoError}</div>
            )}

            <form onSubmit={handlePromoSubmit} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tên khuyến mãi *</label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: Giờ trưa giảm giá ô tô"
                  value={promoName}
                  onChange={(e) => setPromoName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Loại phương tiện áp dụng *</label>
                <select
                  value={promoVehicleType}
                  onChange={(e) => setPromoVehicleType(e.target.value as VehicleType)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="CAR_4_SEAT">Ô tô 4-5 chỗ</option>
                  <option value="CAR_7_SEAT">Ô tô 7 chỗ / SUV</option>
                  <option value="MOTORBIKE">Xe máy</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Từ giờ *</label>
                  <select
                    value={promoStart}
                    onChange={(e) => setPromoStart(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {HOURS.map((h) => (
                      <option key={h} value={h}>{fmtHour(h)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Đến giờ *</label>
                  <select
                    value={promoEnd}
                    onChange={(e) => setPromoEnd(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {HOURS.map((h) => (
                      <option key={h} value={h}>{fmtHour(h)}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Giảm giá gửi xe (%) *</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  required
                  value={promoDiscount}
                  onChange={(e) => setPromoDiscount(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 text-slate-600">
                Khung giờ áp dụng:{' '}
                <span className="font-semibold text-slate-900">{fmtWindow(promoStart, promoEnd)}</span> — giảm{' '}
                <span className="font-semibold text-emerald-600">{promoDiscount}%</span> trên tổng phí khi xe ra.
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsPromoModalOpen(false)}
                  className="px-3 py-2 border border-slate-200 text-slate-600 rounded-lg"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 text-white font-semibold rounded-lg hover:bg-emerald-700"
                >
                  {editingPromoId ? 'Lưu Thay Đổi' : 'Lưu Khuyến Mãi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
