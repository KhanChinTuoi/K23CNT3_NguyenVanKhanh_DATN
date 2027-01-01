import React, { useState } from 'react';
import { 
  Car, CalendarClock, Receipt, CircleDollarSign, 
  Bell, LogOut, Menu, X, Shield, LayoutDashboard, QrCode, CheckCheck, UserCircle, Ticket, Wallet
} from 'lucide-react';
import { AppNotification, User } from '../../types';

export type CustomerTab = 'home' | 'booking' | 'vehicles' | 'monthly_pass' | 'wallet' | 'reservations' | 'invoices' | 'pricing' | 'profile';

interface CustomerNavbarProps {
  activeTab: CustomerTab;
  onTabChange: (tab: CustomerTab) => void;
  currentUser: User | null;
  onLogout: () => void;
  onSwitchToAdmin: () => void;
  notifications?: AppNotification[];
  unreadCount?: number;
  onMarkAllRead?: () => void;
}

const KIND_STYLE: Record<AppNotification['kind'], string> = {
  success: 'border-emerald-200 bg-emerald-50/70',
  info: 'border-sky-200 bg-sky-50/70',
  warning: 'border-amber-200 bg-amber-50/70',
  danger: 'border-rose-200 bg-rose-50/70',
};

const relativeTime = (iso: string): string => {
  const diffMin = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (diffMin < 1) return 'Vừa xong';
  if (diffMin < 60) return `${diffMin} phút trước`;
  const hours = Math.floor(diffMin / 60);
  if (hours < 24) return `${hours} giờ trước`;
  return `${Math.floor(hours / 24)} ngày trước`;
};

