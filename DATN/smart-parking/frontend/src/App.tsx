import { useEffect, useState } from 'react';
import { apiClient } from './api/client';
import { HealthStatus, User } from './types';
import { AdminLayout } from './components/admin/AdminLayout';
import { CustomerLayout } from './components/customer/CustomerLayout';
import { GuestGateView } from './components/guest/GuestGateView';
import { AuthScreen } from './components/auth/AuthScreen';
import { ensureAllStoresSeeded } from './mock/storage';
import { ArrowRight, User as UserIcon, Menu, X } from 'lucide-react';

type ViewMode = 'LOGIN' | 'ADMIN' | 'CUSTOMER' | 'GUEST';

// QR tĩnh dán tại cổng vào trỏ tới #guest → mở kiosk khách vãng lai (không cần đăng nhập)
const isGuestHash = () => window.location.hash === '#guest';

export default function App() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(() => apiClient.getCurrentUser());
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    if (isGuestHash()) return 'GUEST';
    const user: User | null = apiClient.getCurrentUser();
    if (!user) return 'LOGIN';
    return user.roles.some((r) => r.code === 'CUSTOMER') ? 'CUSTOMER' : 'ADMIN';
  });
  // Menu điều hướng nhanh (thu gọn) ở góc dưới phải khi đang ở cổng quản trị
  const [quickNavOpen, setQuickNavOpen] = useState(false);

  useEffect(() => {
    ensureAllStoresSeeded();
    checkHealth();
  }, []);

  // Theo dõi hash để mở/đóng kiosk khách vãng lai (QR tĩnh tại cổng vào)
  useEffect(() => {
    const applyHash = () => {
      if (isGuestHash()) setViewMode('GUEST');
    };
    window.addEventListener('hashchange', applyHash);
    return () => window.removeEventListener('hashchange', applyHash);
  }, []);

  const checkHealth = async () => {
    try {
      const data = await apiClient.getHealth();
      setHealth(data);
    } catch {
      setHealth(null);
    }
  };

  // Sau khi xác thực thành công, điều hướng theo vai trò
  const handleAuthenticated = (user: User) => {
    window.location.hash = '';
    setCurrentUser(user);
    const isCustomer = user.roles.some((r) => r.code === 'CUSTOMER');
    setViewMode(isCustomer ? 'CUSTOMER' : 'ADMIN');
  };

  // Thoát kiosk khách vãng lai → về màn hình đăng nhập
  const handleExitGuest = () => {
    window.location.hash = '';
    setViewMode('LOGIN');
  };

  const handleLogout = () => {
    apiClient.logout();
    setCurrentUser(null);
    setViewMode('LOGIN');
  };

  // Chỉ tài khoản ADMIN mới được chuyển sang bảng điều khiển quản trị
  const handleSwitchToAdmin = () => {
    if (currentUser?.roles.some((r) => r.code === 'ADMIN')) {
      setViewMode('ADMIN');
    }
  };

  // Đồng bộ người dùng sau khi đổi email/mật khẩu ở Customer Portal
  const handleUserUpdated = (user: User) => {
    setCurrentUser(user);
  };

  // Kiosk khách vãng lai (không cần đăng nhập)
  if (viewMode === 'GUEST') {
    return <GuestGateView onExit={handleExitGuest} />;
  }

  // Nếu đang ở cổng quản trị và đã đăng nhập
  if (viewMode === 'ADMIN' && currentUser) {
    const isAdmin = currentUser.roles.some((r) => r.code === 'ADMIN');
    return (
      <div className="relative">
        {/* Nút điều hướng nhanh (thu gọn): bấm để mở menu về Đăng nhập / Cổng khách hàng */}
        <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2">
          {quickNavOpen && (
            <>
              {isAdmin && (
                <button
                  onClick={() => {
                    setViewMode('CUSTOMER');
                    setQuickNavOpen(false);
                  }}
                  className="flex items-center space-x-2 px-3.5 py-2 bg-emerald-600/95 hover:bg-emerald-700 text-white text-xs font-semibold rounded-full shadow-lg border border-emerald-500 backdrop-blur-sm transition cursor-pointer"
                >
                  <UserIcon className="w-3.5 h-3.5" />
                  <span>Xem Customer Portal</span>
                </button>
              )}
              <button
                onClick={() => {
                  setViewMode('LOGIN');
                  setQuickNavOpen(false);
                }}
                className="flex items-center space-x-2 px-3.5 py-2 bg-slate-900/95 hover:bg-slate-950 text-white text-xs font-semibold rounded-full shadow-lg border border-slate-700 backdrop-blur-sm transition cursor-pointer"
              >
                <span>Về Màn hình Đăng nhập</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </>
          )}
          <button
            onClick={() => setQuickNavOpen((v) => !v)}
            title={quickNavOpen ? 'Đóng menu' : 'Điều hướng nhanh'}
            aria-label="Điều hướng nhanh"
            className="flex items-center justify-center w-11 h-11 rounded-full bg-slate-900/90 hover:bg-slate-950 text-white shadow-lg border border-slate-700 backdrop-blur-sm transition cursor-pointer"
          >
            {quickNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        <AdminLayout
          currentUser={currentUser}
          onLogout={handleLogout}
          health={health}
          onRefreshHealth={checkHealth}
        />
      </div>
    );
  }

  // Nếu đang ở cổng khách hàng
  if (viewMode === 'CUSTOMER' && currentUser) {
    return (
      <CustomerLayout
        currentUser={currentUser}
        onLogout={handleLogout}
        onSwitchToAdmin={handleSwitchToAdmin}
        onUserUpdated={handleUserUpdated}
      />
    );
  }

  // Mặc định: màn hình đăng nhập
  return (
    <AuthScreen
      onAuthenticated={handleAuthenticated}
      onGuestEntry={() => {
        window.location.hash = '#guest';
        setViewMode('GUEST');
      }}
    />
  );
}
