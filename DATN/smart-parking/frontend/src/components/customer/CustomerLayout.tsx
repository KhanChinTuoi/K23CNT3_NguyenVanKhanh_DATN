import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { X, ScanLine, CheckCircle2, AlertTriangle, DoorOpen } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

import { QRScannerModal } from '../common/QRScannerModal';
import {
  buildDynamicToken,
  parseDynamicToken,
  secondsLeftInWindow,
  isTokenUsed,
  markTokenUsed,
  DYNAMIC_QR_INTERVAL_MS,
  type DynamicQrMode,
} from '../../utils/dynamicQR';
import { calcSessionCharge } from '../../utils/pricing';

import { CustomerNavbar, CustomerTab } from './CustomerNavbar';
import { CustomerHomeView } from './CustomerHomeView';
import { CustomerBookingView } from './CustomerBookingView';
import { CustomerVehiclesView } from './CustomerVehiclesView';
import { CustomerReservationsView } from './CustomerReservationsView';
import { CustomerInvoicesView } from './CustomerInvoicesView';
import { CustomerPricingView } from './CustomerPricingView';
import { CustomerProfileView } from './CustomerProfileView';
import { CustomerMonthlyPassView } from './CustomerMonthlyPassView';
import { CustomerWalletView } from './CustomerWalletView';
import {
  computePassEndDate,
  genMonthlyPassCode,
  getActiveMonthlyPass,
  getActivePassByPlate,
  getMonthlyPassPrice,
} from '../../utils/monthlyPass';
import { genWalletRef, genWalletTxnId } from '../../utils/wallet';

import {
  User, Vehicle, ParkingSlot, ParkingSession,
  Reservation, Invoice, PricingRule, Promotion, VehicleStateInfo, QRKind, AppNotification,
  SystemSettings, VehicleType, MonthlyPass, MonthlyPassPlan,
  WalletTransaction, WalletTopUpMethod, PaymentMethod,
} from '../../types';

// Dữ liệu mẫu & bộ nhớ dùng chung với Admin/Staff để đồng bộ và lưu khi login/logout
import {
  initialUsers,
  initialVehicles,
  initialSlots,
  initialSessions,
  initialReservations,
  initialInvoices,
  initialPricingRules,
  initialPromotions,
  initialMonthlyPasses,
  initialMonthlyPassPlans,
  initialSystemSettings,
  initialWalletTransactions,
} from '../../mock/adminMockData';
import { STORAGE_KEYS, readOrSeed, writeStore, upsertUserInStore } from '../../mock/storage';
import { apiClient } from '../../api/client';
import {
  enrichInvoices,
  enrichReservations,
  enrichSessions,
  normalizeBackendSlots,
} from '../../api/syncHelpers';

const DEFAULT_CUSTOMER_USER: User = initialUsers.find((u) => u.email === 'customer01@gmail.com') || initialUsers[2];

const formatVND = (amount: number): string =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);

const PAYMENT_LABEL: Record<string, string> = {
  CASH: 'tiền mặt',
  MOCK_QR: 'QR MoMo demo',
  MOCK_VNPAY: 'VNPay demo',
  WALLET: 'Ví Smart Parking',
};

const genSessionCode = (): string =>
  'SES-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + Math.floor(1000 + Math.random() * 9000);

const genInvoiceCode = (): string =>
  'INV-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + Math.floor(1000 + Math.random() * 9000);

// ─── QR Modal (3 loại: xác nhận đặt chỗ / vào cổng / ra cổng) ───────────────────

interface QRModalState {
  isOpen: boolean;
  code: string;
  title: string;
  subtitle: string;
  kind: QRKind;
}

const QR_META: Record<QRKind, {
  badge: string;
  badgeClass: string;
  boxClass: string;
  codeClass: string;
  buttonClass: string;
  steps: string[];
}> = {
  ENTRY: {
    badge: 'QR VÀO CỔNG',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-300',
    boxClass: 'border-sky-500',
    codeClass: 'text-sky-800',
    buttonClass: 'bg-sky-600 hover:bg-sky-700',
    steps: [
      'Đặt chỗ của bạn đã tự động có hiệu lực khi đặt thành công.',
      'Hướng mã về máy quét tại barrier cổng VÀO để mở cổng.',
      'Sau khi qua cổng, ô đỗ chuyển sang trạng thái ĐÃ CÓ XE.',
    ],
  },
  EXIT: {
    badge: 'QR RA CỔNG',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-300',
    boxClass: 'border-rose-500',
    codeClass: 'text-rose-800',
    buttonClass: 'bg-rose-600 hover:bg-rose-700',
    steps: [
      'Dùng khi xe đang gửi trong bãi và bạn muốn ra ngoài.',
      'Hướng mã về máy quét tại barrier cổng RA để mở cổng.',
      'Phí gửi xe được nhân viên thu khi bạn qua cổng.',
    ],
  },
};

const QRModal: React.FC<{ state: QRModalState; onClose: () => void }> = ({ state, onClose }) => {
  const [now, setNow] = useState(() => Date.now());

  // Đồng hồ đếm ngược làm mới QR động — chỉ chạy khi modal đang mở
  useEffect(() => {
    if (!state.isOpen) return;
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [state.isOpen]);

  if (!state.isOpen) return null;

  const meta = QR_META[state.kind];
  const mode: DynamicQrMode = state.kind === 'ENTRY' ? 'IN' : 'OUT';
  const token = buildDynamicToken(mode, state.code, now);
  const secondsLeft = secondsLeftInWindow(now);
  const progressPct = (secondsLeft / (DYNAMIC_QR_INTERVAL_MS / 1000)) * 100;
  // Tự kiểm tra mã hiện tại đã được quét chưa (dùng-một-lần, đọc lại mỗi giây)
  const tokenUsed = isTokenUsed(token);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl max-w-xs w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div>
            <h3 className="font-extrabold text-slate-900 text-sm">{state.title}</h3>
            <p className="text-xs text-slate-500 mt-0.5">{state.subtitle}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* QR Display */}
        <div className="flex flex-col items-center py-6 px-5 space-y-4">
          <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold border ${meta.badgeClass}`}>
            {meta.badge}
          </span>

          {/* QR động: tự đổi mỗi 30 giây để chống chụp màn hình / dùng lại */}
          <div className={`relative w-48 h-48 bg-white border-4 rounded-xl flex items-center justify-center overflow-hidden ${meta.boxClass}`}>
            <QRCodeSVG
              value={token}
              size={160}
              level="M"
              marginSize={1}
              title={`QR động cho mã ${state.code}`}
            />
            {tokenUsed && (
              <div className="absolute inset-0 bg-white/90 backdrop-blur-[1px] flex flex-col items-center justify-center space-y-1.5">
                <span className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <CheckCircle2 className="w-7 h-7" />
                </span>
                <span className="text-sm font-extrabold text-emerald-700 tracking-tight">ĐÃ ĐƯỢC QUÉT</span>
                <span className="text-[10px] text-slate-500">Chờ mã mới để quét tiếp</span>
              </div>
            )}
          </div>

          {/* Đếm ngược làm mới */}
          <div className="w-full space-y-1.5">
            {tokenUsed ? (
              <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Mã đã được quét — tự làm mới sau {secondsLeft}s
              </div>
            ) : (
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  QR động — tự làm mới sau
                </span>
                <span className="font-mono font-semibold text-slate-500">{secondsLeft}s</span>
              </div>
            )}
            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full transition-[width] duration-1000 ease-linear ${tokenUsed ? 'bg-emerald-600' : 'bg-emerald-500'}`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Code */}
          <div className="text-center space-y-1">
            <p className={`font-mono font-extrabold text-sm tracking-widest ${meta.codeClass}`}>
              {state.code}
            </p>
            <p className="text-xs text-slate-500">
              Đưa mã cho máy quét tại barrier cổng vào/ra
            </p>
          </div>

          {/* Instructions */}
          <div className="w-full bg-slate-50 rounded-xl p-3 text-xs text-slate-600 space-y-1 border border-slate-200">
            <p className="font-semibold text-slate-700">Hướng dẫn sử dụng:</p>
            {meta.steps.map((s, i) => (
              <p key={i}>• {s}</p>
            ))}
          </div>

          <button
            onClick={onClose}
            className={`w-full py-2.5 text-white text-sm font-bold rounded-xl transition cursor-pointer ${meta.buttonClass}`}
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── Modal kết quả quét QR cổng (vào bãi / thanh toán xong ra bãi / lỗi) ──────

