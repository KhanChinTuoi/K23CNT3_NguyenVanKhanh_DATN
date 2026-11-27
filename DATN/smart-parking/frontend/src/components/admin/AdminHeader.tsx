import React, { useState, useEffect } from 'react';
import { Menu, RefreshCw, Activity, Car, Sparkles, Bell } from 'lucide-react';
import { HealthStatus } from '../../types';

interface AdminHeaderProps {
  currentTabTitle: string;
  onOpenMobileMenu: () => void;
  health: HealthStatus | null;
  onRefreshData: () => void;
  onSimulateVehicleEntry: () => void;
  onSimulateVehicleExit: () => void;
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({
  currentTabTitle,
  onOpenMobileMenu,
  health,
  onRefreshData,
  onSimulateVehicleEntry,
  onSimulateVehicleExit,
}) => {
  const [timeStr, setTimeStr] = useState<string>('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTimeStr(
        now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) +
        ' • ' +
        now.toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="h-16 bg-white border-b border-slate-200 sticky top-0 z-30 px-4 sm:px-6 flex items-center justify-between shadow-sm">
      <div className="flex items-center space-x-3">
        <button
          onClick={onOpenMobileMenu}
          className="p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
            {currentTabTitle}
          </h1>
          <p className="text-[11px] text-slate-500 hidden sm:block">
            Hệ thống Quản lý Bãi đỗ xe Thông minh • Mode: Operate
          </p>
        </div>
      </div>

      <div className="flex items-center space-x-2 sm:space-x-3">
        {/* Live Clock */}
        <div className="hidden md:flex items-center space-x-1.5 px-3 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-mono font-medium border border-slate-200">
          <Activity className="w-3.5 h-3.5 text-blue-600 animate-pulse" />
          <span>{timeStr}</span>
        </div>

        {/* Backend Status Pill */}
        <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-medium border bg-slate-50 border-slate-200">
          <span className="relative flex h-2 w-2">
            {health?.database_connected ? (
              <>
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </>
            ) : (
              <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
            )}
          </span>
          <span className="text-slate-600 hidden sm:inline text-[11px]">
            {health?.database_connected ? 'PostgreSQL Live' : 'Demo Local State'}
          </span>
        </div>

        {/* Action: Simulate Car In */}
        <button
          onClick={onSimulateVehicleEntry}
          title="Giả lập xe vào bãi (Tạo phiên & Chiếm ô)"
          className="flex items-center space-x-1 px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold rounded-lg border border-emerald-300 transition cursor-pointer"
        >
          <Car className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">+ Xe vào</span>
        </button>

        {/* Action: Simulate Car Out */}
        <button
          onClick={onSimulateVehicleExit}
          title="Giả lập xe ra bãi (Tính tiền & Giải phóng ô)"
          className="flex items-center space-x-1 px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold rounded-lg border border-rose-300 transition cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">- Xe ra</span>
        </button>

        {/* Refresh button */}
        <button
          onClick={onRefreshData}
          title="Tải lại dữ liệu"
          className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg border border-slate-200 transition cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
