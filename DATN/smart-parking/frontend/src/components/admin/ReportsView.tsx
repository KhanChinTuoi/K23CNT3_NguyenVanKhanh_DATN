import React, { useState } from 'react';
import { Download, ArrowUpRight } from 'lucide-react';
import { Invoice, ParkingSession } from '../../types';

interface ReportsViewProps {
  invoices: Invoice[];
  sessions: ParkingSession[];
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  invoices,
  sessions,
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
    </div>
  );
};