type GateScanResult =
  | { kind: 'ENTRY'; reserved: boolean; plate: string; slotCode: string; sessionCode: string }
  | { kind: 'EXIT'; plate: string; slotCode: string; fee: number; invoiceCode: string }
  | { kind: 'ERROR'; message: string };

const DetailRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex items-center justify-between text-sm">
    <span className="text-slate-500">{label}</span>
    <span className="font-mono font-bold text-slate-900">{value || '—'}</span>
  </div>
);

const GateScanModal: React.FC<{ result: GateScanResult | null; onClose: () => void }> = ({ result, onClose }) => {
  if (!result) return null;

  const isError = result.kind === 'ERROR';
  const isExit = result.kind === 'EXIT';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex flex-col items-center text-center px-6 pt-7 pb-4 space-y-3">
          <div
            className={`w-16 h-16 rounded-full flex items-center justify-center ${
              isError ? 'bg-amber-100 text-amber-700' : isExit ? 'bg-emerald-100 text-emerald-700' : 'bg-sky-100 text-sky-700'
            }`}
          >
            {isError ? <AlertTriangle className="w-8 h-8" /> : <CheckCircle2 className="w-8 h-8" />}
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-slate-900 tracking-tight">
              {result.kind === 'ENTRY'
                ? result.reserved
                  ? 'XE ĐÃ VÀO BÃI'
                  : 'XE VÃNG LAI ĐÃ VÀO BÃI'
                : isExit
                  ? 'XE ĐÃ RA BÃI'
                  : 'KHÔNG THỂ XỬ LÝ'}
            </h3>
            <p
              className={`text-sm font-semibold mt-1 ${
                isError ? 'text-amber-700' : isExit ? 'text-emerald-700' : 'text-sky-700'
              }`}
            >
              {isError
                ? 'Vui lòng kiểm tra lại mã QR'
                : isExit
                  ? 'Thanh toán thành công • Barrier đã mở'
                  : 'Barrier đã mở • Chúc bạn gửi xe thuận lợi'}
            </p>
          </div>
        </div>

        {isError ? (
          <div className="px-6 pb-5">
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800 leading-relaxed">
              {result.message}
            </div>
          </div>
        ) : (
          <>
            {/* Barrier visual */}
            <div className="mx-6 mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex items-center gap-3">
              <DoorOpen className="w-6 h-6 text-emerald-600 shrink-0" />
              <div className="text-left">
                <p className="text-[10px] font-bold text-emerald-800 uppercase tracking-wide">Cổng / Barrier</p>
                <p className="text-sm font-extrabold text-emerald-700">ĐÃ MỞ</p>
              </div>
            </div>

            <div className="px-6 pb-4 space-y-2.5">
              <DetailRow label="Biển số xe" value={result.plate} />
              <DetailRow label="Ô đỗ" value={result.slotCode} />
              {result.kind === 'ENTRY' ? (
                <DetailRow label="Mã phiên gửi" value={result.sessionCode} />
              ) : (
                <>
                  <DetailRow label="Mã hóa đơn" value={result.invoiceCode} />
                  <div className="flex items-center justify-between pt-2.5 border-t border-slate-100">
                    <span className="text-sm text-slate-500">Phí gửi xe đã thanh toán</span>
                    <span className="font-mono font-extrabold text-blue-700">{formatVND(result.fee)}</span>
                  </div>
                </>
              )}
            </div>
          </>
        )}

        <div className="px-6 pt-1 pb-5">
          <button
            onClick={onClose}
            className={`w-full py-3 rounded-xl text-white text-sm font-bold transition cursor-pointer ${
              isError ? 'bg-amber-600 hover:bg-amber-700' : 'bg-slate-900 hover:bg-slate-800'
            }`}
          >
            {isError ? 'Đã hiểu' : 'Hoàn tất'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── Customer Layout ───────────────────────────────────────────────────────────

interface CustomerLayoutProps {
  currentUser?: User;
  onLogout: () => void;
  onSwitchToAdmin: () => void;
  /** Đồng bộ người dùng sau khi đổi email/mật khẩu lên state của App */
  onUserUpdated?: (user: User) => void;
}

export const CustomerLayout: React.FC<CustomerLayoutProps> = ({
  currentUser = DEFAULT_CUSTOMER_USER,
  onLogout,
  onSwitchToAdmin,
  onUserUpdated,
}) => {
  // ── Tab state ──────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<CustomerTab>('home');

  // ── Kho dữ liệu dùng chung từ localStorage (giữ nguyên khi login/logout) ──
  const [allVehicles, setAllVehicles] = useState<Vehicle[]>(() =>
    readOrSeed(STORAGE_KEYS.VEHICLES, initialVehicles)
  );
  const [slots, setSlots] = useState<ParkingSlot[]>(() =>
    readOrSeed(STORAGE_KEYS.SLOTS, initialSlots)
  );
  const [allSessions, setAllSessions] = useState<ParkingSession[]>(() =>
    readOrSeed(STORAGE_KEYS.SESSIONS, initialSessions)
  );
  const [allReservations, setAllReservations] = useState<Reservation[]>(() =>
    readOrSeed(STORAGE_KEYS.RESERVATIONS, initialReservations)
  );
  const [allInvoices, setAllInvoices] = useState<Invoice[]>(() =>
    readOrSeed(STORAGE_KEYS.INVOICES, initialInvoices)
  );
  const [pricingRules] = useState<PricingRule[]>(() =>
    readOrSeed(STORAGE_KEYS.PRICING, initialPricingRules)
  );
  const [promotions] = useState<Promotion[]>(() =>
    readOrSeed(STORAGE_KEYS.PROMOTIONS, initialPromotions)
  );
  // Bảng giá vé tháng (do Admin cấu hình) & danh sách vé tháng dùng chung toàn hệ thống
  const [monthlyPassPlans] = useState<MonthlyPassPlan[]>(() =>
    readOrSeed(STORAGE_KEYS.MONTHLY_PASS_PLANS, initialMonthlyPassPlans)
  );
  const [monthlyPasses, setMonthlyPasses] = useState<MonthlyPass[]>(() =>
    readOrSeed(STORAGE_KEYS.MONTHLY_PASSES, initialMonthlyPasses)
  );

  // ── Ví Smart Parking: số dư + lịch sử giao dịch ─────────────────────────────
  const [walletTransactions, setWalletTransactions] = useState<WalletTransaction[]>(() =>
    readOrSeed(STORAGE_KEYS.WALLET_TRANSACTIONS, initialWalletTransactions)
  );

  // Số dư ví được suy ra trực tiếp từ SỔ GIAO DỊCH (nguồn chân lý) nên luôn đồng bộ với
  // lịch sử: số dư = Σ nạp − Σ chi. Các giao dịch demo seed sẵn cũng được tính vào đây.
  const walletBalance = useMemo(
    () =>
      walletTransactions
        .filter((t) => t.user_id === currentUser.id)
        .reduce((sum, t) => sum + t.amount, 0),
    [walletTransactions, currentUser.id]
  );

  // Cấu hình hệ thống (ân hạn check-in, giới hạn đặt trước) — dùng chung với Admin qua localStorage
  const [systemSettings, setSystemSettings] = useState<SystemSettings>(() => {
    try {
      const saved = localStorage.getItem('sp_admin_settings');
      return saved ? (JSON.parse(saved) as SystemSettings) : initialSystemSettings;
    } catch {
      return initialSystemSettings;
    }
  });

  // Đồng bộ dữ liệu thật từ Backend API khi đăng nhập bằng JWT hợp lệ
  useEffect(() => {
    if (!apiClient.hasRealToken()) return;
    let cancelled = false;

    const syncFromBackend = async () => {
      try {
        const lots = await apiClient.getParkingLots();
        const primaryLotId = lots[0]?.id;

        const [slotsRes, vehiclesRes, reservationsRes, sessionsRes, invoicesRes, settingsRes] =
          await Promise.allSettled([
            primaryLotId ? apiClient.getSlotsByLot(primaryLotId) : Promise.resolve([]),
            apiClient.getVehicles(),
            apiClient.getReservations(),
            apiClient.getSessions(),
            apiClient.getInvoices(),
            apiClient.getSystemSettings(),
          ]);

        if (cancelled) return;

        const nextSlots =
          slotsRes.status === 'fulfilled' && slotsRes.value.length > 0
            ? normalizeBackendSlots(slotsRes.value)
            : slots;
        if (slotsRes.status === 'fulfilled' && slotsRes.value.length > 0) {
          setSlots(nextSlots);
          writeStore(STORAGE_KEYS.SLOTS, nextSlots);
        }

        const nextVehicles =
          vehiclesRes.status === 'fulfilled' ? vehiclesRes.value : allVehicles;
        if (vehiclesRes.status === 'fulfilled') {
          setAllVehicles((prev) => {
            const others = prev.filter((v) => v.user_id !== currentUser.id);
            const merged = [...nextVehicles, ...others];
            writeStore(STORAGE_KEYS.VEHICLES, merged);
            return merged;
          });
        }

        if (reservationsRes.status === 'fulfilled') {
          const enriched = enrichReservations(reservationsRes.value, nextVehicles, nextSlots);
          setAllReservations((prev) => {
            const others = prev.filter((r) => r.user_id !== currentUser.id);
            const merged = [...enriched, ...others];
            writeStore(STORAGE_KEYS.RESERVATIONS, merged);
            return merged;
          });
        }

        const nextSessions =
          sessionsRes.status === 'fulfilled'
            ? enrichSessions(sessionsRes.value, nextVehicles, nextSlots)
            : allSessions;
        if (sessionsRes.status === 'fulfilled') {
          setAllSessions(nextSessions);
          writeStore(STORAGE_KEYS.SESSIONS, nextSessions);
        }

        if (invoicesRes.status === 'fulfilled') {
          const enrichedInv = enrichInvoices(invoicesRes.value, nextSessions, nextVehicles);
          setAllInvoices(enrichedInv);
          writeStore(STORAGE_KEYS.INVOICES, enrichedInv);
        }

        if (settingsRes.status === 'fulfilled') {
          setSystemSettings(settingsRes.value);
          localStorage.setItem('sp_admin_settings', JSON.stringify(settingsRes.value));
        }
      } catch {
        // Giữ nguyên dữ liệu cache localStorage nếu Backend tạm thời không phản hồi
      }
    };

    syncFromBackend();
    return () => {
      cancelled = true;
    };
  }, [currentUser.id]);

  // Lọc dữ liệu thuộc về khách hàng đang đăng nhập
  const vehicles = useMemo(() => {
    const emailLower = currentUser.email.trim().toLowerCase();
    return allVehicles.filter(
      (v) =>
        v.user_id === currentUser.id ||
        (v.owner_email && v.owner_email.trim().toLowerCase() === emailLower)
    );
  }, [allVehicles, currentUser.id, currentUser.email]);

  const myVehicleIds = useMemo(() => new Set(vehicles.map((v) => v.id)), [vehicles]);

  const reservations = useMemo(() => {
    const nowMs = Date.now();
    return allReservations
      .filter((r) => r.user_id === currentUser.id || myVehicleIds.has(r.vehicle_id))
      .map((r) => {
        if (r.status !== 'CONFIRMED') return r;
        // Đặt chỗ quá hạn check-in (hoặc đã qua giờ kết thúc) được coi là EXPIRED khi hiển thị.
        const deadlineMs = r.check_in_deadline ? new Date(r.check_in_deadline).getTime() : null;
        const expiredByDeadline = deadlineMs !== null && deadlineMs < nowMs;
        const expiredByEnd = new Date(r.end_at).getTime() < nowMs;
        return expiredByDeadline || expiredByEnd ? { ...r, status: 'EXPIRED' as const } : r;
      });
  }, [allReservations, currentUser.id, myVehicleIds]);

  const activeSession = useMemo(
    () =>
      allSessions.find((s) => s.status === 'OPEN' && myVehicleIds.has(s.vehicle_id)) ||
      null,
    [allSessions, myVehicleIds]
  );

  const invoices = useMemo(() => {
    const mySessionIds = new Set(
      allSessions.filter((s) => myVehicleIds.has(s.vehicle_id)).map((s) => s.id)
    );
    const myPlates = new Set(vehicles.map((v) => v.plate_number));
    return allInvoices.filter(
      (inv) =>
        mySessionIds.has(inv.session_id) ||
        (inv.plate_number ? myPlates.has(inv.plate_number) : false)
    );
  }, [allInvoices, allSessions, myVehicleIds, vehicles]);

  // ── QR Modal state ─────────────────────────────────────────────────────────
  const [qrModal, setQRModal] = useState<QRModalState>({
    isOpen: false, code: '', title: '', subtitle: '', kind: 'ENTRY',
  });

  const handleOpenQRModal = useCallback(
    (code: string, title: string, subtitle: string, kind: QRKind = 'ENTRY') => {
      setQRModal({ isOpen: true, code, title, subtitle, kind });
    },
    []
  );

  const handleCloseQRModal = useCallback(() => {
    setQRModal((prev) => ({ ...prev, isOpen: false }));
  }, []);

  // ── Luồng khách tự quét QR tại cổng ─────────────────────────────────────────
  const [scannerOpen, setScannerOpen] = useState(false);
  // Máy quét cổng (thiết bị tại barrier tự động đọc QR động của khách)
  const [gateOpen, setGateOpen] = useState(false);
  const [gateModal, setGateModal] = useState<GateScanResult | null>(null);
  // Phiên gửi xe đang chờ thanh toán để mở barrier (sau khi khách quét QR ra cổng)
  const [pendingExit, setPendingExit] = useState<{
    sessionId: string;
    invoiceId: string;
    plate: string;
    slotCode: string;
    fee: number;
    invoiceCode: string;
  } | null>(null);
  // Hóa đơn cần tự động mở modal thanh toán khi chuyển sang tab Hóa đơn
  const [autoOpenInvoiceId, setAutoOpenInvoiceId] = useState<string | null>(null);

  // ── Vehicles handlers ──────────────────────────────────────────────────────
  const handleAddVehicle = useCallback(async (newVehicle: Omit<Vehicle, 'id' | 'created_at'>) => {
    if (apiClient.hasRealToken()) {
      try {
        const created = await apiClient.createVehicle({
          plate_number: newVehicle.plate_number,
          type: newVehicle.type,
          brand_model: newVehicle.brand_model,
          color: newVehicle.color,
        });
        const enriched: Vehicle = {
          ...created,
          owner_name: currentUser.full_name,
          owner_email: currentUser.email,
        };
        setAllVehicles((prev) => {
          const updated = [enriched, ...prev];
          writeStore(STORAGE_KEYS.VEHICLES, updated);
          return updated;
        });
        return;
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Không thể đăng ký phương tiện.');
        return;
      }
    }

    const v: Vehicle = {
      ...newVehicle,
      user_id: currentUser.id,
      owner_name: currentUser.full_name,
      owner_email: currentUser.email,
      id: `veh-${Date.now()}`,
      created_at: new Date().toISOString(),
    };
    setAllVehicles((prev) => {
      const updated = [v, ...prev];
      writeStore(STORAGE_KEYS.VEHICLES, updated);
      return updated;
    });
  }, [currentUser.id, currentUser.full_name, currentUser.email]);

  const handleDeleteVehicle = useCallback(async (vehicleId: string) => {
    if (apiClient.hasRealToken()) {
      try {
        await apiClient.deleteVehicle(vehicleId);
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Không thể xóa phương tiện.');
        return;
      }
    }

    setAllVehicles((prev) => {
      const updated = prev.filter((v) => v.id !== vehicleId);
      writeStore(STORAGE_KEYS.VEHICLES, updated);
      return updated;
    });
  }, []);

  // ── Ví Smart Parking: nạp tiền & chi trả ────────────────────────────────────
  // Ghi số dư mới vào hồ sơ người dùng (store + phiên đăng nhập) để Admin cũng thấy.
  // Số dư hiển thị được suy ra từ sổ giao dịch nên không cần state riêng.
  const persistWalletBalance = useCallback(
    (newBalance: number) => {
      const updatedUser: User = { ...currentUser, balance: newBalance };
      upsertUserInStore(updatedUser);
      apiClient.saveCurrentUser(updatedUser);
      onUserUpdated?.(updatedUser);
    },
    [currentUser, onUserUpdated]
  );

  const appendWalletTxn = useCallback((txn: WalletTransaction) => {
    setWalletTransactions((prev) => {
      const updated = [txn, ...prev];
      writeStore(STORAGE_KEYS.WALLET_TRANSACTIONS, updated);
      return updated;
    });
  }, []);

  const handleTopUpWallet = useCallback(
    ({ amount, method, ref, note }: { amount: number; method: WalletTopUpMethod; ref?: string; note?: string }) => {
      const newBalance = walletBalance + amount;
      appendWalletTxn({
        id: genWalletTxnId(),
        user_id: currentUser.id,
        type: 'TOPUP',
        amount,
        method,
        ref: ref || genWalletRef(method === 'PAYPAL' ? 'PAYPAL' : method === 'CASH' ? 'TOPUP-CASH' : 'TOPUP-BANK'),
        balance_after: newBalance,
        description: note || 'Nạp tiền vào ví Smart Parking',
        created_at: new Date().toISOString(),
      });
      persistWalletBalance(newBalance);
    },
    [walletBalance, currentUser.id, appendWalletTxn, persistWalletBalance]
  );

  // Trừ tiền ví cho một khoản chi. Trả về true nếu đủ số dư và đã trừ thành công.
  const handleSpendFromWallet = useCallback(
    (amount: number, description: string): boolean => {
      if (amount <= 0) return true;
      if (walletBalance < amount) {
        alert(`Số dư ví không đủ. Cần ${formatVND(amount)}, hiện có ${formatVND(walletBalance)}. Vui lòng nạp thêm tiền.`);
        return false;
      }
      const newBalance = walletBalance - amount;
      appendWalletTxn({
        id: genWalletTxnId(),
        user_id: currentUser.id,
        type: 'PAYMENT',
        amount: -amount,
        method: 'WALLET',
        ref: genWalletRef('TXN-WALLET'),
        balance_after: newBalance,
        description,
        created_at: new Date().toISOString(),
      });
      persistWalletBalance(newBalance);
      return true;
    },
    [walletBalance, currentUser.id, appendWalletTxn, persistWalletBalance]
  );

  // ── Vé tháng: khách tự đăng ký & hủy ────────────────────────────────────────
  const handleRegisterMonthlyPass = useCallback(
    ({
      vehicleId,
      months,
      paymentMethod,
    }: {
      vehicleId: string;
      months: number;
      paymentMethod: MonthlyPass['payment_method'];
    }) => {
      const vehicle = vehicles.find((v) => v.id === vehicleId);
      if (!vehicle) {
        alert('Không tìm thấy xe cần mua vé tháng.');
        return;
      }
      const pricePerMonth = getMonthlyPassPrice(vehicle.type, monthlyPassPlans);
      if (pricePerMonth <= 0) {
        alert('Loại xe này chưa được cấu hình giá vé tháng.');
        return;
      }
      const totalPrice = pricePerMonth * months;

      // Trả bằng ví Smart Parking → kiểm tra & trừ số dư trước khi kích hoạt
      if (paymentMethod === 'WALLET') {
        const ok = handleSpendFromWallet(
          totalPrice,
          `Mua vé tháng ${months} tháng cho xe ${vehicle.plate_number}`
        );
        if (!ok) return;
      }

      // Còn vé hiệu lực → cộng dồn tiếp từ ngày hết hạn cũ, ngược lại bắt đầu từ hôm nay
      const existing = getActiveMonthlyPass(vehicleId, monthlyPasses);
      const startAt = existing ? new Date(existing.end_date) : new Date();
      const newPass: MonthlyPass = {
        id: `mp-${Date.now()}`,
        pass_code: genMonthlyPassCode(),
        user_id: currentUser.id,
        vehicle_id: vehicleId,
        vehicle_type: vehicle.type,
        plate_number: vehicle.plate_number,
        start_date: startAt.toISOString(),
        end_date: computePassEndDate(startAt, months),
        price: totalPrice,
        status: 'ACTIVE',
        created_at: new Date().toISOString(),
        payment_method: paymentMethod,
        user_name: currentUser.full_name,
        sold_by: 'CUSTOMER',
      };

      setMonthlyPasses((prev) => {
        const updated = [newPass, ...prev];
        writeStore(STORAGE_KEYS.MONTHLY_PASSES, updated);
        return updated;
      });
      alert(
        `Đã kích hoạt vé tháng ${newPass.pass_code} cho xe ${newPass.plate_number}. ` +
          `Hiệu lực đến ${new Date(newPass.end_date).toLocaleDateString('vi-VN')}.`
      );
    },
    [vehicles, monthlyPasses, monthlyPassPlans, currentUser.id, currentUser.full_name, handleSpendFromWallet]
  );

  const handleCancelMonthlyPass = useCallback(
    (passId: string) => {
      const target = monthlyPasses.find((p) => p.id === passId);
      if (!target || target.status === 'CANCELLED') return;
      const confirmed = window.confirm(
        `Hủy vé tháng ${target.pass_code} của xe ${target.plate_number}? Xe sẽ bị tính phí theo giờ khi ra cổng.`
      );
      if (!confirmed) return;
      setMonthlyPasses((prev) => {
        const updated = prev.map((p) => (p.id === passId ? { ...p, status: 'CANCELLED' as const } : p));
        writeStore(STORAGE_KEYS.MONTHLY_PASSES, updated);
        return updated;
      });
    },
    [monthlyPasses]
  );

  // ── Booking (Reservation) handlers ────────────────────────────────────────
  const handleConfirmBooking = useCallback(async (bookingData: {
    reservation_code: string;
    entry_code: string;
    slot_id: string;
    vehicle_id: string;
    plate_number: string;
    start_at: string;
    end_at: string;
    slot_code: string;
  }) => {
    let createdFromApi: Reservation | null = null;

    if (apiClient.hasRealToken()) {
      try {
        const res = await apiClient.createReservation({
          vehicle_id: bookingData.vehicle_id,
          slot_id: bookingData.slot_id,
          start_at: bookingData.start_at,
          end_at: bookingData.end_at,
        });
        createdFromApi = {
          ...res,
          entry_code: res.reservation_code,
          user_name: currentUser.full_name,
          plate_number: bookingData.plate_number,
          slot_code: bookingData.slot_code,
        };
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Đặt chỗ không thành công.');
        return;
      }
    }

    const newRes: Reservation = createdFromApi || {
      id: `rsv-${Date.now()}`,
      reservation_code: bookingData.reservation_code,
      entry_code: bookingData.entry_code,
      user_id: currentUser.id,
      vehicle_id: bookingData.vehicle_id,
      slot_id: bookingData.slot_id,
      start_at: bookingData.start_at,
      end_at: bookingData.end_at,
      check_in_deadline: new Date(
        new Date(bookingData.start_at).getTime() + 15 * 60 * 1000
      ).toISOString(),
      // Đặt chỗ tự động có hiệu lực ngay khi đặt thành công (không cần nhân viên duyệt)
      status: 'CONFIRMED',
      user_name: currentUser.full_name,
      plate_number: bookingData.plate_number,
      slot_code: bookingData.slot_code,
      created_at: new Date().toISOString(),
    };

    // 1. Lưu vào kho đặt chỗ dùng chung
    setAllReservations((prev) => {
      const updated = [newRes, ...prev];
      writeStore(STORAGE_KEYS.RESERVATIONS, updated);
      return updated;
    });

    // 2. Giữ ô đỗ ở trạng thái RESERVED cho tới khi khách check-in tại cổng
    setSlots((prev) => {
      const updated = prev.map((s) =>
        s.id === newRes.slot_id
          ? { ...s, status: 'RESERVED' as const, current_plate_number: newRes.plate_number }
          : s
      );
      writeStore(STORAGE_KEYS.SLOTS, updated);
      return updated;
    });
  }, [currentUser.id, currentUser.full_name]);

  const handleCancelReservation = useCallback(async (reservationId: string) => {
    if (apiClient.hasRealToken()) {
      try {
        await apiClient.cancelReservation(reservationId, 'Khách hàng chủ động hủy');
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Không thể hủy đặt chỗ.');
        return;
      }
    }

    const target = allReservations.find((r) => r.id === reservationId);

    const updated = allReservations.map((r) =>
      r.id === reservationId
        ? { ...r, status: 'CANCELLED' as const, cancellation_reason: 'Khách hàng chủ động hủy' }
        : r
    );
    setAllReservations(updated);
    writeStore(STORAGE_KEYS.RESERVATIONS, updated);

    // Giải phóng ô đỗ nếu không còn lượt đặt chỗ hoạt động nào khác giữ ô này
    if (target?.slot_id) {
      const stillActive = updated.some(
        (r) =>
          r.slot_id === target.slot_id &&
          r.id !== reservationId &&
          r.status === 'CONFIRMED'
      );
      if (!stillActive) {
        setSlots((prev) => {
          const next = prev.map((s) =>
            s.id === target.slot_id && s.status === 'RESERVED'
              ? { ...s, status: 'AVAILABLE' as const, current_plate_number: undefined }
              : s
          );
          writeStore(STORAGE_KEYS.SLOTS, next);
          return next;
        });
      }
    }
  }, [allReservations]);

  // ── Invoice handlers ───────────────────────────────────────────────────────
  const handlePayInvoice = useCallback(async (
    invoiceId: string,
    method: PaymentMethod
  ) => {
    const targetInvoice = allInvoices.find((inv) => inv.id === invoiceId);

    // Trả bằng ví: kiểm tra & trừ số dư trước khi ghi nhận thanh toán
    if (method === 'WALLET') {
      const amount = targetInvoice?.total_amount ?? 0;
      if (!handleSpendFromWallet(amount, `Thanh toán hóa đơn ${targetInvoice?.invoice_code || invoiceId} bằng ví`)) {
        return;
      }
    }

    let txnRef = `TXN-${method.replace('MOCK_', '')}-${Math.floor(Math.random() * 90000 + 10000)}`;
    let paidAt = new Date().toISOString();

    if (apiClient.hasRealToken() && method !== 'WALLET') {
      try {
        const payment = await apiClient.payInvoice(invoiceId, method);
        txnRef = payment.transaction_ref || txnRef;
        paidAt = payment.paid_at || paidAt;
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Thanh toán không thành công.');
        return;
      }
    }

    setAllInvoices((prev) => {
      const updated = prev.map((inv) =>
        inv.id === invoiceId
          ? {
              ...inv,
              status: 'PAID' as const,
              paid_at: paidAt,
              payment_method: method,
              transaction_ref: txnRef,
            }
          : inv
      );
      writeStore(STORAGE_KEYS.INVOICES, updated);
      return updated;
    });

    // Nếu đây là hóa đơn phát sinh từ luồng quét QR RA cổng → đóng phiên, giải phóng ô, mở barrier
    if (pendingExit && pendingExit.invoiceId === invoiceId) {
      const exitAt = new Date().toISOString();
      const targetSession = allSessions.find((s) => s.id === pendingExit.sessionId);

      setAllSessions((prev) => {
        const updated = prev.map((s) =>
          s.id === pendingExit.sessionId ? { ...s, status: 'CLOSED' as const, exit_at: exitAt } : s
        );
        writeStore(STORAGE_KEYS.SESSIONS, updated);
        return updated;
      });

      if (targetSession) {
        setSlots((prev) => {
          const updated = prev.map((s) =>
            s.id === targetSession.slot_id
              ? { ...s, status: 'AVAILABLE' as const, current_plate_number: undefined, current_session_code: undefined }
              : s
          );
          writeStore(STORAGE_KEYS.SLOTS, updated);
          return updated;
        });
      }

      setGateModal({
        kind: 'EXIT',
        plate: pendingExit.plate,
        slotCode: pendingExit.slotCode,
        fee: pendingExit.fee,
        invoiceCode: pendingExit.invoiceCode,
      });
      setPendingExit(null);
      setAutoOpenInvoiceId(null);
    }
  }, [pendingExit, allSessions, allInvoices, handleSpendFromWallet]);

  // ── Xử lý mã quét tại cổng ──────────────────────────────────────────────────
  // Chấp nhận QR động (SPQR|...) hoặc mã tĩnh (SES-/REN-/RSV- để tương thích).
  const processGateScan = useCallback(async (raw: string) => {
    const trimmed = raw.trim();
    setScannerOpen(false);
    setGateOpen(false);
    if (!trimmed) return;

    // QR dùng-một-lần: nếu mã này đã được quét (bởi máy cổng/thiết bị khác) thì từ chối
    if (isTokenUsed(trimmed)) {
      setGateModal({
        kind: 'ERROR',
        message:
          'Mã QR này đã được quét trước đó. Vui lòng chờ mã QR động làm mới (tối đa 30 giây) rồi thử lại.',
      });
      return;
    }

    // Xác định VÀO/RA: QR động mang sẵn mode; mã tĩnh suy ra từ tiền tố
    let mode: DynamicQrMode;
    let ref: string;
    const parsed = parseDynamicToken(trimmed);
    if (parsed) {
      if (!parsed.ok) {
        setGateModal({ kind: 'ERROR', message: parsed.reason });
        return;
      }
      mode = parsed.mode;
      ref = parsed.ref;
    } else {
      const upper = trimmed.toUpperCase();
      mode = upper.startsWith('SES-') ? 'OUT' : 'IN';
      ref = upper;
    }
    const searchCode = ref.trim().toUpperCase();

    // ── Nhánh RA CỔNG: tìm phiên gửi xe → chuyển sang thanh toán → mở barrier
    if (mode === 'OUT') {
      const session = allSessions.find(
        (s) => s.session_code?.toUpperCase() === searchCode && s.status === 'OPEN' && myVehicleIds.has(s.vehicle_id)
      );
      if (!session) {
        const known = allSessions.find(
          (s) => s.session_code?.toUpperCase() === searchCode && myVehicleIds.has(s.vehicle_id)
        );
        setGateModal({
          kind: 'ERROR',
          message: known
            ? 'Phiên gửi xe này đã kết thúc — xe đã ra khỏi bãi.'
            : 'Không tìm thấy phiên gửi xe tương ứng với mã QR này.',
        });
        return;
      }

      const { durationMin, rule, promotion, subtotal, discount, total } = calcSessionCharge(
        session.entry_at,
        session.vehicle_type,
        pricingRules,
        promotions
      );

      // Xe có vé tháng còn hiệu lực → miễn phí ra cổng, mở barrier ngay (không cần thanh toán)
      const monthlyPass =
        getActiveMonthlyPass(session.vehicle_id, monthlyPasses) ||
        getActivePassByPlate(session.plate_number, monthlyPasses);
      if (monthlyPass) {
        const exitAt = new Date().toISOString();
        const freeInvoice: Invoice = {
          id: `inv-${Date.now()}`,
          invoice_code: genInvoiceCode(),
          session_id: session.id,
          pricing_snapshot: {
            rule: `Miễn phí — Vé tháng ${monthlyPass.pass_code}`,
            rate: 0,
            grace_period_minutes: 0,
            duration_minutes: durationMin,
            promotion: null,
          },
          duration_minutes: durationMin,
          subtotal,
          discount: subtotal,
          total_amount: 0,
          status: 'PAID',
          issued_at: exitAt,
          paid_at: exitAt,
          plate_number: session.plate_number,
          session_code: session.session_code,
          payment_method: 'CASH',
          transaction_ref: `TXN-MP-${Date.now().toString().slice(-8)}`,
        };
        setAllInvoices((prev) => {
          const updated = [freeInvoice, ...prev];
          writeStore(STORAGE_KEYS.INVOICES, updated);
          return updated;
        });
        setAllSessions((prev) => {
          const updated = prev.map((s) =>
            s.id === session.id ? { ...s, status: 'CLOSED' as const, exit_at: exitAt } : s
          );
          writeStore(STORAGE_KEYS.SESSIONS, updated);
          return updated;
        });
        setSlots((prev) => {
          const updated = prev.map((s) =>
            s.id === session.slot_id
              ? { ...s, status: 'AVAILABLE' as const, current_plate_number: undefined, current_session_code: undefined }
              : s
          );
          writeStore(STORAGE_KEYS.SLOTS, updated);
          return updated;
        });
        markTokenUsed(trimmed);
        setGateModal({
          kind: 'EXIT',
          plate: session.plate_number || '',
          slotCode: session.slot_code || '',
          fee: 0,
          invoiceCode: freeInvoice.invoice_code,
        });
        return;
      }

      const existing = allInvoices.find((i) => i.session_id === session.id && i.status === 'UNPAID');
      let invoiceId: string;
      let invoiceCode: string;
      let invoiceAmount: number;

      if (existing) {
        invoiceId = existing.id;
        invoiceCode = existing.invoice_code;
        invoiceAmount = existing.total_amount;
      } else {
        const newInvoice: Invoice = {
          id: `inv-${Date.now()}`,
          invoice_code: genInvoiceCode(),
          session_id: session.id,
          pricing_rule_id: rule?.id,
          pricing_snapshot: {
            rule: rule?.name || 'Không tìm thấy bảng giá — miễn phí',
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
        setAllInvoices((prev) => {
          const updated = [newInvoice, ...prev];
          writeStore(STORAGE_KEYS.INVOICES, updated);
          return updated;
        });
        invoiceId = newInvoice.id;
        invoiceCode = newInvoice.invoice_code;
        invoiceAmount = newInvoice.total_amount;
      }

      setPendingExit({
        sessionId: session.id,
        invoiceId,
        plate: session.plate_number || '',
        slotCode: session.slot_code || '',
        fee: invoiceAmount,
        invoiceCode,
      });
      // Đánh dấu mã vừa quét là đã dùng (không cho quét lại trong cùng cửa sổ)
      markTokenUsed(trimmed);
      setAutoOpenInvoiceId(invoiceId);
      setActiveTab('invoices');
      return;
    }

    // ── Nhánh VÀO CỔNG: đặt chỗ trước, không có thì xử lý xe vãng lai (walk-in)
    if (activeSession && activeSession.status === 'OPEN') {
      setGateModal({
        kind: 'ERROR',
        message: `Xe ${activeSession.plate_number || ''} đang gửi trong bãi (ô ${
          activeSession.slot_code || ''
        }). Vui lòng hoàn tất ra cổng trước khi vào lại.`,
      });
      return;
    }

    const matchedRes = reservations.find(
      (r) =>
        (r.entry_code?.toUpperCase() === searchCode || r.reservation_code?.toUpperCase() === searchCode) &&
        r.status === 'CONFIRMED'
    );

    let slot: ParkingSlot | undefined;
    let plateNumber = '';
    let vehicleId = '';

    if (matchedRes) {
      slot = slots.find(
        (s) => s.id === matchedRes.slot_id && (s.status === 'RESERVED' || s.status === 'AVAILABLE')
      );
      if (!slot) {
        setGateModal({
          kind: 'ERROR',
          message: `Ô đỗ ${matchedRes.slot_code || ''} của đặt chỗ không khả dụng. Vui lòng liên hệ nhân viên.`,
        });
        return;
      }
      const vehicle = vehicles.find((v) => v.id === matchedRes.vehicle_id);
      plateNumber = (matchedRes.plate_number || vehicle?.plate_number || '').toUpperCase();
      vehicleId = matchedRes.vehicle_id;
    } else {
      // Walk-in: dùng xe đầu tiên của khách và gán ô trống đúng loại xe
      const vehicle = vehicles[0];
      if (!vehicle) {
        setGateModal({
          kind: 'ERROR',
          message: 'Bạn chưa đăng ký xe nào. Vui lòng thêm xe ở mục "Xe của tôi" trước khi vào bãi.',
        });
        return;
      }
      slot =
        slots.find((s) => s.status === 'AVAILABLE' && s.vehicle_type === vehicle.type) ||
        slots.find((s) => s.status === 'AVAILABLE');
      if (!slot) {
        setGateModal({
          kind: 'ERROR',
          message: 'Bãi đã hết ô trống phù hợp. Vui lòng chờ hoặc liên hệ nhân viên hỗ trợ.',
        });
        return;
      }
      plateNumber = vehicle.plate_number.toUpperCase();
      vehicleId = vehicle.id;
    }

    if (!slot) {
      setGateModal({ kind: 'ERROR', message: 'Không xác định được ô đỗ khả dụng.' });
      return;
    }

    const finalSlot = slot;
    const vehicleType: VehicleType = finalSlot.vehicle_type;
    let sessionCode = genSessionCode();
    let sessionId = `ses-${Date.now()}`;
    let entryAt = new Date().toISOString();

    if (apiClient.hasRealToken()) {
      try {
        const created = await apiClient.checkIn({
          vehicle_id: vehicleId,
          slot_id: finalSlot.id,
          reservation_id: matchedRes?.id,
        });
        sessionCode = created.session_code;
        sessionId = created.id;
        entryAt = created.entry_at;
      } catch (err) {
        setGateModal({ kind: 'ERROR', message: err instanceof Error ? err.message : 'Check-in thất bại.' });
        return;
      }
    }

    const newSession: ParkingSession = {
      id: sessionId,
      session_code: sessionCode,
      vehicle_id: vehicleId,
      slot_id: finalSlot.id,
      reservation_id: matchedRes?.id,
      entry_at: entryAt,
      status: 'OPEN',
      plate_number: plateNumber,
      slot_code: finalSlot.code,
      vehicle_type: vehicleType,
    };

    setAllSessions((prev) => {
      const updated = [newSession, ...prev];
      writeStore(STORAGE_KEYS.SESSIONS, updated);
      return updated;
    });
    setSlots((prev) => {
      const updated = prev.map((s) =>
        s.id === finalSlot.id
          ? { ...s, status: 'OCCUPIED' as const, current_plate_number: plateNumber, current_session_code: sessionCode }
          : s
      );
      writeStore(STORAGE_KEYS.SLOTS, updated);
      return updated;
    });
    if (matchedRes) {
      setAllReservations((prev) => {
        const updated = prev.map((r) => (r.id === matchedRes.id ? { ...r, status: 'CHECKED_IN' as const } : r));
        writeStore(STORAGE_KEYS.RESERVATIONS, updated);
        return updated;
      });
    }

    setGateModal({
      kind: 'ENTRY',
      reserved: !!matchedRes,
      plate: plateNumber,
      slotCode: finalSlot.code,
      sessionCode,
    });
    // Đánh dấu mã vừa quét là đã dùng (không cho quét lại trong cùng cửa sổ)
    markTokenUsed(trimmed);
  }, [activeSession, allSessions, allInvoices, reservations, myVehicleIds, slots, vehicles, pricingRules, promotions, monthlyPasses]);

  // ── Derived data ────────────────────────────────────────────────────────────
  const upcomingReservation = reservations.find(
    (r) => r.status === 'CONFIRMED' && new Date(r.end_at) > new Date()
  ) || null;

  const recentInvoice = invoices.find((i) => i.status === 'UNPAID') || invoices[0] || null;

  // Mã QR động hiện tại của khách — dùng để mô phỏng máy cổng đã đọc được QR
  const buildGateToken = useCallback(() => {
    if (activeSession && activeSession.status === 'OPEN') {
      return buildDynamicToken('OUT', activeSession.session_code);
    }
    const ref = upcomingReservation?.entry_code || upcomingReservation?.reservation_code || 'WALKIN';
    return buildDynamicToken('IN', ref);
  }, [activeSession, upcomingReservation]);

  // ── Đồng bộ trạng thái đặt chỗ theo từng xe ─────────────────────────────────
  // Mỗi xe chỉ được có tối đa 1 lượt đặt chỗ/phiên gửi đang hoạt động.
  const vehicleStates = useMemo<Record<string, VehicleStateInfo>>(() => {
    const map: Record<string, VehicleStateInfo> = {};
    const now = Date.now();

    // Ưu tiên 1: xe đang có phiên gửi xe chưa kết thúc → Đang đỗ (PARKED)
    if (activeSession && activeSession.status === 'OPEN') {
      map[activeSession.vehicle_id] = {
        status: 'PARKED',
        slot_code: activeSession.slot_code,
        session_code: activeSession.session_code,
      };
    }

    // Ưu tiên 2: xe đang có lượt đặt chỗ hoạt động → Đã đặt trước (CONFIRMED)
    reservations.forEach((r) => {
      const isActive =
        r.status === 'CONFIRMED' &&
        new Date(r.end_at).getTime() > now;
      if (isActive && !map[r.vehicle_id]) {
        map[r.vehicle_id] = {
          status: 'CONFIRMED',
          slot_code: r.slot_code,
          reservation: r,
        };
      }
    });

    return map;
  }, [reservations, activeSession]);

  // ── Thông báo sinh động từ sự kiện thật (đặt chỗ, hạn check-in, hóa đơn, biên lai) ──
  const [readNotifIds, setReadNotifIds] = useState<Set<string>>(
    () => new Set(readOrSeed<string[]>(STORAGE_KEYS.NOTIFICATION_READ, []))
  );

  const notifications = useMemo<AppNotification[]>(() => {
    const list: AppNotification[] = [];
    const nowMs = Date.now();
    const nearDeadlineWindow = 15 * 60 * 1000;
    const fmtDateTime = (iso: string) =>
      new Date(iso).toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
      });

    // 1. Đặt chỗ đang hiệu lực + cảnh báo sắp đến hạn check-in
    reservations.forEach((r) => {
      if (r.status === 'CONFIRMED') {
        const deadlineMs = r.check_in_deadline ? new Date(r.check_in_deadline).getTime() : null;
        const nearDeadline =
          deadlineMs !== null && deadlineMs > nowMs && deadlineMs - nowMs <= nearDeadlineWindow;
        if (nearDeadline && r.check_in_deadline) {
          list.push({
            id: `rsv-deadline-${r.id}`,
            kind: 'warning',
            title: `Sắp đến hạn check-in • Ô ${r.slot_code || ''}`.trim(),
            desc: `Vui lòng check-in trước ${fmtDateTime(r.check_in_deadline)}. Quá hạn, đặt chỗ sẽ tự động hủy.`,
            created_at: r.check_in_deadline,
          });
        } else {
          list.push({
            id: `rsv-confirmed-${r.id}`,
            kind: 'success',
            title: `Đặt chỗ ${r.slot_code || ''} đã xác nhận`.trim(),
            desc: `Mã ${r.reservation_code}. Vui lòng check-in trước hạn 15 phút.`,
            created_at: r.created_at,
          });
        }
      } else if (r.status === 'CHECKED_IN') {
        list.push({
          id: `rsv-checkedin-${r.id}`,
          kind: 'info',
          title: `Đã check-in • Ô ${r.slot_code || ''}`.trim(),
          desc: `Xe ${r.plate_number || ''} đang gửi trong bãi.`.trim(),
          created_at: r.start_at,
        });
      } else if (r.status === 'EXPIRED') {
        list.push({
          id: `rsv-expired-${r.id}`,
          kind: 'danger',
          title: `Đặt chỗ ${r.slot_code || ''} đã hết hạn`.trim(),
          desc: `Đặt chỗ ${r.reservation_code} đã quá hạn check-in và tự động giải phóng ô đỗ.`,
          created_at: r.check_in_deadline || r.end_at,
        });
      }
    });

    // 2. Biên lai thanh toán điện tử + hóa đơn chờ thanh toán
    invoices.forEach((inv) => {
      if (inv.status === 'PAID') {
        list.push({
          id: `inv-paid-${inv.id}`,
          kind: 'success',
          title: `Biên lai ${inv.invoice_code}`,
          desc: `Đã thanh toán ${formatVND(inv.total_amount)}${
            inv.payment_method ? ` qua ${PAYMENT_LABEL[inv.payment_method] || inv.payment_method}` : ''
          }.`,
          created_at: inv.paid_at || inv.issued_at,
        });
      } else if (inv.status === 'UNPAID') {
        list.push({
          id: `inv-unpaid-${inv.id}`,
          kind: 'warning',
          title: `Hóa đơn ${inv.invoice_code} chưa thanh toán`,
          desc: `Số tiền ${formatVND(inv.total_amount)} đang chờ thanh toán.`,
          created_at: inv.issued_at,
        });
      }
    });

    return list.sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }, [reservations, invoices]);

  const unreadNotifCount = notifications.filter((n) => !readNotifIds.has(n.id)).length;

  const handleMarkAllNotificationsRead = useCallback(() => {
    setReadNotifIds((prev) => {
      const next = new Set(prev);
      notifications.forEach((n) => next.add(n.id));
      writeStore(STORAGE_KEYS.NOTIFICATION_READ, Array.from(next));
      return next;
    });
  }, [notifications]);

  // ── Render tab content ──────────────────────────────────────────────────────
  const renderContent = () => {
    switch (activeTab) {
      case 'home':
        return (
          <CustomerHomeView
            currentUser={currentUser}
            activeSession={activeSession}
            upcomingReservation={upcomingReservation}
            myVehicles={vehicles}
            slots={slots}
            pricingRules={pricingRules}
            promotions={promotions}
            recentInvoice={recentInvoice}
            onNavigateToBooking={() => setActiveTab('booking')}
            onNavigateToVehicles={() => setActiveTab('vehicles')}
            onNavigateToReservations={() => setActiveTab('reservations')}
            onNavigateToInvoices={() => setActiveTab('invoices')}
            onOpenQRModal={handleOpenQRModal}
          />
        );

      case 'booking':
        return (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
            <CustomerBookingView
              slots={slots}
              myVehicles={vehicles}
              pricingRules={pricingRules}
              existingReservations={allReservations}
              vehicleStates={vehicleStates}
              onConfirmBooking={handleConfirmBooking}
              checkInGraceMinutes={systemSettings.check_in_grace_period_minutes}
              maxReservationLeadHours={systemSettings.max_reservation_lead_hours}
            />
          </div>
        );

      case 'vehicles':
        return (
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6">
            <CustomerVehiclesView
              vehicles={vehicles}
              currentUser={currentUser}
              vehicleStates={vehicleStates}
              onOpenQRModal={handleOpenQRModal}
              onAddVehicle={handleAddVehicle}
              onDeleteVehicle={handleDeleteVehicle}
            />
          </div>
        );

      case 'monthly_pass':
        return (
          <CustomerMonthlyPassView
            currentUser={currentUser}
            vehicles={vehicles}
            plans={monthlyPassPlans}
            passes={monthlyPasses}
            walletBalance={walletBalance}
            onRegister={handleRegisterMonthlyPass}
            onCancel={handleCancelMonthlyPass}
            onNavigateToWallet={() => setActiveTab('wallet')}
          />
        );

      case 'wallet':
        return (
          <CustomerWalletView
            currentUser={currentUser}
            balance={walletBalance}
            transactions={walletTransactions}
            paypalClientId={systemSettings.paypal_client_id}
            usdExchangeRate={systemSettings.usd_exchange_rate}
            onTopUp={handleTopUpWallet}
          />
        );

      case 'reservations':
        return (
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6">
            <CustomerReservationsView
              reservations={reservations}
              activeSession={activeSession}
              onCancelReservation={handleCancelReservation}
              onOpenQRModal={handleOpenQRModal}
              onNavigateToBooking={() => setActiveTab('booking')}
            />
          </div>
        );

      case 'invoices':
        return (
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6">
            <CustomerInvoicesView
              invoices={invoices}
              walletBalance={walletBalance}
              onPayInvoice={handlePayInvoice}
              autoOpenInvoiceId={autoOpenInvoiceId}
              onAutoOpenHandled={() => setAutoOpenInvoiceId(null)}
            />
          </div>
        );

      case 'pricing':
        return (
          <CustomerPricingView
            pricingRules={pricingRules}
            promotions={promotions}
          />
        );

      case 'profile':
        return (
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6">
            <CustomerProfileView
              currentUser={currentUser}
              onUserUpdated={(user) => onUserUpdated?.(user)}
            />
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <CustomerNavbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        currentUser={currentUser}
        onLogout={onLogout}
        onSwitchToAdmin={onSwitchToAdmin}
        notifications={notifications}
        unreadCount={unreadNotifCount}
        onMarkAllRead={handleMarkAllNotificationsRead}
      />

      <main className="pb-10">
        {renderContent()}
      </main>

      {/* Cụm nút thao tác nhanh: máy quét cổng + QR tại cổng */}
      <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-3">
        <button
          onClick={() => setGateOpen(true)}
          className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-sm font-bold shadow-xl border border-blue-500 transition cursor-pointer"
          title="Máy quét cổng — tự động đọc QR động và mở barrier"
        >
          <DoorOpen className="w-5 h-5" />
          <span className="hidden sm:inline">Máy quét cổng (tự động)</span>
          <span className="sm:hidden">Máy quét cổng</span>
        </button>
        <button
          onClick={() => setScannerOpen(true)}
          className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 active:scale-95 text-white text-sm font-bold shadow-xl border border-slate-700 transition cursor-pointer"
          title="Khách tự quét mã QR tại cổng vào/ra"
        >
          <ScanLine className="w-5 h-5" />
          <span className="hidden sm:inline">Quét QR cổng</span>
          <span className="sm:hidden">Quét QR</span>
        </button>
      </div>

      {/* Global QR Modal (hiển thị QR động của khách) */}
      <QRModal state={qrModal} onClose={handleCloseQRModal} />

      {/* Máy quét cổng: tự động đọc QR động, phân biệt vào/ra, mở barrier */}
      {gateOpen && (
        <QRScannerModal
          title="Máy quét cổng tự động"
          hint={
            <>
              Máy quét tại barrier đang đọc QR động trên app khách. Mã tự đổi mỗi 30 giây; hệ thống
              tự xác định vào/ra và mở barrier — không cần nhân viên.
            </>
          }
          manualPlaceholder="Dán mã QR động (SPQR|v1|...)"
          simulateAction={{
            label: 'Giả lập: máy cổng đã đọc QR đang hiển thị trên app',
            onClick: () => processGateScan(buildGateToken()),
          }}
          onDetected={processGateScan}
          onClose={() => setGateOpen(false)}
        />
      )}

      {/* Khách tự quét mã QR (nhập tay mã tĩnh hoặc QR động) */}
      {scannerOpen && (
        <QRScannerModal
          title="Quét QR tại cổng vào/ra"
          hint={
            <>
              Hướng mã QR vào giữa khung. Mã{' '}
              <span className="font-mono font-semibold text-slate-700">REN-/RSV-</span> để vào bãi,{' '}
              <span className="font-mono font-semibold text-slate-700">SES-</span> để ra bãi.
            </>
          }
          manualPlaceholder="Nhập mã QR (RSV-/REN-/SES-)"
          onDetected={processGateScan}
          onClose={() => setScannerOpen(false)}
        />
      )}

      {/* Modal kết quả: đã vào bãi / đã thanh toán ra bãi / lỗi */}
      <GateScanModal result={gateModal} onClose={() => setGateModal(null)} />
    </div>
  );
};
