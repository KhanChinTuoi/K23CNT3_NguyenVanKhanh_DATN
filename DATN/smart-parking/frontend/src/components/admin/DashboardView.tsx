import React from 'react';
import { 
  Grid3X3, CheckCircle2, Car, AlertTriangle, ShieldAlert, 
  CircleDollarSign, ArrowUpRight, ArrowDownRight, Activity, 
  TrendingUp, Clock, Eye, Sparkles
} from 'lucide-react';
import { 
  ParkingSlot, ParkingSession, Invoice, AdminDashboardMetrics, 
  VehicleType 
} from '../../types';

interface DashboardViewProps {
  slots: ParkingSlot[];
  sessions: ParkingSession[];
  invoices: Invoice[];
  metrics: AdminDashboardMetrics;
  onNavigateToSlots: () => void;
  onNavigateToSessions: () => void;
  onNavigateToPayments: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  slots,
  sessions,
  invoices,
  metrics,
  onNavigateToSlots,
  onNavigateToSessions,
  onNavigateToPayments,
}) => {
  // Format currency
  const formatVND = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
  };

  const activeSessions = sessions.filter(s => s.status === 'OPEN');
  const recentSessions = [...sessions].sort((a, b) => new Date(b.entry_at).getTime() - new Date(a.entry_at).getTime()).slice(0, 6);

  // Group slots by Zone for quick visual matrix
  const b1Slots = slots.filter(s => s.floor_name?.includes('B1') || s.code.startsWith('A') || s.code.startsWith('B'));
  const b2Slots = slots.filter(s => s.floor_name?.includes('B2') || s.code.startsWith('C') || s.code.startsWith('D'));

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'AVAILABLE':
        return 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100';
      case 'OCCUPIED':
        return 'bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100';
      case 'PENDING':
        return 'bg-amber-50 text-amber-700 border-amber-300 hover:bg-amber-100';
      case 'CONFIRMED':
        return 'bg-sky-50 text-sky-700 border-sky-300 hover:bg-sky-100';
      case 'MAINTENANCE':
        return 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  // Nhãn ngắn cho từng ô trên sơ đồ Digital Twin
  const getSlotLabel = (slot: ParkingSlot) => {
    switch (slot.status) {
      case 'AVAILABLE': return 'Trống';
      case 'OCCUPIED': return slot.current_plate_number || 'Có xe';
      case 'PENDING': return 'Chờ duyệt';
      case 'CONFIRMED': return 'Đã XN';
      default: return 'Khóa';
    }
  };

  const pendingSlots = slots.filter(s => s.status === 'PENDING').length;
  const confirmedSlots = slots.filter(s => s.status === 'CONFIRMED').length;

  return (
    <div className="space-y-6">
      {/* SECTION 1: TOP 8 REQUIRED KPI CARDS */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              Chỉ số Giám sát Trọng yếu (Live KPIs)
            </h2>
            <p className="text-xs text-slate-500">Dữ liệu thời gian thực được đồng bộ trực tiếp từ hạ tầng bãi xe</p>
          </div>
          <span className="flex items-center space-x-1.5 px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 rounded-full border border-blue-200">
            <span className="h-2 w-2 rounded-full bg-blue-600 animate-pulse"></span>
            <span>Cập nhật tức thời</span>
          </span>
        </div>

        {/* 8 KPI Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {/* 1. Tổng số vị trí đỗ xe */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm hover:shadow transition-shadow">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">1. Tổng số vị trí đỗ</span>
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <Grid3X3 className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline space-x-1">
              <span className="text-2xl font-extrabold text-slate-900 tracking-tight">{metrics.total_slots}</span>
              <span className="text-xs text-slate-500">ô đỗ</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">2 tầng hầm (B1, B2)</p>
          </div>

          {/* 2. Số vị trí đang trống */}
          <div className="bg-white rounded-xl border border-emerald-200 bg-emerald-50/20 p-4 shadow-sm hover:shadow transition-shadow">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-700">2. Đang còn trống</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline space-x-1">
              <span className="text-2xl font-extrabold text-emerald-700 tracking-tight">{metrics.available_slots}</span>
              <span className="text-xs text-emerald-600">ô sẵn sàng</span>
            </div>
            <p className="text-[11px] text-emerald-600 mt-1">
              Khách có thể đặt chỗ ngay
            </p>
          </div>

          {/* 3. Số vị trí đang được sử dụng */}
          <div className="bg-white rounded-xl border border-rose-200 bg-rose-50/20 p-4 shadow-sm hover:shadow transition-shadow">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-rose-700">3. Đang được sử dụng</span>
              <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center">
                <Car className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline space-x-1">
              <span className="text-2xl font-extrabold text-rose-700 tracking-tight">{metrics.occupied_slots}</span>
              <span className="text-xs text-rose-600">ô có xe</span>
            </div>
            <p className="text-[11px] text-rose-600 mt-1">Đã gắn cảm biến chiếm chỗ</p>
          </div>

          {/* 4. Số vị trí đang bảo trì */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm hover:shadow transition-shadow">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">4. Đang bảo trì</span>
              <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center">
                <AlertTriangle className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline space-x-1">
              <span className="text-2xl font-extrabold text-slate-700 tracking-tight">{metrics.maintenance_slots}</span>
              <span className="text-xs text-slate-500">ô tạm khóa</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Đang bảo dưỡng hạ tầng</p>
          </div>

          {/* 5. Tổng số xe hiện có trong bãi */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm hover:shadow transition-shadow">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">5. Xe hiện có trong bãi</span>
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
                <Car className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline space-x-1">
              <span className="text-2xl font-extrabold text-slate-900 tracking-tight">{metrics.currently_parked}</span>
              <span className="text-xs text-slate-500">phương tiện</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">{activeSessions.length} phiên gửi xe đang mở</p>
          </div>

          {/* 6. Doanh thu trong ngày */}
          <div className="bg-white rounded-xl border border-blue-200 bg-blue-50/20 p-4 shadow-sm hover:shadow transition-shadow">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-blue-700">6. Doanh thu trong ngày</span>
              <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
                <CircleDollarSign className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline space-x-1">
              <span className="text-xl sm:text-2xl font-extrabold text-blue-800 tracking-tight">
                {formatVND(metrics.today_revenue)}
              </span>
            </div>
            <p className="text-[11px] text-blue-600 mt-1">Đã quyết toán & thanh toán mock</p>
          </div>

          {/* 7. Số lượt xe vào/ra */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm hover:shadow transition-shadow">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">7. Số lượt vào / ra</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2 flex items-center space-x-3">
              <div className="flex items-center space-x-1 text-emerald-700">
                <ArrowDownRight className="w-4 h-4" />
                <span className="text-lg font-bold">{metrics.entries_today}</span>
                <span className="text-[10px] text-slate-500">vào</span>
              </div>
              <span className="text-slate-300">|</span>
              <div className="flex items-center space-x-1 text-blue-700">
                <ArrowUpRight className="w-4 h-4" />
                <span className="text-lg font-bold">{metrics.exits_today}</span>
                <span className="text-[10px] text-slate-500">ra</span>
              </div>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Tổng lưu lượng qua cổng bãi</p>
          </div>

          {/* 8. Tỷ lệ lấp đầy bãi đỗ xe */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm hover:shadow transition-shadow">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">8. Tỷ lệ lấp đầy</span>
              <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                <Activity className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline space-x-1">
              <span className="text-2xl font-extrabold text-slate-900 tracking-tight">
                {metrics.occupancy_rate}%
              </span>
              <span className="text-xs text-slate-500">công suất</span>
            </div>
            {/* Progress Bar */}
            <div className="w-full bg-slate-100 rounded-full h-2 mt-2 overflow-hidden">
              <div
                className={`h-2 rounded-full transition-all duration-500 ${
                  metrics.occupancy_rate > 85 ? 'bg-rose-500' : metrics.occupancy_rate > 60 ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.min(100, metrics.occupancy_rate)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: DIGITAL TWIN - LIVE PARKING LOT VISUAL MATRIX */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Sơ đồ Trực quan Ô đỗ Thời gian thực (Digital Twin)
              </h3>
              <p className="text-xs text-slate-500">Giám sát trạng thái vật lý của từng vị trí đỗ theo tầng</p>
            </div>
            <button
              onClick={onNavigateToSlots}
              className="text-xs text-blue-600 hover:text-blue-700 font-semibold flex items-center space-x-1 cursor-pointer"
            >
              <span>Xem toàn bộ sơ đồ</span>
              <Eye className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Color legend */}
          <div className="flex flex-wrap gap-3 p-2.5 bg-slate-50 rounded-lg text-xs border border-slate-200">
            <div className="flex items-center space-x-1.5">
              <span className="w-3 h-3 rounded bg-emerald-500 inline-block"></span>
              <span className="font-medium text-slate-700">Trống ({metrics.available_slots})</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-3 h-3 rounded bg-rose-500 inline-block"></span>
              <span className="font-medium text-slate-700">Đang đỗ ({metrics.occupied_slots})</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-3 h-3 rounded bg-amber-500 inline-block"></span>
              <span className="font-medium text-slate-700">Chờ duyệt ({pendingSlots})</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-3 h-3 rounded bg-sky-500 inline-block"></span>
              <span className="font-medium text-slate-700">Đã xác nhận ({confirmedSlots})</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-3 h-3 rounded bg-slate-400 inline-block"></span>
              <span className="font-medium text-slate-700">Bảo trì ({metrics.maintenance_slots})</span>
            </div>
          </div>

          {/* Tầng B1 Grid */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>TẦNG HẦM B1 (Khu A Ô tô 4 chỗ & Khu B Xe máy)</span>
              <span className="text-[11px] text-slate-400">
                {b1Slots.filter(s => s.status === 'AVAILABLE').length}/{b1Slots.length} ô trống
              </span>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
              {b1Slots.map(slot => (
                <div
                  key={slot.id}
                  className={`p-2 rounded-lg border text-center transition shadow-xs cursor-pointer ${getStatusColor(slot.status)}`}
                  title={`Ô ${slot.code} (${slot.status}) - ${slot.current_plate_number || 'Chưa có xe'}`}
                >
                  <div className="text-xs font-mono font-bold">{slot.code}</div>
                  <div className="text-[10px] truncate">
                    {getSlotLabel(slot)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Tầng B2 Grid */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>TẦNG HẦM B2 (Khu C Ô tô 7 chỗ & Khu D Trạm sạc điện)</span>
              <span className="text-[11px] text-slate-400">
                {b2Slots.filter(s => s.status === 'AVAILABLE').length}/{b2Slots.length} ô trống
              </span>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
              {b2Slots.map(slot => (
                <div
                  key={slot.id}
                  className={`p-2 rounded-lg border text-center transition shadow-xs cursor-pointer ${getStatusColor(slot.status)}`}
                  title={`Ô ${slot.code} (${slot.status})`}
                >
                  <div className="text-xs font-mono font-bold">{slot.code}</div>
                  <div className="text-[10px] truncate">
                    {getSlotLabel(slot)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* RECENT SESSIONS & ACTIVITY TICKER */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900 text-sm flex items-center space-x-1.5">
              <Clock className="w-4 h-4 text-slate-500" />
              <span>Lượt Vào/Ra Mới Nhất</span>
            </h3>
            <button
              onClick={onNavigateToSessions}
              className="text-xs text-blue-600 hover:text-blue-700 font-semibold cursor-pointer"
            >
              Tất cả
            </button>
          </div>

          <div className="space-y-2.5">
            {recentSessions.map(session => (
              <div
                key={session.id}
                className="p-2.5 rounded-lg border border-slate-100 bg-slate-50/60 hover:bg-slate-100 flex items-center justify-between text-xs transition"
              >
                <div className="flex items-center space-x-2.5">
                  <div className={`w-2 h-2 rounded-full ${session.status === 'OPEN' ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
                  <div>
                    <div className="font-bold text-slate-900 font-mono">
                      {session.plate_number || 'Chưa nhận diện'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Ô {session.slot_code} • {session.session_code}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${
                    session.status === 'OPEN' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                  }`}>
                    {session.status === 'OPEN' ? 'Đang gửi' : 'Đã ra'}
                  </span>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {new Date(session.entry_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Quick Nav Shortcut */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500 font-medium">Hóa đơn chờ thanh toán:</span>
            <button
              onClick={onNavigateToPayments}
              className="font-bold text-rose-600 hover:text-rose-700 cursor-pointer"
            >
              {invoices.filter(i => i.status === 'UNPAID').length} hóa đơn cần xử lý →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
