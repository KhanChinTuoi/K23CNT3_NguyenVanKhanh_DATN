import React, { useMemo, useState } from 'react';
import {
  CreditCard, Ticket, CheckCircle2, XCircle, Clock, Search,
  CircleDollarSign, Plus, Save, ShieldCheck, Ban, Car, Users,
} from 'lucide-react';
import { MonthlyPass, MonthlyPassPlan, User, Vehicle, VehicleType } from '../../types';
import { getMonthlyPassPrice, resolvePassStatus } from '../../utils/monthlyPass';

interface MonthlyPassesViewProps {
  passes: MonthlyPass[];
  plans: MonthlyPassPlan[];
  users: User[];
  vehicles: Vehicle[];
  isAdmin: boolean;
  onSellPass: (params: {
    userId: string;
    vehicleId: string;
    months: number;
    paymentMethod: MonthlyPass['payment_method'];
  }) => void;
  onCancelPass: (passId: string) => void;
  onUpdatePlan: (planId: string, pricePerMonth: number, isActive: boolean) => void;
}

const VEHICLE_LABELS: Record<VehicleType, string> = {
  MOTORBIKE: 'Xe máy / Xe máy điện',
  CAR_4_SEAT: 'Ô tô con 4-5 chỗ',
  CAR_7_SEAT: 'Ô tô 7 chỗ & SUV',
};

const STATUS_STYLE: Record<MonthlyPass['status'], { badge: string; label: string; icon: React.ElementType }> = {
  ACTIVE: { badge: 'bg-emerald-50 text-emerald-700 border-emerald-300', label: 'Đang hiệu lực', icon: CheckCircle2 },
  EXPIRED: { badge: 'bg-slate-100 text-slate-600 border-slate-300', label: 'Hết hạn', icon: Clock },
  CANCELLED: { badge: 'bg-rose-50 text-rose-700 border-rose-300', label: 'Đã hủy', icon: XCircle },
};

const PAYMENT_LABEL: Record<string, string> = {
  CASH: 'Tiền mặt',
  MOCK_QR: 'QR MoMo',
  MOCK_VNPAY: 'VNPay',
};

const formatVND = (amount: number): string =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);

const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });

