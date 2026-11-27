import React, { useState } from 'react';
import { QrCode, CalendarClock, Clock, AlertTriangle, LogIn, LogOut, ShieldCheck, CheckCircle2, XCircle } from 'lucide-react';
import { Reservation, ParkingSession, QRKind } from '../../types';

interface CustomerReservationsViewProps {
  reservations: Reservation[];
  activeSession?: ParkingSession | null;
  onCancelReservation: (reservationId: string) => void;
  onOpenQRModal: (code: string, title: string, subtitle: string, kind?: QRKind) => void;
  onNavigateToBooking: () => void;
}

export const CustomerReservationsView: React.FC<CustomerReservationsViewProps> = ({
  reservations,
  activeSession,
  onCancelReservation,
  onOpenQRModal,
  onNavigateToBooking,
}) => {
  const [filterStatus, setFilterStatus] = useState<string>('ALL');

  const filtered = reservations.filter((r) => {
    if (filterStatus === 'ALL') return true;
    return r.status === filterStatus;
  });

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
            Lịch Sử & Quản Lý Đặt Chỗ
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Xem lại các lượt giữ chỗ, xuất trình mã QR tại cổng và quản lý hủy hẹn
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="ALL">Tất cả đặt chỗ</option>
            <option value="PENDING">Đang chờ duyệt (PENDING)</option>
            <option value="CONFIRMED">Đã xác nhận (CONFIRMED)</option>
            <option value="CHECKED_IN">Đã vào bãi (CHECKED_IN)</option>
            <option value="CANCELLED">Đã hủy (CANCELLED)</option>
            <option value="EXPIRED">Đã hết hạn (EXPIRED)</option>
          </select>

          <button
            onClick={onNavigateToBooking}
            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-xs cursor-pointer"
          >
            + Đặt chỗ mới
          </button>
        </div>
      </div>

      {/* RULE NOTICE: mỗi xe chỉ giữ 1 ô tại một thời điểm */}
      <div className="p-3.5 bg-blue-50/60 border border-blue-100 rounded-xl flex items-start space-x-2 text-blue-800 text-xs">
        <AlertTriangle className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
        <span>
          <strong>Nguyên tắc đặt chỗ:</strong> Mỗi xe chỉ được giữ tối đa 1 ô tại một thời điểm. Muốn đặt ô khác, bạn cần{' '}
          <strong>hủy lượt đặt chỗ hiện tại</strong> (hoặc cho xe ra khỏi cổng) trước.
        </span>
      </div>

      {/* RESERVATIONS LIST */}
      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-3">
            <CalendarClock className="w-12 h-12 mx-auto text-slate-300" />
            <h3 className="font-bold text-slate-800 text-sm">Không tìm thấy lượt đặt chỗ nào</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Bạn chưa có yêu cầu đặt chỗ nào phù hợp với bộ lọc hiện tại.
            </p>
            <button
              onClick={onNavigateToBooking}
              className="px-4 py-2 bg-blue-600 text-white font-bold text-xs rounded-lg hover:bg-blue-700"
            >
              Đặt chỗ đỗ ngay bây giờ
            </button>
          </div>
        ) : (
          filtered.map((res) => {
            // Xe đã vào bãi (CHECKED_IN) & khớp phiên đang mở → cho lấy mã QR rời cổng
            const matchedSession =
              activeSession &&
              activeSession.status === 'OPEN' &&
              (activeSession.reservation_id === res.id ||
                (!activeSession.reservation_id && activeSession.vehicle_id === res.vehicle_id))
                ? activeSession
                : null;

            return (
            <div
              key={res.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-slate-300 transition"
            >
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <span className="font-mono font-extrabold text-blue-700 text-sm">
                    {res.reservation_code}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold border inline-flex items-center space-x-1 ${
                      res.status === 'PENDING'
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : res.status === 'CONFIRMED'
                        ? 'bg-sky-50 text-sky-800 border-sky-200'
                        : res.status === 'CHECKED_IN'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : res.status === 'CANCELLED'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    {res.status === 'PENDING' ? (
                      <Clock className="w-3 h-3" />
                    ) : res.status === 'CONFIRMED' ? (
                      <ShieldCheck className="w-3 h-3" />
                    ) : res.status === 'CHECKED_IN' ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : res.status === 'CANCELLED' ? (
                      <XCircle className="w-3 h-3" />
                    ) : (
                      <AlertTriangle className="w-3 h-3" />
                    )}
                    <span>
                      {res.status === 'PENDING'
                        ? 'Đang chờ duyệt'
                        : res.status === 'CONFIRMED'
                        ? 'Đã xác nhận'
                        : res.status === 'CHECKED_IN'
                        ? 'Đã vào bãi'
                        : res.status === 'CANCELLED'
                        ? 'Đã hủy'
                        : 'Hết hạn'}
                    </span>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                  <div>
                    <span className="text-slate-400">Ô đỗ giữ chỗ:</span>{' '}
                    <strong className="text-slate-900 font-mono">Ô {res.slot_code}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400">Biển số xe:</span>{' '}
                    <strong className="text-slate-900 font-mono">{res.plate_number}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400">Khung giờ:</span>{' '}
                    <span className="font-semibold text-slate-800">
                      {new Date(res.start_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} -{' '}
                      {new Date(res.end_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}{' '}
                      ({new Date(res.start_at).toLocaleDateString('vi-VN')})
                    </span>
                  </div>
                </div>

                {res.status === 'PENDING' && (
                  <p className="text-[11px] text-amber-700 flex items-center space-x-1">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>Đang chờ nhân viên tra cứu &amp; duyệt mã đặt chỗ tại quầy.</span>
                  </p>
                )}
                {res.status === 'CONFIRMED' && (
                  <p className="text-[11px] text-sky-700 flex items-center space-x-1">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>Đã được duyệt — dùng mã QR vào cổng để vào bãi, ô đỗ đang được giữ cho xe.</span>
                  </p>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center space-x-2 shrink-0">
                {/* QR xác nhận đặt chỗ: xuất trình tại quầy để duyệt (PENDING) */}
                {res.status === 'PENDING' && (
                  <button
                    onClick={() =>
                      onOpenQRModal(
                        res.confirm_code || res.reservation_code,
                        `QR Xác Nhận Đặt Chỗ: ${res.reservation_code}`,
                        `Ô đỗ: ${res.slot_code} • Biển số: ${res.plate_number} • Xuất trình tại quầy`,
                        'CONFIRM'
                      )
                    }
                    className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center space-x-1.5 cursor-pointer"
                  >
                    <QrCode className="w-4 h-4" />
                    <span>QR Xác Nhận Đặt Chỗ</span>
                  </button>
                )}

                {/* QR vào cổng: chỉ hợp lệ sau khi đã duyệt (CONFIRMED) */}
                {res.status === 'CONFIRMED' && (
                  <button
                    onClick={() =>
                      onOpenQRModal(
                        res.entry_code || res.reservation_code,
                        `QR Vào Cổng: ${res.reservation_code}`,
                        `Ô đỗ: ${res.slot_code} • Biển số: ${res.plate_number} • Quét tại cổng vào`,
                        'ENTRY'
                      )
                    }
                    className="px-3.5 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center space-x-1.5 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>QR Vào Cổng</span>
                  </button>
                )}

                {/* QR rời cổng: xe đang gửi trong bãi (CHECKED_IN + phiên mở) */}
                {res.status === 'CHECKED_IN' && matchedSession && (
                  <button
                    onClick={() =>
                      onOpenQRModal(
                        matchedSession.session_code,
                        `QR Rời Cổng: ${res.reservation_code}`,
                        `Ô đỗ: ${res.slot_code} • Biển số: ${res.plate_number} • Quét tại cổng ra`,
                        'EXIT'
                      )
                    }
                    className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center space-x-1.5 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>QR Rời Cổng</span>
                  </button>
                )}

                {(res.status === 'PENDING' || res.status === 'CONFIRMED') && (
                  <button
                    onClick={() => {
                      if (window.confirm(`Bạn có chắc chắn muốn hủy đặt chỗ ${res.reservation_code}?`)) {
                        onCancelReservation(res.id);
                      }
                    }}
                    className="px-3.5 py-2 border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold rounded-xl transition cursor-pointer"
                  >
                    Hủy đặt chỗ
                  </button>
                )}
              </div>
            </div>
            );
          })
        )}
      </div>
    </div>
  );
};
