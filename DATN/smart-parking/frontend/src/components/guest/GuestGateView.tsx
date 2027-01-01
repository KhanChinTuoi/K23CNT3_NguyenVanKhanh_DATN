import React, { useEffect, useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Car, ScanLine, CheckCircle2, AlertTriangle, DoorOpen,
  Clock, MapPin, QrCode, LogOut, Banknote, Smartphone, Ticket,
} from 'lucide-react';

import { ParkingSlot, ParkingSession, Invoice, PricingRule, Promotion, VehicleType } from '../../types';
import {
  initialSlots,
  initialSessions,
  initialInvoices,
  initialPricingRules,
  initialPromotions,
} from '../../mock/adminMockData';
import { STORAGE_KEYS, readOrSeed, writeStore } from '../../mock/storage';
import {
  buildDynamicToken,
  secondsLeftInWindow,
  isTokenUsed,
  markTokenUsed,
  DYNAMIC_QR_INTERVAL_MS,
} from '../../utils/dynamicQR';
import { calcSessionCharge } from '../../utils/pricing';

// ─── Khách vãng lai: gửi xe KHÔNG cần tài khoản ──────────────────────────────
// Luồng: quét QR tĩnh tại cổng vào → mở trang này → nhập biển số + loại xe
//        → barrier vào tự mở, nhận QR động → dùng QR động để RA cổng
//        → máy cổng quét QR (dùng-một-lần) → thanh toán → barrier ra tự mở.

const GUEST_SESSION_KEY = 'sp_guest_active_session';

const VEHICLE_TYPES: { value: VehicleType; label: string }[] = [
  { value: 'MOTORBIKE', label: 'Xe máy' },
  { value: 'CAR_4_SEAT', label: 'Ô tô 4 chỗ' },
  { value: 'CAR_7_SEAT', label: 'Ô tô 7 chỗ' },
];

const PAYMENT_OPTIONS: { value: 'CASH' | 'MOCK_QR' | 'MOCK_VNPAY'; label: string; Icon: typeof Banknote }[] = [
  { value: 'CASH', label: 'Tiền mặt', Icon: Banknote },
  { value: 'MOCK_QR', label: 'QR MoMo', Icon: QrCode },
  { value: 'MOCK_VNPAY', label: 'VNPay', Icon: Smartphone },
];

const formatVND = (amount: number): string =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);

const formatTime = (iso?: string): string =>
  iso ? new Date(iso).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '—';

const genSessionCode = (): string =>
  'SES-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + Math.floor(1000 + Math.random() * 9000);

const genInvoiceCode = (): string =>
  'INV-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + Math.floor(1000 + Math.random() * 9000);

type Phase = 'FORM' | 'PARKED' | 'PAYMENT' | 'DONE';

interface GuestGateViewProps {
  onExit: () => void;
}

