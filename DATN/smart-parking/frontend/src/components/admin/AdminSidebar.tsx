import React from 'react';
import { 
  LayoutDashboard, Building2, Layers, Grid3X3, Car, Users, 
  Ticket, CalendarClock, Receipt, CircleDollarSign, BarChart3, 
  FileClock, Sliders, LogOut, ShieldCheck, DoorOpen, CreditCard
} from 'lucide-react';
import { User } from '../../types';

export type AdminTab = 
  | 'dashboard'
  | 'gate'
  | 'lots'
  | 'floors_zones'
  | 'slots'
  | 'vehicles'
  | 'users'
  | 'sessions'
  | 'reservations'
  | 'monthly_passes'
  | 'payments'
  | 'pricing'
  | 'reports'
  | 'logs'
  | 'settings';

/**
 * Bản đồ phân quyền giao diện — nguồn chân lý duy nhất cho các tab quản trị.
 * Phải khớp với ràng buộc require_roles(...) ở Backend.
 */
export const TAB_ROLES: Record<AdminTab, string[]> = {
  dashboard: ['ADMIN'],
  reports: ['ADMIN'],
  gate: ['STAFF', 'ADMIN'],
  sessions: ['STAFF', 'ADMIN'],
  reservations: ['STAFF', 'ADMIN'],
  monthly_passes: ['STAFF', 'ADMIN'],
  payments: ['STAFF', 'ADMIN'],
  lots: ['ADMIN'],
  floors_zones: ['ADMIN'],
  slots: ['ADMIN'],
  pricing: ['ADMIN'],
  vehicles: ['ADMIN'],
  users: ['ADMIN'],
  logs: ['ADMIN'],
  settings: ['ADMIN'],
};

// Kiểm tra một tab có được phép truy cập với danh sách mã vai trò hay không
export function canAccessTab(tab: AdminTab, roleCodes: string[]): boolean {
  return (TAB_ROLES[tab] ?? []).some((role) => roleCodes.includes(role));
}

// Tab mặc định khi đăng nhập: ADMIN vào Dashboard, STAFF vào Gate Console
export function getDefaultTab(roleCodes: string[]): AdminTab {
  return roleCodes.includes('ADMIN') ? 'dashboard' : 'gate';
}

interface AdminSidebarProps {
  activeTab: AdminTab;
  onTabChange: (tab: AdminTab) => void;
  currentUser: User | null;
  onLogout: () => void;
  isMobileOpen: boolean;
  setIsMobileOpen: (open: boolean) => void;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  activeTab,
  onTabChange,
  currentUser,
  onLogout,
  isMobileOpen,
  setIsMobileOpen,
}) => {
  const roleCodes = currentUser?.roles.map((r) => r.code) ?? [];
  const roleBadge = roleCodes.includes('ADMIN') ? 'ADMIN' : roleCodes.includes('STAFF') ? 'STAFF' : 'CUSTOMER';

  const menuGroups = [
    {
      group: 'Tổng quan & Giám sát',
      items: [
        { id: 'dashboard' as AdminTab, label: 'Dashboard Tổng quan', icon: LayoutDashboard },
        { id: 'reports' as AdminTab, label: 'Báo cáo & Thống kê', icon: BarChart3 },
      ],
    },
    {
      group: 'Nghiệp vụ Cổng vào/ra',
      items: [
        { id: 'gate' as AdminTab, label: 'Staff Gate Console', icon: DoorOpen, highlight: true },
        { id: 'sessions' as AdminTab, label: 'Vé xe & Phiên gửi', icon: Ticket },
        { id: 'reservations' as AdminTab, label: 'Quản lý Đặt chỗ', icon: CalendarClock },
        { id: 'monthly_passes' as AdminTab, label: 'Vé tháng & Bảng giá', icon: CreditCard },
        { id: 'payments' as AdminTab, label: 'Hóa đơn & Thu phí', icon: Receipt },
      ],
    },
    {
      group: 'Hạ tầng Bãi đỗ xe',
      items: [
        { id: 'lots' as AdminTab, label: 'Quản lý Bãi đỗ', icon: Building2 },
        { id: 'floors_zones' as AdminTab, label: 'Tầng & Khu vực', icon: Layers },
        { id: 'slots' as AdminTab, label: 'Vị trí đỗ (Slots)', icon: Grid3X3 },
      ],
    },
    {
      group: 'Cấu hình & Quản trị',
      items: [
        { id: 'pricing' as AdminTab, label: 'Cấu hình Biểu giá', icon: CircleDollarSign },
        { id: 'vehicles' as AdminTab, label: 'Quản lý Phương tiện', icon: Car },
        { id: 'users' as AdminTab, label: 'Người dùng & Phân quyền', icon: Users },
        { id: 'logs' as AdminTab, label: 'Nhật ký Hệ thống', icon: FileClock },
        { id: 'settings' as AdminTab, label: 'Cài đặt Hệ thống', icon: Sliders },
      ],
    },
  ];

  // Ẩn các tab mà vai trò hiện tại không có quyền truy cập
  const visibleGroups = menuGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => canAccessTab(item.id, roleCodes)),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/60 z-40 lg:hidden backdrop-blur-sm"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-72 bg-slate-900 text-slate-200 border-r border-slate-800 flex flex-col transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 px-6 border-b border-slate-800/80 flex items-center justify-between bg-slate-950/40">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
              <Car className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-white tracking-tight flex items-center space-x-1.5">
                <span>Smart Parking</span>
                <span
                  className={`px-1.5 py-0.5 text-[10px] font-bold rounded border ${
                    roleBadge === 'ADMIN'
                      ? 'bg-blue-500/20 text-blue-400 border-blue-500/30'
                      : 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                  }`}
                >
                  {roleBadge}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">Trung tâm Điều hành Bãi xe</p>
            </div>
          </div>
        </div>

        {/* Navigation Items */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6 custom-scrollbar">
          {visibleGroups.map((group, idx) => (
            <div key={idx} className="space-y-1">
              <div className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                {group.group}
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                const isHighlight = (item as any).highlight;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      onTabChange(item.id);
                      setIsMobileOpen(false);
                    }}
                    className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-all duration-150 cursor-pointer ${
                      isActive
                        ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
                        : isHighlight
                        ? 'text-amber-300 hover:bg-amber-500/10 hover:text-amber-200 border border-amber-500/20'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isActive ? 'text-white' : isHighlight ? 'text-amber-400' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                    {isHighlight && !isActive && (
                      <span className="ml-auto px-1.5 py-0.5 text-[9px] font-bold bg-amber-500/20 text-amber-400 rounded border border-amber-500/30">
                        STAFF
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        {/* User Card & Logout */}
        <div className="p-3 border-t border-slate-800 bg-slate-950/60">
          <div className="p-2.5 rounded-lg bg-slate-800/60 flex items-center justify-between">
            <div className="flex items-center space-x-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-400 font-bold text-xs shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">
                  {currentUser?.full_name || 'Trần Quản Trị'}
                </p>
                <p className="text-[11px] text-slate-400 truncate">
                  {currentUser?.email || 'admin@parking.vn'}
                </p>
              </div>
            </div>
            <button
              onClick={onLogout}
              title="Đăng xuất"
              className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-md transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
