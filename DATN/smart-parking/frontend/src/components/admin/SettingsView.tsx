import React, { useState } from 'react';
import { Save, CheckCircle2, RotateCcw, Download, Wallet, DollarSign } from 'lucide-react';
import { SystemSettings } from '../../types';

interface SettingsViewProps {
  settings: SystemSettings;
  onUpdateSettings: (newSettings: SystemSettings) => void;
  onResetSeedData: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  onResetSeedData,
}) => {
  const [formData, setFormData] = useState<SystemSettings>({ ...settings });
  const [isSaved, setIsSaved] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings(formData);
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  const handleExportBackup = () => {
    const backupData = {
      timestamp: new Date().toISOString(),
      version: '1.0.0',
      settings: formData,
    };
    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Smart_Parking_Backup_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
            Cài Đặt Vận Hành & Tham Số Nghiệp Vụ
          </h2>
          <p className="text-xs text-slate-500">
            Điều chỉnh các giới hạn thời gian giữ chỗ, thời gian ân hạn và thông tin pháp lý bãi đỗ
          </p>
        </div>
      </div>

      {isSaved && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-semibold flex items-center space-x-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>Cấu hình hệ thống đã được lưu thành công!</span>
        </div>
      )}

      {/* Main Settings Form */}
      <form onSubmit={handleSubmit} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-6 text-xs">
        {/* Section 1: Thời gian nghiệp vụ */}
        <div className="space-y-4">
          <h3 className="font-bold text-slate-900 text-sm border-b border-slate-100 pb-2">
            1. Quy Định Thời Gian & Ân Hạn Giữ Chỗ
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Thời gian cho phép đặt trước tối đa (giờ)
              </label>
              <input
                type="number"
                min="1"
                max="72"
                required
                value={formData.max_reservation_lead_hours}
                onChange={(e) =>
                  setFormData({ ...formData, max_reservation_lead_hours: Number(e.target.value) })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
              />
              <p className="text-[10px] text-slate-400 mt-1">Khách không thể đặt trước quá số giờ này</p>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Ân hạn Check-in quá giờ hẹn (phút)
              </label>
              <input
                type="number"
                min="5"
                max="60"
                required
                value={formData.check_in_grace_period_minutes}
                onChange={(e) =>
                  setFormData({ ...formData, check_in_grace_period_minutes: Number(e.target.value) })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
              />
              <p className="text-[10px] text-slate-400 mt-1">Quá thời hạn này, đặt chỗ tự chuyển sang EXPIRED</p>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Ân hạn ra cổng sau thanh toán (phút)
              </label>
              <input
                type="number"
                min="5"
                max="30"
                required
                value={formData.exit_grace_period_minutes}
                onChange={(e) =>
                  setFormData({ ...formData, exit_grace_period_minutes: Number(e.target.value) })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
              />
              <p className="text-[10px] text-slate-400 mt-1">Thời gian cho phép xe di chuyển ra khỏi bốt barrier</p>
            </div>
          </div>
        </div>

        {/* Section 2: Thông tin doanh nghiệp */}
        <div className="space-y-4 pt-4 border-t border-slate-100">
          <h3 className="font-bold text-slate-900 text-sm border-b border-slate-100 pb-2">
            2. Thông Tin Đơn Vị Quản Lý Bãi Đỗ Xe (In trên Hóa đơn)
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Tên công ty / Ban quản lý</label>
              <input
                type="text"
                required
                value={formData.company_name}
                onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Số điện thoại Hotline hỗ trợ</label>
              <input
                type="text"
                required
                value={formData.hotline}
                onChange={(e) => setFormData({ ...formData, hotline: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Địa chỉ trụ sở bãi đỗ</label>
              <input
                type="text"
                required
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Mã số thuế doanh nghiệp</label>
              <input
                type="text"
                value={formData.tax_code}
                onChange={(e) => setFormData({ ...formData, tax_code: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Cổng thanh toán PayPal Sandbox */}
        <div className="space-y-4 pt-4 border-t border-slate-100">
          <h3 className="font-bold text-slate-900 text-sm border-b border-slate-100 pb-2 flex items-center gap-2">
            <Wallet className="w-4 h-4 text-blue-600" />
            3. Cổng Thanh Toán PayPal (Sandbox) & Quy Đổi Ngoại Tệ
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">PayPal Sandbox Client ID</label>
              <input
                type="text"
                value={formData.paypal_client_id || ''}
                onChange={(e) => setFormData({ ...formData, paypal_client_id: e.target.value.trim() })}
                placeholder="VD: AaBbCc... (lấy tại developer.paypal.com)"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
              />
              <p className="text-[10px] text-slate-400 mt-1">
                Bỏ trống để tạm ẩn nút PayPal. Lấy Client ID tại Apps &amp; Credentials → Sandbox.
              </p>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <DollarSign className="w-3.5 h-3.5 text-slate-500" />
                Tỷ giá quy đổi (1 USD = ? VND)
              </label>
              <input
                type="number"
                min="1000"
                step="100"
                required
                value={formData.usd_exchange_rate}
                onChange={(e) => setFormData({ ...formData, usd_exchange_rate: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
              />
              <p className="text-[10px] text-slate-400 mt-1">
                Dùng để quy đổi số tiền nạp VND sang USD khi thanh toán qua PayPal Sandbox.
              </p>
            </div>
          </div>

          {formData.paypal_client_id ? (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-[11px] font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              Đã cấu hình PayPal Sandbox — nút thanh toán sẽ hiển thị ở màn hình Ví của khách hàng.
            </div>
          ) : (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-[11px] font-semibold flex items-center gap-2">
              <Wallet className="w-4 h-4 text-amber-600 shrink-0" />
              Chưa có Client ID — khách vẫn nạp tiền bằng chuyển khoản / tiền mặt, PayPal sẽ tạm ẩn.
            </div>
          )}
        </div>

        <div className="flex justify-end pt-3 border-t border-slate-100">
          <button
            type="submit"
            className="flex items-center space-x-1.5 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-sm transition cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Lưu Cấu Hình Hệ Thống</span>
          </button>
        </div>
      </form>

      {/* Backup and Maintenance Actions */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <h3 className="font-bold text-slate-900 text-sm">4. Sao Lưu & Phục Hồi Dữ Liệu Đồ Án (Demo Utilities)</h3>
        <p className="text-xs text-slate-500">
          Hỗ trợ khôi phục dữ liệu gốc hoặc xuất file sao lưu để chạy thử nghiệm trên máy khác
        </p>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            onClick={handleExportBackup}
            className="flex items-center space-x-1.5 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg border border-slate-300 transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Sao lưu Cấu hình (JSON)</span>
          </button>

          <button
            onClick={() => {
              if (window.confirm('Bạn có chắc chắn muốn khôi phục lại dữ liệu mẫu khởi tạo ban đầu?')) {
                onResetSeedData();
              }
            }}
            className="flex items-center space-x-1.5 px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold rounded-lg border border-rose-200 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Khôi phục Dữ liệu Mẫu (Reset Seed)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
