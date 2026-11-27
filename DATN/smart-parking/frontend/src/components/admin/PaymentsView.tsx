import React, { useState } from 'react';
import { Receipt, Search, CheckCircle2, Clock, Eye, X, ArrowUpRight } from 'lucide-react';
import { Invoice } from '../../types';

interface PaymentsViewProps {
  invoices: Invoice[];
  onMarkAsPaid: (invoiceId: string, method: 'CASH' | 'MOCK_QR' | 'MOCK_VNPAY') => void;
  onMockRefund: (invoiceId: string) => void;
}

export const PaymentsView: React.FC<PaymentsViewProps> = ({
  invoices,
  onMarkAsPaid,
  onMockRefund,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);

  const formatVND = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
  };

  const filteredInvoices = invoices.filter((i) => {
    const matchSearch =
      i.invoice_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (i.plate_number && i.plate_number.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (i.session_code && i.session_code.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (i.transaction_ref && i.transaction_ref.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchStatus = statusFilter === 'ALL' || i.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const totalPaid = invoices.filter(i => i.status === 'PAID').reduce((sum, i) => sum + i.total_amount, 0);
  const totalUnpaid = invoices.filter(i => i.status === 'UNPAID').reduce((sum, i) => sum + i.total_amount, 0);

  return (
    <div className="space-y-6">
      {/* KPI Mini Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-xl flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-emerald-800">Tổng doanh thu đã thu:</span>
            <div className="text-2xl font-extrabold text-emerald-700 tracking-tight mt-1">
              {formatVND(totalPaid)}
            </div>
          </div>
          <span className="px-2.5 py-1 text-xs font-bold bg-emerald-100 text-emerald-800 rounded-lg">
            {invoices.filter(i => i.status === 'PAID').length} hóa đơn đã thanh toán
          </span>
        </div>

        <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-amber-800">Chờ thanh toán (Công nợ):</span>
            <div className="text-2xl font-extrabold text-amber-700 tracking-tight mt-1">
              {formatVND(totalUnpaid)}
            </div>
          </div>
          <span className="px-2.5 py-1 text-xs font-bold bg-amber-100 text-amber-800 rounded-lg">
            {invoices.filter(i => i.status === 'UNPAID').length} xe đang chờ tính tiền
          </span>
        </div>
      </div>

      {/* Control Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center space-x-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Tìm theo mã INV-, biển số, mã giao dịch TXN-..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="ALL">Tất cả hóa đơn</option>
            <option value="PAID">Đã thanh toán (PAID)</option>
            <option value="UNPAID">Chưa thanh toán (UNPAID)</option>
          </select>
        </div>

        <span className="text-xs text-slate-500 font-medium">
          Hiển thị <strong className="text-slate-900">{filteredInvoices.length}</strong> hóa đơn
        </span>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase tracking-wider text-[11px] font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Mã Hóa Đơn</th>
                <th className="py-3 px-4">Biển số & Phiên</th>
                <th className="py-3 px-4">Thời lượng</th>
                <th className="py-3 px-4">Tổng tiền (VND)</th>
                <th className="py-3 px-4">Phương thức</th>
                <th className="py-3 px-4">Mã Giao Dịch</th>
                <th className="py-3 px-4">Trạng thái</th>
                <th className="py-3 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400 italic">
                    Không tìm thấy hóa đơn nào phù hợp.
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-blue-700">
                      {inv.invoice_code}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-300">
                        {inv.plate_number || '30E-123.45'}
                      </span>
                      <div className="text-[10px] text-slate-400 font-mono mt-0.5">{inv.session_code}</div>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-700">
                      {inv.duration_minutes} phút
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900 text-sm">
                      {formatVND(inv.total_amount)}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700">
                        {inv.payment_method || (inv.status === 'PAID' ? 'MOCK_QR' : 'Chưa chọn')}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600">
                      {inv.transaction_ref || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          inv.status === 'PAID'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {inv.status === 'PAID' ? 'Đã thanh toán' : 'Chờ thanh toán'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end space-x-1.5">
                        <button
                          onClick={() => setSelectedInvoice(inv)}
                          title="Xem chi tiết & Snapshot giá"
                          className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-slate-100 rounded border border-slate-200"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>

                        {inv.status === 'UNPAID' ? (
                          <button
                            onClick={() => onMarkAsPaid(inv.id, 'CASH')}
                            className="px-2 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded"
                          >
                            Thu tiền mặt
                          </button>
                        ) : (
                          <button
                            onClick={() => onMockRefund(inv.id)}
                            className="px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 border border-slate-200 rounded"
                            title="Mô phỏng hoàn tiền"
                          >
                            Hoàn tiền
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invoice Detail Modal with Immutable Snapshot */}
      {selectedInvoice && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  Chi Tiết Hóa Đơn: <span className="font-mono text-blue-700">{selectedInvoice.invoice_code}</span>
                </h3>
                <p className="text-[11px] text-slate-400">Snapshot bảng giá lưu trữ bất biến (Immutable Pricing Record)</p>
              </div>
              <button onClick={() => setSelectedInvoice(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div className="flex justify-between">
                <span className="text-slate-500">Mã phiên gửi xe:</span>
                <span className="font-mono font-bold text-slate-800">{selectedInvoice.session_code}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Biển số xe:</span>
                <span className="font-mono font-bold text-slate-900">{selectedInvoice.plate_number}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Thời lượng gửi thực tế:</span>
                <span className="font-semibold text-slate-800">{selectedInvoice.duration_minutes} phút</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tiền gốc (Subtotal):</span>
                <span className="font-semibold text-slate-800">{formatVND(selectedInvoice.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Giảm giá / Miễn phí ân hạn:</span>
                <span className="font-semibold text-emerald-600">{formatVND(selectedInvoice.discount)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200 text-sm">
                <span className="font-bold text-slate-900">Tổng thanh toán:</span>
                <span className="font-extrabold text-blue-700">{formatVND(selectedInvoice.total_amount)}</span>
              </div>
            </div>

            {/* Pricing Snapshot JSON Display */}
            <div>
              <p className="font-semibold text-slate-700 mb-1">Dữ liệu bản chụp biểu giá áp dụng (JSONB Snapshot):</p>
              <pre className="p-3 bg-slate-900 text-emerald-400 rounded-lg text-[11px] font-mono overflow-x-auto">
                {JSON.stringify(selectedInvoice.pricing_snapshot, null, 2)}
              </pre>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                onClick={() => setSelectedInvoice(null)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded-lg"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