export const CustomerNavbar: React.FC<CustomerNavbarProps> = ({
  activeTab,
  onTabChange,
  currentUser,
  onLogout,
  onSwitchToAdmin,
  notifications = [],
  unreadCount = 0,
  onMarkAllRead,
}) => {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  // Phân quyền: chỉ tài khoản ADMIN mới được chuyển sang bảng điều khiển quản trị
  const isAdmin = Boolean(currentUser?.roles?.some((r) => r.code === 'ADMIN'));

  const navItems = [
    { id: 'home' as CustomerTab, label: 'Trang chủ', icon: LayoutDashboard },
    { id: 'booking' as CustomerTab, label: 'Sơ đồ & Đặt chỗ', icon: CalendarClock },
    { id: 'vehicles' as CustomerTab, label: 'Xe của tôi', icon: Car },
    { id: 'monthly_pass' as CustomerTab, label: 'Vé tháng', icon: Ticket },
    { id: 'wallet' as CustomerTab, label: 'Ví & Nạp tiền', icon: Wallet },
    { id: 'reservations' as CustomerTab, label: 'Lịch sử đặt chỗ', icon: QrCode },
    { id: 'invoices' as CustomerTab, label: 'Hóa đơn & Lịch sử', icon: Receipt },
    { id: 'pricing' as CustomerTab, label: 'Bảng giá', icon: CircleDollarSign },
    { id: 'profile' as CustomerTab, label: 'Tài khoản', icon: UserCircle },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-sm">
      <div className="max-w-[1680px] mx-auto px-4 sm:px-6 2xl:px-5">
        <div className="min-h-16 flex items-center justify-between gap-3 py-2">
          {/* Brand Logo */}
          <div className="shrink-0">
            <button
              onClick={() => onTabChange('home')}
              className="flex items-center gap-2.5 text-left cursor-pointer"
            >
              <div className="w-9 h-9 shrink-0 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-sm">
                <Car className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="flex items-center gap-1.5 whitespace-nowrap font-extrabold text-slate-900 tracking-tight text-sm sm:text-base">
                  <span>Smart Parking</span>
                  <span className="hidden sm:inline-flex px-1.5 py-0.5 text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded">
                    Khách Hàng
                  </span>
                </span>
                <p className="hidden md:block truncate text-[11px] text-slate-500">Dịch vụ đỗ xe thông minh tự phục vụ</p>
              </div>
            </button>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden xl:flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onTabChange(item.id)}
                  className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap px-2 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-blue-50 text-blue-700 border border-blue-200'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-blue-600' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            {/* Switch to Admin Mode Button — chỉ ADMIN mới thấy */}
            {isAdmin && (
              <button
                onClick={onSwitchToAdmin}
                className="hidden xl:flex items-center space-x-1 px-2.5 py-1.5 bg-slate-900 hover:bg-slate-950 text-white text-xs font-semibold rounded-lg shadow-sm transition cursor-pointer"
                title="Chuyển sang góc nhìn Quản trị viên"
              >
                <Shield className="w-3.5 h-3.5 text-blue-400" />
                <span>Chuyển Admin</span>
              </button>
            )}

            {/* Notification Bell */}
            <div className="relative">
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                className="relative flex h-11 w-11 items-center justify-center rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                title="Thông báo"
                aria-label="Thông báo"
                aria-expanded={showNotifications}
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 min-w-[16px] h-[16px] px-1 flex items-center justify-center rounded-full bg-rose-500 text-white text-[9px] font-bold leading-none">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {/* Notification Popover */}
              {showNotifications && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-lg border border-slate-200 p-3 space-y-2 z-50 text-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="font-bold text-slate-900">Thông báo cá nhân</span>
                    {unreadCount > 0 && onMarkAllRead ? (
                      <button
                        onClick={onMarkAllRead}
                        className="flex items-center gap-1 text-[10px] font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                      >
                        <CheckCheck className="w-3 h-3" />
                        <span>{unreadCount} mới • Đánh dấu đã đọc</span>
                      </button>
                    ) : (
                      <span className="text-[10px] text-slate-400 font-semibold">Đã đọc hết</span>
                    )}
                  </div>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="text-[11px] text-slate-400 text-center py-6">
                        Chưa có thông báo nào.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`p-2 rounded-lg border space-y-0.5 ${KIND_STYLE[n.kind]}`}
                        >
                          <div className="font-semibold text-slate-800">{n.title}</div>
                          <p className="text-[11px] text-slate-500">{n.desc}</p>
                          <span className="text-[10px] text-slate-400">{relativeTime(n.created_at)}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Pill */}
            <div className="hidden 2xl:flex items-center space-x-2 pl-2 border-l border-slate-200">
              <div className="text-right">
                <div className="max-w-[120px] truncate whitespace-nowrap text-xs font-bold text-slate-800">
                  {currentUser?.full_name || 'Lê Khách Hàng'}
                </div>
                <div className="max-w-[132px] truncate whitespace-nowrap text-[10px] text-emerald-600 font-semibold font-mono">
                  {currentUser?.email || 'customer01@gmail.com'}
                </div>
              </div>
            </div>

            <button
              onClick={onLogout}
              title="Đăng xuất"
              aria-label="Đăng xuất"
              className="hidden xl:flex h-11 w-11 items-center justify-center text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>

            {/* Mobile Hamburger Button */}
            <button
              onClick={() => setIsMobileOpen(!isMobileOpen)}
              className="flex xl:hidden h-11 w-11 items-center justify-center text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
              aria-label={isMobileOpen ? 'Đóng menu' : 'Mở menu'}
              aria-expanded={isMobileOpen}
              aria-controls="customer-mobile-menu"
            >
              {isMobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {isMobileOpen && (
        <div id="customer-mobile-menu" className="xl:hidden bg-white border-b border-slate-200 px-4 py-3 space-y-1 max-h-[calc(100vh-4rem)] overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onTabChange(item.id);
                  setIsMobileOpen(false);
                }}
                className={`w-full min-h-11 flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-semibold cursor-pointer ${
                  isActive ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
          <div className="pt-3 mt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <span className="min-w-0 truncate text-xs text-slate-500">
              {currentUser?.full_name || 'Lê Khách Hàng'}
            </span>
            <div className="flex items-center gap-2">
              {isAdmin && (
                <button
                  onClick={onSwitchToAdmin}
                  className="min-h-11 px-3 text-xs text-blue-700 font-semibold hover:bg-blue-50 rounded-lg"
                >
                  Chuyển Admin
                </button>
              )}
              <button
                onClick={onLogout}
                className="min-h-11 px-3 flex items-center gap-1.5 text-xs text-rose-700 font-semibold hover:bg-rose-50 rounded-lg"
              >
                <LogOut className="w-4 h-4" />
                Đăng xuất
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
