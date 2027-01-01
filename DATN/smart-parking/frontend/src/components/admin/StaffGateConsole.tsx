import React, { useState, useRef, useEffect } from 'react';
import {
  QrCode, Search, CheckCircle2, XCircle,
  Car, Clock, MapPin, ArrowRight, Zap,
  RefreshCw, Shield, Ticket, LogIn, LogOut,
  ScanLine
} from 'lucide-react';
import { ParkingSlot, Reservation, ParkingSession, Vehicle, PricingRule, Promotion, MonthlyPass } from '../../types';
import { QRScannerModal } from '../common/QRScannerModal';
import { calcSessionCharge } from '../../utils/pricing';
import { getActiveMonthlyPass, getActivePassByPlate } from '../../utils/monthlyPass';

// ─── Types ────────────────────────────────────────────────────────────────────

type GateMode = 'ENTRY' | 'EXIT';

type VerifyResult =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'valid_reservation'; reservation: Reservation; slot: ParkingSlot }
  | { status: 'valid_walkin'; slot: ParkingSlot }
  | { status: 'valid_exit'; session: ParkingSession; fee: number; subtotal: number; discount: number; promotionName?: string }
  | { status: 'error'; message: string };

type BarrierState = 'CLOSED' | 'OPENING' | 'OPEN' | 'CLOSING';

