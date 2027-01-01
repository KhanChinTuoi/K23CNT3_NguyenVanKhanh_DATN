import React, { useState, useMemo } from 'react';
import { Download, ArrowUpRight, Users, Ticket } from 'lucide-react';
import { Invoice, ParkingSession, User, Vehicle, MonthlyPass } from '../../types';

interface ReportsViewProps {
  invoices: Invoice[];
  sessions: ParkingSession[];
  users: User[];
  vehicles: Vehicle[];
  monthlyPasses: MonthlyPass[];
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  invoices,
  sessions,
  users,
  vehicles,
  monthlyPasses,
}) => {
  const [timeRange, setTimeRange] = useState<'today' | '7days' | 'month'>('today');

  const formatVND = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
  };

  // Mốc thời gian bắt đầu của kỳ báo cáo được chọn
  const now = new Date();
  const rangeStart = (() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    if (timeRange === '7days') d.setDate(d.getDate() - 6);
    else if (timeRange === 'month') d.setDate(1);
    return d;
  })();
  const inRange = (iso?: string): boolean => {
    if (!iso) return false;
    const t = new Date(iso).getTime();
    return t >= rangeStart.getTime() && t <= now.getTime();
  };

  // Doanh thu thực tế trong kỳ = tổng hóa đơn ĐÃ thanh toán phát sinh trong kỳ
  const periodRevenue = invoices
    .filter((i) => i.status === 'PAID' && inRange(i.paid_at || i.issued_at))
    .reduce((sum, i) => sum + i.total_amount, 0);

  // Lượt phục vụ thực tế trong kỳ = số phiên gửi xe có giờ vào trong kỳ
  const periodSessions = sessions.filter((s) => inRange(s.entry_at)).length;
  const daysInRange = timeRange === 'today' ? 1 : timeRange === '7days' ? 7 : now.getDate();
  const avgSessionsPerDay = daysInRange > 0 ? Math.round(periodSessions / daysInRange) : 0;

  // Tỷ lệ hoàn thành thanh toán = hóa đơn đã thu / tổng hóa đơn phát sinh trong kỳ
  const periodInvoices = invoices.filter((i) => inRange(i.issued_at));
  const paidCount = periodInvoices.filter((i) => i.status === 'PAID').length;
  const paymentCompletionRate =
    periodInvoices.length > 0 ? Math.round((paidCount / periodInvoices.length) * 1000) / 10 : 100;

  const handleExportCSV = () => {
    const headers = 'Mã Hóa Đơn,Mã Phiên,Biển Số,Thời Lượng (Phút),Tổng Tiền (VND),Trạng Thái,Phương Thức,Ngày Xuất\n';
    const rows = invoices
      .map(
        (i) =>
          `"${i.invoice_code}","${i.session_code}","${i.plate_number || ''}",${i.duration_minutes},${i.total_amount},"${i.status}","${i.payment_method || ''}","${i.issued_at}"`
      )
      .join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Bao_Cao_Doanh_Thu_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Khung giờ cao điểm — tính thật từ giờ vào cổng của các phiên trong kỳ
  const PEAK_BUCKETS = [
    { hour: '07:00 - 09:00', label: 'Sáng cao điểm vào', fromMin: 7 * 60, toMin: 9 * 60 },
    { hour: '09:00 - 11:30', label: 'Giờ làm việc', fromMin: 9 * 60, toMin: 11 * 60 + 30 },
    { hour: '11:30 - 13:30', label: 'Ăn trưa', fromMin: 11 * 60 + 30, toMin: 13 * 60 + 30 },
    { hour: '13:30 - 16:30', label: 'Chiều ổn định', fromMin: 13 * 60 + 30, toMin: 16 * 60 + 30 },
    { hour: '16:30 - 18:30', label: 'Tan tầm cao điểm ra', fromMin: 16 * 60 + 30, toMin: 18 * 60 + 30 },
    { hour: '18:30 - 22:00', label: 'Buổi tối', fromMin: 18 * 60 + 30, toMin: 22 * 60 },
  ];
  const sessionsInRange = sessions.filter((s) => inRange(s.entry_at));
  const peakHoursRaw = PEAK_BUCKETS.map((bucket) => {
    const count = sessionsInRange.filter((s) => {
      const t = new Date(s.entry_at);
      const minutes = t.getHours() * 60 + t.getMinutes();
      return minutes >= bucket.fromMin && minutes < bucket.toMin;
    }).length;
    return { ...bucket, count };
  });
  const maxPeak = Math.max(1, ...peakHoursRaw.map((p) => p.count));
  const peakHours = peakHoursRaw.map((p) => ({
    ...p,
    percentage: Math.round((p.count / maxPeak) * 100),
  }));

  // Cơ cấu doanh thu theo loại phương tiện — nối hóa đơn với phiên để biết loại xe
  const VEHICLE_LABELS: Record<string, string> = {
    CAR_4_SEAT: 'Ô tô con 4-5 chỗ',
    CAR_7_SEAT: 'Ô tô 7 chỗ & SUV',
    MOTORBIKE: 'Xe máy & Xe máy điện',
  };
  const sessionById = new Map(sessions.map((s) => [s.id, s]));
  const revenueByType: Record<string, number> = {};
  invoices
    .filter((i) => i.status === 'PAID' && inRange(i.paid_at || i.issued_at))
    .forEach((i) => {
      const vt = sessionById.get(i.session_id)?.vehicle_type || 'UNKNOWN';
      revenueByType[vt] = (revenueByType[vt] || 0) + i.total_amount;
    });
  const totalRevenueByType = Object.values(revenueByType).reduce((a, b) => a + b, 0);
  const vehicleBreakdown = (['CAR_4_SEAT', 'CAR_7_SEAT', 'MOTORBIKE'] as const).map((vt) => ({
    type: vt,
    label: VEHICLE_LABELS[vt],
    revenue: revenueByType[vt] || 0,
    percentage:
      totalRevenueByType > 0 ? Math.round(((revenueByType[vt] || 0) / totalRevenueByType) * 1000) / 10 : 0,
  }));

  // ─── Doanh thu theo tháng (12 tháng gần nhất) ───────────────────────────────
  // Gồm 2 nguồn: phí gửi xe (hóa đơn đã thanh toán) + tiền bán vé tháng (không tính vé đã hủy)
  const monthlyRevenue = useMemo(() => {
    const months: { key: string; label: string; parking: number; pass: number; total: number }[] = [];
    const base = new Date();
    base.setDate(1);
    base.setHours(0, 0, 0, 0);
    for (let i = 11; i >= 0; i--) {
      const d = new Date(base);
      d.setMonth(d.getMonth() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      months.push({
        key,
        label: `T${d.getMonth() + 1}/${String(d.getFullYear()).slice(2)}`,
        parking: 0,
        pass: 0,
        total: 0,
      });
    }
    const byKey = new Map(months.map((m) => [m.key, m]));
    const monthKey = (iso: string) => {
      const d = new Date(iso);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    };
    invoices
      .filter((i) => i.status === 'PAID')
      .forEach((i) => {
        const m = byKey.get(monthKey(i.paid_at || i.issued_at));
        if (m) m.parking += i.total_amount;
      });
    monthlyPasses
      .filter((p) => p.status !== 'CANCELLED')
      .forEach((p) => {
        const m = byKey.get(monthKey(p.created_at));
        if (m) m.pass += p.price;
      });
    months.forEach((m) => {
      m.total = m.parking + m.pass;
    });
    return months;
  }, [invoices, monthlyPasses]);
  const maxMonthlyRevenue = Math.max(1, ...monthlyRevenue.map((m) => m.total));
  const last12Revenue = monthlyRevenue.reduce((sum, m) => sum + m.total, 0);

  // ─── Thống kê theo khách hàng ───────────────────────────────────────────────
  // Với mỗi khách hàng: số xe, số phiên gửi, số vé tháng, doanh thu gửi xe + tiền vé tháng
  const customerStats = useMemo(() => {
    const vehicleById = new Map(vehicles.map((v) => [v.id, v]));
    const sessionIdsByUser = new Map<string, Set<string>>();
    const sessionCountByUser = new Map<string, number>();
    sessions.forEach((s) => {
      const ownerId = vehicleById.get(s.vehicle_id)?.user_id;
      if (!ownerId) return;
      sessionIdsByUser.set(ownerId, (sessionIdsByUser.get(ownerId) || new Set()).add(s.id));
      sessionCountByUser.set(ownerId, (sessionCountByUser.get(ownerId) || 0) + 1);
    });

    const rows = users
      .filter((u) => u.roles.some((r) => r.code === 'CUSTOMER'))
      .map((u) => {
        const vehicleCount = vehicles.filter((v) => v.user_id === u.id).length;
        const sessionCount = sessionCountByUser.get(u.id) || 0;
        const ownSessionIds = sessionIdsByUser.get(u.id) || new Set<string>();
        const parkingRevenue = invoices
          .filter((i) => i.status === 'PAID' && ownSessionIds.has(i.session_id))
          .reduce((sum, i) => sum + i.total_amount, 0);
        const userPasses = monthlyPasses.filter((p) => p.user_id === u.id && p.status !== 'CANCELLED');
        const passRevenue = userPasses.reduce((sum, p) => sum + p.price, 0);
        return {
          userId: u.id,
          name: u.full_name,
          email: u.email,
          vehicleCount,
          sessionCount,
          passCount: userPasses.length,
          parkingRevenue,
          passRevenue,
          totalRevenue: parkingRevenue + passRevenue,
        };
      })
      .sort((a, b) => b.totalRevenue - a.totalRevenue);
    return rows;
  }, [users, vehicles, sessions, invoices, monthlyPasses]);
  const customerTotals = customerStats.reduce(
    (acc, c) => ({
      vehicles: acc.vehicles + c.vehicleCount,
      sessions: acc.sessions + c.sessionCount,
      passes: acc.passes + c.passCount,
      revenue: acc.revenue + c.totalRevenue,
    }),
    { vehicles: 0, sessions: 0, passes: 0, revenue: 0 }
  );

  return (
    <div className="space-y-6">
      {/* Header and Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
            Báo Cáo Hoạt Động & Doanh Thu Chi Tiết
          </h2>
          <p className="text-xs text-slate-500">Phân tích chuyên sâu về lưu lượng xe, công suất và tài chính bãi đỗ</p>
        </div>

        <div className="flex items-center space-x-2">
          <div className="flex rounded-lg border border-slate-300 p-0.5 bg-slate-100 text-xs font-semibold">
            <button
              onClick={() => setTimeRange('today')}
              className={`px-3 py-1.5 rounded-md transition ${
                timeRange === 'today' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Hôm nay
            </button>
            <button
              onClick={() => setTimeRange('7days')}
              className={`px-3 py-1.5 rounded-md transition ${
                timeRange === '7days' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              7 ngày qua
            </button>
            <button
              onClick={() => setTimeRange('month')}
              className={`px-3 py-1.5 rounded-md transition ${
                timeRange === 'month' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tháng này
            </button>
          </div>

          <button
            onClick={handleExportCSV}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-sm transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Xuất Báo Cáo CSV</span>
          </button>
        </div>
      </div>

      {/* 3 Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-1">
          <span className="text-xs font-semibold text-slate-500">Tổng doanh thu kỳ báo cáo:</span>
          <div className="text-2xl font-extrabold text-blue-800 tracking-tight font-mono">
            {formatVND(periodRevenue)}
          </div>
          <p className="text-[11px] text-emerald-600 flex items-center space-x-1 pt-1">
            <ArrowUpRight className="w-3.5 h-3.5" />
            <span>{paidCount} hóa đơn đã thanh toán trong kỳ</span>
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-1">
          <span className="text-xs font-semibold text-slate-500">Tổng lượt phục vụ (Sessions):</span>
          <div className="text-2xl font-extrabold text-slate-900 tracking-tight font-mono">
            {periodSessions} lượt
          </div>
          <p className="text-[11px] text-slate-500 pt-1">
            Trung bình: {avgSessionsPerDay} lượt/ngày
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-1">
          <span className="text-xs font-semibold text-slate-500">Tỷ lệ hoàn thành thanh toán:</span>
          <div className="text-2xl font-extrabold text-emerald-700 tracking-tight font-mono">
            {paymentCompletionRate}%
          </div>
          <p className="text-[11px] text-slate-500 pt-1">
            Đã thu {paidCount}/{periodInvoices.length} hóa đơn trong kỳ
          </p>
        </div>
      </div>

      {/* Peak Hours Heatmap / Bar Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Biểu Đồ Khung Giờ Cao Điểm Trong Ngày</h3>
            <p className="text-xs text-slate-500">Số lượng lượt xe ra vào theo từng mốc thời gian</p>
          </div>

          <div className="space-y-3 pt-2">
            {peakHours.map((ph, idx) => (
              <div key={idx} className="space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700">
                  <span>{ph.hour} ({ph.label})</span>
                  <span className="font-mono text-slate-900">{ph.count} lượt ({ph.percentage}%)</span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                  <div
                    className={`h-2.5 rounded-full ${
                      ph.percentage > 80 ? 'bg-rose-500' : ph.percentage > 50 ? 'bg-blue-600' : 'bg-slate-400'
                    }`}
                    style={{ width: `${ph.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Vehicle Share Breakdown */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Cơ Cấu Doanh Thu Theo Loại Phương Tiện</h3>
            <p className="text-xs text-slate-500">Tỷ lệ đóng góp doanh thu giữa các nhóm xe</p>
          </div>

          <div className="space-y-3.5 pt-4">
            {vehicleBreakdown.map((item) => (
              <div
                key={item.type}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between"
              >
                <div>
                  <span className="text-xs font-bold text-slate-900 block">{item.label}</span>
                  <span className="text-[11px] text-slate-500">Doanh thu: {formatVND(item.revenue)}</span>
                </div>
                <div className="text-right">
                  <span className="text-base font-extrabold text-blue-700 font-mono">{item.percentage}%</span>
                  <span className="text-[10px] text-slate-400 block">Tổng tỷ trọng</span>
                </div>
              </div>
            ))}
            {totalRevenueByType === 0 && (
              <p className="text-xs text-slate-400 text-center py-4">Chưa có doanh thu trong kỳ báo cáo.</p>
            )}
          </div>
        </div>
      </div>

      {/* Doanh thu theo tháng — 12 tháng gần nhất */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Doanh Thu Theo Tháng (12 Tháng Gần Nhất)</h3>
            <p className="text-xs text-slate-500">
              Tổng doanh thu gửi xe + bán vé tháng, so sánh xu hướng tài chính theo tháng
            </p>
          </div>
          <div className="flex items-center gap-4 text-[11px] font-semibold text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-blue-600 inline-block" /> Gửi xe
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-indigo-400 inline-block" /> Vé tháng
            </span>
          </div>
        </div>

        <div className="flex items-end gap-2 h-52 pt-4">
          {monthlyRevenue.map((m) => (
            <div key={m.key} className="flex-1 flex flex-col items-center justify-end h-full gap-1 group">
              <span className="text-[10px] font-bold text-slate-700 font-mono opacity-0 group-hover:opacity-100 transition">
                {formatVND(m.total)}
              </span>
              <div className="w-full flex flex-col justify-end h-full rounded-t-sm overflow-hidden">
                <div
                  className="w-full bg-blue-600"
                  style={{ height: `${(m.parking / maxMonthlyRevenue) * 100}%` }}
                />
                <div
                  className="w-full bg-indigo-400"
                  style={{ height: `${(m.pass / maxMonthlyRevenue) * 100}%` }}
                />
              </div>
              <span className="text-[10px] font-semibold text-slate-500">{m.label}</span>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-slate-500 border-t border-slate-100 pt-3">
          Tổng doanh thu 12 tháng:{' '}
          <span className="font-bold text-blue-800 font-mono">{formatVND(last12Revenue)}</span>
        </p>
      </div>

      {/* Thống kê theo khách hàng */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 pb-4 flex items-center space-x-2 border-b border-slate-100">
          <Users className="w-4 h-4 text-blue-600" />
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Thống Kê Theo Khách Hàng</h3>
            <p className="text-xs text-slate-500">
              Doanh thu, số phiên gửi xe và mức độ sử dụng vé tháng của từng khách hàng
            </p>
          </div>
        </div>

        {customerStats.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-8">Chưa có khách hàng nào trong hệ thống.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="text-left px-5 py-2.5">Khách hàng</th>
                  <th className="text-center px-3 py-2.5">Số xe</th>
                  <th className="text-center px-3 py-2.5">Số phiên</th>
                  <th className="text-center px-3 py-2.5">Vé tháng</th>
                  <th className="text-right px-3 py-2.5">DT gửi xe</th>
                  <th className="text-right px-3 py-2.5">DT vé tháng</th>
                  <th className="text-right px-5 py-2.5">Tổng chi tiêu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customerStats.map((c) => (
                  <tr key={c.userId} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <div className="flex items-center space-x-2.5">
                        <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-bold flex-shrink-0">
                          {c.name.trim().charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <span className="font-semibold text-slate-900 block truncate">{c.name}</span>
                          <span className="text-[11px] text-slate-400 block truncate">{c.email}</span>
                        </div>
                      </div>
                    </td>
                    <td className="text-center px-3 py-3 font-mono text-slate-700">{c.vehicleCount}</td>
                    <td className="text-center px-3 py-3 font-mono text-slate-700">{c.sessionCount}</td>
                    <td className="text-center px-3 py-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          c.passCount > 0
                            ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                            : 'bg-slate-100 text-slate-500 border border-slate-200'
                        }`}
                      >
                        <Ticket className="w-3 h-3" />
                        {c.passCount}
                      </span>
                    </td>
                    <td className="text-right px-3 py-3 font-mono text-slate-700">
                      {formatVND(c.parkingRevenue)}
                    </td>
                    <td className="text-right px-3 py-3 font-mono text-slate-700">
                      {formatVND(c.passRevenue)}
                    </td>
                    <td className="text-right px-5 py-3 font-mono font-bold text-blue-800">
                      {formatVND(c.totalRevenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50 text-xs font-bold text-slate-900 border-t border-slate-200">
                  <td className="px-5 py-3">Tổng {customerStats.length} khách hàng</td>
                  <td className="text-center px-3 py-3 font-mono">{customerTotals.vehicles}</td>
                  <td className="text-center px-3 py-3 font-mono">{customerTotals.sessions}</td>
                  <td className="text-center px-3 py-3 font-mono">{customerTotals.passes}</td>
                  <td className="px-3 py-3"></td>
                  <td className="px-3 py-3"></td>
                  <td className="text-right px-5 py-3 font-mono text-blue-800">
                    {formatVND(customerTotals.revenue)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
