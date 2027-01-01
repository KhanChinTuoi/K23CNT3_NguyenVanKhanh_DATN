import React, { useMemo, useState } from 'react';
import {
  Ticket, CalendarCheck2, CheckCircle2, XCircle, Clock,
  Car, CircleDollarSign, ShieldCheck, AlertTriangle, Plus, Wallet,
} from 'lucide-react';
import { MonthlyPass, MonthlyPassPlan, User, Vehicle, VehicleType } from '../../types';
import {
  MONTHLY_PASS_DAYS,
  getActiveMonthlyPass,
  getMonthlyPassPrice,
  resolvePassStatus,
} from '../../utils/monthlyPass';

interface CustomerMonthlyPassViewProps {
  currentUser: User;
  vehicles: Vehicle[];
  plans: MonthlyPassPlan[];
  passes: MonthlyPass[];
  /** Số dư Ví Smart Parking hiện tại (VND) để chọn phương thức trả bằng ví */
  walletBalance?: number;
  onRegister: (params: {
    vehicleId: string;
    months: number;
    paymentMethod: MonthlyPass['payment_method'];
  }) => void;
  onCancel: (passId: string) => void;
  /** Điều hướng sang màn hình Ví để nạp thêm tiền khi số dư không đủ */
  onNavigateToWallet?: () => void;
}

const VEHICLE_LABELS: Record<VehicleType, string> = {
  MOTORBIKE: 'Xe máy / Xe máy điện',
  CAR_4_SEAT: 'Ô tô con 4-5 chỗ',
  CAR_7_SEAT: 'Ô tô 7 chỗ & SUV',
};

const STATUS_STYLE: Record<MonthlyPass['status'], { badge: string; label: string; icon: React.ElementType }> = {
  ACTIVE: { badge: 'bg-emerald-50 text-emerald-700 border-emerald-300', label: 'Đang hiệu lực', icon: CheckCircle2 },
  EXPIRED: { badge: 'bg-slate-100 text-slate-600 border-slate-300', label: 'Đã hết hạn', icon: Clock },
  CANCELLED: { badge: 'bg-rose-50 text-rose-700 border-rose-300', label: 'Đã hủy', icon: XCircle },
};

const PAYMENT_LABEL: Record<string, string> = {
  CASH: 'Tiền mặt tại quầy',
  MOCK_QR: 'QR MoMo (demo)',
  MOCK_VNPAY: 'VNPay (demo)',
  WALLET: 'Ví Smart Parking',
};

const formatVND = (amount: number): string =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);

const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });

export const CustomerMonthlyPassView: React.FC<CustomerMonthlyPassViewProps> = ({
  currentUser,
  vehicles,
  plans,
  passes,
  walletBalance = 0,
  onRegister,
  onCancel,
  onNavigateToWallet,
}) => {
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
  const [months, setMonths] = useState<number>(1);
  const [paymentMethod, setPaymentMethod] = useState<MonthlyPass['payment_method']>('MOCK_QR');
  const [error, setError] = useState<string | null>(null);

  // Vé thuộc về khách đang đăng nhập (theo chủ vé hoặc theo xe của khách)
  const myVehicleIds = useMemo(() => new Set(vehicles.map((v) => v.id)), [vehicles]);
  const myPasses = useMemo(
    () => passes.filter((p) => p.user_id === currentUser.id || myVehicleIds.has(p.vehicle_id)),
    [passes, currentUser.id, myVehicleIds]
  );

  const effectiveSelectedId = selectedVehicleId || vehicles[0]?.id || '';
  const selectedVehicle = vehicles.find((v) => v.id === effectiveSelectedId);
  const activePrice = selectedVehicle ? getMonthlyPassPrice(selectedVehicle.type, plans) : 0;
  const selectedHasActive = selectedVehicle
    ? !!getActiveMonthlyPass(selectedVehicle.id, passes)
    : false;
  // Ô tô có gói giá 0đ (chưa cấu hình) → chặn đăng ký để tránh tạo vé miễn phí sai
  const planUnavailable = !!selectedVehicle && activePrice <= 0;
  const totalPrice = activePrice * months;

  const activePlans = plans.filter((p) => p.is_active !== false);
  const walletInsufficient = paymentMethod === 'WALLET' && walletBalance < totalPrice;

  const handleRegister = () => {
    setError(null);
    if (!selectedVehicle) {
      setError('Vui lòng chọn xe cần mua vé tháng.');
      return;
    }
    if (planUnavailable) {
      setError('Loại xe này chưa có giá vé tháng. Vui lòng liên hệ quản trị viên.');
      return;
    }
    if (walletInsufficient) {
      setError('Số dư ví không đủ để mua vé tháng. Vui lòng nạp thêm tiền vào ví.');
      return;
    }
    onRegister({ vehicleId: selectedVehicle.id, months, paymentMethod });
    setMonths(1);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-sm">
          <Ticket className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Vé Tháng Gửi Xe</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Đăng ký vé tháng trả trước — xe còn vé hiệu lực sẽ được miễn phí khi ra cổng.
          </p>
        </div>
      </div>

      {/* Vé của tôi */}
      <section className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <CalendarCheck2 className="w-4 h-4 text-blue-600" />
            Vé tháng của tôi
          </h2>
          <span className="text-xs font-semibold text-slate-500">{myPasses.length} vé</span>
        </div>

        {myPasses.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <Ticket className="w-10 h-10 mx-auto text-slate-200" />
            <p className="text-sm font-semibold text-slate-500">Bạn chưa có vé tháng nào.</p>
            <p className="text-xs text-slate-400">Đăng ký bên dưới để gửi xe không giới hạn trong kỳ.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {myPasses.map((pass) => {
              const status = resolvePassStatus(pass);
              const meta = STATUS_STYLE[status];
              const StatusIcon = meta.icon;
              const daysLeft = Math.ceil(
                (new Date(pass.end_date).getTime() - Date.now()) / (24 * 60 * 60 * 1000)
              );
              return (
                <div key={pass.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-extrabold text-slate-900 text-sm">{pass.plate_number}</span>
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-bold ${meta.badge}`}>
                        <StatusIcon className="w-3 h-3" />
                        {meta.label}
                      </span>
                      {pass.sold_by && pass.sold_by !== 'CUSTOMER' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-sky-300 bg-sky-50 text-sky-700 text-[10px] font-bold">
                          <ShieldCheck className="w-3 h-3" />
                          Mua tại quầy
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                      <span>Mã vé: <span className="font-mono font-semibold text-slate-700">{pass.pass_code}</span></span>
                      <span>Loại xe: <span className="font-semibold text-slate-700">{VEHICLE_LABELS[pass.vehicle_type]}</span></span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                      <span>Hiệu lực: <span className="font-semibold text-slate-700">{formatDate(pass.start_date)}</span> → <span className="font-semibold text-slate-700">{formatDate(pass.end_date)}</span></span>
                    </div>
                  </div>

                  <div className="flex items-center sm:flex-col sm:items-end gap-3 sm:gap-1">
                    <div className="text-right">
                      <div className="font-mono font-extrabold text-slate-900 text-sm">{formatVND(pass.price)}</div>
                      {status === 'ACTIVE' && (
                        <div className="text-[11px] font-semibold text-emerald-600">Còn {daysLeft} ngày</div>
                      )}
                    </div>
                    {status === 'ACTIVE' && (
                      <button
                        onClick={() => onCancel(pass.id)}
                        className="min-h-11 px-3 text-xs font-bold text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                      >
                        Hủy vé
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Đăng ký vé mới */}
      <section className="bg-white border border-slate-200 rounded-xl shadow-sm p-5 space-y-4">
        <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
          <Plus className="w-4 h-4 text-blue-600" />
          Đăng ký / Gia hạn vé tháng
        </h2>

        {vehicles.length === 0 ? (
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2 text-sm text-amber-800">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>Bạn chưa đăng ký xe nào. Vui lòng thêm xe ở mục “Xe của tôi” trước khi mua vé tháng.</span>
          </div>
        ) : (
          <>
            {/* Chọn xe */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Chọn xe</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {vehicles.map((v) => {
                  const isSelected = effectiveSelectedId === v.id;
                  const hasPass = !!getActiveMonthlyPass(v.id, passes);
                  return (
                    <button
                      key={v.id}
                      onClick={() => setSelectedVehicleId(v.id)}
                      className={`min-h-11 p-3 rounded-xl border text-left transition cursor-pointer ${
                        isSelected
                          ? 'border-blue-500 bg-blue-50/60 ring-1 ring-blue-300'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Car className={`w-4 h-4 ${isSelected ? 'text-blue-600' : 'text-slate-400'}`} />
                        <span className="font-mono font-bold text-sm text-slate-900">{v.plate_number}</span>
                        {hasPass && (
                          <span className="ml-auto inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-emerald-300 bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                            <CheckCircle2 className="w-3 h-3" />
                            Đã có vé
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {VEHICLE_LABELS[v.type]}
                        {v.brand_model ? ` • ${v.brand_model}` : ''}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Chọn kỳ hạn */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Kỳ hạn</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[1, 3, 6, 12].map((m) => (
                  <button
                    key={m}
                    onClick={() => setMonths(m)}
                    className={`min-h-11 rounded-xl border text-sm font-bold transition cursor-pointer ${
                      months === m
                        ? 'border-blue-500 bg-blue-50 text-blue-700'
                        : 'border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {m} tháng
                  </button>
                ))}
              </div>
            </div>

            {/* Phương thức thanh toán */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Phương thức thanh toán</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['MOCK_QR', 'MOCK_VNPAY', 'CASH', 'WALLET'] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setPaymentMethod(m)}
                    className={`min-h-11 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                      paymentMethod === m
                        ? 'border-blue-500 bg-blue-50 text-blue-700'
                        : 'border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {PAYMENT_LABEL[m]}
                  </button>
                ))}
              </div>

              {paymentMethod === 'WALLET' && (
                <div
                  className={`mt-1 p-3 rounded-xl border flex items-center justify-between gap-2 ${
                    walletBalance >= totalPrice
                      ? 'bg-emerald-50 border-emerald-200'
                      : 'bg-amber-50 border-amber-300'
                  }`}
                >
                  <div className="flex items-center gap-2 text-[11px]">
                    {walletBalance >= totalPrice ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    )}
                    <span className={walletBalance >= totalPrice ? 'text-emerald-700' : 'text-amber-800'}>
                      Số dư ví: <strong className="font-mono">{formatVND(walletBalance)}</strong>
                      {walletBalance >= totalPrice ? ' — đủ để thanh toán' : ' — không đủ'}
                    </span>
                  </div>
                  {walletBalance < totalPrice && onNavigateToWallet && (
                    <button
                      type="button"
                      onClick={onNavigateToWallet}
                      className="shrink-0 inline-flex items-center gap-1 min-h-11 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold transition cursor-pointer"
                    >
                      <Wallet className="w-3.5 h-3.5" />
                      Nạp tiền
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Tổng tiền */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2 text-slate-600">
                <CircleDollarSign className="w-5 h-5 text-blue-600" />
                <div>
                  <div className="text-xs font-semibold text-slate-700">
                    {selectedVehicle ? `${activePrice.toLocaleString('vi-VN')}đ × ${months} tháng` : 'Chưa chọn xe'}
                  </div>
                  <div className="text-[11px] text-slate-500">Mỗi kỳ {MONTHLY_PASS_DAYS} ngày • Miễn phí ra cổng khi còn hiệu lực</div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-lg font-extrabold text-blue-800 font-mono">{formatVND(totalPrice)}</div>
              </div>
            </div>

            {selectedHasActive && (
              <p className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                Xe này đang có vé hiệu lực — kỳ mới sẽ được cộng dồn tiếp sau ngày hết hạn hiện tại.
              </p>
            )}
            {planUnavailable && (
              <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                Loại xe này chưa được cấu hình giá vé tháng.
              </p>
            )}
            {error && (
              <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">{error}</p>
            )}

            <button
              onClick={handleRegister}
              disabled={planUnavailable || !selectedVehicle || walletInsufficient}
              className="w-full min-h-11 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-bold rounded-xl shadow-sm transition cursor-pointer flex items-center justify-center gap-2"
            >
              <Ticket className="w-4 h-4" />
              Xác nhận mua vé tháng ({formatVND(totalPrice)})
            </button>
          </>
        )}
      </section>

      {/* Bảng giá vé tháng */}
      <section className="bg-white border border-slate-200 rounded-xl shadow-sm p-5 space-y-3">
        <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
          <CircleDollarSign className="w-4 h-4 text-blue-600" />
          Bảng giá vé tháng
        </h2>
        {activePlans.length === 0 ? (
          <p className="text-xs text-slate-400 py-2">Chưa có bảng giá vé tháng được cấu hình.</p>
        ) : (
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="text-left px-4 py-2.5 font-bold">Loại phương tiện</th>
                  <th className="text-right px-4 py-2.5 font-bold">Giá / tháng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(['MOTORBIKE', 'CAR_4_SEAT', 'CAR_7_SEAT'] as const)
                  .map((vt) => ({ vt, price: getMonthlyPassPrice(vt, plans) }))
                  .filter((row) => row.price > 0)
                  .map((row) => (
                    <tr key={row.vt}>
                      <td className="px-4 py-3 font-semibold text-slate-700">{VEHICLE_LABELS[row.vt]}</td>
                      <td className="px-4 py-3 text-right font-mono font-extrabold text-blue-700">
                        {formatVND(row.price)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
