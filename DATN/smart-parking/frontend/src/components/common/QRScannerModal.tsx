import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw, ScanLine, X } from 'lucide-react';

// ─── QR Scanner Modal (quét QR bằng camera) ─────────────────────────────────────
// Dùng BarcodeDetector gốc của trình duyệt (Chrome/Edge). Không hỗ trợ → nhập mã thủ công.

interface QRScannerModalProps {
  title?: string;
  hint?: React.ReactNode;
  manualPlaceholder?: string;
  /** Nút hành động phụ (vd: giả lập máy cổng đã đọc QR đang hiển thị trên máy khách) */
  simulateAction?: { label: string; onClick: () => void };
  onDetected: (code: string) => void;
  onClose: () => void;
}

export const QRScannerModal: React.FC<QRScannerModalProps> = ({
  title = 'Quét mã QR',
  hint = 'Hướng mã QR vào giữa khung để hệ thống tự nhận diện.',
  manualPlaceholder = 'Nhập mã thủ công',
  simulateAction,
  onDetected,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const detectedRef = useRef(false);
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;

  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [manualCode, setManualCode] = useState('');

  useEffect(() => {
    let cancelled = false;

    const stopAll = () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };

    const start = async () => {
      const BarcodeDetectorCtor = (window as unknown as { BarcodeDetector?: any }).BarcodeDetector;
      if (!BarcodeDetectorCtor) {
        setError('Trình duyệt không hỗ trợ quét QR bằng camera. Vui lòng nhập mã thủ công.');
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Không truy cập được camera. Vui lòng nhập mã thủ công.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });
        setReady(true);

        // Poll liên tục để nhận diện QR
        timerRef.current = window.setInterval(async () => {
          if (detectedRef.current || !videoRef.current) return;
          try {
            const found = await detector.detect(videoRef.current);
            const raw = found?.[0]?.rawValue;
            if (raw) {
              detectedRef.current = true;
              stopAll();
              onDetectedRef.current(String(raw));
            }
          } catch {
            // Bỏ qua lỗi từng khung hình
          }
        }, 400);
      } catch {
        setError('Không mở được camera (có thể chưa được cấp quyền). Vui lòng nhập mã thủ công.');
      }
    };

    start();
    return () => {
      cancelled = true;
      stopAll();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div className="flex items-center space-x-2">
            <ScanLine className="w-5 h-5 text-blue-600" />
            <h3 className="font-extrabold text-slate-900 text-sm">{title}</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Camera viewport */}
        <div className="relative bg-slate-900 aspect-square overflow-hidden">
          <video ref={videoRef} muted playsInline className="w-full h-full object-cover" />

          {/* Scanning frame */}
          {!error && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className={`relative w-52 h-52 border-2 rounded-2xl ${ready ? 'border-emerald-400/80' : 'border-white/50'}`}>
                <div className="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-emerald-400 rounded-tl-lg" />
                <div className="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-emerald-400 rounded-tr-lg" />
                <div className="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-emerald-400 rounded-bl-lg" />
                <div className="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-emerald-400 rounded-br-lg" />
              </div>
            </div>
          )}

          {!ready && !error && (
            <div className="absolute inset-0 flex items-center justify-center text-white/80 text-xs">
              <RefreshCw className="w-4 h-4 animate-spin mr-2" /> Đang mở camera...
            </div>
          )}
        </div>

        {/* Instructions + fallback */}
        <div className="p-4 space-y-3">
          {error ? (
            <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-800">{error}</div>
          ) : (
            <p className="text-xs text-slate-500 text-center">{hint}</p>
          )}

          <div className="flex space-x-2">
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && manualCode.trim()) onDetected(manualCode.trim()); }}
              placeholder={manualPlaceholder}
              className="flex-1 px-3 py-2.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
            />
            <button
              onClick={() => manualCode.trim() && onDetected(manualCode.trim())}
              disabled={!manualCode.trim()}
              className="px-3 py-2.5 bg-slate-800 hover:bg-slate-900 disabled:opacity-40 text-white text-xs font-bold rounded-lg cursor-pointer transition whitespace-nowrap"
            >
              Dùng mã
            </button>
          </div>

          {simulateAction && (
            <button
              onClick={simulateAction.onClick}
              className="w-full py-2.5 bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold rounded-lg cursor-pointer transition"
            >
              {simulateAction.label}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