export const GuestGateView: React.FC<GuestGateViewProps> = ({ onExit }) => {
  const [slots, setSlots] = useState<ParkingSlot[]>(() => readOrSeed<ParkingSlot[]>(STORAGE_KEYS.SLOTS, initialSlots));
  const [sessions, setSessions] = useState<ParkingSession[]>(() =>
    readOrSeed<ParkingSession[]>(STORAGE_KEYS.SESSIONS, initialSessions)
  );
  const [invoices, setInvoices] = useState<Invoice[]>(() =>
    readOrSeed<Invoice[]>(STORAGE_KEYS.INVOICES, initialInvoices)
  );
  const [rules] = useState<PricingRule[]>(() =>
    readOrSeed<PricingRule[]>(STORAGE_KEYS.PRICING, initialPricingRules)
  );
  const [promotions] = useState<Promotion[]>(() =>
    readOrSeed<Promotion[]>(STORAGE_KEYS.PROMOTIONS, initialPromotions)
  );

  const [plate, setPlate] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('MOTORBIKE');
  const [formError, setFormError] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  const [session, setSession] = useState<ParkingSession | null>(null);
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [phase, setPhase] = useState<Phase>('FORM');
  const [now, setNow] = useState(() => Date.now());

  // Khôi phục phiên guest đang gửi (nếu người dùng tải lại trang)
  useEffect(() => {
    const code = localStorage.getItem(GUEST_SESSION_KEY);
    if (!code) return;
    const active = sessions.find((s) => s.session_code === code && s.is_guest && s.status === 'OPEN');
    if (active) {
      setSession(active);
      setPhase('PARKED');
    } else {
      localStorage.removeItem(GUEST_SESSION_KEY);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Đồng hồ đếm ngược làm mới QR động — chỉ chạy khi đang gửi xe
  useEffect(() => {
    if (phase !== 'PARKED') return;
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [phase]);

  const token = session ? buildDynamicToken('OUT', session.session_code, now) : '';
  const secondsLeft = secondsLeftInWindow(now);
  const progressPct = (secondsLeft / (DYNAMIC_QR_INTERVAL_MS / 1000)) * 100;
  const tokenUsed = session ? isTokenUsed(token) : false;
  // Giữ lớp phủ "đã được quét" cho tới khi thanh toán xong (kể cả khi QR đã sang cửa sổ mới)
  const qrUsed = tokenUsed || !!invoice;

  const liveCharge = useMemo(
    () => (session ? calcSessionCharge(session.entry_at, session.vehicle_type, rules, promotions) : null),
    // now thay đổi mỗi giây → cập nhật phí tạm tính
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [session, rules, promotions, now]
  );

  // ── VÀO: tạo phiên guest + chiếm ô + mở barrier vào ─────────────────────────
  const handleEnter = () => {
    const p = plate.trim().toUpperCase();
    if (p.length < 5) {
      setFormError('Biển số không hợp lệ (tối thiểu 5 ký tự).');
      return;
    }
    const slot =
      slots.find((s) => s.status === 'AVAILABLE' && s.vehicle_type === vehicleType) ||
      slots.find((s) => s.status === 'AVAILABLE');
    if (!slot) {
      setFormError('Bãi đã hết ô trống phù hợp. Vui lòng liên hệ nhân viên hỗ trợ.');
      return;
    }

    const newSession: ParkingSession = {
      id: 'ses-guest-' + Date.now(),
      session_code: genSessionCode(),
      vehicle_id: 'veh-guest',
      slot_id: slot.id,
      entry_at: new Date().toISOString(),
      status: 'OPEN',
      plate_number: p,
      slot_code: slot.code,
      vehicle_type: vehicleType,
      is_guest: true,
    };

    const updatedSessions = [newSession, ...sessions];
    const updatedSlots = slots.map((s) =>
      s.id === slot.id
        ? { ...s, status: 'OCCUPIED' as const, current_plate_number: p, current_session_code: newSession.session_code }
        : s
    );
    writeStore(STORAGE_KEYS.SESSIONS, updatedSessions);
    writeStore(STORAGE_KEYS.SLOTS, updatedSlots);
    localStorage.setItem(GUEST_SESSION_KEY, newSession.session_code);

    setSessions(updatedSessions);
    setSlots(updatedSlots);
    setSession(newSession);
    setFormError(null);
    setScanError(null);
    setPhase('PARKED');
  };

  // ── RA: máy cổng quét QR động → tạo hóa đơn (QR dùng một lần) ───────────────
  const handleGateScan = () => {
    if (!session) return;
    if (invoice) {
      setScanError('Phiên này đã có hóa đơn chờ thanh toán. Vui lòng hoàn tất thanh toán.');
      return;
    }
    const scanToken = buildDynamicToken('OUT', session.session_code);
    if (isTokenUsed(scanToken)) {
      setScanError('Mã QR này đã được quét trước đó — hệ thống không cho dùng lại. Vui lòng chờ mã làm mới.');
      return;
    }

    const { durationMin, rule, promotion, subtotal, discount, total } = calcSessionCharge(
      session.entry_at,
      session.vehicle_type,
      rules,
      promotions
    );
    const existing = invoices.find((i) => i.session_id === session.id && i.status === 'UNPAID');
    let inv = existing;
    if (!inv) {
      inv = {
        id: 'inv-guest-' + Date.now(),
        invoice_code: genInvoiceCode(),
        session_id: session.id,
        pricing_rule_id: rule?.id,
        pricing_snapshot: {
          rule: rule?.name || 'Không có bảng giá — miễn phí',
          rate: rule?.rate ?? 0,
          grace_period_minutes: rule?.grace_period_minutes ?? 0,
          duration_minutes: durationMin,
          promotion: promotion ? { name: promotion.name, discount_percent: promotion.discount_percent } : null,
        },
        duration_minutes: durationMin,
        subtotal,
        discount,
        total_amount: total,
        status: 'UNPAID',
        issued_at: new Date().toISOString(),
        plate_number: session.plate_number,
        session_code: session.session_code,
      };
      const updated = [inv, ...invoices];
      writeStore(STORAGE_KEYS.INVOICES, updated);
      setInvoices(updated);
    }

    markTokenUsed(scanToken);
    setInvoice(inv);
    setScanError(null);
  };

  // ── THANH TOÁN → đóng phiên + giải phóng ô + mở barrier ra ──────────────────
  const handlePay = (method: 'CASH' | 'MOCK_QR' | 'MOCK_VNPAY') => {
    if (!session || !invoice) return;
    const paidAt = new Date().toISOString();
    const paidInvoice: Invoice = {
      ...invoice,
      status: 'PAID',
      paid_at: paidAt,
      payment_method: method,
      transaction_ref: 'TXN-GUEST-' + Date.now().toString().slice(-8),
    };

    const updatedInvoices = invoices.map((i) => (i.id === invoice.id ? paidInvoice : i));
    const updatedSessions = sessions.map((s) =>
      s.id === session.id
        ? { ...s, status: 'CLOSED' as const, exit_at: paidAt, duration_minutes: invoice.duration_minutes }
        : s
    );
    const updatedSlots = slots.map((s) =>
      s.id === session.slot_id
        ? { ...s, status: 'AVAILABLE' as const, current_plate_number: undefined, current_session_code: undefined }
        : s
    );

    writeStore(STORAGE_KEYS.INVOICES, updatedInvoices);
    writeStore(STORAGE_KEYS.SESSIONS, updatedSessions);
    writeStore(STORAGE_KEYS.SLOTS, updatedSlots);
    localStorage.removeItem(GUEST_SESSION_KEY);

    setInvoices(updatedInvoices);
    setSessions(updatedSessions);
    setSlots(updatedSlots);
    setInvoice(paidInvoice);
    setPhase('DONE');
  };

  const handleNewGuest = () => {
    localStorage.removeItem(GUEST_SESSION_KEY);
    setPlate('');
    setVehicleType('MOTORBIKE');
    setSession(null);
    setInvoice(null);
    setScanError(null);
    setFormError(null);
    setPhase('FORM');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <header className="bg-slate-900 text-white">
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <span className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center">
              <Car className="w-4 h-4" />
            </span>
            <div>
              <div className="text-sm font-extrabold tracking-tight leading-none">Smart Parking</div>
              <div className="text-[10px] text-slate-400 leading-none mt-0.5">Khách vãng lai — không cần tài khoản</div>
            </div>
          </div>
          <button
            onClick={onExit}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Thoát
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-lg mx-auto px-4 py-6">
        {/* ── BƯỚC 1: NHẬP THÔNG TIN XE ─────────────────────────────────────── */}
        {phase === 'FORM' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-5">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <ScanLine className="w-5 h-5" />
              </span>
              <div>
                <h1 className="text-base font-extrabold text-slate-900 tracking-tight">Gửi xe không cần tài khoản</h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Bạn đã quét mã tại cổng vào. Nhập thông tin xe để barrier mở và nhận mã QR ra cổng.
                </p>
              </div>
            </div>

            {formError && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <div>
              <label htmlFor="guest-plate" className="block text-xs font-semibold text-slate-700 mb-1">
                Biển số xe
              </label>
              <input
                id="guest-plate"
                type="text"
                autoComplete="off"
                placeholder="vd: 29A-123.45"
                value={plate}
                onChange={(e) => setPlate(e.target.value.toUpperCase())}
                className="w-full h-11 px-3 text-sm font-mono tracking-wide uppercase border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1.5">Loại xe</span>
              <div className="grid grid-cols-3 gap-2">
                {VEHICLE_TYPES.map((vt) => {
                  const active = vehicleType === vt.value;
                  return (
                    <button
                      key={vt.value}
                      type="button"
                      onClick={() => setVehicleType(vt.value)}
                      className={`h-11 rounded-lg text-xs font-bold border transition cursor-pointer ${
                        active
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {vt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              onClick={handleEnter}
              className="w-full h-12 inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-xl transition cursor-pointer"
            >
              <DoorOpen className="w-4 h-4" />
              Mở cổng vào &amp; nhận mã QR
            </button>
            <p className="text-[11px] text-slate-400 text-center">
              Hệ thống ghi nhận giờ vào và cấp mã QR động để bạn ra cổng.
            </p>
          </div>
        )}

        {/* ── BƯỚC 2: ĐANG GỬI XE — HIỂN THỊ QR ĐỘNG RA CỔNG ───────────────── */}
        {phase === 'PARKED' && session && (
          <div className="space-y-4">
            {/* Barrier vào đã mở */}
            <div className="flex items-start gap-3 bg-emerald-50 border border-emerald-200 rounded-xl p-4">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-extrabold text-emerald-800">Barrier cổng VÀO đã mở</p>
                <p className="text-xs text-emerald-700 mt-0.5">
                  Xe <span className="font-mono font-bold">{session.plate_number}</span> → Ô{' '}
                  <span className="font-mono font-bold">{session.slot_code}</span>
                </p>
              </div>
            </div>

            {/* Thông tin phiên */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 grid grid-cols-2 gap-3">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-400" />
                <div>
                  <p className="text-[10px] text-slate-500 uppercase font-semibold">Giờ vào</p>
                  <p className="text-xs font-bold text-slate-800">{formatTime(session.entry_at)}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-slate-400" />
                <div>
                  <p className="text-[10px] text-slate-500 uppercase font-semibold">Ô đỗ</p>
                  <p className="text-xs font-bold text-slate-800 font-mono">{session.slot_code}</p>
                </div>
              </div>
              <div className="col-span-2 pt-2 border-t border-slate-100 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">Phí tạm tính</span>
                  <span className={`text-sm font-extrabold ${liveCharge?.discount ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                    {formatVND(liveCharge?.subtotal ?? 0)}
                  </span>
                </div>
                {liveCharge && liveCharge.discount > 0 && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                      <Ticket className="w-3.5 h-3.5" />
                      {liveCharge.promotion?.name || 'Khuyến mãi'} (-{liveCharge.promotion?.discount_percent}%)
                    </span>
                    <span className="font-bold text-emerald-700">-{formatVND(liveCharge.discount)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">Phải trả</span>
                  <span className="text-base font-extrabold text-slate-900">{formatVND(liveCharge?.total ?? 0)}</span>
                </div>
              </div>
            </div>

            {/* QR động ra cổng */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="flex flex-col items-center gap-3">
                <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold border bg-rose-100 text-rose-800 border-rose-300">
                  QR RA CỔNG
                </span>

                <div className="relative w-44 h-44 bg-white border-4 border-rose-500 rounded-xl flex items-center justify-center overflow-hidden">
                  <QRCodeSVG value={token} size={148} level="M" marginSize={1} title={`QR ra cổng ${session.session_code}`} />
                  {qrUsed && (
                    <div className="absolute inset-0 bg-white/90 flex flex-col items-center justify-center space-y-1">
                      <span className="w-11 h-11 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                        <CheckCircle2 className="w-6 h-6" />
                      </span>
                      <span className="text-sm font-extrabold text-emerald-700">ĐÃ ĐƯỢC QUÉT</span>
                      <span className="text-[10px] text-slate-500">Chờ mã mới để quét tiếp</span>
                    </div>
                  )}
                </div>

                <div className="w-full space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1.5 font-bold text-slate-700">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      QR động — tự làm mới sau
                    </span>
                    <span className="font-mono font-semibold text-slate-500">{secondsLeft}s</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-[width] duration-1000 ease-linear"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>

                <p className="text-xs text-slate-500 text-center">
                  Khi ra, đưa mã này cho máy quét tại barrier cổng RA. Mã chỉ dùng một lần.
                </p>
              </div>

              {scanError && (
                <div className="flex items-start gap-2 p-3 rounded-lg text-xs border bg-amber-50 border-amber-200 text-amber-800">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{scanError}</span>
                </div>
              )}

              {invoice ? (
                <div className="space-y-3">
                  <div className="flex items-start gap-2 p-3 rounded-lg text-xs border bg-emerald-50 border-emerald-200 text-emerald-800">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Máy cổng đã quét mã — hóa đơn{' '}
                      <span className="font-mono font-bold">{invoice.invoice_code}</span> đã được tạo.
                    </span>
                  </div>
                  <button
                    onClick={() => setPhase('PAYMENT')}
                    className="w-full h-12 inline-flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold rounded-xl transition cursor-pointer"
                  >
                    <Ticket className="w-4 h-4" />
                    Thanh toán {formatVND(invoice.total_amount)} &amp; mở barrier
                  </button>
                </div>
              ) : (
                <button
                  onClick={handleGateScan}
                  className="w-full h-11 inline-flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  <QrCode className="w-4 h-4" />
                  Giả lập máy cổng quét mã QR này
                </button>
              )}
            </div>
          </div>
        )}

        {/* ── BƯỚC 3: THANH TOÁN ────────────────────────────────────────────── */}
        {phase === 'PAYMENT' && invoice && session && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-5">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                <Ticket className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-base font-extrabold text-slate-900 tracking-tight">Thanh toán để ra cổng</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Máy cổng đã đọc mã QR. Hoàn tất thanh toán để barrier mở.
                </p>
              </div>
            </div>

            <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Biển số</span>
                <span className="font-mono font-bold text-slate-900">{invoice.plate_number}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Mã hóa đơn</span>
                <span className="font-mono font-bold text-slate-900">{invoice.invoice_code}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Thời gian gửi</span>
                <span className="font-semibold text-slate-900">{invoice.duration_minutes} phút</span>
              </div>
              {invoice.discount > 0 && (
                <>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-500">Phí gốc</span>
                    <span className="font-semibold text-slate-500 line-through">{formatVND(invoice.subtotal)}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                      <Ticket className="w-4 h-4" />
                      Khuyến mãi theo khung giờ
                    </span>
                    <span className="font-bold text-emerald-700">-{formatVND(invoice.discount)}</span>
                  </div>
                </>
              )}
              <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                <span className="text-sm font-semibold text-slate-700">Tổng tiền</span>
                <span className="text-lg font-extrabold text-rose-600">{formatVND(invoice.total_amount)}</span>
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1.5">Phương thức thanh toán</span>
              <div className="grid grid-cols-3 gap-2">
                {PAYMENT_OPTIONS.map(({ value, label, Icon }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => handlePay(value)}
                    className="h-16 flex flex-col items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white hover:border-blue-500 hover:bg-blue-50 text-slate-700 transition cursor-pointer"
                  >
                    <Icon className="w-5 h-5 text-blue-600" />
                    <span className="text-[11px] font-bold">{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <p className="text-[11px] text-slate-400 text-center">
              Đây là thanh toán mô phỏng cho mục đích demo đồ án.
            </p>
          </div>
        )}

        {/* ── BƯỚC 4: HOÀN TẤT ─────────────────────────────────────────────── */}
        {phase === 'DONE' && session && invoice && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5 text-center">
            <div className="flex flex-col items-center gap-2">
              <span className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7" />
              </span>
              <h2 className="text-lg font-extrabold text-slate-900 tracking-tight">Đã thanh toán — Barrier RA đã mở</h2>
              <p className="text-xs text-slate-500">Cảm ơn quý khách. Hẹn gặp lại!</p>
            </div>

            <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-2 text-left">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Biển số</span>
                <span className="font-mono font-bold text-slate-900">{session.plate_number}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Thời gian gửi</span>
                <span className="font-semibold text-slate-900">{invoice.duration_minutes} phút</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Đã thu</span>
                <span className="font-extrabold text-emerald-700">{formatVND(invoice.total_amount)}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Mã giao dịch</span>
                <span className="font-mono text-xs font-semibold text-slate-700">{invoice.transaction_ref}</span>
              </div>
            </div>

            <button
              onClick={handleNewGuest}
              className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-xl transition cursor-pointer"
            >
              Gửi xe mới
            </button>
          </div>
        )}
      </main>

      <footer className="py-4 text-center text-[11px] text-slate-400">
        © {new Date().getFullYear()} Smart Parking System — Kiosk khách vãng lai
      </footer>
    </div>
  );
};
