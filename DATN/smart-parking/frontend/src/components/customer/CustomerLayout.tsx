import React, { useState, useCallback, useMemo } from 'react';
import { X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

import { CustomerNavbar, CustomerTab } from './CustomerNavbar';
import { CustomerHomeView } from './CustomerHomeView';
import { CustomerBookingView } from './CustomerBookingView';
import { CustomerVehiclesView } from './CustomerVehiclesView';
import { CustomerReservationsView } from './CustomerReservationsView';
import { CustomerInvoicesView } from './CustomerInvoicesView';
import { CustomerPricingView } from './CustomerPricingView';

import {
  User, Vehicle, ParkingSlot, ParkingSession,
  Reservation, Invoice, PricingRule, VehicleType, VehicleStateInfo, QRKind,
} from '../../types';

// Seed đặt chỗ gốc của hệ thống (dùng chung với Staff/Admin) để đồng bộ kho dữ liệu
import { initialReservations } from '../../mock/adminMockData';

// ─── Seed Data ────────────────────────────────────────────────────────────────

const CUSTOMER_USER: User = {
  id: 'usr-cust-01',
  email: 'customer01@gmail.com',
  full_name: 'Lê Minh Khách Hàng',
  phone_number: '0912345678',
  status: 'ACTIVE',
  roles: [{ id: 3, code: 'CUSTOMER', name: 'Khách hàng' }],
  created_at: '2024-01-15T07:00:00Z',
};

const SEED_VEHICLES: Vehicle[] = [
  {
    id: 'veh-001',
    user_id: 'usr-cust-01',
    plate_number: '30A-888.88',
    plate_normalized: '30A88888',
    type: 'CAR_4_SEAT',
    brand_model: 'Mazda 3 Sedan',
    color: 'Trắng ngọc trai',
    owner_name: 'Lê Minh Khách Hàng',
    owner_email: 'customer01@gmail.com',
    created_at: '2024-01-15T07:00:00Z',
  },
  {
    id: 'veh-002',
    user_id: 'usr-cust-01',
    plate_number: '29V1-678.90',
    plate_normalized: '29V167890',
    type: 'MOTORBIKE',
    brand_model: 'Honda SH 160i',
    color: 'Xanh navy',
    owner_name: 'Lê Minh Khách Hàng',
    owner_email: 'customer01@gmail.com',
    created_at: '2024-01-15T07:00:00Z',
  },
];

const SEED_PRICING_RULES: PricingRule[] = [
  {
    id: 'pr-01', parking_lot_id: 'lot-01', name: 'Xe máy giờ hành chính',
    vehicle_type: 'MOTORBIKE', calculation_type: 'HOURLY',
    rate: 5000, block_minutes: 60, grace_period_minutes: 15,
    min_fee: 5000, max_fee_per_day: 50000,
    effective_from: '2025-01-01T00:00:00Z', is_active: true,
  },
  {
    id: 'pr-02', parking_lot_id: 'lot-01', name: 'Ô tô 4 chỗ giờ hành chính',
    vehicle_type: 'CAR_4_SEAT', calculation_type: 'HOURLY',
    rate: 20000, block_minutes: 60, grace_period_minutes: 15,
    min_fee: 20000, max_fee_per_day: 180000,
    effective_from: '2025-01-01T00:00:00Z', is_active: true,
  },
  {
    id: 'pr-03', parking_lot_id: 'lot-01', name: 'Ô tô 7 chỗ giờ hành chính',
    vehicle_type: 'CAR_7_SEAT', calculation_type: 'HOURLY',
    rate: 25000, block_minutes: 60, grace_period_minutes: 15,
    min_fee: 25000, max_fee_per_day: 220000,
    effective_from: '2025-01-01T00:00:00Z', is_active: true,
  },
];

// Generate demo slot grid (B1: A01-A20, B01-B20; B2: C01-C20, D01-D20)
function generateSlots(): ParkingSlot[] {
  const stored = localStorage.getItem('sp_admin_slots');
  if (stored) {
    try { return JSON.parse(stored) as ParkingSlot[]; } catch { /* ignore */ }
  }

  const slots: ParkingSlot[] = [];
  const zones = [
    { prefix: 'A', zoneId: 'zone-A', zoneName: 'Khu A', floorName: 'Tầng Hầm B1', type: 'CAR_4_SEAT' as VehicleType, count: 10 },
    { prefix: 'B', zoneId: 'zone-B', zoneName: 'Khu B', floorName: 'Tầng Hầm B1', type: 'MOTORBIKE' as VehicleType, count: 15 },
    { prefix: 'C', zoneId: 'zone-C', zoneName: 'Khu C', floorName: 'Tầng Hầm B2', type: 'CAR_4_SEAT' as VehicleType, count: 10 },
    { prefix: 'D', zoneId: 'zone-D', zoneName: 'Khu D', floorName: 'Tầng Hầm B2', type: 'CAR_7_SEAT' as VehicleType, count: 8 },
  ];

  zones.forEach(({ prefix, zoneId, zoneName, floorName, type, count }) => {
    for (let i = 1; i <= count; i++) {
      const statusRng = Math.random();
      const status: ParkingSlot['status'] =
        statusRng < 0.45 ? 'AVAILABLE'
        : statusRng < 0.68 ? 'OCCUPIED'
        : statusRng < 0.80 ? 'PENDING'
        : statusRng < 0.90 ? 'CONFIRMED'
        : 'MAINTENANCE';
      slots.push({
        id: `slot-${prefix}${i.toString().padStart(2, '0')}`,
        zone_id: zoneId,
        code: `${prefix}${i.toString().padStart(2, '0')}`,
        vehicle_type: type,
        status,
        zone_name: zoneName,
        floor_name: floorName,
      });
    }
  });
  return slots;
}

function generateActiveSession(vehicles: Vehicle[]): ParkingSession | null {
  const stored = localStorage.getItem('sp_customer_active_session');
  if (stored === 'null') return null;
  if (stored) {
    try { return JSON.parse(stored) as ParkingSession; } catch { /* ignore */ }
  }
  // Default: mock an active session started 70 minutes ago
  const entryTime = new Date(Date.now() - 70 * 60 * 1000).toISOString();
  return {
    id: 'sess-demo-01',
    session_code: 'SES-20250108-001',
    vehicle_id: vehicles[0]?.id || 'veh-001',
    slot_id: 'slot-A03',
    entry_at: entryTime,
    status: 'OPEN',
    plate_number: vehicles[0]?.plate_number || '30A-888.88',
    slot_code: 'A03',
    vehicle_type: 'CAR_4_SEAT',
  };
}

function generateUpcomingReservation(vehicles: Vehicle[]): Reservation | null {
  const stored = localStorage.getItem('sp_customer_upcoming_res');
  if (stored === 'null') return null;
  if (stored) {
    try { return JSON.parse(stored) as Reservation; } catch { /* ignore */ }
  }
  const startAt = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString();
  const endAt = new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString();
  return {
    id: 'rsv-demo-01',
    reservation_code: 'RSV-20250108-001',
    user_id: 'usr-cust-01',
    vehicle_id: vehicles[1]?.id || 'veh-002',
    slot_id: 'slot-B05',
    start_at: startAt,
    end_at: endAt,
    check_in_deadline: new Date(new Date(startAt).getTime() + 15 * 60 * 1000).toISOString(),
    status: 'CONFIRMED',
    plate_number: vehicles[1]?.plate_number || '29V1-678.90',
    slot_code: 'B05',
    created_at: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
  };
}

function generateReservations(vehicles: Vehicle[]): Reservation[] {
  const stored = localStorage.getItem('sp_customer_reservations');
  if (stored) {
    try { return JSON.parse(stored) as Reservation[]; } catch { /* ignore */ }
  }
  const upcoming = generateUpcomingReservation(vehicles);
  const base: Reservation[] = [
    {
      id: 'rsv-hist-01',
      reservation_code: 'RSV-20250105-003',
      user_id: 'usr-cust-01',
      vehicle_id: vehicles[0]?.id,
      slot_id: 'slot-A07',
      start_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
      end_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000).toISOString(),
      status: 'CHECKED_IN',
      plate_number: vehicles[0]?.plate_number,
      slot_code: 'A07',
      created_at: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'rsv-hist-02',
      reservation_code: 'RSV-20250103-001',
      user_id: 'usr-cust-01',
      vehicle_id: vehicles[1]?.id,
      slot_id: 'slot-B10',
      start_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
      end_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000 + 1 * 60 * 60 * 1000).toISOString(),
      status: 'CANCELLED',
      cancellation_reason: 'Khách hàng chủ động hủy',
      plate_number: vehicles[1]?.plate_number,
      slot_code: 'B10',
      created_at: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString(),
    },
  ];
  if (upcoming) base.unshift(upcoming);
  return base;
}

