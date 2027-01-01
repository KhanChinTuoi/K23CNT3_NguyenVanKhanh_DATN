import { PaymentMethod, WalletTopUpMethod, WalletTransaction } from '../types';

// Nhãn hiển thị phương thức nạp tiền ví
export const TOPUP_METHOD_LABEL: Record<WalletTopUpMethod, string> = {
  MOCK_BANK: 'Chuyển khoản ngân hàng (mô phỏng)',
  CASH: 'Nộp tiền mặt tại quầy',
  PAYPAL: 'PayPal (Sandbox)',
};

// Nhãn hiển thị phương thức thanh toán (dùng chung hóa đơn & vé tháng)
export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  MOCK_QR: 'QR MoMo (demo)',
  MOCK_VNPAY: 'VNPay (demo)',
  CASH: 'Tiền mặt tại cổng',
  WALLET: 'Ví Smart Parking',
};

export const formatVND = (amount: number): string =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);

// Quy đổi VND → USD theo tỷ giá cấu hình (số VND cho 1 USD), làm tròn 2 chữ số thập phân
export function vndToUsd(vnd: number, rate: number): number {
  if (!rate || rate <= 0) return 0;
  return Math.round((vnd / rate) * 100) / 100;
}

// Sinh mã giao dịch ví hiển thị cho người dùng, ví dụ: TOPUP-BANK-20260101-4821
export function genWalletRef(prefix: string): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${datePart}-${rand}`;
}

// ID nội bộ cho bản ghi giao dịch ví
export function genWalletTxnId(): string {
  return `wt-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

// Tổng tiền đã nạp (TOPUP) của một tập giao dịch
export function sumTopUps(txns: WalletTransaction[]): number {
  return txns.filter((t) => t.type === 'TOPUP').reduce((sum, t) => sum + t.amount, 0);
}