export const MonthlyPassesView: React.FC<MonthlyPassesViewProps> = ({
  passes,
  plans,
  users,
  vehicles,
  isAdmin,
  onSellPass,
  onCancelPass,
  onUpdatePlan,
}) => {
  const [statusFilter, setStatusFilter] = useState<'ALL' | MonthlyPass['status']>('ALL');
  const [search, setSearch] = useState('');

  // Form bán vé tại quầy
  const [sellUserId, setSellUserId] = useState('');
  const [sellVehicleId, setSellVehicleId] = useState('');
  const [sellMonths, setSellMonths] = useState(1);
  const [sellMethod, setSellMethod] = useState<MonthlyPass['payment_method']>('CASH');
  const [sellError, setSellError] = useState<string | null>(null);

  // Bản nháp chỉnh giá vé tháng (lưu theo từng dòng)
  const [draftPrices, setDraftPrices] = useState<Record<string, string>>({});

  // Gắn trạng thái sống vào từng vé để lọc/hiển thị chính xác
  const passesWithStatus = useMemo(
    () => passes.map((p) => ({ pass: p, status: resolvePassStatus(p) })),
    [passes]
  );

  const stats = useMemo(() => {
    const active = passesWithStatus.filter((p) => p.status === 'ACTIVE').length;
    const expired = passesWithStatus.filter((p) => p.status === 'EXPIRED').length;
    const revenue = passesWithStatus
      .filter((p) => p.status !== 'CANCELLED')
      .reduce((sum, p) => sum + p.pass.price, 0);
    return { total: passes.length, active, expired, revenue };
  }, [passesWithStatus]);

  const filtered = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return passesWithStatus
      .filter((p) => statusFilter === 'ALL' || p.status === statusFilter)
      .filter((p) => {
        if (!kw) return true;
        return (
          p.pass.plate_number.toLowerCase().includes(kw) ||
          p.pass.pass_code.toLowerCase().includes(kw) ||
          (p.pass.user_name || '').toLowerCase().includes(kw)
        );
      });
  }, [passesWithStatus, statusFilter, search]);

  // Danh sách khách hàng có xe (chỉ những người có ít nhất 1 xe)
  const customerOptions = useMemo(() => {
    const vehicleUserIds = new Set(vehicles.map((v) => v.user_id));
    return users.filter((u) => vehicleUserIds.has(u.id));
  }, [users, vehicles]);

  const sellVehicles = useMemo(
    () => vehicles.filter((v) => v.user_id === sellUserId),
    [vehicles, sellUserId]
  );
  const selectedSellVehicle = sellVehicles.find((v) => v.id === sellVehicleId);
  const sellUnitPrice = selectedSellVehicle
    ? getMonthlyPassPrice(selectedSellVehicle.type, plans)
    : 0;
  const sellTotal = sellUnitPrice * sellMonths;

  const handleSell = () => {
    setSellError(null);
    if (!sellUserId || !selectedSellVehicle) {
      setSellError('Vui lòng chọn khách hàng và xe cần bán vé.');
      return;
    }
    if (sellUnitPrice <= 0) {
      setSellError('Loại xe này chưa được cấu hình giá vé tháng.');
      return;
    }
    onSellPass({
      userId: sellUserId,
      vehicleId: selectedSellVehicle.id,
      months: sellMonths,
      paymentMethod: sellMethod,
    });
    setSellVehicleId('');
    setSellMonths(1);
  };

  const handleSavePlan = (plan: MonthlyPassPlan) => {
    const raw = draftPrices[plan.id];
    const price = raw === undefined ? plan.price_per_month : Number(raw);
    if (!Number.isFinite(price) || price < 0) {
      alert('Giá vé tháng không hợp lệ.');
      return;
    }
    onUpdatePlan(plan.id, price, plan.is_active);
    setDraftPrices((prev) => {
      const next = { ...prev };
      delete next[plan.id];
      return next;
    });
  };

  return (
    <div className="space-y-6">
      {/* Header + Stats */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <CreditCard className="w-6 h-6 text-blue-600" />
            Quản Lý Vé Tháng
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Bán vé tháng tại quầy, theo dõi vé và cấu hình bảng giá theo loại phương tiện
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Tổng số vé</div>
          <div className="text-2xl font-extrabold text-slate-900 font-mono">{stats.total}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Đang hiệu lực</div>
          <div className="text-2xl font-extrabold text-emerald-700 font-mono">{stats.active}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Đã hết hạn</div>
          <div className="text-2xl font-extrabold text-slate-600 font-mono">{stats.expired}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Doanh thu vé tháng</div>
          <div className="text-lg font-extrabold text-blue-800 font-mono">{formatVND(stats.revenue)}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Bảng giá vé tháng */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <CircleDollarSign className="w-4 h-4 text-blue-600" />
              Bảng giá vé tháng
            </h2>
            {!isAdmin && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500">
                <ShieldCheck className="w-3 h-3" /> Chỉ Admin sửa được
              </span>
            )}
          </div>

          <div className="space-y-3">
            {plans.map((plan) => {
              const draft = draftPrices[plan.id] ?? String(plan.price_per_month);
              const dirty = draftPrices[plan.id] !== undefined;
              return (
                <div
                  key={plan.id}
                  className="flex items-center gap-2 p-3 rounded-xl border border-slate-200 bg-slate-50"
                >
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-slate-800">{VEHICLE_LABELS[plan.vehicle_type]}</div>
                    <div className="text-[11px] text-slate-500">
                      {plan.is_active ? 'Đang áp dụng' : 'Tạm ngừng'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      disabled={!isAdmin}
                      value={draft}
                      onChange={(e) =>
                        setDraftPrices((prev) => ({ ...prev, [plan.id]: e.target.value }))
                      }
                      className="w-32 px-2.5 py-2 text-xs font-mono font-semibold text-right border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100 disabled:text-slate-500"
                    />
                    <span className="text-[10px] text-slate-400 font-semibold">đ/tháng</span>
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => onUpdatePlan(plan.id, Number(draft) || plan.price_per_month, !plan.is_active)}
                        title={plan.is_active ? 'Tạm ngừng gói này' : 'Kích hoạt gói này'}
                        className={`min-h-11 px-2.5 text-[11px] font-bold rounded-lg border transition cursor-pointer ${
                          plan.is_active
                            ? 'text-amber-700 border-amber-300 bg-amber-50 hover:bg-amber-100'
                            : 'text-emerald-700 border-emerald-300 bg-emerald-50 hover:bg-emerald-100'
                        }`}
                      >
                        {plan.is_active ? 'Ngừng' : 'Bật'}
                      </button>
                      <button
                        onClick={() => handleSavePlan(plan)}
                        disabled={!dirty}
                        className="min-h-11 min-w-11 flex items-center justify-center text-blue-700 border border-blue-300 bg-blue-50 hover:bg-blue-100 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition cursor-pointer"
                        title="Lưu giá vé tháng"
                      >
                        <Save className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Bán vé tháng tại quầy */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5 space-y-4">
          <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <Plus className="w-4 h-4 text-blue-600" />
            Bán vé tháng cho khách
          </h2>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-slate-400" /> Khách hàng
              </label>
              <select
                value={sellUserId}
                onChange={(e) => {
                  setSellUserId(e.target.value);
                  setSellVehicleId('');
                }}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value="">— Chọn khách hàng —</option>
                {customerOptions.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name} ({u.email})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Car className="w-3.5 h-3.5 text-slate-400" /> Xe của khách
              </label>
              <select
                value={sellVehicleId}
                onChange={(e) => setSellVehicleId(e.target.value)}
                disabled={!sellUserId}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white disabled:bg-slate-100 disabled:text-slate-400"
              >
                <option value="">— Chọn xe —</option>
                {sellVehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.plate_number} • {VEHICLE_LABELS[v.type]}
                  </option>
                ))}
              </select>
              {sellUserId && sellVehicles.length === 0 && (
                <p className="text-[11px] text-amber-600">Khách này chưa có xe nào trong hệ thống.</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Kỳ hạn</label>
                <select
                  value={sellMonths}
                  onChange={(e) => setSellMonths(Number(e.target.value))}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  {[1, 3, 6, 12].map((m) => (
                    <option key={m} value={m}>
                      {m} tháng
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Thanh toán</label>
                <select
                  value={sellMethod}
                  onChange={(e) => setSellMethod(e.target.value as MonthlyPass['payment_method'])}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  {(['CASH', 'MOCK_QR', 'MOCK_VNPAY'] as const).map((m) => (
                    <option key={m} value={m}>
                      {PAYMENT_LABEL[m]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">
                {selectedSellVehicle
                  ? `${sellUnitPrice.toLocaleString('vi-VN')}đ × ${sellMonths} tháng`
                  : 'Chưa chọn xe'}
              </span>
              <span className="text-base font-extrabold text-blue-800 font-mono">{formatVND(sellTotal)}</span>
            </div>

            {sellError && (
              <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">{sellError}</p>
            )}

            <button
              onClick={handleSell}
              disabled={!selectedSellVehicle}
              className="w-full min-h-11 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-bold rounded-xl shadow-sm transition cursor-pointer flex items-center justify-center gap-2"
            >
              <Ticket className="w-4 h-4" />
              Xác nhận bán vé ({formatVND(sellTotal)})
            </button>
          </div>
        </div>
      </div>

      {/* Danh sách vé tháng */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <Ticket className="w-4 h-4 text-blue-600" />
            Danh sách vé tháng ({filtered.length})
          </h2>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm biển số / mã vé / khách"
                className="pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 w-56"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            >
              <option value="ALL">Tất cả</option>
              <option value="ACTIVE">Đang hiệu lực</option>
              <option value="EXPIRED">Hết hạn</option>
              <option value="CANCELLED">Đã hủy</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <Ticket className="w-10 h-10 mx-auto text-slate-200" />
            <p className="text-sm font-semibold text-slate-500">Không có vé tháng nào phù hợp.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="text-left px-4 py-3 font-bold">Mã vé</th>
                  <th className="text-left px-4 py-3 font-bold">Khách hàng</th>
                  <th className="text-left px-4 py-3 font-bold">Xe</th>
                  <th className="text-left px-4 py-3 font-bold">Hiệu lực</th>
                  <th className="text-right px-4 py-3 font-bold">Giá trị</th>
                  <th className="text-center px-4 py-3 font-bold">Trạng thái</th>
                  <th className="text-right px-4 py-3 font-bold">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map(({ pass, status }) => {
                  const meta = STATUS_STYLE[status];
                  const StatusIcon = meta.icon;
                  return (
                    <tr key={pass.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <div className="font-mono font-bold text-slate-900 text-xs">{pass.pass_code}</div>
                        <div className="text-[10px] text-slate-400">
                          {pass.sold_by === 'CUSTOMER' ? 'Khách tự mua' : `Bán bởi ${pass.sold_by || 'Quầy'}`}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{pass.user_name || '—'}</td>
                      <td className="px-4 py-3">
                        <div className="font-mono font-semibold text-slate-900">{pass.plate_number}</div>
                        <div className="text-[10px] text-slate-400">{VEHICLE_LABELS[pass.vehicle_type]}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {formatDate(pass.start_date)} → {formatDate(pass.end_date)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900">
                        {formatVND(pass.price)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-bold ${meta.badge}`}>
                          <StatusIcon className="w-3 h-3" />
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {status === 'ACTIVE' ? (
                          <button
                            onClick={() => onCancelPass(pass.id)}
                            className="inline-flex items-center gap-1 min-h-11 px-2.5 text-[11px] font-bold text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            Hủy
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-300">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
