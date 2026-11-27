import React, { useState } from 'react';
import { Receipt, QrCode, CheckCircle2, Clock, Eye, X, ArrowUpRight, ShieldCheck } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Invoice } from '../../types';

interface CustomerInvoicesViewProps {
  invoices: Invoice[];
  onPayInvoice: (invoiceId: string, method: 'MOCK_QR' | 'CASH' | 'MOCK_VNPAY') => void;
}

export const CustomerInvoicesView: React.FC<CustomerInvoicesViewProps> = ({
  invoices,
  onPayInvoice,
}) => {
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [payingInvoice, setPayingInvoice] = useState<Invoice | null>(null);
  const [payMethod, setPayMethod] = useState<'MOCK_QR' | 'MOCK_VNPAY' | 'CASH'>('MOCK_QR');

  const formatVND = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
  };

  const handleConfirmPay = () => {
    if (!payingInvoice) return;
    onPayInvoice(payingInvoice.id, payMethod);
    setPayingInvoice(null);
  };

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
            Lịch Sử Gửi Xe & Hóa Đơn Điện Tử
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Theo dõi chi phí, thanh toán trực tuyến mô phỏng và lưu trữ biên lai điện tử minh bạch
          </p>
        </div>

        <div className="text-xs font-semibold text-slate-700 bg-slate-50 px-3.5 py-2 rounded-xl border border-slate-200">
          Tổng số: <strong className="text-slate-900">{invoices.length}</strong> hóa đơn
        </div>
      </div>

      {/* INVOICES LIST */}
      <div className="space-y-4">
        {invoices.length === 0 ? (
          <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-3">
            <Receipt className="w-12 h-12 mx-auto text-slate-300" />
            <h3 className="font-bold text-slate-800 text-sm">Chưa có hóa đơn gửi xe nào</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Khi bạn gửi xe và hoàn tất chuyến đi, toàn bộ hóa đơn điện tử sẽ được hiển thị đầy đủ tại đây.
            </p>
          </div>
        ) : (
          invoices.map((inv) => (
            <div
              key={inv.id}
              className={`bg-white rounded-2xl border p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition ${
                inv.status === 'UNPAID' ? 'border-amber-300 bg-amber-50/20' : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <span className="font-mono font-extrabold text-slate-900 text-sm">
                    {inv.invoice_code}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                      inv.status === 'PAID'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-amber-100 text-amber-800 border-amber-300'
                    }`}
                  >
                    {inv.status === 'PAID' ? 'Đã thanh toán' : 'Chờ thanh toán'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                  <div>
                    <span className="text-slate-400">Biển số xe:</span>{' '}
                    <strong className="font-mono text-slate-900">{inv.plate_number || '30A-888.88'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400">Mã phiên:</span>{' '}
                    <span className="font-mono text-slate-700">{inv.session_code}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Thời lượng gửi:</span>{' '}
                    <strong className="text-slate-800">{inv.duration_minutes} phút</strong>
                  </div>
                </div>

                <div className="text-xs">
                  <span className="text-slate-400">Thời gian tạo:</span>{' '}
                  <span className="text-slate-600 font-medium">
                    {new Date(inv.issued_at).toLocaleTimeString('vi-VN')} • {new Date(inv.issued_at).toLocaleDateString('vi-VN')}
                  </span>
                </div>
              </div>

              {/* Price and Action Buttons */}
              <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                <div className="text-left sm:text-right">
                  <span className="text-[11px] text-slate-400 block">Số tiền thanh toán:</span>
                  <span className="text-lg font-extrabold text-blue-700 font-mono">
                    {formatVND(inv.total_amount)}
                  </span>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setSelectedInvoice(inv)}
                    className="px-3 py-1.5 border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold rounded-lg transition cursor-pointer flex items-center space-x-1"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Biên lai</span>
                  </button>

                  {inv.status === 'UNPAID' && (
                    <button
                      onClick={() => setPayingInvoice(inv)}
                      className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-xs transition cursor-pointer flex items-center space-x-1"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>Thanh Toán Ngay</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* MOCK PAYMENT MODAL WITH QR */}
      {payingInvoice && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-extrabold text-slate-900 text-base">
                  Thanh Toán Hóa Đơn: <span className="font-mono text-blue-700">{payingInvoice.invoice_code}</span>
                </h3>
                <p className="text-[11px] text-slate-400">Mô phỏng cổng thanh toán trực tuyến</p>
              </div>
              <button onClick={() => setPayingInvoice(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Payment Method Selector */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setPayMethod('MOCK_QR')}
                className={`p-2.5 rounded-xl border text-center font-bold transition cursor-pointer ${
                  payMethod === 'MOCK_QR'
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                QR MoMo Demo
              </button>
              <button
                type="button"
                onClick={() => setPayMethod('MOCK_VNPAY')}
                className={`p-2.5 rounded-xl border text-center font-bold transition cursor-pointer ${
                  payMethod === 'MOCK_VNPAY'
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                VNPay QR
              </button>
              <button
                type="button"
                onClick={() => setPayMethod('CASH')}
                className={`p-2.5 rounded-xl border text-center font-bold transition cursor-pointer ${
                  payMethod === 'CASH'
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Tiền mặt tại cổng
              </button>
            </div>

            {/* Payment QR Box */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-center space-y-2">
              <div className="w-40 h-40 bg-white p-2.5 mx-auto rounded-xl border border-slate-300 flex items-center justify-center shadow-xs">
                <QRCodeSVG
                  value={`${payingInvoice.invoice_code}|${payingInvoice.total_amount}`}
                  size={128}
                  level="M"
                  marginSize={1}
                  title={`Mã QR thanh toán: ${payingInvoice.invoice_code}`}
                />
              </div>

              <div className="text-xs font-bold text-slate-800">
                Quét mã để thanh toán demo {formatVND(payingInvoice.total_amount)}
              </div>
              <p className="text-[10px] text-slate-400">
                Hệ thống tự động kích hoạt giao dịch và mở barrier trong 5 giây
              </p>
            </div>

            <button
              onClick={handleConfirmPay}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl shadow-sm transition flex items-center justify-center space-x-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Xác Nhận Đã Thanh Toán Demo ({formatVND(payingInvoice.total_amount)})</span>
            </button>
          </div>
        </div>
      )}

      {/* DETAIL RECEIPT MODAL */}
      {selectedInvoice && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Biên Lai Điện Tử</h3>
                <p className="text-[11px] text-slate-400">Mã hóa đơn: {selectedInvoice.invoice_code}</p>
              </div>
              <button onClick={() => setSelectedInvoice(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5 bg-slate-50 p-4 rounded-xl border border-slate-200 text-slate-700">
              <div className="flex justify-between">
                <span>Mã phiên gửi xe:</span>
                <strong className="font-mono text-slate-900">{selectedInvoice.session_code}</strong>
              </div>
              <div className="flex justify-between">
                <span>Biển số xe:</span>
                <strong className="font-mono text-slate-900">{selectedInvoice.plate_number || '30A-888.88'}</strong>
              </div>
              <div className="flex justify-between">
                <span>Thời lượng gửi:</span>
                <strong className="text-slate-900">{selectedInvoice.duration_minutes} phút</strong>
              </div>
              <div className="flex justify-between">
                <span>Tiền cước gốc:</span>
                <span>{formatVND(selectedInvoice.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Miễn phí ân hạn / Giảm giá:</span>
                <span className="text-emerald-600 font-semibold">{formatVND(selectedInvoice.discount)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200 text-sm">
                <span className="font-bold text-slate-900">Tổng thanh toán:</span>
                <strong className="text-blue-700 font-extrabold">{formatVND(selectedInvoice.total_amount)}</strong>
              </div>
            </div>

            <div className="flex items-center space-x-1.5 text-[11px] text-emerald-700 bg-emerald-50 p-2.5 rounded-lg border border-emerald-200">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Đã xác nhận thanh toán hợp lệ • Mã giao dịch: {selectedInvoice.transaction_ref || 'TXN-DEMO'}</span>
            </div>

            <button
              onClick={() => setSelectedInvoice(null)}
              className="w-full py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold rounded-lg cursor-pointer"
            >
              Đóng biên lai
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
