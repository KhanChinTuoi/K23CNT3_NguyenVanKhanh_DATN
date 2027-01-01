import React, { useState, useEffect } from 'react';
import { 
  Car, CalendarClock, QrCode, Clock, 
  MapPin, CircleDollarSign, ArrowRight, 
  Compass, Receipt
} from 'lucide-react';
import { 
  ParkingSession, Reservation, Vehicle, ParkingSlot, 
  PricingRule, Promotion, Invoice, User, QRKind 
} from '../../types';
import { calcSessionCharge } from '../../utils/pricing';

interface CustomerHomeViewProps {
  currentUser: User | null;
  activeSession: ParkingSession | null;
  upcomingReservation: Reservation | null;
  myVehicles: Vehicle[];
  slots: ParkingSlot[];
  pricingRules: PricingRule[];
  promotions: Promotion[];
  recentInvoice: Invoice | null;
  onNavigateToBooking: () => void;
  onNavigateToVehicles: () => void;
  onNavigateToReservations: () => void;
  onNavigateToInvoices: () => void;
  onOpenQRModal: (code: string, title: string, subtitle: string, kind?: QRKind) => void;
}

export const CustomerHomeView: React.FC<CustomerHomeViewProps> = ({
  currentUser,
  activeSession,
  upcomingReservation,
  myVehicles,
  slots,
  pricingRules,
  promotions,
  recentInvoice,
  onNavigateToBooking,
  onNavigateToVehicles,
  onNavigateToReservations,
  onNavigateToInvoices,
  onOpenQRModal,
}) => {
  // Live Parking Timer
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  useEffect(() => {
    if (!activeSession) return;
    const entryTime = new Date(activeSession.entry_at).getTime();

    const updateTimer = () => {
      const now = Date.now();
      const diff = Math.max(0, Math.floor((now - entryTime) / 1000));
      setElapsedSeconds(diff);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [activeSession]);

  const formatTimer = (totalSec: number) => {
    const hours = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Biểu giá áp dụng cho xe đang gửi (đúng loại xe của phiên, không dùng giá ô tô mặc định)
  const activeRule = pricingRules.find(
    (r) => r.vehicle_type === activeSession?.vehicle_type && r.is_active !== false
  );

  // Phí tạm tính: dùng CHUNG công thức với hóa đơn (calcSessionCharge) để trang chủ
  // và số tiền phải trả luôn khớp — đã áp dụng trần theo ngày (max_fee_per_day) và khuyến mãi.
  // Mốc thời gian lấy theo đồng hồ đếm giây để nhất quán với thời gian đang hiển thị.
  const estimateFee = (totalSec: number) => {
    if (!activeSession) return 0;
    const at = new Date(new Date(activeSession.entry_at).getTime() + totalSec * 1000);
    return calcSessionCharge(
      activeSession.entry_at,
      activeSession.vehicle_type,
      pricingRules,
      promotions,
      at
    ).total;
  };

  const formatVND = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
  };

  // Capacity stats — real per-floor data
  const b1Slots = slots.filter(s => {
    const isB1 = s.floor_name?.includes('B1') || s.code.startsWith('A') || s.code.startsWith('B');
    return isB1;
  });
  const b2Slots = slots.filter(s => {
    const isB1 = s.floor_name?.includes('B1') || s.code.startsWith('A') || s.code.startsWith('B');
    return !isB1;
  });
  const availableCount = slots.filter(s => s.status === 'AVAILABLE').length;
  const totalCount = slots.length;
  const occupancyPercent = totalCount > 0 ? Math.round(((totalCount - availableCount) / totalCount) * 100) : 0;
  const b1Available = b1Slots.filter(s => s.status === 'AVAILABLE').length;
  const b2Available = b2Slots.filter(s => s.status === 'AVAILABLE').length;
  const b1AvailPercent = b1Slots.length > 0 ? Math.round((b1Available / b1Slots.length) * 100) : 0;
  const b2AvailPercent = b2Slots.length > 0 ? Math.round((b2Available / b2Slots.length) * 100) : 0;

  const activeSlot = activeSession ? slots.find(s => s.code === activeSession.slot_code) : undefined;
  const activeFloorLabel =
    activeSlot?.floor_name ||
    (activeSession?.slot_code?.startsWith('C') || activeSession?.slot_code?.startsWith('D')
      ? 'Tầng Hầm B2'
      : 'Tầng Hầm B1');

  return (
    <div className="space-y-6">
      {/* UNPAID INVOICE ALERT — surfaces only when relevant */}
      {recentInvoice && recentInvoice.status === 'UNPAID' && (
        <div className="flex items-center justify-between gap-4 p-4 bg-amber-50 border border-amber-300 rounded-2xl shadow-sm">
          <div className="flex items-start space-x-3">
            <Receipt className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-amber-900">
                Hóa đơn chưa thanh toán — {recentInvoice.invoice_code}
              </p>
              <p className="text-xs text-amber-700 mt-0.5">
                Số tiền: <strong>{new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(recentInvoice.total_amount)}</strong>
                {' '}— Vui lòng thanh toán trước khi rời bãi để tránh phí phát sinh.
              </p>
            </div>
          </div>
          <button
            onClick={onNavigateToInvoices}
            className="flex-shrink-0 min-h-[44px] px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap"
          >
            Thanh toán ngay
          </button>
        </div>
      )}

      {/* GREETING BANNER — heading carries its own weight; no decorative eyebrow */}
      <div className="bg-slate-900 border border-slate-800 text-white rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Xin chào, {currentUser?.full_name?.split(' ').pop() || 'Quý khách'}!
            </h1>
            <p className="text-sm text-slate-300 mt-1">
              Bãi đỗ xe tự phục vụ — Tầng Hầm B1 &amp; B2
            </p>
          </div>

          <button
            onClick={onNavigateToBooking}
            className="flex items-center space-x-2 min-h-[44px] px-5 py-3 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl shadow-sm transition cursor-pointer"
          >
            <CalendarClock className="w-4 h-4" />
            <span>Đặt chỗ đỗ trước</span>
          </button>
        </div>
      </div>

      {/* BENTO BOX GRID */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* BENTO 1 (2 cols): LIVE ACTIVE PARKING TICKET OR BOOKING CTA */}
        <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between">
          {activeSession ? (
            <div className="space-y-5">
              <div className="flex items-start justify-between">
                <div>
                  <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>XE ĐANG ĐỖ TRONG BÃI</span>
                  </span>
                  <h2 className="text-base font-extrabold text-slate-900 mt-2">
                    Vé Xe Điện Tử (Active Digital Ticket)
                  </h2>
                </div>

                <button
                  onClick={() =>
                    onOpenQRModal(
                      activeSession.session_code,
                      `Vé xe điện tử: ${activeSession.plate_number}`,
                      `Ô đỗ: ${activeSession.slot_code} • Quét mã này tại barrier cổng ra`,
                      'EXIT'
                    )
                  }
                  className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-lg border border-slate-300 transition cursor-pointer"
                >
                  <QrCode className="w-4 h-4 text-blue-600" />
                  <span>Mã QR Cổng Ra</span>
                </button>
              </div>

              {/* Parking details badge */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-slate-50 rounded-xl border border-slate-200/80 text-xs">
                <div>
                  <span className="text-slate-400 block text-[11px]">Biển số xe:</span>
                  <span className="font-mono font-extrabold text-slate-900 text-base">
                    {activeSession.plate_number || '30A-888.88'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Vị trí ô đỗ:</span>
                  <span className="font-mono font-extrabold text-blue-700 text-base flex items-center space-x-1">
                    <MapPin className="w-4 h-4 text-blue-600" />
                    <span>Ô {activeSession.slot_code || 'A-01'}</span>
                  </span>
                  <span className="text-[10px] text-slate-500 block">{activeFloorLabel}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Thời điểm vào:</span>
                  <span className="font-semibold text-slate-800">
                    {new Date(activeSession.entry_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <span className="text-[10px] text-slate-400 block">
                    {new Date(activeSession.entry_at).toLocaleDateString('vi-VN')}
                  </span>
                </div>
              </div>

              {/* Live Timer and Fee Widget */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="p-4 bg-blue-50/50 rounded-xl border border-blue-100">
                  <span className="text-xs text-blue-800 font-semibold flex items-center space-x-1">
                    <Clock className="w-3.5 h-3.5 text-blue-600" />
                    <span>Thời gian đã đỗ:</span>
                  </span>
                  <div className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-blue-900 tracking-tight mt-1">
                    {formatTimer(elapsedSeconds)}
                  </div>
                  <span className="text-[10px] text-blue-600">Đồng hồ đếm giây thời gian thực</span>
                </div>

                <div className="p-4 bg-emerald-50/40 rounded-xl border border-emerald-100">
                  <span className="text-xs text-emerald-800 font-semibold flex items-center space-x-1">
                    <CircleDollarSign className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Cước phí tạm tính:</span>
                  </span>
                  <div className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-emerald-800 tracking-tight mt-1">
                    {formatVND(estimateFee(elapsedSeconds))}
                  </div>
                  <span className="text-[10px] text-emerald-600">
                    {activeRule
                      ? `Áp dụng: ${formatVND(activeRule.rate)}/giờ (Miễn phí ${activeRule.grace_period_minutes} phút đầu)`
                      : 'Chưa có biểu giá cho loại xe này'}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                <span className="text-slate-500">Mã phiên: <strong className="font-mono text-slate-700">{activeSession.session_code}</strong></span>
                <button
                  onClick={onNavigateToInvoices}
                  className="font-bold text-blue-600 hover:text-blue-700 cursor-pointer flex items-center space-x-1"
                >
                  <span>Xem hướng dẫn thanh toán & ra bãi →</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4 py-4 text-center sm:text-left">
              <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                Sẵn sàng gửi xe
              </span>
              <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
                Bạn chưa có phương tiện nào đang đỗ trong bãi
              </h2>
              <p className="text-xs text-slate-500 max-w-lg leading-relaxed">
                Hãy đặt trước vị trí đỗ xe tại Tầng Hầm B1 hoặc B2 để đảm bảo luôn có chỗ trống khi bạn đến nơi. Hệ thống chống đặt đè GiST cam kết giữ ô đỗ chính xác cho bạn.
              </p>
              <div className="pt-2">
                <button
                  onClick={onNavigateToBooking}
                  className="min-h-[44px] px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-sm transition inline-flex items-center space-x-2 cursor-pointer"
                >
                  <CalendarClock className="w-4 h-4" />
                  <span>Chọn Ô Đỗ & Đặt Chỗ Trước</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* BENTO 2 (1 col): UPCOMING RESERVATION WIDGET */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Đặt Chỗ Của Tôi
              </span>
              {upcomingReservation && (
                <span className="px-2 py-0.5 rounded text-[10px] font-bold border bg-sky-50 text-sky-700 border-sky-200">
                  Đã giữ chỗ
                </span>
              )}
            </div>

            {upcomingReservation ? (
              <div className="space-y-3 pt-1">
                <div className="p-3 bg-amber-50/40 rounded-xl border border-amber-200 text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Mã đặt chỗ:</span>
                    <span className="font-mono font-bold text-slate-900">{upcomingReservation.reservation_code}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Ô đỗ giữ chỗ:</span>
                    <span className="font-mono font-bold text-blue-700">Ô {upcomingReservation.slot_code || 'A-02'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Biển số:</span>
                    <span className="font-mono font-bold text-slate-800">{upcomingReservation.plate_number || '30A-888.88'}</span>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-amber-200/60">
                    <span className="text-slate-500">Trạng thái:</span>
                    <span className="font-bold text-sky-800">Đã giữ chỗ — sẵn sàng vào cổng</span>
                  </div>
                </div>

                <button
                  onClick={() =>
                    onOpenQRModal(
                      upcomingReservation.entry_code || upcomingReservation.reservation_code,
                      `QR Vào Cổng: ${upcomingReservation.reservation_code}`,
                      `Ô đỗ chỉ định: ${upcomingReservation.slot_code} • Quét tại cổng vào để barrier tự mở`,
                      'ENTRY'
                    )
                  }
                  className="w-full py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-lg flex items-center justify-center space-x-1.5 transition cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>QR Vào Cổng</span>
                </button>
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-slate-400 space-y-2">
                <CalendarClock className="w-8 h-8 mx-auto text-slate-300" />
                <p>Bạn chưa có lịch hẹn đặt chỗ nào sắp tới.</p>
              </div>
            )}
          </div>

          <button
            onClick={onNavigateToReservations}
            className="w-full flex items-center justify-between px-1 py-3 text-xs font-semibold text-blue-600 hover:text-blue-700 border-t border-slate-100 cursor-pointer transition"
          >
            <span>Lịch sử đặt chỗ</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* BENTO 3 (1 col): MY VEHICLES SHORTCUT */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Xe Đã Đăng Ký ({myVehicles.length})
              </span>
              <button
                onClick={onNavigateToVehicles}
                className="text-xs text-blue-600 font-bold hover:underline cursor-pointer"
              >
                + Thêm xe
              </button>
            </div>

            {myVehicles.length > 0 ? (
              <div className="space-y-2">
                {myVehicles.slice(0, 2).map((v) => (
                  <div
                    key={v.id}
                    className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center space-x-2.5">
                      <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                        <Car className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-mono font-bold text-slate-900">{v.plate_number}</div>
                        <div className="text-[10px] text-slate-400">{v.brand_model || 'Xe cá nhân'}</div>
                      </div>
                    </div>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-200 text-slate-700">
                      {v.type === 'CAR_4_SEAT' ? '4 chỗ' : v.type === 'CAR_7_SEAT' ? '7 chỗ' : 'Xe máy'}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-5 text-center text-xs text-slate-400 space-y-2">
                <Car className="w-8 h-8 mx-auto text-slate-300" />
                <p>Chưa có phương tiện nào được đăng ký.</p>
                <button
                  onClick={onNavigateToVehicles}
                  className="inline-flex items-center px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold rounded-lg transition cursor-pointer"
                >
                  + Thêm xe ngay
                </button>
              </div>
            )}
          </div>

          <button
            onClick={onNavigateToVehicles}
            className="w-full flex items-center justify-between px-1 py-3 text-xs font-semibold text-blue-600 hover:text-blue-700 border-t border-slate-100 cursor-pointer transition"
          >
            <span>Quản lý phương tiện</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* BENTO 4 (1 col): REAL-TIME PARKING CAPACITY */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
          <div className="space-y-3">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Tình Trạng Chỗ Trống Hiện Tại
            </span>

            <div className="space-y-2">
              <div className="flex justify-between items-baseline">
                <span className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
                  {availableCount} / {totalCount}
                </span>
                <span className="text-xs font-semibold text-emerald-600">Ô sẵn sàng</span>
              </div>

              {/* Progress bar */}
              <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                <div
                  className="h-2 rounded-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${100 - occupancyPercent}%` }}
                />
              </div>

              <div className="pt-2 text-[11px] text-slate-500 space-y-2">
                <div className="space-y-1">
                  <div className="flex justify-between items-center">
                    <span>Tầng Hầm B1 (Ô tô &amp; Xe máy)</span>
                    <span className={`font-mono tabular-nums font-semibold ${b1Available > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {b1Available > 0 ? `${b1Available}/${b1Slots.length} trống` : 'Hết chỗ'}
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                    <div
                      className={`h-1.5 rounded-full transition-all duration-300 ${b1Available > 0 ? 'bg-emerald-500' : 'bg-rose-400'}`}
                      style={{ width: `${b1AvailPercent}%` }}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between items-center">
                    <span>Tầng Hầm B2 (Ô tô 7 chỗ)</span>
                    <span className={`font-mono tabular-nums font-semibold ${b2Available > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {b2Available > 0 ? `${b2Available}/${b2Slots.length} trống` : 'Hết chỗ'}
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                    <div
                      className={`h-1.5 rounded-full transition-all duration-300 ${b2Available > 0 ? 'bg-emerald-500' : 'bg-rose-400'}`}
                      style={{ width: `${b2AvailPercent}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <button
            onClick={onNavigateToBooking}
            className="w-full flex items-center justify-between px-1 py-3 text-xs font-semibold text-blue-600 hover:text-blue-700 border-t border-slate-100 cursor-pointer transition"
          >
            <span>Xem sơ đồ ô đỗ chi tiết</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* BENTO 5 (1 col): FIND MY CAR LOCATOR */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center space-x-1.5 text-blue-700 text-xs font-bold">
              <Compass className="w-4 h-4" />
              <span>Chỉ Đường Tìm Vị Trí Xe</span>
            </div>

            {activeSession ? (
              <div className="p-3 bg-blue-50/60 rounded-xl border border-blue-200 text-xs space-y-1">
                <div className="font-bold text-slate-900">Vị trí đỗ của xe bạn:</div>
                <p className="text-slate-700 text-xs font-medium">
                  • <strong>{activeFloorLabel}</strong> — Ô <strong className="font-mono">{activeSession.slot_code}</strong>
                </p>
                <p className="text-[11px] text-slate-500">
                  Lối đi: Ra khỏi Thang máy sảnh A, rẽ phải 15m.
                </p>
              </div>
            ) : (
              <p className="text-xs text-slate-400 py-2">
                Khi xe bạn vào bãi, hệ thống sẽ tự động ghim vị trí ô đỗ tại đây để bạn dễ dàng tìm xe lúc về.
              </p>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-400">
            Hỗ trợ tìm xe tự động theo biển số
          </div>
        </div>
      </div>
    </div>
  );
};
