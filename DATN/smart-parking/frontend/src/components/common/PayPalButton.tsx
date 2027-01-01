import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';

// Khai báo SDK PayPal do script ngoài nạp vào window
declare global {
  interface Window {
    paypal?: any;
  }
}

// Bộ nhớ đệm cấp module: SDK PayPal chỉ được nạp một lần cho mỗi Client ID
let loadedClientId: string | null = null;
let loadingPromise: Promise<any> | null = null;

function loadPayPalSdk(clientId: string): Promise<any> {
  if (window.paypal && loadedClientId === clientId) {
    return Promise.resolve(window.paypal);
  }
  if (loadingPromise && loadedClientId === clientId) {
    return loadingPromise;
  }

  loadedClientId = clientId;
  loadingPromise = new Promise((resolve, reject) => {
    // Xóa script cũ nếu Client ID thay đổi để tránh xung đột
    document.querySelectorAll('script[data-paypal-sdk]').forEach((el) => el.remove());
    const script = document.createElement('script');
    script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(
      clientId
    )}&currency=USD&intent=capture&components=buttons`;
    script.async = true;
    script.dataset.paypalSdk = 'true';
    script.onload = () => {
      if (window.paypal) resolve(window.paypal);
      else reject(new Error('PayPal SDK nạp xong nhưng không khả dụng.'));
    };
    script.onerror = () => reject(new Error('Không tải được PayPal SDK. Kiểm tra kết nối mạng.'));
    document.body.appendChild(script);
  });
  return loadingPromise;
}

export interface PayPalButtonProps {
  /** PayPal Sandbox Client ID (Admin cấu hình trong tab Cài đặt) */
  clientId: string;
  /** Số tiền hiển thị trên nút, đơn vị USD */
  amountUsd: number;
  /** Callback khi giao dịch PayPal thành công (đã capture) */
  onSuccess: (info: { transactionId: string; payerName?: string; amountUsd: number }) => void;
  /** Callback khi khách huỷ/thoát khỏi cửa sổ thanh toán PayPal */
  onCancel?: () => void;
  disabled?: boolean;
}

/**
 * Nút thanh toán PayPal Sandbox thật (PayPal JS SDK).
 * - Bấm nút → PayPal mở cửa sổ thanh toán (popup), sau khi capture thành công gọi `onSuccess`.
 * - Chưa cấu hình Client ID → hiển thị hướng dẫn.
 * - Lỗi mạng/SDK → hiển thị thông báo kèm nút thử lại.
 */
export const PayPalButton: React.FC<PayPalButtonProps> = ({
  clientId,
  amountUsd,
  onSuccess,
  onCancel,
  disabled = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  // Giữ callback mới nhất để không phải render lại nút khi cha re-render
  const onSuccessRef = useRef(onSuccess);
  const amountRef = useRef(amountUsd);
  useEffect(() => {
    onSuccessRef.current = onSuccess;
    amountRef.current = amountUsd;
  }, [onSuccess, amountUsd]);

  const onCancelRef = useRef(onCancel);
  useEffect(() => {
    onCancelRef.current = onCancel;
  }, [onCancel]);

  useEffect(() => {
    if (!clientId || disabled || amountUsd <= 0) return;
    let cancelled = false;
    let buttons: any = null;

    const mount = async () => {
      setStatus('loading');
      setErrorMsg(null);
      try {
        const paypal = await loadPayPalSdk(clientId);
        if (cancelled || !containerRef.current) return;
        containerRef.current.innerHTML = '';
        buttons = paypal.Buttons({
          style: { layout: 'vertical', shape: 'rect', label: 'paypal', height: 44 },
          createOrder: (_data: any, actions: any) =>
            actions.order.create({
              purchase_units: [
                {
                  amount: { value: amountRef.current.toFixed(2), currency_code: 'USD' },
                  description: 'Nạp tiền ví Smart Parking',
                },
              ],
            }),
          onApprove: async (_data: any, actions: any) => {
            const details = await actions.order.capture();
            const transactionId: string =
              details?.purchase_units?.[0]?.payments?.captures?.[0]?.id ||
              details?.id ||
              'PAYPAL-UNKNOWN';
            const payerName: string | undefined = details?.payer?.name
              ? `${details.payer.name.given_name || ''} ${details.payer.name.surname || ''}`.trim()
              : undefined;
            onSuccessRef.current({ transactionId, payerName, amountUsd: amountRef.current });
          },
          onCancel: () => onCancelRef.current?.(),
          onError: (err: unknown) => {
            setErrorMsg(err instanceof Error ? err.message : 'PayPal gặp lỗi trong quá trình thanh toán.');
          },
        });
        if (buttons.isEligible && !buttons.isEligible()) {
          setStatus('error');
          setErrorMsg('Client ID không hợp lệ hoặc PayPal không khả dụng ở môi trường hiện tại.');
          return;
        }
        await buttons.render(containerRef.current);
        if (!cancelled) setStatus('ready');
      } catch (err) {
        if (cancelled) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Không tải được PayPal.');
      }
    };

    mount();
    return () => {
      cancelled = true;
      try {
        buttons?.close?.();
      } catch {
        // bỏ qua lỗi dọn dẹp SDK
      }
    };
  }, [clientId, disabled, amountUsd, reloadKey]);

  if (!clientId) {
    return (
      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2 text-[11px] text-amber-800">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          Cổng PayPal chưa được bật. Quản trị viên cần nhập <strong>PayPal Sandbox Client ID</strong> tại mục
          Cài đặt hệ thống.
        </span>
      </div>
    );
  }

  if (disabled || amountUsd <= 0) {
    return (
      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-500 text-center">
        Nhập số tiền cần nạp để hiển thị nút PayPal.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {/* Tạo stacking context cho nút PayPal: SDK đặt z-index rất cao cho iframe nút,
          nếu để tràn ra ngoài sẽ đè lên modal của ứng dụng (z-50). isolation:isolate
          "giam" z-index đó trong container này. */}
      <div ref={containerRef} style={{ isolation: 'isolate' }} />
      {status === 'loading' && (
        <div className="flex items-center justify-center gap-2 py-3 text-[11px] text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Đang kết nối PayPal Sandbox…</span>
        </div>
      )}
      {status === 'error' && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 space-y-2">
          <p className="text-[11px] text-rose-700">{errorMsg || 'Không tải được PayPal.'}</p>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="text-[11px] font-bold text-rose-700 underline hover:no-underline cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      )}
    </div>
  );
};

export default PayPalButton;
