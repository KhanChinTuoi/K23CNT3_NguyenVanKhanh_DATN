import React, { useState } from 'react';
import { FileClock, Search, Filter, ShieldAlert, ArrowRight } from 'lucide-react';
import { AuditLog } from '../../types';

interface AuditLogsViewProps {
  logs: AuditLog[];
}

export const AuditLogsView: React.FC<AuditLogsViewProps> = ({ logs }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState<string>('ALL');

  const filteredLogs = logs.filter((l) => {
    const matchSearch =
      l.actor_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.details.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.ip_address.includes(searchTerm);
    const matchAction = actionFilter === 'ALL' || l.action === actionFilter;
    return matchSearch && matchAction;
  });

  const getActionBadge = (action: string) => {
    if (action.includes('BIỂU_GIÁ')) {
      return 'bg-blue-50 text-blue-700 border-blue-200';
    } else if (action.includes('CHECK_IN') || action.includes('VÀO')) {
      return 'bg-blue-50 text-blue-700 border-blue-200';
    } else if (action.includes('GIẢI_PHÓNG') || action.includes('KHẢ_DỤNG')) {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    } else if (action.includes('BẢO_TRÌ') || action.includes('KHÓA')) {
      return 'bg-amber-50 text-amber-700 border-amber-200';
    }
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  return (
    <div className="space-y-6">
      {/* Control Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center space-x-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Tìm theo người thực hiện, hành động, IP..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <span className="text-xs text-slate-500 font-medium">
          Ghi nhận <strong className="text-slate-900">{filteredLogs.length}</strong> sự kiện bảo mật & vận hành
        </span>
      </div>

      {/* Audit Log Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase tracking-wider text-[11px] font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Thời Điểm</th>
                <th className="py-3 px-4">Người Thực Hiện</th>
                <th className="py-3 px-4">Hành Động</th>
                <th className="py-3 px-4">Đối Tượng</th>
                <th className="py-3 px-4">Chi Tiết Tác Vụ</th>
                <th className="py-3 px-4">Địa Chỉ IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-4 text-slate-600 font-mono text-[11px]">
                    {new Date(log.created_at).toLocaleTimeString('vi-VN')}
                    <span className="text-[10px] text-slate-400 block">
                      {new Date(log.created_at).toLocaleDateString('vi-VN')}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900">{log.actor_name}</div>
                    <div className="text-[10px] text-slate-400">{log.actor_role} • {log.actor_email}</div>
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${getActionBadge(
                        log.action
                      )}`}
                    >
                      {log.action}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-600 text-[11px]">
                    {log.entity_type}
                  </td>
                  <td className="py-3 px-4 text-slate-800 font-medium">
                    {log.details}
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-500 text-[11px]">
                    {log.ip_address}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
