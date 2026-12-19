import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

import { CustomerNavbar, CustomerTab } from './CustomerNavbar';
import { CustomerHomeView } from './CustomerHomeView';
import { CustomerBookingView } from './CustomerBookingView';
import { CustomerVehiclesView } from './CustomerVehiclesView';
import { CustomerReservationsView } from './CustomerReservationsView';
import { CustomerInvoicesView } from './CustomerInvoicesView';
import { CustomerPricingView } from './CustomerPricingView';
import { CustomerProfileView } from './CustomerProfileView';

import {
  User, Vehicle, ParkingSlot, ParkingSession,
  Reservation, Invoice, PricingRule, VehicleStateInfo, QRKind, AppNotification,
  SystemSettings,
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
  initialSystemSettings,
} from '../../mock/adminMockData';
import { STORAGE_KEYS, readOrSeed, writeStore } from '../../mock/storage';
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
};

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
  if (!state.isOpen) return null;
  const meta = QR_META[state.kind];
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

          {/* Real scannable QR Code (encodes the session/reservation code) */}
          <div className={`w-48 h-48 bg-white border-4 rounded-xl flex items-center justify-center overflow-hidden ${meta.boxClass}`}>
            <QRCodeSVG
              value={state.code}
              size={160}
              level="M"
              marginSize={1}
              title={`Mã QR: ${state.code}`}
            />
          </div>

          {/* Code */}
          <div className="text-center space-y-1">
            <p className={`font-mono font-extrabold text-base tracking-widest ${meta.codeClass}`}>
              {state.code}
            </p>
            <p className="text-xs text-slate-500">
              Xuất trình tại barrier cổng vào/ra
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
    method: 'MOCK_QR' | 'CASH' | 'MOCK_VNPAY'
  ) => {
    let txnRef = `TXN-${method.replace('MOCK_', '')}-${Math.floor(Math.random() * 90000 + 10000)}`;
    let paidAt = new Date().toISOString();

    if (apiClient.hasRealToken()) {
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
  }, []);

  // ── Derived data ────────────────────────────────────────────────────────────
  const upcomingReservation = reservations.find(
    (r) => r.status === 'CONFIRMED' && new Date(r.end_at) > new Date()
  ) || null;

  const recentInvoice = invoices.find((i) => i.status === 'UNPAID') || invoices[0] || null;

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
              onPayInvoice={handlePayInvoice}
            />
          </div>
        );

      case 'pricing':
        return (
          <CustomerPricingView
            pricingRules={pricingRules}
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

      {/* Global QR Modal */}
      <QRModal state={qrModal} onClose={handleCloseQRModal} />
    </div>
  );
};
