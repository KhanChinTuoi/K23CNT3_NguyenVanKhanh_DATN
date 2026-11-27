import React, { useState } from 'react';
import { CalendarClock, Search, CheckCircle2, XCircle, Clock, AlertTriangle, ShieldCheck } from 'lucide-react';
import { Reservation } from '../../types';

interface ReservationsViewProps {
  reservations: Reservation[];
  onCancelReservation: (reservationId: string) => void;
}

export const ReservationsView: React.FC<ReservationsViewProps> = ({
  reservations,
  onCancelReservation,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const filtered = reservations.filter((r) => {
    const matchSearch =
      r.reservation_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.plate_number && r.plate_number.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (r.user_name && r.user_name.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (r.slot_code && r.slot_code.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchStatus = statusFilter === 'ALL' || r.status === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <div className="space-y-6">
      {/* Informational Banner on GiST Constraint */}
      <div className="bg-blue-50 border border-blue-200 p-4 rounded-xl flex items-start space-x-3 text-xs text-blue-900">
        <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold">Bảo vệ Chống Đặt Chỗ Trùng Lấn (PostgreSQL GiST Anti-Overlap):</span>
          <p className="text-blue-800 mt-0.5">
            Mọi yêu cầu giữ chỗ được kiểm chứng bằng <code>EXCLUDE USING gist (slot_id WITH =, tstzrange(start_at, end_at) WITH &&)</code>. Hệ thống đảm bảo 100% không bao giờ có 2 khách hàng đặt trùng cùng 1 ô trong cùng khung giờ.
          </p>
        </div>
      </div>

      {/* Control Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center space-x-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Tìm theo mã RSV-, biển số, khách hàng..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="PENDING">Đang chờ duyệt (PENDING)</option>
            <option value="CONFIRMED">Đã xác nhận (CONFIRMED)</option>
            <option value="CHECKED_IN">Đã Check-in</option>
            <option value="CANCELLED">Đã hủy</option>
            <option value="EXPIRED">Đã hết hạn</option>
          </select>
        </div>

        <span className="text-xs text-slate-500 font-medium">
          Hiển thị <strong className="text-slate-900">{filtered.length}</strong> yêu cầu đặt chỗ
        </span>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase tracking-wider text-[11px] font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Mã Đặt Chỗ</th>
                <th className="py-3 px-4">Khách hàng</th>
                <th className="py-3 px-4">Biển số xe</th>
                <th className="py-3 px-4">Ô đỗ chỉ định</th>
                <th className="py-3 px-4">Khung giờ đặt</th>
                <th className="py-3 px-4">Hạn Check-in</th>
                <th className="py-3 px-4">Trạng thái</th>
                <th className="py-3 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400 italic">
                    Không có lượt đặt chỗ nào phù hợp với bộ lọc.
                  </td>
                </tr>
              ) : (
                filtered.map((res) => (
                  <tr key={res.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-blue-700">
                      {res.reservation_code}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-800">
                      {res.user_name || 'Khách hàng'}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-300">
                        {res.plate_number || '—'}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-slate-800">
                      Ô {res.slot_code || '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      <div>
                        {new Date(res.start_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} →{' '}
                        {new Date(res.end_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                      <span className="text-[10px] text-slate-400">
                        {new Date(res.start_at).toLocaleDateString('vi-VN')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {res.check_in_deadline ? (
                        <span className="text-amber-700 font-medium">
                          {new Date(res.check_in_deadline).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${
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
                        {res.status === 'PENDING'
                          ? 'Chờ duyệt'
                          : res.status === 'CONFIRMED'
                          ? 'Đã xác nhận'
                          : res.status === 'CHECKED_IN'
                          ? 'Đã vào bãi'
                          : res.status === 'CANCELLED'
                          ? 'Đã hủy'
                          : 'Hết hạn'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {res.status === 'PENDING' || res.status === 'CONFIRMED' ? (
                        <button
                          onClick={() => onCancelReservation(res.id)}
                          className="px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200 rounded transition cursor-pointer"
                        >
                          Hủy đặt
                        </button>
                      ) : (
                        <span className="text-slate-400 text-[11px]">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
