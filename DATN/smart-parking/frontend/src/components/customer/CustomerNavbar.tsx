import React, { useState } from 'react';
import { 
  Car, CalendarClock, Receipt, CircleDollarSign, 
  Bell, LogOut, Menu, X, Shield, LayoutDashboard, QrCode
} from 'lucide-react';
import { User } from '../../types';

export type CustomerTab = 'home' | 'booking' | 'vehicles' | 'reservations' | 'invoices' | 'pricing';

interface CustomerNavbarProps {
  activeTab: CustomerTab;
  onTabChange: (tab: CustomerTab) => void;
  currentUser: User | null;
  onLogout: () => void;
  onSwitchToAdmin: () => void;
  unreadCount?: number;
}

export const CustomerNavbar: React.FC<CustomerNavbarProps> = ({
  activeTab,
  onTabChange,
  currentUser,
  onLogout,
  onSwitchToAdmin,
  unreadCount = 2,
}) => {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  const navItems = [
    { id: 'home' as CustomerTab, label: 'Trang chủ', icon: LayoutDashboard },
    { id: 'booking' as CustomerTab, label: 'Sơ đồ & Đặt chỗ', icon: CalendarClock },
    { id: 'vehicles' as CustomerTab, label: 'Xe của tôi', icon: Car },
    { id: 'reservations' as CustomerTab, label: 'Lịch sử đặt chỗ', icon: QrCode },
    { id: 'invoices' as CustomerTab, label: 'Hóa đơn & Lịch sử', icon: Receipt },
    { id: 'pricing' as CustomerTab, label: 'Bảng giá', icon: CircleDollarSign },
  ];

  const notifications = [
    {
      id: 1,
      title: 'Đặt chỗ A-02 đã xác nhận',
      desc: 'Thời gian: Hôm nay. Vui lòng check-in trước hạn 15 phút.',
      time: '15 phút trước',
      type: 'success',
    },
    {
      id: 2,
      title: 'Ưu đãi gửi xe giờ trưa',
      desc: 'Miễn phí 30 phút đầu khi gửi xe tại Tầng Hầm B1 từ 11:30 - 13:30.',
      time: '2 giờ trước',
      type: 'info',
    },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-xs">
      <div className="max-w-[1680px] mx-auto px-4 sm:px-6 2xl:px-5">
        <div className="min-h-16 flex items-center justify-between gap-3 py-2">
          {/* Brand Logo */}
          <div className="shrink-0">
            <button
              onClick={() => onTabChange('home')}
              className="flex items-center gap-2.5 text-left cursor-pointer"
            >
              <div className="w-9 h-9 shrink-0 rounded-xl bg-blue-600 flex items-center justify-center text-white font-extrabold text-lg shadow-sm">
                P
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
          <nav className="hidden 2xl:flex min-w-0 flex-1 items-center justify-center gap-1">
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
            {/* Switch to Admin Mode Button (Convenient for Graduation demo) */}
            <button
              onClick={onSwitchToAdmin}
              className="hidden 2xl:flex items-center space-x-1 px-2.5 py-1.5 bg-slate-900 hover:bg-slate-950 text-white text-xs font-semibold rounded-lg shadow-xs transition cursor-pointer"
              title="Chuyển sang góc nhìn Quản trị viên"
            >
              <Shield className="w-3.5 h-3.5 text-blue-400" />
              <span>Chuyển Admin</span>
            </button>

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
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-rose-500"></span>
                )}
              </button>

              {/* Notification Popover */}
              {showNotifications && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-lg border border-slate-200 p-3 space-y-2 z-50 text-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="font-bold text-slate-900">Thông báo cá nhân</span>
                    <span className="text-[10px] text-blue-600 font-semibold">{unreadCount} mới</span>
                  </div>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {notifications.map((n) => (
                      <div key={n.id} className="p-2 rounded-lg bg-slate-50 border border-slate-100 space-y-0.5">
                        <div className="font-semibold text-slate-800">{n.title}</div>
                        <p className="text-[11px] text-slate-500">{n.desc}</p>
                        <span className="text-[10px] text-slate-400">{n.time}</span>
                      </div>
                    ))}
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
              className="hidden 2xl:flex h-11 w-11 items-center justify-center text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>

            {/* Mobile Hamburger Button */}
            <button
              onClick={() => setIsMobileOpen(!isMobileOpen)}
              className="flex 2xl:hidden h-11 w-11 items-center justify-center text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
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
        <div id="customer-mobile-menu" className="2xl:hidden bg-white border-b border-slate-200 px-4 py-3 space-y-1">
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
              <button
                onClick={onSwitchToAdmin}
                className="min-h-11 px-3 text-xs text-blue-700 font-semibold hover:bg-blue-50 rounded-lg"
              >
                Chuyển Admin
              </button>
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
