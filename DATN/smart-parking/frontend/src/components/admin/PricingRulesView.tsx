import React, { useState } from 'react';
import { CircleDollarSign, Plus, CheckCircle2, XCircle, X } from 'lucide-react';
import { PricingRule, VehicleType } from '../../types';

interface PricingRulesViewProps {
  rules: PricingRule[];
  onAddRule: (rule: Omit<PricingRule, 'id'>) => void;
  onToggleRuleStatus: (ruleId: string) => void;
}

export const PricingRulesView: React.FC<PricingRulesViewProps> = ({
  rules,
  onAddRule,
  onToggleRuleStatus,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form state
  const [ruleName, setRuleName] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('CAR_4_SEAT');
  const [calcType, setCalcType] = useState<'HOURLY' | 'BLOCK' | 'DAILY'>('HOURLY');
  const [rate, setRate] = useState(20000);
  const [blockMinutes, setBlockMinutes] = useState(60);
  const [gracePeriod, setGracePeriod] = useState(15);
  const [minFee, setMinFee] = useState(20000);
  const [maxFeePerDay, setMaxFeePerDay] = useState(150000);

  const formatVND = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleName.trim()) return;

    onAddRule({
      parking_lot_id: 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      name: ruleName.trim(),
      vehicle_type: vehicleType,
      calculation_type: calcType,
      rate: Number(rate),
      block_minutes: Number(blockMinutes),
      grace_period_minutes: Number(gracePeriod),
      min_fee: Number(minFee),
      max_fee_per_day: Number(maxFeePerDay) || undefined,
      effective_from: new Date().toISOString(),
      is_active: true,
    });

    setRuleName('');
    setIsModalOpen(false);
  };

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
          onClick={() => setIsModalOpen(true)}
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

            <div className="flex justify-end pt-2 border-t border-slate-100">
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
            </div>
          </div>
        ))}
      </div>

      {/* Modal Add Rule */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-sm">Thêm Quy Tắc Giá Mới</h3>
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
                  Lưu Bảng Giá
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
