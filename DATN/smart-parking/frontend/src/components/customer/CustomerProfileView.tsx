import React, { useState } from 'react';
import {
  User as UserIcon,
  Mail,
  Lock,
  KeyRound,
  ShieldCheck,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { User } from '../../types';
import { apiClient } from '../../api/client';

interface CustomerProfileViewProps {
  currentUser: User | null;
  /** Đồng bộ người dùng mới (sau khi đổi email) lên state của App */
  onUserUpdated: (user: User) => void;
}

const MASKED_PASSWORD = '••••••••••••';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const CustomerProfileView: React.FC<CustomerProfileViewProps> = ({
  currentUser,
  onUserUpdated,
}) => {
  // ── Đổi họ tên ───────────────────────────────────────────────────────────────
  const [newFullName, setNewFullName] = useState(currentUser?.full_name ?? '');
  const [nameError, setNameError] = useState<string | null>(null);
  const [nameSuccess, setNameSuccess] = useState<string | null>(null);
  const [isSavingName, setIsSavingName] = useState(false);

  // ── Đổi email ────────────────────────────────────────────────────────────────
  const [newEmail, setNewEmail] = useState(currentUser?.email ?? '');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailSuccess, setEmailSuccess] = useState<string | null>(null);
  const [isSavingEmail, setIsSavingEmail] = useState(false);

  // ── Đổi mật khẩu ─────────────────────────────────────────────────────────────
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  if (!currentUser) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6">
        <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-3">
          <AlertCircle className="w-12 h-12 mx-auto text-amber-400" />
          <h3 className="font-bold text-slate-800 text-sm">Chưa có thông tin tài khoản</h3>
          <p className="text-xs text-slate-500">
            Vui lòng đăng nhập lại để xem thông tin cá nhân của bạn.
          </p>
        </div>
      </div>
    );
  }

  const handleSubmitName = async (e: React.FormEvent) => {
    e.preventDefault();
    setNameError(null);
    setNameSuccess(null);

    const trimmed = newFullName.trim();
    if (trimmed.length < 2) {
      setNameError('Họ tên phải có tối thiểu 2 ký tự.');
      return;
    }
    if (trimmed === currentUser.full_name) {
      setNameError('Họ tên mới trùng với tên hiện tại. Vui lòng nhập tên khác.');
      return;
    }

    setIsSavingName(true);
    try {
      const updated = await apiClient.updateMyName(trimmed);
      onUserUpdated(updated);
      setNewFullName(updated.full_name);
      setNameSuccess('Đã cập nhật họ tên thành công.');
    } catch (err) {
      setNameError(err instanceof Error ? err.message : 'Không thể cập nhật họ tên.');
    } finally {
      setIsSavingName(false);
    }
  };

  const handleSubmitEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError(null);
    setEmailSuccess(null);

    const trimmed = newEmail.trim();
    if (!trimmed) {
      setEmailError('Vui lòng nhập địa chỉ email.');
      return;
    }
    if (!EMAIL_PATTERN.test(trimmed)) {
      setEmailError('Địa chỉ email không đúng định dạng (ví dụ: ten@domain.com).');
      return;
    }
    if (trimmed.toLowerCase() === currentUser.email.trim().toLowerCase()) {
      setEmailError('Email mới trùng với email hiện tại. Vui lòng nhập email khác.');
      return;
    }

    setIsSavingEmail(true);
    try {
      const updated = await apiClient.updateMyEmail(trimmed);
      onUserUpdated(updated);
      setNewEmail(updated.email);
      setEmailSuccess('Đã cập nhật email thành công.');
    } catch (err) {
      setEmailError(err instanceof Error ? err.message : 'Không thể cập nhật email.');
    } finally {
      setIsSavingEmail(false);
    }
  };

  const handleSubmitPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!newPassword) {
      setPasswordError('Vui lòng nhập mật khẩu mới.');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError('Mật khẩu mới phải có tối thiểu 6 ký tự.');
      return;
    }
    if (!newPassword.trim()) {
      setPasswordError('Mật khẩu không được chỉ gồm khoảng trắng.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Xác nhận mật khẩu không khớp.');
      return;
    }

    setIsSavingPassword(true);
    try {
      await apiClient.updateMyPassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess('Đã đổi mật khẩu thành công.');
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Không thể đổi mật khẩu.');
    } finally {
      setIsSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
          Thông Tin Người Dùng
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Quản lý thông tin tài khoản cá nhân và thay đổi email, mật khẩu đăng nhập
        </p>
      </div>

      {/* ACCOUNT SUMMARY */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <span className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
            Thông tin tài khoản
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded">
            <ShieldCheck className="w-3 h-3" />
            {currentUser.status === 'ACTIVE' ? 'ĐANG HOẠT ĐỘNG' : currentUser.status}
          </span>
        </div>

        <dl className="divide-y divide-slate-100">
          <div className="px-5 py-4 flex items-center gap-3">
            <span className="w-9 h-9 shrink-0 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center">
              <UserIcon className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <dt className="text-[11px] font-semibold text-slate-500">Họ và tên</dt>
              <dd className="text-sm font-bold text-slate-900 truncate">
                {currentUser.full_name}
              </dd>
            </div>
          </div>

          <div className="px-5 py-4 flex items-center gap-3">
            <span className="w-9 h-9 shrink-0 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center">
              <Mail className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <dt className="text-[11px] font-semibold text-slate-500">Email</dt>
              <dd className="text-sm font-bold text-slate-900 font-mono truncate">
                {currentUser.email}
              </dd>
            </div>
          </div>

          <div className="px-5 py-4 flex items-center gap-3">
            <span className="w-9 h-9 shrink-0 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center">
              <Lock className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <dt className="text-[11px] font-semibold text-slate-500">Mật khẩu</dt>
              <dd className="text-sm font-bold text-slate-900 font-mono tracking-widest">
                {MASKED_PASSWORD}
              </dd>
            </div>
          </div>
        </dl>
      </div>

      {/* CHANGE FORMS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Đổi họ tên */}
        <form
          onSubmit={handleSubmitName}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4"
        >
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <UserIcon className="w-4 h-4" />
            </span>
            <h2 className="text-sm font-extrabold text-slate-900 tracking-tight">Đổi Họ Tên</h2>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-full-name" className="block text-xs font-semibold text-slate-700">
              Họ và tên mới
            </label>
            <input
              id="profile-full-name"
              type="text"
              value={newFullName}
              onChange={(e) => {
                setNewFullName(e.target.value);
                setNameError(null);
                setNameSuccess(null);
              }}
              placeholder="Nguyễn Văn A"
              className={`w-full px-3 py-2.5 text-sm rounded-xl border bg-white focus:outline-none focus:ring-2 transition ${
                nameError
                  ? 'border-rose-300 focus:ring-rose-200'
                  : 'border-slate-200 focus:border-blue-400 focus:ring-blue-100'
              }`}
            />
            {nameError && (
              <p className="flex items-start gap-1 text-[11px] font-medium text-rose-600">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-px" />
                <span>{nameError}</span>
              </p>
            )}
            {nameSuccess && (
              <p className="flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{nameSuccess}</span>
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSavingName}
            className="w-full min-h-11 flex items-center justify-center gap-1.5 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl shadow-xs transition cursor-pointer"
          >
            {isSavingName ? 'Đang lưu...' : 'Lưu Họ Tên Mới'}
          </button>
        </form>

        {/* Đổi email */}
        <form
          onSubmit={handleSubmitEmail}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4"
        >
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Mail className="w-4 h-4" />
            </span>
            <h2 className="text-sm font-extrabold text-slate-900 tracking-tight">Đổi Email</h2>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-email" className="block text-xs font-semibold text-slate-700">
              Email mới
            </label>
            <input
              id="profile-email"
              type="email"
              value={newEmail}
              onChange={(e) => {
                setNewEmail(e.target.value);
                setEmailError(null);
                setEmailSuccess(null);
              }}
              placeholder="ten@domain.com"
              className={`w-full px-3 py-2.5 text-sm rounded-xl border bg-white focus:outline-none focus:ring-2 transition ${
                emailError
                  ? 'border-rose-300 focus:ring-rose-200'
                  : 'border-slate-200 focus:border-blue-400 focus:ring-blue-100'
              }`}
            />
            {emailError && (
              <p className="flex items-start gap-1 text-[11px] font-medium text-rose-600">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-px" />
                <span>{emailError}</span>
              </p>
            )}
            {emailSuccess && (
              <p className="flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{emailSuccess}</span>
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSavingEmail}
            className="w-full min-h-11 flex items-center justify-center gap-1.5 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl shadow-xs transition cursor-pointer"
          >
            {isSavingEmail ? 'Đang lưu...' : 'Lưu Email Mới'}
          </button>
        </form>

        {/* Đổi mật khẩu */}
        <form
          onSubmit={handleSubmitPassword}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4"
        >
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <KeyRound className="w-4 h-4" />
            </span>
            <h2 className="text-sm font-extrabold text-slate-900 tracking-tight">Đổi Mật Khẩu</h2>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-new-password" className="block text-xs font-semibold text-slate-700">
              Mật khẩu mới
            </label>
            <div className="relative">
              <input
                id="profile-new-password"
                type={showPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setPasswordError(null);
                  setPasswordSuccess(null);
                }}
                placeholder="Tối thiểu 6 ký tự"
                className={`w-full pl-3 pr-11 py-2.5 text-sm rounded-xl border bg-white focus:outline-none focus:ring-2 transition ${
                  passwordError
                    ? 'border-rose-300 focus:ring-rose-200'
                    : 'border-slate-200 focus:border-blue-400 focus:ring-blue-100'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                className="absolute inset-y-0 right-0 w-11 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-confirm-password" className="block text-xs font-semibold text-slate-700">
              Xác nhận mật khẩu mới
            </label>
            <input
              id="profile-confirm-password"
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setPasswordError(null);
                setPasswordSuccess(null);
              }}
              placeholder="Nhập lại mật khẩu mới"
              className={`w-full px-3 py-2.5 text-sm rounded-xl border bg-white focus:outline-none focus:ring-2 transition ${
                passwordError
                  ? 'border-rose-300 focus:ring-rose-200'
                  : 'border-slate-200 focus:border-blue-400 focus:ring-blue-100'
              }`}
            />
            {passwordError && (
              <p className="flex items-start gap-1 text-[11px] font-medium text-rose-600">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-px" />
                <span>{passwordError}</span>
              </p>
            )}
            {passwordSuccess && (
              <p className="flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{passwordSuccess}</span>
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSavingPassword}
            className="w-full min-h-11 flex items-center justify-center gap-1.5 px-4 py-2.5 bg-slate-900 hover:bg-slate-950 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl shadow-xs transition cursor-pointer"
          >
            {isSavingPassword ? 'Đang lưu...' : 'Cập Nhật Mật Khẩu'}
          </button>
        </form>
      </div>
    </div>
  );
};
