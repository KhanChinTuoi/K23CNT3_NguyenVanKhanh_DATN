import React, { useState, useEffect } from 'react';
import {
  Search,
  Plus,
  Lock,
  Unlock,
  X,
  Eye,
  Trash2,
  AlertTriangle,
  Mail,
  Phone,
  Calendar,
  Clock,
  ShieldCheck,
  UserCog,
  User as UserIcon,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { User } from '../../types';

interface UsersViewProps {
  users: User[];
  currentUserId?: string;
  onAddUser: (user: Omit<User, 'id' | 'created_at'>) => void;
  onToggleUserStatus: (userId: string) => void;
  onChangeUserRole: (userId: string, newRoleCode: 'ADMIN' | 'STAFF' | 'CUSTOMER') => void;
  onDeleteUser: (userId: string) => void;
}

export const UsersView: React.FC<UsersViewProps> = ({
  users,
  currentUserId,
  onAddUser,
  onToggleUserStatus,
  onChangeUserRole,
  onDeleteUser,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [selectedRole, setSelectedRole] = useState<'ADMIN' | 'STAFF' | 'CUSTOMER'>('STAFF');
  const [formError, setFormError] = useState<string | null>(null);

  // Tài khoản đang xem chi tiết (chỉ ADMIN truy cập được màn hình này)
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  // Tài khoản đang chờ xác nhận xóa
  const [userToDelete, setUserToDelete] = useState<User | null>(null);

  // Đóng khung chi tiết / hộp thoại xác nhận bằng phím ESC
  useEffect(() => {
    if (!selectedUser && !userToDelete) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedUser(null);
        setUserToDelete(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedUser, userToDelete]);

  const handleConfirmDelete = () => {
    if (!userToDelete) return;
    const deletedId = userToDelete.id;
    onDeleteUser(deletedId);
    setUserToDelete(null);
    if (selectedUser?.id === deletedId) setSelectedUser(null);
  };

  const filteredUsers = users.filter((u) => {
    const matchSearch =
      u.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (u.phone_number && u.phone_number.includes(searchTerm));
    const matchRole =
      roleFilter === 'ALL' || u.roles.some((r) => r.code === roleFilter);
    return matchSearch && matchRole;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmedEmail = email.trim().toLowerCase();
    if (!fullName.trim() || !trimmedEmail) return;

    if (users.some((u) => u.email.trim().toLowerCase() === trimmedEmail)) {
      setFormError(`Email "${trimmedEmail}" đã tồn tại trong hệ thống.`);
      return;
    }

    const roleName =
      selectedRole === 'ADMIN'
        ? 'Quản trị viên'
        : selectedRole === 'STAFF'
        ? 'Nhân viên vận hành'
        : 'Khách hàng';

    onAddUser({
      full_name: fullName.trim(),
      email: trimmedEmail,
      phone_number: phoneNumber.trim() || undefined,
      status: 'ACTIVE',
      roles: [{ id: selectedRole === 'ADMIN' ? 1 : selectedRole === 'STAFF' ? 2 : 3, code: selectedRole, name: roleName }],
    });

    setFullName('');
    setEmail('');
    setPhoneNumber('');
    setFormError(null);
    setIsModalOpen(false);
  };

  const getRoleBadge = (roleCode: string) => {
    switch (roleCode) {
      case 'ADMIN':
        return 'bg-slate-900 text-white border-slate-800';
      case 'STAFF':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'CUSTOMER':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      default:
        return 'bg-slate-100 text-slate-800 border-slate-200';
    }
  };

  const getRoleIcon = (roleCode: string) => {
    switch (roleCode) {
      case 'ADMIN':
        return ShieldCheck;
      case 'STAFF':
        return UserCog;
      default:
        return UserIcon;
    }
  };

  const getStatusMeta = (status: User['status']) => {
    switch (status) {
      case 'ACTIVE':
        return { label: 'Đang hoạt động', icon: CheckCircle2, cls: 'bg-emerald-50 text-emerald-700 border-emerald-300' };
      case 'INACTIVE':
        return { label: 'Vô hiệu hóa', icon: XCircle, cls: 'bg-amber-50 text-amber-700 border-amber-300' };
      default:
        return { label: 'Đang bị khóa', icon: Lock, cls: 'bg-rose-50 text-rose-700 border-rose-300' };
    }
  };

  const getInitials = (name: string) =>
    name
      .trim()
      .split(/\s+/)
      .slice(-2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');

  const formatDateTime = (value?: string) =>
    value ? new Date(value).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : null;

  return (
    <div className="space-y-6">
      {/* Control Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center space-x-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Tìm theo họ tên, email, số điện thoại..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="ALL">Tất cả vai trò</option>
            <option value="ADMIN">Quản trị viên (ADMIN)</option>
            <option value="STAFF">Nhân viên (STAFF)</option>
            <option value="CUSTOMER">Khách hàng (CUSTOMER)</option>
          </select>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center justify-center space-x-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm Người Dùng</span>
        </button>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase tracking-wider text-[11px] font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Họ và Tên</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Số điện thoại</th>
                <th className="py-3 px-4">Vai trò (RBAC)</th>
                <th className="py-3 px-4">Trạng thái</th>
                <th className="py-3 px-4">Ngày tạo / Đăng nhập cuối</th>
                <th className="py-3 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.map((u) => {
                const primaryRole = u.roles[0]?.code || 'CUSTOMER';
                return (
                  <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-semibold text-slate-900">{u.full_name}</td>
                    <td className="py-3 px-4 text-slate-600 font-mono">{u.email}</td>
                    <td className="py-3 px-4 text-slate-600">{u.phone_number || '—'}</td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1">
                        {u.roles.map((r) => (
                          <span
                            key={r.code}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${getRoleBadge(
                              r.code
                            )}`}
                          >
                            {r.name}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          u.status === 'ACTIVE'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            u.status === 'ACTIVE' ? 'bg-emerald-500' : 'bg-rose-500'
                          }`}
                        />
                        <span>{u.status === 'ACTIVE' ? 'Hoạt động' : 'Đang bị khóa'}</span>
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-500">
                      <div>{new Date(u.created_at).toLocaleDateString('vi-VN')}</div>
                      {u.last_login_at ? (
                        <div className="text-[10px] text-blue-600 font-medium mt-0.5">
                          Đăng nhập: {new Date(u.last_login_at).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}
                        </div>
                      ) : (
                        <div className="text-[10px] text-slate-400 mt-0.5">Chưa đăng nhập</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end space-x-2">
                        {/* View Account Detail */}
                        <button
                          onClick={() => setSelectedUser(u)}
                          title="Xem chi tiết tài khoản"
                          aria-label={`Xem chi tiết tài khoản ${u.full_name}`}
                          className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 text-slate-600 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 transition cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        {/* Change Role Quick Dropdown */}
                        <select
                          value={primaryRole}
                          onChange={(e) => onChangeUserRole(u.id, e.target.value as any)}
                          className="px-2 py-1 text-[11px] border border-slate-200 rounded bg-white text-slate-700 font-medium"
                          title="Đổi vai trò người dùng"
                        >
                          <option value="ADMIN">ADMIN</option>
                          <option value="STAFF">STAFF</option>
                          <option value="CUSTOMER">CUSTOMER</option>
                        </select>

                        {/* Lock / Unlock Toggle Button */}
                        <button
                          onClick={() => onToggleUserStatus(u.id)}
                          title={u.status === 'ACTIVE' ? 'Khóa tài khoản này' : 'Mở khóa tài khoản này'}
                          className={`p-1.5 rounded border transition cursor-pointer ${
                            u.status === 'ACTIVE'
                              ? 'text-rose-600 border-rose-200 hover:bg-rose-50'
                              : 'text-emerald-600 border-emerald-200 hover:bg-emerald-50'
                          }`}
                        >
                          {u.status === 'ACTIVE' ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                        </button>

                        {/* Delete Account Button - không cho phép xóa chính mình */}
                        <button
                          onClick={() => setUserToDelete(u)}
                          disabled={u.id === currentUserId}
                          title={
                            u.id === currentUserId
                              ? 'Không thể xóa tài khoản đang đăng nhập'
                              : 'Xóa tài khoản này'
                          }
                          aria-label={`Xóa tài khoản ${u.full_name}`}
                          className="p-1.5 rounded border border-slate-200 text-slate-500 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-slate-500 disabled:hover:border-slate-200"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Add User */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-sm">Thêm Người Dùng & Phân Quyền</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              {formError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium">
                  {formError}
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Họ và tên *</label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: Hoàng Văn Cường"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email đăng nhập *</label>
                <input
                  type="email"
                  required
                  placeholder="cuong.hoang@parking.vn"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Số điện thoại</label>
                <input
                  type="tel"
                  placeholder="0987654321"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Vai trò hệ thống (RBAC) *</label>
                <select
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value as any)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="STAFF">STAFF — Nhân viên trực bốt cổng (Check-in/out, barrier)</option>
                  <option value="ADMIN">ADMIN — Quản trị viên toàn hệ thống</option>
                  <option value="CUSTOMER">CUSTOMER — Khách hàng tự đặt chỗ & thanh toán</option>
                </select>
                <p className="text-[11px] text-slate-400 mt-1">
                  Mật khẩu mặc định khi đăng nhập demo: <code className="font-mono text-slate-600">Admin@123</code>
                </p>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3 py-2 border border-slate-200 text-slate-600 rounded-lg"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700"
                >
                  Tạo Tài Khoản
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Delete User Modal — chỉ ADMIN mới truy cập được màn hình này */}
      {userToDelete && (
        <div className="fixed inset-0 bg-slate-900/60 z-[60] flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-xl border border-slate-200 space-y-4 text-xs">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="font-bold text-slate-900 text-sm">Xóa tài khoản người dùng?</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Tài khoản <span className="font-semibold text-slate-900">{userToDelete.full_name}</span> (
                  <span className="font-mono">{userToDelete.email}</span>) sẽ bị xóa vĩnh viễn cùng các phương tiện
                  đã đăng ký. Hành động này không thể hoàn tác.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setUserToDelete(null)}
                className="min-h-[44px] px-4 py-2 border border-slate-300 text-slate-700 font-semibold rounded-lg hover:bg-slate-50 transition cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="min-h-[44px] px-4 py-2 bg-rose-600 text-white font-semibold rounded-lg hover:bg-rose-700 transition cursor-pointer inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                Xóa tài khoản
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Account Detail Drawer — chỉ ADMIN mới truy cập được màn hình này */}
      {selectedUser && (() => {
        const statusMeta = getStatusMeta(selectedUser.status);
        const StatusIcon = statusMeta.icon;
        const lastLogin = formatDateTime(selectedUser.last_login_at);
        const createdAt = formatDateTime(selectedUser.created_at);

        return (
          <div className="fixed inset-0 z-50 flex justify-end">
            <div
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs"
              onClick={() => setSelectedUser(null)}
            />

            <aside className="relative w-full max-w-md h-full bg-white shadow-2xl border-l border-slate-200 flex flex-col">
              {/* Drawer Header */}
              <div className="p-5 border-b border-slate-200 flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold text-sm shrink-0">
                    {getInitials(selectedUser.full_name)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 tracking-tight truncate">
                      {selectedUser.full_name}
                    </h3>
                    <p className="text-xs text-slate-500 truncate">{selectedUser.email}</p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedUser(null)}
                  aria-label="Đóng chi tiết tài khoản"
                  className="inline-flex items-center justify-center w-11 h-11 -mr-2 -mt-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Drawer Body */}
              <div className="flex-1 overflow-y-auto p-5 space-y-6">
                {/* Phân quyền & Trạng thái */}
                <section>
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Phân quyền & Trạng thái
                  </h4>
                  <div className="flex flex-wrap gap-2 mb-3">
                    {selectedUser.roles.map((r) => {
                      const RoleIcon = getRoleIcon(r.code);
                      return (
                        <span
                          key={r.code}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold uppercase tracking-wide border ${getRoleBadge(
                            r.code
                          )}`}
                        >
                          <RoleIcon className="w-3.5 h-3.5" />
                          {r.name}
                        </span>
                      );
                    })}
                    {selectedUser.roles.length === 0 && (
                      <span className="text-xs text-slate-400">Chưa gán vai trò</span>
                    )}
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${statusMeta.cls}`}
                  >
                    <StatusIcon className="w-3.5 h-3.5" />
                    {statusMeta.label}
                  </span>
                </section>

                {/* Thông tin liên hệ */}
                <section>
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Thông tin liên hệ
                  </h4>
                  <dl className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                    <div className="flex items-center gap-3 p-3">
                      <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                      <div className="min-w-0">
                        <dt className="text-[11px] text-slate-500">Email đăng nhập</dt>
                        <dd className="text-xs font-semibold text-slate-900 font-mono truncate">
                          {selectedUser.email}
                        </dd>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-3">
                      <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                      <div className="min-w-0">
                        <dt className="text-[11px] text-slate-500">Số điện thoại</dt>
                        <dd className="text-xs font-semibold text-slate-900">
                          {selectedUser.phone_number || '— Chưa cập nhật'}
                        </dd>
                      </div>
                    </div>
                  </dl>
                </section>

                {/* Thông tin hệ thống */}
                <section>
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Thông tin hệ thống
                  </h4>
                  <dl className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                    <div className="flex items-center gap-3 p-3">
                      <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
                      <div className="min-w-0">
                        <dt className="text-[11px] text-slate-500">Mã tài khoản</dt>
                        <dd className="text-xs font-semibold text-slate-900 font-mono break-all">
                          {selectedUser.id}
                        </dd>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-3">
                      <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                      <div className="min-w-0">
                        <dt className="text-[11px] text-slate-500">Ngày tạo tài khoản</dt>
                        <dd className="text-xs font-semibold text-slate-900">
                          {createdAt || '—'}
                        </dd>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-3">
                      <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                      <div className="min-w-0">
                        <dt className="text-[11px] text-slate-500">Đăng nhập gần nhất</dt>
                        <dd className={`text-xs font-semibold ${lastLogin ? 'text-slate-900' : 'text-slate-400'}`}>
                          {lastLogin || 'Chưa đăng nhập'}
                        </dd>
                      </div>
                    </div>
                  </dl>
                </section>
              </div>

              {/* Drawer Footer */}
              <div className="p-4 border-t border-slate-200 bg-slate-50">
                <button
                  onClick={() => setSelectedUser(null)}
                  className="w-full min-h-[44px] px-4 py-2.5 border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg hover:bg-white transition cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </aside>
          </div>
        );
      })()}
    </div>
  );
};