function generateInvoices(vehicles: Vehicle[]): Invoice[] {
  const stored = localStorage.getItem('sp_customer_invoices');
  if (stored) {
    try { return JSON.parse(stored) as Invoice[]; } catch { /* ignore */ }
  }
  return [
    {
      id: 'inv-cust-01',
      invoice_code: 'INV-20250105-001',
      session_id: 'sess-hist-01',
      pricing_snapshot: { rate: 20000, vehicle_type: 'CAR_4_SEAT' },
      duration_minutes: 95,
      subtotal: 40000,
      discount: 0,
      total_amount: 40000,
      status: 'UNPAID',
      issued_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
      plate_number: vehicles[0]?.plate_number,
      session_code: 'SES-20250105-001',
    },
    {
      id: 'inv-cust-02',
      invoice_code: 'INV-20250103-002',
      session_id: 'sess-hist-02',
      pricing_snapshot: { rate: 5000, vehicle_type: 'MOTORBIKE' },
      duration_minutes: 185,
      subtotal: 15000,
      discount: 0,
      total_amount: 15000,
      status: 'PAID',
      issued_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
      paid_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000 + 10 * 60 * 1000).toISOString(),
      payment_method: 'MOCK_QR',
      transaction_ref: 'TXN-MOMO-7729',
      plate_number: vehicles[1]?.plate_number,
      session_code: 'SES-20250103-002',
    },
  ];
}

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
  CONFIRM: {
    badge: 'QR XÁC NHẬN ĐẶT CHỖ',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
    boxClass: 'border-amber-500',
    codeClass: 'text-amber-800',
    buttonClass: 'bg-amber-600 hover:bg-amber-700',
    steps: [
      'Mã này dùng để nhân viên duyệt yêu cầu đặt chỗ của bạn.',
      'Xuất trình tại quầy để ô đỗ chuyển sang trạng thái ĐÃ XÁC NHẬN.',
      'Sau khi duyệt, mã QR vào cổng sẽ xuất hiện trong mục "Xe của tôi".',
    ],
  },
  ENTRY: {
    badge: 'QR VÀO CỔNG',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-300',
    boxClass: 'border-sky-500',
    codeClass: 'text-sky-800',
    buttonClass: 'bg-sky-600 hover:bg-sky-700',
    steps: [
      'Chỉ hợp lệ khi đặt chỗ đã được nhân viên duyệt tại quầy.',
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
              {state.kind === 'CONFIRM' ? 'Xuất trình tại quầy để duyệt' : 'Xuất trình tại barrier cổng vào/ra'}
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
}

export const CustomerLayout: React.FC<CustomerLayoutProps> = ({
  currentUser = CUSTOMER_USER,
  onLogout,
  onSwitchToAdmin,
}) => {
  // ── Tab state ──────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<CustomerTab>('home');

  // ── Core state from localStorage ──────────────────────────────────────────
  const [vehicles, setVehicles] = useState<Vehicle[]>(() => {
    try {
      const s = localStorage.getItem('sp_customer_vehicles');
      return s ? JSON.parse(s) : SEED_VEHICLES;
    } catch { return SEED_VEHICLES; }
  });

  const [slots, setSlots] = useState<ParkingSlot[]>(() => generateSlots());

  const [activeSession] = useState<ParkingSession | null>(() =>
    generateActiveSession(SEED_VEHICLES)
  );

  const [reservations, setReservations] = useState<Reservation[]>(() =>
    generateReservations(SEED_VEHICLES)
  );

  const [invoices, setInvoices] = useState<Invoice[]>(() =>
    generateInvoices(SEED_VEHICLES)
  );

  const [pricingRules] = useState<PricingRule[]>(SEED_PRICING_RULES);

  // ── QR Modal state ─────────────────────────────────────────────────────────
  const [qrModal, setQRModal] = useState<QRModalState>({
    isOpen: false, code: '', title: '', subtitle: '', kind: 'CONFIRM',
  });

  const handleOpenQRModal = useCallback(
    (code: string, title: string, subtitle: string, kind: QRKind = 'CONFIRM') => {
      setQRModal({ isOpen: true, code, title, subtitle, kind });
    },
    []
  );

  const handleCloseQRModal = useCallback(() => {
    setQRModal((prev) => ({ ...prev, isOpen: false }));
  }, []);

  // ── Vehicles handlers ──────────────────────────────────────────────────────
  const handleAddVehicle = useCallback((newVehicle: Omit<Vehicle, 'id' | 'created_at'>) => {
    const v: Vehicle = {
      ...newVehicle,
      id: `veh-${Date.now()}`,
      created_at: new Date().toISOString(),
    };
    setVehicles((prev) => {
      const updated = [...prev, v];
      localStorage.setItem('sp_customer_vehicles', JSON.stringify(updated));
      return updated;
    });
  }, []);

  const handleDeleteVehicle = useCallback((vehicleId: string) => {
    setVehicles((prev) => {
      const updated = prev.filter((v) => v.id !== vehicleId);
      localStorage.setItem('sp_customer_vehicles', JSON.stringify(updated));
      return updated;
    });
  }, []);

  // ── Booking (Reservation) handlers ────────────────────────────────────────

  // Đồng bộ một lượt đặt chỗ sang kho dữ liệu dùng chung (Staff/Admin đọc từ đây)
  const writeSharedReservation = useCallback((res: Reservation) => {
    try {
      const raw = localStorage.getItem('sp_admin_reservations');
      const list: Reservation[] = raw ? JSON.parse(raw) : initialReservations;
      const idx = list.findIndex((r) => r.id === res.id);
      if (idx >= 0) list[idx] = res;
      else list.unshift(res);
      localStorage.setItem('sp_admin_reservations', JSON.stringify(list));
    } catch {
      /* ignore */
    }
  }, []);

  const handleConfirmBooking = useCallback((bookingData: {
    reservation_code: string;
    confirm_code: string;
    entry_code: string;
    slot_id: string;
    vehicle_id: string;
    plate_number: string;
    start_at: string;
    end_at: string;
    slot_code: string;
  }) => {
    const newRes: Reservation = {
      id: `rsv-${Date.now()}`,
      reservation_code: bookingData.reservation_code,
      confirm_code: bookingData.confirm_code,
      entry_code: bookingData.entry_code,
      user_id: currentUser.id,
      vehicle_id: bookingData.vehicle_id,
      slot_id: bookingData.slot_id,
      start_at: bookingData.start_at,
      end_at: bookingData.end_at,
      check_in_deadline: new Date(
        new Date(bookingData.start_at).getTime() + 15 * 60 * 1000
      ).toISOString(),
      // Khách vừa đặt trước → chờ nhân viên duyệt mã đặt chỗ tại quầy
      status: 'PENDING',
      user_name: currentUser.full_name,
      plate_number: bookingData.plate_number,
      slot_code: bookingData.slot_code,
      created_at: new Date().toISOString(),
    };

    // 1. Lưu vào danh sách đặt chỗ của khách
    setReservations((prev) => {
      const updated = [newRes, ...prev];
      localStorage.setItem('sp_customer_reservations', JSON.stringify(updated));
      return updated;
    });

    // 2. Đồng bộ sang kho dùng chung để Staff/Admin tra cứu được mã & biển số
    writeSharedReservation(newRes);

    // 3. Ô đỗ sang trạng thái ĐANG XÁC NHẬN (PENDING) → chặn xe khác đặt trùng ô,
    //    chờ nhân viên duyệt mã đặt trước để chuyển sang ĐÃ XÁC NHẬN (CONFIRMED)
    setSlots((prev) => {
      const updated = prev.map((s) =>
        s.id === newRes.slot_id
          ? { ...s, status: 'PENDING' as const, current_plate_number: newRes.plate_number }
          : s
      );
      localStorage.setItem('sp_admin_slots', JSON.stringify(updated));
      return updated;
    });
  }, [currentUser.id, currentUser.full_name, writeSharedReservation]);

  const handleCancelReservation = useCallback((reservationId: string) => {
    const target = reservations.find((r) => r.id === reservationId);

    const updated = reservations.map((r) =>
      r.id === reservationId
        ? { ...r, status: 'CANCELLED' as const, cancellation_reason: 'Khách hàng chủ động hủy' }
        : r
    );
    setReservations(updated);
    localStorage.setItem('sp_customer_reservations', JSON.stringify(updated));

    // Đồng bộ trạng thái hủy sang kho dùng chung
    const cancelled = updated.find((r) => r.id === reservationId);
    if (cancelled) writeSharedReservation(cancelled);

    // Giải phóng ô đỗ nếu không còn lượt đặt chỗ hoạt động nào khác giữ ô này
    if (target?.slot_id) {
      const stillActive = updated.some(
        (r) =>
          r.slot_id === target.slot_id &&
          r.id !== reservationId &&
          (r.status === 'PENDING' || r.status === 'CONFIRMED')
      );
      if (!stillActive) {
        setSlots((prev) => {
          const next = prev.map((s) =>
            s.id === target.slot_id && (s.status === 'PENDING' || s.status === 'CONFIRMED')
              ? { ...s, status: 'AVAILABLE' as const, current_plate_number: undefined }
              : s
          );
          localStorage.setItem('sp_admin_slots', JSON.stringify(next));
          return next;
        });
      }
    }
  }, [reservations, writeSharedReservation]);

  // ── Invoice handlers ───────────────────────────────────────────────────────
  const handlePayInvoice = useCallback((
    invoiceId: string,
    method: 'MOCK_QR' | 'CASH' | 'MOCK_VNPAY'
  ) => {
    const txnRef = `TXN-${method.replace('MOCK_', '')}-${Math.floor(Math.random() * 90000 + 10000)}`;
    setInvoices((prev) => {
      const updated = prev.map((inv) =>
        inv.id === invoiceId
          ? {
              ...inv,
              status: 'PAID' as const,
              paid_at: new Date().toISOString(),
              payment_method: method,
              transaction_ref: txnRef,
            }
          : inv
      );
      localStorage.setItem('sp_customer_invoices', JSON.stringify(updated));
      return updated;
    });
  }, []);

  // ── Derived data ────────────────────────────────────────────────────────────
  const upcomingReservation = reservations.find(
    (r) => (r.status === 'PENDING' || r.status === 'CONFIRMED') && new Date(r.end_at) > new Date()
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

    // Ưu tiên 2: xe đang có lượt đặt chỗ hoạt động → Đang xác nhận (PENDING) / Đã xác nhận (CONFIRMED)
    reservations.forEach((r) => {
      const isActive =
        (r.status === 'PENDING' || r.status === 'CONFIRMED') &&
        new Date(r.end_at).getTime() > now;
      if (isActive && !map[r.vehicle_id]) {
        map[r.vehicle_id] = {
          status: r.status === 'PENDING' ? 'PENDING' : 'CONFIRMED',
          slot_code: r.slot_code,
          reservation: r,
        };
      }
    });

    return map;
  }, [reservations, activeSession]);

  const unreadNotifCount = 2; // Static for demo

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
            onPayNow={handlePayInvoice}
          />
        );

      case 'booking':
        return (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
            <CustomerBookingView
              slots={slots}
              myVehicles={vehicles}
              pricingRules={pricingRules}
              existingReservations={reservations}
              vehicleStates={vehicleStates}
              onConfirmBooking={handleConfirmBooking}
              onOpenQRModal={handleOpenQRModal}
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
        unreadCount={unreadNotifCount}
      />

      <main className="pb-10">
        {renderContent()}
      </main>

      {/* Global QR Modal */}
      <QRModal state={qrModal} onClose={handleCloseQRModal} />
    </div>
  );
};
