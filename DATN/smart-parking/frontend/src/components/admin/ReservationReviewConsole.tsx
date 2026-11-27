import React, { useState } from 'react';
import {
  ClipboardCheck, Search, ShieldCheck, CheckCircle2, XCircle,
  Car, MapPin, Clock, Ticket, QrCode
} from 'lucide-react';
import { Reservation, ParkingSlot } from '../../types';

// ─── Console Duyệt Đặt Trước ──────────────────────────────────────────────────
// Nhân viên tra cứu mã xác nhận đặt chỗ (RCF-) / mã đặt chỗ (RSV-) / biển số,
// sau đó DUYỆT để chuyển ô đỗ từ ĐANG XÁC NHẬN (PENDING) sang ĐÃ XÁC NHẬN (CONFIRMED).

interface ReservationReviewConsoleProps {
  reservations: Reservation[];
  slots: ParkingSlot[];
  onApprove: (reservationId: string) => void;
  onReject: (reservationId: string) => void;
}

export const ReservationReviewConsole: React.FC<ReservationReviewConsoleProps> = ({
  reservations,
  slots,
  onApprove,
  onReject,
}) => {
  const [query, setQuery] = useState('');
  const [lastAction, setLastAction] = useState<string | null>(null);

  const pendingList = reservations.filter((r) => r.status === 'PENDING');
  const confirmedList = reservations.filter((r) => r.status === 'CONFIRMED');

  const normalized = query.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const filteredPending = pendingList.filter((r) => {
    if (!query.trim()) return true;
    const codeMatch = (r.confirm_code || r.reservation_code).toUpperCase() === query.trim().toUpperCase();
    const rsvMatch = r.reservation_code.toUpperCase() === query.trim().toUpperCase();
    const plateMatch =
      !!normalized &&
      (r.plate_number || '').replace(/[^A-Z0-9]/gi, '').toUpperCase() === normalized;
    return codeMatch || rsvMatch || plateMatch;
  });

  const handleApprove = (res: Reservation) => {
    onApprove(res.id);
    setLastAction(`✓ Đã duyệt đặt chỗ ${res.reservation_code} → Ô ${res.slot_code} chuyển ĐÃ XÁC NHẬN`);
    setQuery('');
  };

  const handleReject = (res: Reservation) => {
    if (!window.confirm(`Từ chối đặt chỗ ${res.reservation_code}? Ô ${res.slot_code} sẽ được giải phóng.`)) return;
    onReject(res.id);
    setLastAction(`Đã từ chối đặt chỗ ${res.reservation_code} → Ô ${res.slot_code} được giải phóng`);
    setQuery('');
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* ── Page Header ───────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center space-x-2">
            <ClipboardCheck className="w-6 h-6 text-amber-600" />
            <span>Console Duyệt Đặt Trước</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Tra cứu mã xác nhận QR của khách và duyệt — ô đỗ chuyển từ Đang xác nhận sang Đã xác nhận
          </p>
        </div>

        {/* Live counters */}
        <div className="flex items-center space-x-3 text-xs">
          <div className="px-3 py-2 bg-amber-50 border border-amber-200 rounded-xl text-center">
            <div className="font-extrabold text-amber-800 text-base font-mono">{pendingList.length}</div>
            <div className="text-amber-600 font-semibold">Chờ duyệt</div>
          </div>
          <div className="px-3 py-2 bg-sky-50 border border-sky-200 rounded-xl text-center">
            <div className="font-extrabold text-sky-800 text-base font-mono">{confirmedList.length}</div>
            <div className="text-sky-600 font-semibold">Đã xác nhận</div>
          </div>
        </div>
      </div>

      {/* ── Last action feedback ──────────────────────────────────────────── */}
      {lastAction && (
        <div className="flex items-center justify-between p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-sm font-semibold text-emerald-800">
          <span>{lastAction}</span>
          <button onClick={() => setLastAction(null)} className="text-emerald-500 hover:text-emerald-700 cursor-pointer ml-4">
            <XCircle className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ── Lookup input ──────────────────────────────────────────────────── */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
        <div className="flex items-center space-x-2">
          <QrCode className="w-5 h-5 text-amber-600" />
          <h2 className="font-bold text-slate-900 text-sm">Quét / Nhập mã QR xác nhận hoặc biển số</h2>
        </div>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="RCF-20261109-1234 hoặc RSV-... hoặc 30F-456.78..."
            className="w-full pl-9 pr-3 py-3 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono font-semibold"
            autoComplete="off"
          />
        </div>
        <p className="text-[11px] text-slate-400">
          Dán mã QR khách xuất trình tại quầy để lọc nhanh lượt đặt chỗ cần duyệt.
        </p>
      </div>

      {/* ── Pending queue ─────────────────────────────────────────────────── */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-slate-900 text-sm flex items-center space-x-2">
            <Ticket className="w-4 h-4 text-amber-500" />
            <span>Hàng chờ duyệt ({filteredPending.length})</span>
          </h2>
        </div>

        {filteredPending.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            <ClipboardCheck className="w-10 h-10 mx-auto text-slate-200 mb-2" />
            {pendingList.length === 0
              ? 'Không có lượt đặt chỗ nào đang chờ duyệt.'
              : 'Không tìm thấy lượt đặt chỗ khớp với mã vừa nhập.'}
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredPending.map((res) => {
              const slot = slots.find((s) => s.id === res.slot_id);
              const isDeadlineSoon =
                res.check_in_deadline &&
                new Date(res.check_in_deadline).getTime() - Date.now() < 15 * 60 * 1000;
              return (
                <div
                  key={res.id}
                  className={`p-4 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                    isDeadlineSoon ? 'border-amber-300 bg-amber-50/50' : 'border-slate-200 bg-slate-50/50'
                  }`}
                >
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-extrabold text-slate-900 text-sm">{res.reservation_code}</span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold border bg-amber-100 text-amber-800 border-amber-300 inline-flex items-center space-x-1">
                        <Clock className="w-3 h-3" />
                        <span>Chờ duyệt</span>
                      </span>
                      {isDeadlineSoon && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-300">
                          Sắp hết hạn
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span className="flex items-center space-x-1">
                        <Car className="w-3.5 h-3.5 text-slate-400" />
                        <span className="font-mono font-bold text-slate-800">{res.plate_number}</span>
                      </span>
                      <span className="flex items-center space-x-1">
                        <MapPin className="w-3.5 h-3.5 text-blue-500" />
                        <span>Ô <strong className="font-mono">{res.slot_code}</strong>{slot ? ` • ${slot.floor_name || ''}` : ''}</span>
                      </span>
                      <span className="text-slate-500">
                        {new Date(res.start_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} -{' '}
                        {new Date(res.end_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} (
                        {new Date(res.start_at).toLocaleDateString('vi-VN')})
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Mã QR xác nhận: <span className="font-mono font-bold text-amber-700">{res.confirm_code || '—'}</span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 shrink-0">
                    <button
                      onClick={() => handleApprove(res)}
                      className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold rounded-xl shadow-sm transition flex items-center space-x-1.5 cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>DUYỆT ĐẶT CHỖ</span>
                    </button>
                    <button
                      onClick={() => handleReject(res)}
                      className="px-3.5 py-2.5 border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold rounded-xl transition cursor-pointer"
                    >
                      Từ chối
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Recently confirmed (read-only) ────────────────────────────────── */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
        <h2 className="font-bold text-slate-900 text-sm flex items-center space-x-2">
          <CheckCircle2 className="w-4 h-4 text-sky-500" />
          <span>Đã duyệt gần đây ({confirmedList.length})</span>
        </h2>

        {confirmedList.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            <CheckCircle2 className="w-8 h-8 mx-auto text-slate-200 mb-2" />
            Chưa có lượt đặt chỗ nào được duyệt.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-slate-400 border-b border-slate-100">
                  <th className="py-2 font-semibold">Mã đặt chỗ</th>
                  <th className="py-2 font-semibold">Biển số</th>
                  <th className="py-2 font-semibold">Ô đỗ</th>
                  <th className="py-2 font-semibold">QR vào cổng</th>
                  <th className="py-2 font-semibold">Khung giờ</th>
                </tr>
              </thead>
              <tbody>
                {confirmedList.slice(0, 10).map((res) => (
                  <tr key={res.id} className="border-b border-slate-50 text-slate-700">
                    <td className="py-2.5 font-mono font-bold text-slate-900">{res.reservation_code}</td>
                    <td className="py-2.5 font-mono">{res.plate_number}</td>
                    <td className="py-2.5 font-mono text-blue-700">{res.slot_code}</td>
                    <td className="py-2.5 font-mono text-sky-700">{res.entry_code || '—'}</td>
                    <td className="py-2.5 text-slate-500">
                      {new Date(res.start_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} -{' '}
                      {new Date(res.end_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