interface StaffGateConsoleProps {
  slots: ParkingSlot[];
  reservations: Reservation[];
  sessions: ParkingSession[];
  vehicles: Vehicle[];
  pricingRules: PricingRule[];
  promotions: Promotion[];
  monthlyPasses: MonthlyPass[];
  onCheckIn: (params: {
    reservation?: Reservation;
    slot: ParkingSlot;
    plateNumber: string;
    isWalkin: boolean;
  }) => void;
  onCheckOut: (params: {
    session: ParkingSession;
    fee: number;
  }) => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatVND(amount: number) {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
}

function formatDuration(entryAt: string): string {
  const diffSec = Math.floor((Date.now() - new Date(entryAt).getTime()) / 1000);
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  if (h > 0) return `${h} giờ ${m} phút`;
  return `${m} phút`;
}

// ─── Barrier Animation Component ──────────────────────────────────────────────

const BarrierDisplay: React.FC<{ state: BarrierState }> = ({ state }) => {
  const isOpen = state === 'OPEN' || state === 'CLOSING';
  const isAnimating = state === 'OPENING' || state === 'CLOSING';

  return (
    <div className="flex flex-col items-center space-y-2">
      {/* Barrier pole */}
      <div className="relative w-48 h-10 flex items-center">
        {/* Hinge point */}
        <div className="w-5 h-10 bg-slate-700 rounded-sm flex-shrink-0 shadow" />
        {/* Arm */}
        <div
          className={`absolute left-5 origin-left transition-transform duration-700 ease-out ${
            isOpen ? '-rotate-90' : 'rotate-0'
          } ${isAnimating ? 'opacity-80' : ''}`}
          style={{ width: '148px', height: '12px', top: '0px' }}
        >
          <div className="w-full h-full rounded-sm shadow flex overflow-hidden">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className={`flex-1 h-full ${i % 2 === 0 ? 'bg-rose-500' : 'bg-white'}`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Status label */}
      <span
        className={`text-xs font-bold tracking-wide ${
          state === 'OPEN' ? 'text-emerald-600'
          : state === 'OPENING' ? 'text-blue-600 animate-pulse'
          : state === 'CLOSING' ? 'text-amber-600 animate-pulse'
          : 'text-rose-600'
        }`}
      >
        {state === 'OPEN' ? '✓ BARRIER MỞ — Xe có thể qua'
          : state === 'OPENING' ? '↑ Đang mở barrier...'
          : state === 'CLOSING' ? '↓ Đang đóng barrier...'
          : '■ BARRIER ĐÓNG'}
      </span>
    </div>
  );
};

// ─── Gate Result Modal (xác nhận đã vào/ra bãi) ─────────────────────────────────

const GateResultModal: React.FC<{
  kind: GateMode;
  plate: string;
  slotCode: string;
  fee?: number;
  onClose: () => void;
}> = ({ kind, plate, slotCode, fee, onClose }) => {
  const isEntry = kind === 'ENTRY';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl max-w-xs w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className={`px-5 py-6 text-center ${isEntry ? 'bg-emerald-50' : 'bg-blue-50'}`}>
          <div className={`mx-auto w-14 h-14 rounded-full flex items-center justify-center ${isEntry ? 'bg-emerald-100' : 'bg-blue-100'}`}>
            <CheckCircle2 className={`w-8 h-8 ${isEntry ? 'text-emerald-600' : 'text-blue-600'}`} />
          </div>
          <h3 className={`mt-3 text-lg font-extrabold ${isEntry ? 'text-emerald-900' : 'text-blue-900'}`}>
            {isEntry ? 'XE ĐÃ VÀO BÃI' : 'XE ĐÃ RA BÃI'}
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            {isEntry
              ? 'Barrier cổng VÀO đã mở — Chúc bạn gửi xe thuận lợi'
              : 'Barrier cổng RA đã mở — Cảm ơn bạn đã sử dụng dịch vụ'}
          </p>
        </div>

        <div className="p-5 space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-500">Biển số</span>
            <span className="font-mono font-extrabold text-slate-900">{plate}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Ô đỗ</span>
            <span className="font-mono font-extrabold text-slate-900">{slotCode}</span>
          </div>
          {!isEntry && fee !== undefined && (
            <div className="flex justify-between">
              <span className="text-slate-500">Phí đã thu</span>
              <span className="font-extrabold text-emerald-700">{formatVND(fee)}</span>
            </div>
          )}
          <button
            onClick={onClose}
            className={`w-full mt-2 py-2.5 text-white text-sm font-bold rounded-xl transition cursor-pointer ${
              isEntry ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── Main Component ────────────────────────────────────────────────────────────

export const StaffGateConsole: React.FC<StaffGateConsoleProps> = ({
  slots,
  reservations,
  sessions,
  vehicles,
  pricingRules,
  promotions,
  monthlyPasses,
  onCheckIn,
  onCheckOut,
}) => {
  const [gateMode, setGateMode] = useState<GateMode>('ENTRY');
  const [inputCode, setInputCode] = useState('');
  const [walkinPlate, setWalkinPlate] = useState('');
  const [verifyResult, setVerifyResult] = useState<VerifyResult>({ status: 'idle' });
  const [barrierState, setBarrierState] = useState<BarrierState>('CLOSED');
  const [lastAction, setLastAction] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [gateResult, setGateResult] = useState<{ kind: GateMode; plate: string; slotCode: string; fee?: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Cờ: khi quét QR tự đổi chế độ VÀO/RA → không xóa mã vừa điền
  const skipModeResetRef = useRef(false);
  // Cờ: khi quét QR → tự động xác nhận vào/ra & mở barrier (không cần bấm thêm)
  const autoConfirmRef = useRef(false);

  // Auto-focus input on mount and mode change
  useEffect(() => {
    inputRef.current?.focus();
    if (skipModeResetRef.current) {
      skipModeResetRef.current = false;
      return;
    }
    setVerifyResult({ status: 'idle' });
    setInputCode('');
    setWalkinPlate('');
    setLastAction(null);
  }, [gateMode]);

  // ── ENTRY: Lookup by RSV code or plate number ────────────────────────────
  const handleVerifyEntry = (overrideCode?: string) => {
    const code = (overrideCode ?? inputCode).trim().toUpperCase();
    if (!code) return;
    // Đọc cờ auto-confirm ngay đầu lượt tra cứu để không lẫn với lần nhập tay sau
    const autoConfirm = autoConfirmRef.current;
    autoConfirmRef.current = false;

    setVerifyResult({ status: 'loading' });

    setTimeout(() => {
      const normalizedInput = code.replace(/[^A-Z0-9]/g, '');

      // 1. Tra cứu lượt đặt chỗ ĐÃ GIỮ CHỖ (CONFIRMED) theo MÃ QR vào cổng / MÃ đặt chỗ / BIỂN SỐ
      const reservation = reservations.find(
        r =>
          r.status === 'CONFIRMED' &&
          (r.entry_code?.toUpperCase() === code ||
            r.reservation_code.toUpperCase() === code ||
            (!!normalizedInput &&
              (r.plate_number || '').replace(/[^A-Z0-9]/gi, '').toUpperCase() === normalizedInput))
      );

      if (reservation) {
        // Check check-in deadline
        if (reservation.check_in_deadline) {
          const deadline = new Date(reservation.check_in_deadline).getTime();
          if (Date.now() > deadline) {
            setVerifyResult({
              status: 'error',
              message: `Đặt chỗ ${reservation.reservation_code} đã quá hạn check-in lúc ${new Date(reservation.check_in_deadline).toLocaleTimeString('vi-VN')}. Vui lòng hủy và đặt lại.`,
            });
            return;
          }
        }

        const slot = slots.find(s => s.id === reservation.slot_id);
        if (!slot) {
          setVerifyResult({ status: 'error', message: 'Ô đỗ trong đặt chỗ không tồn tại trong hệ thống.' });
          return;
        }

        if (slot.status === 'OCCUPIED') {
          setVerifyResult({ status: 'error', message: `Ô đỗ ${slot.code} hiện đang bị chiếm. Có thể có lỗi hệ thống — hãy liên hệ Admin.` });
          return;
        }

        setVerifyResult({ status: 'valid_reservation', reservation, slot });
        // Quét QR → tự xác nhận vào bãi & mở barrier
        if (autoConfirm) handleConfirmCheckIn(reservation, slot);
        return;
      }

      // 2. Dự phòng: tra theo biển số trong danh mục phương tiện (ô đang giữ chỗ cho lượt đặt trước)
      const vehicle = vehicles.find(
        v => v.plate_normalized === normalizedInput || v.plate_number.replace(/[^A-Z0-9]/gi, '').toUpperCase() === normalizedInput
      );

      if (vehicle) {
        const activeRes = reservations.find(
          r => r.vehicle_id === vehicle.id && r.status === 'CONFIRMED'
        );
        if (activeRes) {
          const slot = slots.find(s => s.id === activeRes.slot_id);
          if (slot) {
            setVerifyResult({ status: 'valid_reservation', reservation: activeRes, slot });
            if (autoConfirm) handleConfirmCheckIn(activeRes, slot);
            return;
          }
        }
      }

      // 3. Walk-in: find any available slot
      const availableSlot = slots.find(s => s.status === 'AVAILABLE');
      if (!availableSlot) {
        setVerifyResult({ status: 'error', message: 'Bãi đỗ xe hiện đang đầy — tất cả ô đỗ đều đã có xe hoặc đang bảo trì.' });
        return;
      }

      setVerifyResult({
        status: 'error',
        message: `Mã "${code}" không khớp với đặt chỗ nào có hiệu lực. Nhập biển số xe bên dưới để check-in vãng lai.`,
      });
    }, 400); // Simulate async lookup
  };

  // ── EXIT: Lookup active session by plate or session code ─────────────────
  const handleVerifyExit = (overrideCode?: string) => {
    const code = (overrideCode ?? inputCode).trim().toUpperCase();
    if (!code) return;
    const autoConfirm = autoConfirmRef.current;
    autoConfirmRef.current = false;

    setVerifyResult({ status: 'loading' });

    setTimeout(() => {
      // Find by session code
      let session = sessions.find(
        s => s.session_code.toUpperCase() === code && s.status === 'OPEN'
      );

      // Find by plate number
      if (!session) {
        const normalized = code.replace(/[^A-Z0-9]/g, '');
        session = sessions.find(
          s => s.status === 'OPEN' &&
               (s.plate_number || '').replace(/[^A-Z0-9]/gi, '').toUpperCase() === normalized
        );
      }

      if (!session) {
        setVerifyResult({
          status: 'error',
          message: `Không tìm thấy phiên gửi xe đang hoạt động cho "${code}". Kiểm tra lại mã SES- hoặc biển số xe.`,
        });
        return;
      }

      const charge = calcSessionCharge(
        session.entry_at,
        session.vehicle_type,
        pricingRules,
        promotions
      );
      // Xe có vé tháng còn hiệu lực → miễn phí ra cổng (khớp với hóa đơn thực tế)
      const monthlyPass =
        getActiveMonthlyPass(session.vehicle_id, monthlyPasses) ||
        getActivePassByPlate(session.plate_number, monthlyPasses);
      const fee = monthlyPass ? 0 : charge.total;
      setVerifyResult({
        status: 'valid_exit',
        session,
        fee,
        subtotal: charge.subtotal,
        discount: monthlyPass ? charge.subtotal : charge.discount,
        promotionName: monthlyPass ? `Vé tháng ${monthlyPass.pass_code}` : charge.promotion?.name,
      });
      // Quét QR → tự xác nhận ra bãi & mở barrier
      if (autoConfirm) handleConfirmCheckOut(session, fee);
    }, 400);
  };

  // ── Trigger barrier animation ─────────────────────────────────────────────
  const triggerBarrier = () => {
    setBarrierState('OPENING');
    setTimeout(() => setBarrierState('OPEN'), 700);
    setTimeout(() => setBarrierState('CLOSING'), 4000);
    setTimeout(() => setBarrierState('CLOSED'), 4700);
  };

  // ── CONFIRM CHECK-IN ──────────────────────────────────────────────────────
  const handleConfirmCheckIn = (reservation?: Reservation, slot?: ParkingSlot) => {
    if (!slot) return;

    const plate = reservation?.plate_number || walkinPlate.trim().toUpperCase() || 'WALK-IN';

    onCheckIn({
      reservation,
      slot,
      plateNumber: plate,
      isWalkin: !reservation,
    });

    triggerBarrier();
    setLastAction(`✓ Check-in thành công — Xe ${plate} → Ô ${slot.code} | Barrier đã mở`);
    setGateResult({ kind: 'ENTRY', plate, slotCode: slot.code });
    setVerifyResult({ status: 'idle' });
    setInputCode('');
    setWalkinPlate('');
    inputRef.current?.focus();
  };

  // ── CONFIRM CHECK-OUT ─────────────────────────────────────────────────────
  const handleConfirmCheckOut = (session: ParkingSession, fee: number) => {
    onCheckOut({ session, fee });

    triggerBarrier();
    setLastAction(`✓ Check-out — Xe ${session.plate_number} | Phí: ${formatVND(fee)} | Ô ${session.slot_code} giải phóng`);
    setGateResult({ kind: 'EXIT', plate: session.plate_number || '', slotCode: session.slot_code || '', fee });
    setVerifyResult({ status: 'idle' });
    setInputCode('');
    inputRef.current?.focus();
  };

  // ── Walk-in quick check-in ────────────────────────────────────────────────
  const handleWalkinCheckIn = () => {
    const plate = walkinPlate.trim().toUpperCase();
    if (!plate) return;

    const availableSlot = slots.find(s => s.status === 'AVAILABLE');
    if (!availableSlot) {
      setVerifyResult({ status: 'error', message: 'Bãi đầy — không còn ô đỗ trống để phân bổ cho xe vãng lai.' });
      return;
    }

    handleConfirmCheckIn(undefined, availableSlot);
  };

  // ── QR SCANNED: tự điền mã → tự tra cứu → tự mở barrier ────────────────────
  // Mã QR vào cổng: REN-/RSV-...  |  Mã QR ra cổng: SES-...
  const handleScannedCode = (rawCode: string) => {
    const code = rawCode.trim().toUpperCase();
    if (!code) return;

    setScannerOpen(false);

    const isExit = code.startsWith('SES-');
    const targetMode: GateMode = isExit ? 'EXIT' : 'ENTRY';
    // Nếu đang ở chế độ khác → giữ nguyên mã vừa điền (không bị effect xóa)
    if (targetMode !== gateMode) skipModeResetRef.current = true;
    setGateMode(targetMode);
    setInputCode(code);

    // Bật cờ auto-confirm để tra cứu xong tự xác nhận + mở barrier
    autoConfirmRef.current = true;
    if (isExit) handleVerifyExit(code);
    else handleVerifyEntry(code);
  };

  // ── Active stats ──────────────────────────────────────────────────────────
  const openSessions = sessions.filter(s => s.status === 'OPEN').length;
  const availableSlots = slots.filter(s => s.status === 'AVAILABLE').length;
  const confirmedReservations = reservations.filter(r => r.status === 'CONFIRMED').length;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* ── Page Header ───────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center space-x-2">
            <Shield className="w-6 h-6 text-blue-600" />
            <span>Staff Gate Console</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Trạm cổng vào/ra — Quét QR vào cổng (đã giữ chỗ), check-in xe vãng lai, thu phí &amp; mở barrier
          </p>
        </div>

        {/* Live counters */}
        <div className="flex items-center space-x-3 text-xs">
          <div className="px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-xl text-center">
            <div className="font-extrabold text-emerald-800 text-base font-mono">{availableSlots}</div>
            <div className="text-emerald-600 font-semibold">Ô trống</div>
          </div>
          <div className="px-3 py-2 bg-rose-50 border border-rose-200 rounded-xl text-center">
            <div className="font-extrabold text-rose-800 text-base font-mono">{openSessions}</div>
            <div className="text-rose-600 font-semibold">Xe trong bãi</div>
          </div>
          <div className="px-3 py-2 bg-amber-50 border border-amber-200 rounded-xl text-center">
            <div className="font-extrabold text-amber-800 text-base font-mono">{confirmedReservations}</div>
            <div className="text-amber-600 font-semibold">Đặt chờ</div>
          </div>
        </div>
      </div>

      {/* ── Last action feedback ───────────────────────────────────────────── */}
      {lastAction && (
        <div className="flex items-center justify-between p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-sm font-semibold text-emerald-800">
          <span>{lastAction}</span>
          <button onClick={() => setLastAction(null)} className="text-emerald-500 hover:text-emerald-700 cursor-pointer ml-4">
            <XCircle className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ── LEFT: Mode Switcher + Input + Result ──────────────────────────── */}
        <div className="space-y-4">
          {/* Gate Mode Toggle */}
          <div className="flex p-1 bg-slate-100 border border-slate-200 rounded-xl">
            <button
              onClick={() => setGateMode('ENTRY')}
              className={`flex-1 flex items-center justify-center space-x-2 py-3 rounded-lg text-sm font-bold transition cursor-pointer ${
                gateMode === 'ENTRY'
                  ? 'bg-white text-blue-700 shadow-sm border border-blue-200'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <LogIn className="w-4 h-4" />
              <span>Cổng VÀO (Check-in)</span>
            </button>
            <button
              onClick={() => setGateMode('EXIT')}
              className={`flex-1 flex items-center justify-center space-x-2 py-3 rounded-lg text-sm font-bold transition cursor-pointer ${
                gateMode === 'EXIT'
                  ? 'bg-white text-rose-700 shadow-sm border border-rose-200'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <LogOut className="w-4 h-4" />
              <span>Cổng RA (Check-out)</span>
            </button>
          </div>

          {/* QR / Code Input */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex items-center space-x-2">
              <QrCode className={`w-5 h-5 ${gateMode === 'ENTRY' ? 'text-blue-600' : 'text-rose-600'}`} />
              <h2 className="font-bold text-slate-900 text-sm">
                {gateMode === 'ENTRY' ? 'Quét / Nhập mã QR đặt chỗ hoặc biển số' : 'Quét / Nhập biển số hoặc mã phiên SES-'}
              </h2>
            </div>

            <div className="space-y-3">
              <div className="flex space-x-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    ref={inputRef}
                    type="text"
                    value={inputCode}
                    onChange={e => {
                      setInputCode(e.target.value);
                      if (verifyResult.status !== 'idle') setVerifyResult({ status: 'idle' });
                    }}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        gateMode === 'ENTRY' ? handleVerifyEntry() : handleVerifyExit();
                      }
                    }}
                    placeholder={
                      gateMode === 'ENTRY'
                        ? 'REN-20261109-1234 hoặc RSV-... hoặc 30A-888.88...'
                        : 'SES-20250108-0001 hoặc 30A-888.88...'
                    }
                    className={`w-full pl-9 pr-3 py-3 text-sm border rounded-xl focus:outline-none focus:ring-2 font-mono font-semibold ${
                      gateMode === 'ENTRY'
                        ? 'border-slate-300 focus:ring-blue-500'
                        : 'border-slate-300 focus:ring-rose-500'
                    }`}
                    autoComplete="off"
                  />
                </div>
                <button
                  onClick={() => (gateMode === 'ENTRY' ? handleVerifyEntry() : handleVerifyExit())}
                  disabled={!inputCode.trim() || verifyResult.status === 'loading'}
                  className={`px-4 py-3 text-white font-bold text-sm rounded-xl shadow-sm disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer ${
                    gateMode === 'ENTRY'
                      ? 'bg-blue-600 hover:bg-blue-700'
                      : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {verifyResult.status === 'loading' ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Search className="w-4 h-4" />
                  )}
                </button>
              </div>

              <p className="text-[11px] text-slate-400">
                Nhấn <kbd className="px-1 py-0.5 bg-slate-100 border border-slate-300 rounded text-slate-600 font-mono text-[10px]">Enter</kbd> để tra cứu nhanh
              </p>

              {/* Quét QR bằng camera — tự điền mã + tự mở barrier */}
              <button
                onClick={() => setScannerOpen(true)}
                className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm rounded-xl shadow-sm flex items-center justify-center space-x-2 transition cursor-pointer"
              >
                <ScanLine className="w-4 h-4" />
                <span>Quét QR bằng camera (tự mở barrier)</span>
              </button>
            </div>

            {/* ── Verify Result ────────────────────────────────────────────── */}

            {/* Loading */}
            {verifyResult.status === 'loading' && (
              <div className="flex items-center space-x-2 p-3 bg-slate-50 border border-slate-200 rounded-xl animate-pulse">
                <RefreshCw className="w-4 h-4 text-slate-400 animate-spin" />
                <span className="text-sm text-slate-500">Đang tra cứu hệ thống...</span>
              </div>
            )}

            {/* Error */}
            {verifyResult.status === 'error' && (
              <div className="p-4 bg-rose-50 border border-rose-300 rounded-xl space-y-2">
                <div className="flex items-start space-x-2">
                  <XCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm font-semibold text-rose-800">{verifyResult.message}</p>
                </div>

                {/* Walk-in fallback for ENTRY mode */}
                {gateMode === 'ENTRY' && (
                  <div className="pt-2 border-t border-rose-200 space-y-2">
                    <p className="text-xs font-semibold text-rose-700">Check-in xe vãng lai (walk-in):</p>
                    <div className="flex space-x-2">
                      <input
                        type="text"
                        value={walkinPlate}
                        onChange={e => setWalkinPlate(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') handleWalkinCheckIn(); }}
                        placeholder="Nhập biển số xe (vd: 30H-991.23)"
                        className="flex-1 px-3 py-2.5 text-xs border border-rose-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                      />
                      <button
                        onClick={handleWalkinCheckIn}
                        disabled={!walkinPlate.trim()}
                        className="px-3 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-bold rounded-lg cursor-pointer transition"
                      >
                        Vãng lai →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ✓ Valid RESERVATION (Entry) */}
            {verifyResult.status === 'valid_reservation' && (
              <div className="p-4 bg-emerald-50 border-2 border-emerald-400 rounded-xl space-y-4">
                <div className="flex items-start space-x-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-extrabold text-emerald-900">ĐẶT CHỖ HỢP LỆ — Xác nhận cho xe vào!</p>
                    <p className="text-xs text-emerald-700 mt-0.5">
                      Mã: <span className="font-mono font-bold">{verifyResult.reservation.reservation_code}</span>
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2 bg-white rounded-lg border border-emerald-200 space-y-0.5">
                    <div className="text-slate-500">Biển số xe</div>
                    <div className="font-mono font-extrabold text-slate-900">
                      {verifyResult.reservation.plate_number}
                    </div>
                  </div>
                  <div className="p-2 bg-white rounded-lg border border-emerald-200 space-y-0.5">
                    <div className="text-slate-500">Ô đỗ chỉ định</div>
                    <div className="font-mono font-extrabold text-blue-700 flex items-center space-x-1">
                      <MapPin className="w-3 h-3" />
                      <span>{verifyResult.slot.code}</span>
                    </div>
                  </div>
                  <div className="p-2 bg-white rounded-lg border border-emerald-200 space-y-0.5">
                    <div className="text-slate-500">Khu vực</div>
                    <div className="font-semibold text-slate-700">{verifyResult.slot.floor_name}</div>
                  </div>
                  <div className="p-2 bg-white rounded-lg border border-emerald-200 space-y-0.5">
                    <div className="text-slate-500">Hạn check-in</div>
                    <div className="font-bold text-amber-700">
                      {verifyResult.reservation.check_in_deadline
                        ? new Date(verifyResult.reservation.check_in_deadline).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
                        : '—'}
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => handleConfirmCheckIn(verifyResult.reservation, verifyResult.slot)}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm rounded-xl shadow flex items-center justify-center space-x-2 transition cursor-pointer"
                >
                  <Zap className="w-4 h-4" />
                  <span>XÁC NHẬN VÀO BÃI &amp; MỞ BARRIER</span>
                </button>
              </div>
            )}

            {/* ✓ Valid EXIT */}
            {verifyResult.status === 'valid_exit' && (
              <div className="p-4 bg-blue-50 border-2 border-blue-400 rounded-xl space-y-4">
                <div className="flex items-start space-x-2">
                  <CheckCircle2 className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-extrabold text-blue-900">XE ĐÃ XÁC NHẬN — Sẵn sàng ra bãi!</p>
                    <p className="text-xs text-blue-700 mt-0.5">
                      Phiên: <span className="font-mono font-bold">{verifyResult.session.session_code}</span>
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2 bg-white rounded-lg border border-blue-200 space-y-0.5">
                    <div className="text-slate-500">Biển số xe</div>
                    <div className="font-mono font-extrabold text-slate-900">
                      {verifyResult.session.plate_number}
                    </div>
                  </div>
                  <div className="p-2 bg-white rounded-lg border border-blue-200 space-y-0.5">
                    <div className="text-slate-500">Ô đỗ</div>
                    <div className="font-mono font-extrabold text-blue-700">
                      {verifyResult.session.slot_code}
                    </div>
                  </div>
                  <div className="p-2 bg-white rounded-lg border border-blue-200 space-y-0.5">
                    <div className="text-slate-500">Thời gian đỗ</div>
                    <div className="font-semibold text-slate-700">
                      {formatDuration(verifyResult.session.entry_at)}
                    </div>
                  </div>
                  <div className="p-2 bg-white rounded-lg border border-blue-200 space-y-0.5">
                    <div className="text-slate-500">Phí phải trả</div>
                    <div className="font-extrabold text-emerald-700 text-base">
                      {formatVND(verifyResult.fee)}
                    </div>
                    {verifyResult.discount > 0 && (
                      <div className="text-[10px] text-emerald-600 font-semibold">
                        Giá gốc {formatVND(verifyResult.subtotal)} — giảm {formatVND(verifyResult.discount)}
                        {verifyResult.promotionName ? ` (${verifyResult.promotionName})` : ''}
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
                  <strong>Lưu ý:</strong> Thu phí trước khi nhấn xác nhận. Hệ thống sẽ tự động tạo hóa đơn,
                  đổi trạng thái phiên &amp; giải phóng ô đỗ.
                </div>

                <button
                  onClick={() => handleConfirmCheckOut(verifyResult.session, verifyResult.fee)}
                  className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-sm rounded-xl shadow flex items-center justify-center space-x-2 transition cursor-pointer"
                >
                  <Zap className="w-4 h-4" />
                  <span>XÁC NHẬN RA BÃI &amp; MỞ BARRIER ({formatVND(verifyResult.fee)})</span>
                </button>
              </div>
            )}

            {/* Walk-in direct entry input (always visible in ENTRY mode when idle) */}
            {gateMode === 'ENTRY' && verifyResult.status === 'idle' && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <p className="text-xs font-semibold text-slate-600 flex items-center space-x-1.5">
                  <Car className="w-3.5 h-3.5 text-slate-400" />
                  <span>Hoặc check-in xe vãng lai trực tiếp:</span>
                </p>
                <div className="flex space-x-2">
                  <input
                    type="text"
                    value={walkinPlate}
                    onChange={e => setWalkinPlate(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') handleWalkinCheckIn(); }}
                    placeholder="Biển số xe vãng lai (vd: 30H-991.23)"
                    className="flex-1 px-3 py-2.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                  <button
                    onClick={handleWalkinCheckIn}
                    disabled={!walkinPlate.trim()}
                    className="px-3 py-2.5 bg-slate-800 hover:bg-slate-900 disabled:opacity-40 text-white text-xs font-bold rounded-lg cursor-pointer transition whitespace-nowrap"
                  >
                    Vào bãi
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ── RIGHT: Barrier + Waiting Reservations ──────────────────────── */}
        <div className="space-y-4">
          {/* Barrier visualization */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <h2 className="font-bold text-slate-900 text-sm mb-5 flex items-center space-x-2">
              <Zap className="w-4 h-4 text-amber-500" />
              <span>Trạng thái Barrier — Mô phỏng</span>
            </h2>

            <div className="flex flex-col items-center space-y-6 py-4">
              {/* Road visual */}
              <div className="relative w-56">
                {/* Road */}
                <div className="h-14 bg-slate-700 rounded-sm relative overflow-hidden flex items-center justify-center">
                  {/* Road markings */}
                  <div className="absolute inset-0 flex items-center">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <div key={i} className="flex-1 h-1 bg-white/40 mx-1 rounded" />
                    ))}
                  </div>
                  <div className="relative z-10 text-white text-[10px] font-bold tracking-widest opacity-60">
                    {gateMode === 'ENTRY' ? '→ VÀO BÃI →' : '← RA NGOÀI ←'}
                  </div>
                </div>

                {/* Barrier mounted above road */}
                <div className="absolute -top-10 left-2">
                  <BarrierDisplay state={barrierState} />
                </div>
              </div>

              {/* Status */}
              <div className={`text-sm font-bold px-4 py-2 rounded-full ${
                barrierState === 'OPEN' ? 'bg-emerald-100 text-emerald-800'
                : barrierState !== 'CLOSED' ? 'bg-blue-100 text-blue-800 animate-pulse'
                : 'bg-slate-100 text-slate-700'
              }`}>
                {barrierState === 'OPEN' ? '🟢 Barrier mở — Xe đang qua'
                  : barrierState === 'OPENING' ? '🔵 Đang mở...'
                  : barrierState === 'CLOSING' ? '🟡 Đang đóng...'
                  : '🔴 Barrier đóng — Chờ xác nhận'}
              </div>

              {/* Manual override */}
              <button
                onClick={triggerBarrier}
                className="text-xs text-slate-500 hover:text-slate-700 underline cursor-pointer"
              >
                Mở thủ công (bypass khẩn cấp)
              </button>
            </div>
          </div>

          {/* Upcoming reservations queue */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-slate-900 text-sm flex items-center space-x-2">
                <Ticket className="w-4 h-4 text-amber-500" />
                <span>Hàng chờ Đặt chỗ ({confirmedReservations})</span>
              </h2>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto">
              {reservations.filter(r => r.status === 'CONFIRMED').length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400">
                  <Ticket className="w-8 h-8 mx-auto text-slate-200 mb-2" />
                  Không có lượt đặt chỗ nào đang chờ check-in
                </div>
              ) : (
                reservations
                  .filter(r => r.status === 'CONFIRMED')
                  .slice(0, 8)
                  .map(res => {
                    const isDeadlineSoon = res.check_in_deadline &&
                      (new Date(res.check_in_deadline).getTime() - Date.now()) < 10 * 60 * 1000;
                    return (
                      <div
                        key={res.id}
                        className={`flex items-center justify-between p-3 rounded-xl border text-xs cursor-pointer hover:shadow-sm transition ${
                          isDeadlineSoon
                            ? 'border-amber-300 bg-amber-50/40'
                            : 'border-slate-100 bg-slate-50/50 hover:border-slate-200'
                        }`}
                        onClick={() => {
                          setInputCode(res.reservation_code);
                          setGateMode('ENTRY');
                        }}
                      >
                        <div className="space-y-0.5">
                          <div className="font-mono font-bold text-slate-900">{res.reservation_code}</div>
                          <div className="text-slate-500 flex items-center space-x-1">
                            <Car className="w-3 h-3" />
                            <span>{res.plate_number}</span>
                            <span>•</span>
                            <MapPin className="w-3 h-3" />
                            <span>Ô {res.slot_code}</span>
                          </div>
                        </div>
                        <div className="text-right space-y-0.5">
                          {isDeadlineSoon && (
                            <span className="block text-[10px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded">
                              Sắp hết hạn
                            </span>
                          )}
                          {res.check_in_deadline && (
                            <div className="text-[10px] text-slate-400 flex items-center space-x-0.5">
                              <Clock className="w-2.5 h-2.5" />
                              <span>Hạn: {new Date(res.check_in_deadline).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>
                          )}
                          <ArrowRight className="w-3.5 h-3.5 text-slate-300 ml-auto" />
                        </div>
                      </div>
                    );
                  })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modals: quét QR + xác nhận đã vào/ra bãi */}
      {scannerOpen && (
        <QRScannerModal
          title="Quét QR vào/ra cổng"
          hint={<span>Hướng mã QR <strong>Vào cổng</strong> hoặc <strong>Ra cổng</strong> vào giữa khung. Hệ thống tự nhận diện, tự điền mã và mở barrier.</span>}
          manualPlaceholder="Nhập mã thủ công (RSV-/REN-/SES-)"
          onDetected={handleScannedCode}
          onClose={() => setScannerOpen(false)}
        />
      )}
      {gateResult && (
        <GateResultModal
          kind={gateResult.kind}
          plate={gateResult.plate}
          slotCode={gateResult.slotCode}
          fee={gateResult.fee}
          onClose={() => setGateResult(null)}
        />
      )}
    </div>
  );
};
