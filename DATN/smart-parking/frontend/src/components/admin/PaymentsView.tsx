import React, { useState } from 'react';
import { Search, Eye, X, Percent } from 'lucide-react';
import { Invoice } from '../../types';

interface PaymentsViewProps {
  invoices: Invoice[];
  onMarkAsPaid: (invoiceId: string, method: 'CASH' | 'MOCK_QR' | 'MOCK_VNPAY') => void;
  onApplyDiscount: (invoiceId: string, discountAmount: number, reason?: string) => void | Promise<void>;
}

export const PaymentsView: React.FC<PaymentsViewProps> = ({
  invoices,
  onMarkAsPaid,
  onApplyDiscount,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [discountInput, setDiscountInput] = useState('');
  const [discountReason, setDiscountReason] = useState('');
  const [discountError, setDiscountError] = useState('');

  const formatVND = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
  };

  // Luôn lấy bản ghi mới nhất từ danh sách để phản ánh thay đổi giảm giá tức thì
  const currentInvoice = selectedInvoice
    ? invoices.find((i) => i.id === selectedInvoice.id) ?? selectedInvoice
    : null;

  const openInvoice = (inv: Invoice) => {
    setSelectedInvoice(inv);
    setDiscountInput(inv.discount ? String(inv.discount) : '');
    setDiscountReason('');
    setDiscountError('');
  };

  const closeInvoice = () => {
    setSelectedInvoice(null);
    setDiscountError('');
  };

  const handleApplyDiscount = async () => {
    if (!currentInvoice) return;
    const amount = Number(discountInput);
    if (discountInput.trim() === '' || Number.isNaN(amount) || amount < 0) {
      setDiscountError('Vui lòng nhập số tiền giảm hợp lệ (≥ 0).');
      return;
    }
    if (amount > currentInvoice.subtotal) {
      setDiscountError('Số tiền giảm không được lớn hơn tiền gốc.');
      return;
    }
    setDiscountError('');
    await onApplyDiscount(currentInvoice.id, amount, discountReason.trim() || undefined);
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

  const statusClass = (status: Invoice['status']) =>
    status === 'PAID'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : status === 'CANCELLED'
        ? 'bg-slate-100 text-slate-600 border-slate-300'
        : 'bg-amber-50 text-amber-700 border-amber-200';

  const statusLabel = (status: Invoice['status']) =>
    status === 'PAID' ? 'Đã thanh toán' : status === 'CANCELLED' ? 'Đã hủy' : 'Chờ thanh toán';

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
                      {inv.discount > 0 && (
                        <div className="text-[10px] font-medium text-emerald-600">
                          đã giảm {formatVND(inv.discount)}
                        </div>
                      )}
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
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusClass(inv.status)}`}
                      >
                        {statusLabel(inv.status)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end space-x-1.5">
                        <button
                          onClick={() => openInvoice(inv)}
                          title="Xem chi tiết & Snapshot giá"
                          className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-slate-100 rounded border border-slate-200"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>

                        {inv.status === 'UNPAID' ? (
                          <>
                            <button
                              onClick={() => onMarkAsPaid(inv.id, 'CASH')}
                              className="px-2 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded"
                            >
                              Thu tiền mặt
                            </button>
                            <button
                              onClick={() => openInvoice(inv)}
                              title="Áp dụng giảm giá / khuyến mãi"
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded"
                            >
                              <Percent className="w-3 h-3" />
                              Giảm giá
                            </button>
                          </>
                        ) : (
                          <span className="text-[11px] text-slate-300">—</span>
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
      {currentInvoice && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  Chi Tiết Hóa Đơn: <span className="font-mono text-blue-700">{currentInvoice.invoice_code}</span>
                </h3>
                <p className="text-[11px] text-slate-400">Snapshot bảng giá lưu trữ bất biến (Immutable Pricing Record)</p>
              </div>
              <button onClick={closeInvoice} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div className="flex justify-between">
                <span className="text-slate-500">Mã phiên gửi xe:</span>
                <span className="font-mono font-bold text-slate-800">{currentInvoice.session_code}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Biển số xe:</span>
                <span className="font-mono font-bold text-slate-900">{currentInvoice.plate_number}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Thời lượng gửi thực tế:</span>
                <span className="font-semibold text-slate-800">{currentInvoice.duration_minutes} phút</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tiền gốc (Subtotal):</span>
                <span className="font-semibold text-slate-800">{formatVND(currentInvoice.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Giảm giá / Miễn phí ân hạn:</span>
                <span className="font-semibold text-emerald-600">{formatVND(currentInvoice.discount)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200 text-sm">
                <span className="font-bold text-slate-900">Tổng thanh toán:</span>
                <span className="font-extrabold text-blue-700">{formatVND(currentInvoice.total_amount)}</span>
              </div>
            </div>

            {/* Áp dụng giảm giá — chỉ cho hóa đơn chưa thanh toán */}
            {currentInvoice.status === 'UNPAID' && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-2 text-amber-800 font-semibold">
                  <Percent className="w-4 h-4" />
                  <span>Áp dụng giảm giá / khuyến mãi</span>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="number"
                    min={0}
                    max={currentInvoice.subtotal}
                    step={1000}
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value)}
                    placeholder="Số tiền giảm (VND)"
                    className="flex-1 px-3 py-2 text-xs border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white"
                  />
                  <input
                    type="text"
                    value={discountReason}
                    onChange={(e) => setDiscountReason(e.target.value)}
                    placeholder="Lý do (tùy chọn)"
                    className="flex-1 px-3 py-2 text-xs border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white"
                  />
                  <button
                    onClick={handleApplyDiscount}
                    className="inline-flex items-center justify-center min-h-[44px] px-4 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg"
                  >
                    Áp dụng
                  </button>
                </div>

                {discountError && <p className="text-[11px] font-semibold text-rose-600">{discountError}</p>}

                <div className="flex justify-between text-[11px] text-slate-600">
                  <span>Tổng sau giảm:</span>
                  <strong className="text-slate-900">
                    {formatVND(
                      Math.max(
                        0,
                        currentInvoice.subtotal - (Number.isNaN(Number(discountInput)) ? 0 : Number(discountInput))
                      )
                    )}
                  </strong>
                </div>
              </div>
            )}

            {/* Pricing Snapshot JSON Display */}
            <div>
              <p className="font-semibold text-slate-700 mb-1">Dữ liệu bản chụp biểu giá áp dụng (JSONB Snapshot):</p>
              <pre className="p-3 bg-slate-900 text-emerald-400 rounded-lg text-[11px] font-mono overflow-x-auto">
                {JSON.stringify(currentInvoice.pricing_snapshot, null, 2)}
              </pre>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                onClick={closeInvoice}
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
