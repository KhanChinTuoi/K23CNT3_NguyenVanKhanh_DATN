import React, { useMemo, useState } from 'react';
import {
  Wallet, Plus, ArrowDownCircle, ArrowUpCircle, CheckCircle2,
  QrCode, Building2, Banknote, Globe, AlertTriangle, ShieldCheck, History, X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { User, WalletTopUpMethod, WalletTransaction } from '../../types';
import {
  TOPUP_METHOD_LABEL,
  formatVND,
  vndToUsd,
} from '../../utils/wallet';
import { PayPalButton } from '../common/PayPalButton';

interface CustomerWalletViewProps {
  currentUser: User;
  balance: number;
  transactions: WalletTransaction[];
  paypalClientId: string;
  usdExchangeRate: number;
  onTopUp: (params: {
    amount: number;
    method: WalletTopUpMethod;
    ref?: string;
    note?: string;
  }) => void;
}

const PRESETS = [50000, 100000, 200000, 500000, 1000000, 2000000];
const MIN_TOPUP = 10000;
const MAX_TOPUP = 100000000;

const METHOD_META: Record<WalletTopUpMethod, { label: string; icon: React.ElementType }> = {
  MOCK_BANK: { label: 'Chuyển khoản ngân hàng', icon: Building2 },
  CASH: { label: 'Tiền mặt tại quầy', icon: Banknote },
  PAYPAL: { label: 'PayPal (Sandbox)', icon: Globe },
};

const BANK_INFO = {
  bank: 'Ngân hàng TMCP Kỹ Thương (Techcombank)',
  account: '1903 6868 6868',
  holder: 'CONG TY SMART PARKING CORP',
};

// Biên lai nạp tiền hiển thị trong modal xác nhận thành công
interface TopUpReceipt {
  amount: number;
  method: WalletTopUpMethod;
  /** Mã giao dịch (chỉ có với PayPal) */
  ref?: string;
  /** Số tiền quy đổi USD (chỉ có với PayPal) */
  amountUsd?: number;
}

export const CustomerWalletView: React.FC<CustomerWalletViewProps> = ({
  currentUser,
  balance,
  transactions,
  paypalClientId,
  usdExchangeRate,
  onTopUp,
}) => {
  // State form nạp tiền
  const [amount, setAmount] = useState<number>(100000);
  const [method, setMethod] = useState<WalletTopUpMethod>('MOCK_BANK');
  const [error, setError] = useState<string | null>(null);
  // Biên lai mở modal khi nạp tiền thành công (null = đóng)
  const [receipt, setReceipt] = useState<TopUpReceipt | null>(null);

  const myTxns = useMemo(
    () =>
      transactions
        .filter((t) => t.user_id === currentUser.id)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
    [transactions, currentUser.id]
  );
  const totalTopUp = myTxns.filter((t) => t.type === 'TOPUP').reduce((s, t) => s + t.amount, 0);
  const totalSpent = myTxns.filter((t) => t.type === 'PAYMENT').reduce((s, t) => s + Math.abs(t.amount), 0);

  const amountUsd = vndToUsd(amount, usdExchangeRate);
  const amountValid = amount >= MIN_TOPUP && amount <= MAX_TOPUP;

  const validate = (): boolean => {
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Vui lòng nhập số tiền cần nạp.');
      return false;
    }
    if (amount < MIN_TOPUP) {
      setError(`Số tiền nạp tối thiểu là ${formatVND(MIN_TOPUP)}.`);
      return false;
    }
    if (amount > MAX_TOPUP) {
      setError(`Số tiền nạp tối đa là ${formatVND(MAX_TOPUP)}.`);
      return false;
    }
    setError(null);
    return true;
  };

  const handleMockTopUp = () => {
    if (!validate()) return;
    onTopUp({ amount, method });
    setReceipt({ amount, method });
  };

  const handlePayPalSuccess = (info: { transactionId: string; amountUsd: number }) => {
    onTopUp({
      amount,
      method: 'PAYPAL',
      ref: info.transactionId,
      note: `Nạp tiền qua PayPal (${info.amountUsd.toFixed(2)} USD)`,
    });
    setReceipt({ amount, method: 'PAYPAL', ref: info.transactionId, amountUsd: info.amountUsd });
  };

  // Khách huỷ/thoát khỏi cửa sổ thanh toán PayPal
  const handlePaypalCancel = () => {
    setError('Giao dịch PayPal đã bị huỷ, ví chưa được cộng tiền. Bạn có thể bấm nút PayPal để thử lại.');
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-sm">
          <Wallet className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Ví Smart Parking</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Nạp tiền trước để thanh toán hóa đơn gửi xe và mua vé tháng nhanh chóng.
          </p>
        </div>
      </div>

      {/* Số dư & thống kê nhanh */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-1 bg-slate-900 text-white p-5 rounded-2xl shadow-sm space-y-1">
          <span className="text-xs font-semibold text-slate-300">Số dư khả dụng</span>
          <div className="text-2xl font-extrabold tracking-tight font-mono">{formatVND(balance)}</div>
          <p className="text-[11px] text-emerald-400 flex items-center gap-1 pt-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Chủ ví: {currentUser.full_name}</span>
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-1">
          <span className="text-xs font-semibold text-slate-500">Tổng đã nạp</span>
          <div className="text-xl font-extrabold text-emerald-700 tracking-tight font-mono">
            {formatVND(totalTopUp)}
          </div>
          <p className="text-[11px] text-slate-400 pt-1">
            {myTxns.filter((t) => t.type === 'TOPUP').length} lần nạp tiền
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-1">
          <span className="text-xs font-semibold text-slate-500">Tổng đã chi</span>
          <div className="text-xl font-extrabold text-slate-900 tracking-tight font-mono">
            {formatVND(totalSpent)}
          </div>
          <p className="text-[11px] text-slate-400 pt-1">
            {myTxns.filter((t) => t.type === 'PAYMENT').length} giao dịch thanh toán
          </p>
        </div>
      </div>

      {/* Nạp tiền */}
      <section className="bg-white border border-slate-200 rounded-xl shadow-sm p-5 space-y-4">
        <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
          <Plus className="w-4 h-4 text-blue-600" />
          Nạp tiền vào ví
        </h2>

        {/* Số tiền */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700">Số tiền cần nạp</label>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setAmount(p)}
                className={`min-h-11 rounded-xl border text-[11px] font-bold transition cursor-pointer ${
                  amount === p
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-slate-200 text-slate-600 hover:border-slate-300'
                }`}
              >
                {p.toLocaleString('vi-VN')}đ
              </button>
            ))}
          </div>
          <input
            type="number"
            min={MIN_TOPUP}
            max={MAX_TOPUP}
            step={10000}
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
            className="w-full mt-1 px-3 py-2.5 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Hoặc nhập số tiền khác"
          />
          <p className="text-[10px] text-slate-400">
            Tối thiểu {formatVND(MIN_TOPUP)} • Tối đa {formatVND(MAX_TOPUP)}
          </p>
        </div>

        {/* Phương thức nạp */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700">Phương thức nạp</label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(Object.keys(METHOD_META) as WalletTopUpMethod[]).map((m) => {
              const Icon = METHOD_META[m].icon;
              const isActive = method === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setMethod(m);
                    setError(null);
                  }}
                  className={`min-h-11 px-3 rounded-xl border text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-2 ${
                    isActive
                      ? 'border-blue-500 bg-blue-50 text-blue-700'
                      : 'border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {METHOD_META[m].label}
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        {/* Chi tiết theo phương thức */}
        {method === 'MOCK_BANK' && (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <p className="text-[11px] text-slate-500">
              Quét mã QR hoặc chuyển khoản tới tài khoản bên dưới, sau đó bấm xác nhận để cộng tiền vào ví (mô phỏng).
            </p>
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="w-36 h-36 bg-white p-2 rounded-xl border border-slate-300 flex items-center justify-center shrink-0">
                <QRCodeSVG
                  value={`SMARTPARKING-TOPUP|${currentUser.id}|${amount}`}
                  size={116}
                  level="M"
                  marginSize={1}
                  title="QR nạp tiền ví Smart Parking"
                />
              </div>
              <div className="text-xs text-slate-700 space-y-1.5 w-full">
                <div className="flex justify-between gap-3">
                  <span className="text-slate-400">Ngân hàng:</span>
                  <strong className="text-right">{BANK_INFO.bank}</strong>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-400">Số tài khoản:</span>
                  <strong className="font-mono text-right">{BANK_INFO.account}</strong>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-400">Chủ tài khoản:</span>
                  <strong className="text-right">{BANK_INFO.holder}</strong>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-400">Nội dung:</span>
                  <strong className="font-mono text-right">NAPVI {currentUser.id.slice(0, 8)}</strong>
                </div>
                <div className="flex justify-between gap-3 pt-1 border-t border-slate-200">
                  <span className="text-slate-400">Số tiền:</span>
                  <strong className="font-mono text-blue-700">{formatVND(amount)}</strong>
                </div>
              </div>
            </div>
          </div>
        )}

        {method === 'CASH' && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2 text-[11px] text-amber-800">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Vui lòng đến quầy thu ngân để nộp {formatVND(amount)} tiền mặt. Nhân viên sẽ xác nhận và cộng tiền vào ví.
              (Bấm xác nhận bên dưới để mô phỏng thao tác của thu ngân.)
            </span>
          </div>
        )}

        {method === 'PAYPAL' && (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Quy đổi theo tỷ giá {usdExchangeRate.toLocaleString('vi-VN')}đ / 1 USD</span>
              <span className="font-mono font-extrabold text-blue-800">
                ≈ ${amountUsd.toFixed(2)} USD
              </span>
            </div>

            <PayPalButton
              clientId={paypalClientId}
              amountUsd={amountUsd}
              disabled={!amountValid}
              onSuccess={handlePayPalSuccess}
              onCancel={handlePaypalCancel}
            />
            <p className="text-[10px] text-slate-400 flex items-center gap-1">
              <QrCode className="w-3 h-3" />
              Bấm nút PayPal để mở cửa sổ thanh toán PayPal Sandbox (không phát sinh chi phí thật).
            </p>
          </div>
        )}

        {/* Nút xác nhận cho phương thức nạp mô phỏng */}
        {method !== 'PAYPAL' && (
          <button
            type="button"
            onClick={handleMockTopUp}
            disabled={!amountValid}
            className="w-full min-h-11 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-bold rounded-xl shadow-sm transition cursor-pointer flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            Xác nhận đã nạp {formatVND(amount)}
          </button>
        )}
      </section>

      {/* Lịch sử giao dịch */}
      <section className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
          <History className="w-4 h-4 text-blue-600" />
          <h2 className="font-bold text-slate-900 text-sm">Lịch sử giao dịch ví</h2>
        </div>

        {myTxns.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <Wallet className="w-10 h-10 mx-auto text-slate-200" />
            <p className="text-sm font-semibold text-slate-500">Chưa có giao dịch ví nào.</p>
            <p className="text-xs text-slate-400">Nạp tiền lần đầu để bắt đầu sử dụng ví.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="text-left px-5 py-2.5 font-bold">Thời gian</th>
                  <th className="text-left px-3 py-2.5 font-bold">Nội dung</th>
                  <th className="text-left px-3 py-2.5 font-bold">Mã giao dịch</th>
                  <th className="text-right px-3 py-2.5 font-bold">Số tiền</th>
                  <th className="text-right px-5 py-2.5 font-bold">Số dư sau</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myTxns.map((t) => {
                  const isTopUp = t.type === 'TOPUP';
                  const Icon = isTopUp ? ArrowDownCircle : ArrowUpCircle;
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 text-[11px] text-slate-500 whitespace-nowrap">
                        {new Date(t.created_at).toLocaleString('vi-VN')}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <Icon className={`w-4 h-4 shrink-0 ${isTopUp ? 'text-emerald-600' : 'text-rose-500'}`} />
                          <span className="text-slate-700">{t.description}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3 font-mono text-[11px] text-slate-500">{t.ref}</td>
                      <td
                        className={`px-3 py-3 text-right font-mono font-bold whitespace-nowrap ${
                          isTopUp ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {isTopUp ? '+' : '−'}
                        {formatVND(Math.abs(t.amount))}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-slate-700 whitespace-nowrap">
                        {formatVND(t.balance_after)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* MODAL NẠP TIỀN THÀNH CÔNG */}
      {receipt && (
        <div
          className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-xl border border-slate-200 space-y-4 text-center">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setReceipt(null)}
                aria-label="Đóng"
                className="text-slate-400 hover:text-slate-600 w-11 h-11 -mt-2 -mr-2 flex items-center justify-center rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="w-14 h-14 mx-auto rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center">
              <CheckCircle2 className="w-7 h-7 text-emerald-600" />
            </div>

            <div className="space-y-1">
              <h3 className="font-extrabold text-slate-900 text-base tracking-tight">
                Nạp tiền thành công
              </h3>
              <p className="text-xs text-slate-500">Ví Smart Parking đã được cộng tiền.</p>
            </div>

            <div className="text-2xl font-extrabold font-mono text-emerald-700">
              +{formatVND(receipt.amount)}
            </div>

            <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5 text-left">
              <div className="flex justify-between gap-3">
                <span className="text-slate-400">Phương thức</span>
                <strong className="text-right">{TOPUP_METHOD_LABEL[receipt.method]}</strong>
              </div>
              {receipt.amountUsd !== undefined && (
                <div className="flex justify-between gap-3">
                  <span className="text-slate-400">Số tiền PayPal</span>
                  <strong className="text-right font-mono">
                    ${receipt.amountUsd.toFixed(2)} USD
                  </strong>
                </div>
              )}
              {receipt.ref && (
                <div className="flex justify-between gap-3">
                  <span className="text-slate-400">Mã giao dịch</span>
                  <strong className="text-right font-mono text-[10px] break-all">{receipt.ref}</strong>
                </div>
              )}
              <div className="flex justify-between gap-3 pt-1 border-t border-slate-200">
                <span className="text-slate-400">Số dư mới</span>
                <strong className="text-right font-mono text-emerald-700">{formatVND(balance)}</strong>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setReceipt(null)}
              className="w-full min-h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition cursor-pointer"
            >
              Hoàn tất
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
