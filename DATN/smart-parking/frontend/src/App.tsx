import { useEffect, useState } from 'react';
import { apiClient } from './api/client';
import { HealthStatus, User } from './types';
import { AdminLayout } from './components/admin/AdminLayout';
import { CustomerLayout } from './components/customer/CustomerLayout';
import { AuthScreen } from './components/auth/AuthScreen';
import { ensureAllStoresSeeded } from './mock/storage';
import { ArrowRight, User as UserIcon } from 'lucide-react';

export default function App() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(() => apiClient.getCurrentUser());
  const [viewMode, setViewMode] = useState<'LOGIN' | 'ADMIN' | 'CUSTOMER'>(() => {
    const user: User | null = apiClient.getCurrentUser();
    if (!user) return 'LOGIN';
    return user.roles.some((r) => r.code === 'CUSTOMER') ? 'CUSTOMER' : 'ADMIN';
  });

  useEffect(() => {
    ensureAllStoresSeeded();
    checkHealth();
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
    setCurrentUser(user);
    const isCustomer = user.roles.some((r) => r.code === 'CUSTOMER');
    setViewMode(isCustomer ? 'CUSTOMER' : 'ADMIN');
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

  // Nếu đang ở cổng quản trị và đã đăng nhập
  if (viewMode === 'ADMIN' && currentUser) {
    const isAdmin = currentUser.roles.some((r) => r.code === 'ADMIN');
    return (
      <div className="relative">
        {/* Nút chuyển nhanh về màn hình đăng nhập / cổng khách hàng */}
        <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end space-y-2">
          {isAdmin && (
            <button
              onClick={() => setViewMode('CUSTOMER')}
              className="flex items-center space-x-2 px-3.5 py-2 bg-emerald-600/90 hover:bg-emerald-700 text-white text-xs font-semibold rounded-full shadow-lg border border-emerald-500 backdrop-blur-sm transition cursor-pointer"
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span>Xem Customer Portal</span>
            </button>
          )}
          <button
            onClick={() => setViewMode('LOGIN')}
            className="flex items-center space-x-2 px-3.5 py-2 bg-slate-900/90 hover:bg-slate-950 text-white text-xs font-semibold rounded-full shadow-lg border border-slate-700 backdrop-blur-sm transition cursor-pointer"
          >
            <span>Về Màn hình Đăng nhập</span>
            <ArrowRight className="w-3.5 h-3.5" />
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
  return <AuthScreen onAuthenticated={handleAuthenticated} />;
}
