import React, { useEffect, useState } from 'react';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Car,
  User as UserIcon,
  Phone,
} from 'lucide-react';
import { apiClient } from '../../api/client';
import { User } from '../../types';
import { STORAGE_KEYS } from '../../mock/storage';

type AuthMode = 'LOGIN' | 'REGISTER' | 'FORGOT';

interface AuthScreenProps {
  onAuthenticated: (user: User) => void;
}

const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@parking.vn', role: 'ADMIN' },
  { label: 'Staff', email: 'staff01@parking.vn', role: 'STAFF' },
  { label: 'Khách hàng 1', email: 'customer01@gmail.com', role: 'CUSTOMER' },
  { label: 'Khách hàng 2', email: 'customer02@gmail.com', role: 'CUSTOMER' },
] as const;

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<AuthMode>('LOGIN');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [forgotSent, setForgotSent] = useState(false);

  // Trường đăng nhập
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Trường quên mật khẩu
  const [forgotEmail, setForgotEmail] = useState('');

  // Trường đăng ký
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);

  // Khôi phục email đã ghi nhớ (nếu có)
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.REMEMBER_EMAIL);
    if (saved) {
      setEmail(saved);
      setRemember(true);
    }
  }, []);

  const resetMessages = () => {
    setFormError(null);
    setFieldErrors({});
  };

  const switchMode = (next: AuthMode) => {
    setMode(next);
    resetMessages();
    setForgotSent(false);
  };

  const persistRemember = (value: string) => {
    if (remember) localStorage.setItem(STORAGE_KEYS.REMEMBER_EMAIL, value);
    else localStorage.removeItem(STORAGE_KEYS.REMEMBER_EMAIL);
  };

  // Đăng nhập chuẩn: gọi apiClient.login (Backend API hoặc xác thực trên danh sách mock đã lưu)
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    const errs: Record<string, string> = {};
    if (!isEmail(email)) errs.email = 'Email không hợp lệ.';
    if (password.length < 6) errs.password = 'Mật khẩu tối thiểu 6 ký tự.';
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setIsSubmitting(true);
    try {
      const auth = await apiClient.login(email, password);
      persistRemember(email.trim());
      onAuthenticated(auth.user);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Email hoặc mật khẩu không chính xác.';
      setFormError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFillDemoAccount = (demoEmail: string) => {
    resetMessages();
    setEmail(demoEmail);
    setPassword('Admin@123');
  };

  // Đăng ký tài khoản mới: lưu vào Backend (PostgreSQL), sau đó tự động đăng nhập
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    const errs: Record<string, string> = {};
    if (regName.trim().length < 2) errs.regName = 'Vui lòng nhập họ tên (tối thiểu 2 ký tự).';
    if (!isEmail(regEmail)) errs.regEmail = 'Email không hợp lệ.';
    if (regPhone && !/^[0-9+\s.-]{8,15}$/.test(regPhone.trim()))
      errs.regPhone = 'Số điện thoại không hợp lệ.';
    if (regPassword.length < 6) errs.regPassword = 'Mật khẩu tối thiểu 6 ký tự.';
    if (regConfirm !== regPassword) errs.regConfirm = 'Mật khẩu xác nhận không khớp.';
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await apiClient.register({
        full_name: regName,
        email: regEmail,
        password: regPassword,
        phone_number: regPhone,
      });
      // Đăng nhập ngay bằng tài khoản vừa tạo để vào thẳng cổng khách hàng
      const auth = await apiClient.login(created.email, regPassword);
      onAuthenticated(auth.user);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Đăng ký không thành công.';
      setFormError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Quên mật khẩu: xác thực email rồi hiển thị thông báo
  const handleForgot = (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (!isEmail(forgotEmail)) {
      setFieldErrors({ forgotEmail: 'Email không hợp lệ.' });
      return;
    }
    setForgotSent(true);
  };

  const inputClass = (hasError: boolean) =>
    `w-full h-11 pl-9 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
      hasError ? 'border-rose-300' : 'border-slate-300'
    }`;

  const renderLogin = () => (
    <form onSubmit={handleLogin} className="space-y-4" noValidate>
      <div>
        <h2 className="text-base font-bold text-slate-900">Đăng nhập hệ thống</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Sử dụng tài khoản đã được cấp trong hệ thống để tiếp tục
        </p>
      </div>

      {formError && (
        <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{formError}</span>
        </div>
      )}

      <div>
        <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700 mb-1">
          Email
        </label>
        <div className="relative">
          <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass(!!fieldErrors.email)}
          />
        </div>
        {fieldErrors.email && <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.email}</p>}
      </div>

      <div>
        <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700 mb-1">
          Mật khẩu
        </label>
        <div className="relative">
          <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            id="login-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={`${inputClass(!!fieldErrors.password)} pr-10`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
        {fieldErrors.password && <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.password}</p>}
      </div>

      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          Ghi nhớ đăng nhập
        </label>
        <button
          type="button"
          onClick={() => switchMode('FORGOT')}
          className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
        >
          Quên mật khẩu?
        </button>
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full h-11 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-sm transition cursor-pointer"
      >
        {isSubmitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
      </button>

      <p className="text-center text-xs text-slate-500">
        Chưa có tài khoản?{' '}
        <button
          type="button"
          onClick={() => switchMode('REGISTER')}
          className="font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
        >
          Đăng ký ngay
        </button>
      </p>

      {/* Tài khoản mẫu có sẵn trong hệ thống */}
      <div className="pt-4 border-t border-slate-100">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-semibold text-slate-500">
            Điền nhanh tài khoản mẫu (MK: <code className="font-mono text-slate-700">Admin@123</code>)
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              type="button"
              onClick={() => handleFillDemoAccount(acc.email)}
              className="px-2.5 py-2 text-left rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 transition cursor-pointer"
            >
              <div className="text-[11px] font-bold text-slate-800">{acc.label}</div>
              <div className="text-[10px] font-mono text-slate-500 truncate">{acc.email}</div>
            </button>
          ))}
        </div>
      </div>
    </form>
  );

  const renderRegister = () => (
    <div>
      <button
        type="button"
        onClick={() => switchMode('LOGIN')}
        className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-700 mb-4 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Quay lại đăng nhập
      </button>

      <h2 className="text-base font-bold text-slate-900">Tạo tài khoản khách hàng</h2>
      <p className="text-xs text-slate-500 mt-1 mb-5">
        Đăng ký để đặt chỗ, quản lý xe và thanh toán hóa đơn trực tuyến.
      </p>

      {formError && (
        <div className="mb-4 flex items-start gap-2 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleRegister} className="space-y-4" noValidate>
        <div>
          <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700 mb-1">
            Họ và tên
          </label>
          <div className="relative">
            <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="reg-name"
              type="text"
              autoComplete="name"
              placeholder="Nguyễn Văn A"
              value={regName}
              onChange={(e) => setRegName(e.target.value)}
              className={inputClass(!!fieldErrors.regName)}
            />
          </div>
          {fieldErrors.regName && <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.regName}</p>}
        </div>

        <div>
          <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700 mb-1">
            Email
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={regEmail}
              onChange={(e) => setRegEmail(e.target.value)}
              className={inputClass(!!fieldErrors.regEmail)}
            />
          </div>
          {fieldErrors.regEmail && <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.regEmail}</p>}
        </div>

        <div>
          <label htmlFor="reg-phone" className="block text-xs font-semibold text-slate-700 mb-1">
            Số điện thoại <span className="font-normal text-slate-400">(tuỳ chọn)</span>
          </label>
          <div className="relative">
            <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="reg-phone"
              type="tel"
              autoComplete="tel"
              placeholder="0912 345 678"
              value={regPhone}
              onChange={(e) => setRegPhone(e.target.value)}
              className={inputClass(!!fieldErrors.regPhone)}
            />
          </div>
          {fieldErrors.regPhone && <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.regPhone}</p>}
        </div>

        <div>
          <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-700 mb-1">
            Mật khẩu
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="reg-password"
              type={showRegPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="••••••••"
              value={regPassword}
              onChange={(e) => setRegPassword(e.target.value)}
              className={`${inputClass(!!fieldErrors.regPassword)} pr-10`}
            />
            <button
              type="button"
              onClick={() => setShowRegPassword((v) => !v)}
              aria-label={showRegPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {fieldErrors.regPassword && (
            <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.regPassword}</p>
          )}
        </div>

        <div>
          <label htmlFor="reg-confirm" className="block text-xs font-semibold text-slate-700 mb-1">
            Xác nhận mật khẩu
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="reg-confirm"
              type={showRegPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="••••••••"
              value={regConfirm}
              onChange={(e) => setRegConfirm(e.target.value)}
              className={inputClass(!!fieldErrors.regConfirm)}
            />
          </div>
          {fieldErrors.regConfirm && (
            <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.regConfirm}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full h-11 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-sm transition cursor-pointer"
        >
          {isSubmitting ? 'Đang tạo tài khoản...' : 'Đăng ký'}
        </button>

        <p className="text-center text-xs text-slate-500">
          Đã có tài khoản?{' '}
          <button
            type="button"
            onClick={() => switchMode('LOGIN')}
            className="font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
          >
            Đăng nhập
          </button>
        </p>
      </form>
    </div>
  );

  const renderForgot = () => (
    <div>
      <button
        type="button"
        onClick={() => switchMode('LOGIN')}
        className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-700 mb-4 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Quay lại đăng nhập
      </button>

      <h2 className="text-base font-bold text-slate-900">Quên mật khẩu</h2>
      <p className="text-xs text-slate-500 mt-1 mb-5">
        Nhập email đã đăng ký, chúng tôi sẽ gửi liên kết đặt lại mật khẩu.
      </p>

      {forgotSent ? (
        <div className="flex items-start gap-2 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Nếu email <strong>{forgotEmail}</strong> tồn tại trong hệ thống, liên kết đặt lại mật khẩu đã được
            gửi. Vui lòng kiểm tra hộp thư của bạn.
          </span>
        </div>
      ) : (
        <form onSubmit={handleForgot} className="space-y-4" noValidate>
          <div>
            <label htmlFor="forgot-email" className="block text-xs font-semibold text-slate-700 mb-1">
              Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                className={inputClass(!!fieldErrors.forgotEmail)}
              />
            </div>
            {fieldErrors.forgotEmail && (
              <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.forgotEmail}</p>
            )}
          </div>

          <button
            type="submit"
            className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg shadow-sm transition cursor-pointer"
          >
            Gửi liên kết đặt lại
          </button>
        </form>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          {/* Thương hiệu */}
          <div className="flex flex-col items-center mb-6">
            <div className="w-12 h-12 rounded-2xl bg-blue-600 flex items-center justify-center text-white shadow-md">
              <Car className="w-6 h-6" />
            </div>
            <h1 className="mt-3 text-lg font-bold text-slate-900 tracking-tight">Smart Parking System</h1>
            <p className="text-xs text-slate-500">Hệ thống Quản lý Bãi đỗ xe Thông minh</p>
          </div>

          {/* Thẻ xác thực */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-7">
            {mode === 'LOGIN' && renderLogin()}
            {mode === 'REGISTER' && renderRegister()}
            {mode === 'FORGOT' && renderForgot()}
          </div>

          <p className="text-center text-xs text-slate-400 mt-6">
            © {new Date().getFullYear()} Smart Parking System
          </p>
        </div>
      </main>
    </div>
  );
};
