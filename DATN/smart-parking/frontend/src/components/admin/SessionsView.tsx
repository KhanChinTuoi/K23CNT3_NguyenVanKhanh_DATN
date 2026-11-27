import React, { useState } from 'react';
import { Ticket, Search, Filter, Clock, CheckCircle2, AlertCircle } from 'lucide-react';
import { ParkingSession } from '../../types';

interface SessionsViewProps {
  sessions: ParkingSession[];
  onForceCloseSession: (sessionId: string) => void;
}

export const SessionsView: React.FC<SessionsViewProps> = ({
  sessions,
  onForceCloseSession,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const filteredSessions = sessions.filter((s) => {
    const matchSearch =
      s.session_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (s.plate_number && s.plate_number.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (s.slot_code && s.slot_code.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchStatus = statusFilter === 'ALL' || s.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const calculateDuration = (entryAt: string, exitAt?: string) => {
    const start = new Date(entryAt).getTime();
    const end = exitAt ? new Date(exitAt).getTime() : Date.now();
    const diffMins = Math.floor((end - start) / (1000 * 60));
    const hours = Math.floor(diffMins / 60);
    const mins = diffMins % 60;
    if (hours > 0) return `${hours} giờ ${mins} phút`;
    return `${mins} phút`;
  };

  return (
    <div className="space-y-6">
      {/* Control Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center space-x-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Tìm theo mã vé SES-, biển số hoặc ô đỗ..."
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
            <option value="OPEN">Đang gửi trong bãi (OPEN)</option>
            <option value="AWAITING_PAYMENT">Chờ thanh toán</option>
            <option value="CLOSED">Đã đóng phiên (CLOSED)</option>
          </select>
        </div>

        <div className="text-xs text-slate-500 font-medium">
          Tổng số: <strong className="text-slate-900">{filteredSessions.length}</strong> phiên gửi
        </div>
      </div>

      {/* Sessions Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase tracking-wider text-[11px] font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Mã Vé / Phiên</th>
                <th className="py-3 px-4">Biển số xe</th>
                <th className="py-3 px-4">Vị trí ô đỗ</th>
                <th className="py-3 px-4">Thời điểm vào</th>
                <th className="py-3 px-4">Thời điểm ra</th>
                <th className="py-3 px-4">Thời lượng</th>
                <th className="py-3 px-4">Trạng thái</th>
                <th className="py-3 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSessions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400 italic">
                    Không tìm thấy phiên gửi xe nào phù hợp.
                  </td>
                </tr>
              ) : (
                filteredSessions.map((session) => (
                  <tr key={session.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-blue-700">
                      {session.session_code}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-300">
                        {session.plate_number || 'Chưa ghi nhận'}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-slate-800">
                      {session.slot_code || '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {new Date(session.entry_at).toLocaleTimeString('vi-VN')}
                      <span className="text-[10px] text-slate-400 block">
                        {new Date(session.entry_at).toLocaleDateString('vi-VN')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {session.exit_at ? (
                        <>
                          {new Date(session.exit_at).toLocaleTimeString('vi-VN')}
                          <span className="text-[10px] text-slate-400 block">
                            {new Date(session.exit_at).toLocaleDateString('vi-VN')}
                          </span>
                        </>
                      ) : (
                        <span className="text-emerald-600 font-semibold italic">Đang trong bãi</span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-800">
                      {calculateDuration(session.entry_at, session.exit_at)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          session.status === 'OPEN'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : session.status === 'AWAITING_PAYMENT'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            session.status === 'OPEN'
                              ? 'bg-emerald-500 animate-pulse'
                              : session.status === 'AWAITING_PAYMENT'
                              ? 'bg-amber-500'
                              : 'bg-slate-400'
                          }`}
                        />
                        <span>
                          {session.status === 'OPEN'
                            ? 'Đang gửi'
                            : session.status === 'AWAITING_PAYMENT'
                            ? 'Chờ thanh toán'
                            : 'Đã hoàn tất'}
                        </span>
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {session.status === 'OPEN' ? (
                        <button
                          onClick={() => onForceCloseSession(session.id)}
                          className="px-2.5 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-md hover:bg-rose-100 transition cursor-pointer"
                        >
                          Đóng phiên
                        </button>
                      ) : (
                        <span className="text-slate-400 text-[11px] italic">Đã chốt sổ</span>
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
