import React, { useState, useEffect } from 'react';
import { AdminSidebar, AdminTab } from './AdminSidebar';
import { AdminHeader } from './AdminHeader';
import { DashboardView } from './DashboardView';
import { ParkingLotsView } from './ParkingLotsView';
import { FloorsZonesView } from './FloorsZonesView';
import { ParkingSlotsView } from './ParkingSlotsView';
import { VehiclesView } from './VehiclesView';
import { UsersView } from './UsersView';
import { SessionsView } from './SessionsView';
import { ReservationsView } from './ReservationsView';
import { PaymentsView } from './PaymentsView';
import { PricingRulesView } from './PricingRulesView';
import { ReportsView } from './ReportsView';
import { AuditLogsView } from './AuditLogsView';
import { SettingsView } from './SettingsView';
import { StaffGateConsole } from './StaffGateConsole';
import { ReservationReviewConsole } from './ReservationReviewConsole';

import {
  initialParkingLots,
  initialFloors,
  initialZones,
  initialSlots,
  initialVehicles,
  initialUsers,
  initialPricingRules,
  initialReservations,
  initialSessions,
  initialInvoices,
  initialAuditLogs,
  initialSystemSettings,
} from '../../mock/adminMockData';

import {
  ParkingLot,
  ParkingFloor,
  ParkingZone,
  ParkingSlot,
  Vehicle,
  User,
  PricingRule,
  Reservation,
  ParkingSession,
  Invoice,
  AuditLog,
  AdminDashboardMetrics,
  SystemSettings,
  HealthStatus,
  SlotStatus,
} from '../../types';

interface AdminLayoutProps {
  currentUser: User | null;
  onLogout: () => void;
  health: HealthStatus | null;
  onRefreshHealth: () => void;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  currentUser,
  onLogout,
  health,
  onRefreshHealth,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Core Data States
  const [lots, setLots] = useState<ParkingLot[]>(() => {
    const saved = localStorage.getItem('sp_admin_lots');
    return saved ? JSON.parse(saved) : initialParkingLots;
  });

  const [floors, setFloors] = useState<ParkingFloor[]>(() => {
    const saved = localStorage.getItem('sp_admin_floors');
    return saved ? JSON.parse(saved) : initialFloors;
  });

  const [zones, setZones] = useState<ParkingZone[]>(() => {
    const saved = localStorage.getItem('sp_admin_zones');
    return saved ? JSON.parse(saved) : initialZones;
  });

  const [slots, setSlots] = useState<ParkingSlot[]>(() => {
    const saved = localStorage.getItem('sp_admin_slots');
    return saved ? JSON.parse(saved) : initialSlots;
  });

  const [vehicles, setVehicles] = useState<Vehicle[]>(() => {
    const saved = localStorage.getItem('sp_admin_vehicles');
    return saved ? JSON.parse(saved) : initialVehicles;
  });

  const [users, setUsers] = useState<User[]>(() => {
    const saved = localStorage.getItem('sp_admin_users');
    return saved ? JSON.parse(saved) : initialUsers;
  });

  const [pricingRules, setPricingRules] = useState<PricingRule[]>(() => {
    const saved = localStorage.getItem('sp_admin_pricing');
    return saved ? JSON.parse(saved) : initialPricingRules;
  });

  const [reservations, setReservations] = useState<Reservation[]>(() => {
    const saved = localStorage.getItem('sp_admin_reservations');
    return saved ? JSON.parse(saved) : initialReservations;
  });

  const [sessions, setSessions] = useState<ParkingSession[]>(() => {
    const saved = localStorage.getItem('sp_admin_sessions');
    return saved ? JSON.parse(saved) : initialSessions;
  });

  const [invoices, setInvoices] = useState<Invoice[]>(() => {
    const saved = localStorage.getItem('sp_admin_invoices');
    return saved ? JSON.parse(saved) : initialInvoices;
  });

  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => {
    const saved = localStorage.getItem('sp_admin_logs');
    return saved ? JSON.parse(saved) : initialAuditLogs;
  });

  const [settings, setSettings] = useState<SystemSettings>(() => {
    const saved = localStorage.getItem('sp_admin_settings');
    return saved ? JSON.parse(saved) : initialSystemSettings;
  });

  // Persist state changes
  useEffect(() => {
    localStorage.setItem('sp_admin_slots', JSON.stringify(slots));
    localStorage.setItem('sp_admin_sessions', JSON.stringify(sessions));
    localStorage.setItem('sp_admin_invoices', JSON.stringify(invoices));
    localStorage.setItem('sp_admin_logs', JSON.stringify(auditLogs));
    localStorage.setItem('sp_admin_lots', JSON.stringify(lots));
    localStorage.setItem('sp_admin_floors', JSON.stringify(floors));
    localStorage.setItem('sp_admin_zones', JSON.stringify(zones));
    localStorage.setItem('sp_admin_vehicles', JSON.stringify(vehicles));
    localStorage.setItem('sp_admin_users', JSON.stringify(users));
    localStorage.setItem('sp_admin_pricing', JSON.stringify(pricingRules));
    localStorage.setItem('sp_admin_reservations', JSON.stringify(reservations));
    localStorage.setItem('sp_admin_settings', JSON.stringify(settings));
  }, [slots, sessions, invoices, auditLogs, lots, floors, zones, vehicles, users, pricingRules, reservations, settings]);

  // Compute 8 KPI Metrics dynamically
  const totalSlots = slots.length;
  const availableSlots = slots.filter((s) => s.status === 'AVAILABLE').length;
  const occupiedSlots = slots.filter((s) => s.status === 'OCCUPIED').length;
  const maintenanceSlots = slots.filter((s) => s.status === 'MAINTENANCE').length;
  // Ô đang giữ chỗ cho đặt trước: gồm cả ĐANG XÁC NHẬN (PENDING) và ĐÃ XÁC NHẬN (CONFIRMED)
  const reservedSlots = slots.filter((s) => s.status === 'PENDING' || s.status === 'CONFIRMED').length;
  const currentlyParked = sessions.filter((s) => s.status === 'OPEN').length;
  const todayRevenue = invoices
    .filter((i) => i.status === 'PAID')
    .reduce((sum, i) => sum + i.total_amount, 0);
  const entriesToday = sessions.length;
  const exitsToday = sessions.filter((s) => s.status === 'CLOSED').length;
  const occupancyRate = totalSlots > 0 ? Math.round(((occupiedSlots + reservedSlots) / totalSlots) * 100) : 0;

  const metrics: AdminDashboardMetrics = {
    total_slots: totalSlots,
    available_slots: availableSlots,
    occupied_slots: occupiedSlots,
    maintenance_slots: maintenanceSlots,
    reserved_slots: reservedSlots,
    currently_parked: currentlyParked,
    today_revenue: todayRevenue,
    entries_today: entriesToday,
    exits_today: exitsToday,
    occupancy_rate: occupancyRate,
  };

  // Log action helper
  const addAuditLog = (action: string, entityType: string, entityId: string, details: string) => {
    const newLog: AuditLog = {
      id: Date.now(),
      actor_name: currentUser?.full_name || 'Trần Quản Trị',
      actor_email: currentUser?.email || 'admin@parking.vn',
      actor_role: 'ADMIN',
      action,
      entity_type: entityType,
      entity_id: entityId,
      details,
      ip_address: '192.168.1.10',
      created_at: new Date().toISOString(),
    };
    setAuditLogs((prev) => [newLog, ...prev]);
  };

  // Handlers for Slot Updates
  const handleUpdateSlotStatus = (slotId: string, newStatus: SlotStatus) => {
    setSlots((prev) =>
      prev.map((s) => {
        if (s.id === slotId) {
          return {
            ...s,
            status: newStatus,
            current_plate_number: newStatus === 'AVAILABLE' ? undefined : s.current_plate_number,
          };
        }
        return s;
      })
    );
    const target = slots.find((s) => s.id === slotId);
    addAuditLog(
      'ĐỔI_TRẠNG_THÁI_Ô',
      'ParkingSlot',
      slotId,
      `Chuyển ô ${target?.code} sang trạng thái ${newStatus}`
    );
  };

  const handleAddSlot = (newSlotData: Omit<ParkingSlot, 'id'>) => {
    const id = 'slot-' + Date.now();
    const newSlot: ParkingSlot = {
      ...newSlotData,
      id,
    };
    setSlots((prev) => [...prev, newSlot]);
    addAuditLog('TẠO_Ô_ĐỖ', 'ParkingSlot', id, `Tạo mới ô đỗ ${newSlot.code} (${newSlot.vehicle_type})`);
  };

  // Handlers for Lots
  const handleAddLot = (lotData: Omit<ParkingLot, 'id'>) => {
    const id = 'lot-' + Date.now();
    const newLot: ParkingLot = { ...lotData, id };
    setLots((prev) => [...prev, newLot]);
    addAuditLog('TẠO_BÃI_ĐỖ', 'ParkingLot', id, `Khởi tạo bãi đỗ mới: ${newLot.name}`);
  };

  const handleUpdateLotStatus = (lotId: string, status: ParkingLot['status']) => {
    setLots((prev) => prev.map((l) => (l.id === lotId ? { ...l, status } : l)));
    addAuditLog('ĐỔI_TRẠNG_THÁI_BÃI', 'ParkingLot', lotId, `Đổi trạng thái bãi sang ${status}`);
  };

  // Handlers for Floors & Zones
  const handleAddFloor = (floorData: Omit<ParkingFloor, 'id'>) => {
    const id = 'floor-' + Date.now();
    setFloors((prev) => [...prev, { ...floorData, id }]);
    addAuditLog('TẠO_TẦNG', 'ParkingFloor', id, `Tạo mới sàn: ${floorData.name}`);
  };

  const handleAddZone = (zoneData: Omit<ParkingZone, 'id'>) => {
    const id = 'zone-' + Date.now();
    setZones((prev) => [...prev, { ...zoneData, id }]);
    addAuditLog('TẠO_KHU_VỰC', 'ParkingZone', id, `Tạo mới khu vực: ${zoneData.name}`);
  };

  // Handlers for Vehicles
  const handleAddVehicle = (vehicleData: Omit<Vehicle, 'id' | 'created_at'>) => {
    const id = 'veh-' + Date.now();
    const newVeh: Vehicle = {
      ...vehicleData,
      id,
      created_at: new Date().toISOString(),
    };
    setVehicles((prev) => [newVeh, ...prev]);
    addAuditLog('ĐĂNG_KÝ_XE', 'Vehicle', id, `Đăng ký xe biển ${newVeh.plate_number} cho ${newVeh.owner_name}`);
  };

  // Handlers for Users
  const handleAddUser = (userData: Omit<User, 'id' | 'created_at'>) => {
    const id = 'user-' + Date.now();
    const newUser: User = {
      ...userData,
      id,
      created_at: new Date().toISOString(),
    };
    setUsers((prev) => [newUser, ...prev]);
    addAuditLog('TẠO_NGƯỜI_DÙNG', 'User', id, `Thêm tài khoản ${newUser.full_name} (${newUser.email})`);
  };

  const handleToggleUserStatus = (userId: string) => {
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === userId) {
          const newStatus = u.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE';
          addAuditLog('KHÓA_MỞ_TÀI_KHOẢN', 'User', userId, `Đổi trạng thái ${u.email} sang ${newStatus}`);
          return { ...u, status: newStatus };
        }
        return u;
      })
    );
  };

  const handleChangeUserRole = (userId: string, newRoleCode: 'ADMIN' | 'STAFF' | 'CUSTOMER') => {
    const roleName =
      newRoleCode === 'ADMIN' ? 'Quản trị viên' : newRoleCode === 'STAFF' ? 'Nhân viên vận hành' : 'Khách hàng';
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === userId) {
          addAuditLog('ĐỔI_VAI_TRÒ', 'User', userId, `Gán vai trò ${newRoleCode} cho ${u.email}`);
          return {
            ...u,
            roles: [{ id: newRoleCode === 'ADMIN' ? 1 : newRoleCode === 'STAFF' ? 2 : 3, code: newRoleCode, name: roleName }],
          };
        }
        return u;
      })
    );
  };

  // Handlers for Pricing Rules
  const handleAddPricingRule = (ruleData: Omit<PricingRule, 'id'>) => {
    const id = 'rule-' + Date.now();
    setPricingRules((prev) => [...prev, { ...ruleData, id }]);
    addAuditLog('TẠO_QUY_TẮC_GIÁ', 'PricingRule', id, `Tạo biểu giá mới: ${ruleData.name}`);
  };

  const handleToggleRuleStatus = (ruleId: string) => {
    setPricingRules((prev) =>
      prev.map((r) => {
        if (r.id === ruleId) {
          const nextActive = !r.is_active;
          addAuditLog('BẬT_TẮT_QUY_TẮC_GIÁ', 'PricingRule', ruleId, `Đổi trạng thái ${r.name} sang ${nextActive}`);
          return { ...r, is_active: nextActive };
        }
        return r;
      })
    );
  };

  // Handlers for Sessions & Invoices
  const handleForceCloseSession = (sessionId: string) => {
    const targetSession = sessions.find((s) => s.id === sessionId);
    if (!targetSession) return;

    setSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, status: 'CLOSED', exit_at: new Date().toISOString() } : s))
    );

    // Free the slot
    if (targetSession.slot_id) {
      setSlots((prev) =>
        prev.map((slot) =>
          slot.id === targetSession.slot_id ? { ...slot, status: 'AVAILABLE', current_plate_number: undefined } : slot
        )
      );
    }

    addAuditLog('ĐÓNG_PHIÊN_THỦ_CÔNG', 'ParkingSession', sessionId, `Admin đóng phiên ${targetSession.session_code}`);
  };

  // ── Duyệt / Từ chối đặt trước ──────────────────────────────────────────────

  // Đồng bộ thay đổi lượt đặt chỗ sang app khách hàng (kho sp_customer_reservations)
  const syncReservationToCustomer = (res: Reservation) => {
    try {
      const raw = localStorage.getItem('sp_customer_reservations');
      const list: Reservation[] = raw ? JSON.parse(raw) : [];
      const idx = list.findIndex((r) => r.id === res.id);
      if (idx >= 0) list[idx] = { ...list[idx], ...res };
      else list.unshift(res);
      localStorage.setItem('sp_customer_reservations', JSON.stringify(list));
    } catch {
      /* ignore */
    }
  };

  const handleApproveReservation = (reservationId: string) => {
    const target = reservations.find((r) => r.id === reservationId);
    if (!target) return;

    // 1. Đặt chỗ chuyển sang ĐÃ XÁC NHẬN → cấp hiệu lực cho mã QR vào cổng
    const approved: Reservation = { ...target, status: 'CONFIRMED' };
    setReservations((prev) => prev.map((r) => (r.id === reservationId ? approved : r)));

    // 2. Ô đỗ chuyển từ ĐANG XÁC NHẬN (PENDING) sang ĐÃ XÁC NHẬN (CONFIRMED) — giữ ô cho xe
    if (target.slot_id) {
      setSlots((prev) =>
        prev.map((s) =>
          s.id === target.slot_id && (s.status === 'PENDING' || s.status === 'CONFIRMED')
            ? { ...s, status: 'CONFIRMED', current_plate_number: target.plate_number }
            : s
        )
      );
    }

    // 3. Đồng bộ sang app khách hàng để khách lấy được QR vào cổng
    syncReservationToCustomer(approved);

    addAuditLog(
      'DUYET_DAT_TRUOC',
      'Reservation',
      reservationId,
      `Duyệt đặt chỗ ${target.reservation_code} → Ô ${target.slot_code} chuyển ĐÃ XÁC NHẬN`
    );
  };

  const handleRejectReservation = (reservationId: string) => {
    const target = reservations.find((r) => r.id === reservationId);
    if (!target) return;

    // 1. Đặt chỗ bị từ chối → hủy
    const rejected: Reservation = { ...target, status: 'CANCELLED', cancellation_reason: 'Nhân viên từ chối yêu cầu' };
    setReservations((prev) => prev.map((r) => (r.id === reservationId ? rejected : r)));

    // 2. Giải phóng ô đỗ đang giữ chỗ
    if (target.slot_id) {
      setSlots((prev) =>
        prev.map((s) =>
          s.id === target.slot_id && (s.status === 'PENDING' || s.status === 'CONFIRMED')
            ? { ...s, status: 'AVAILABLE', current_plate_number: undefined }
            : s
        )
      );
    }

    // 3. Đồng bộ sang app khách hàng
    syncReservationToCustomer(rejected);

    addAuditLog(
      'TU_CHOI_DAT_TRUOC',
      'Reservation',
      reservationId,
      `Từ chối đặt chỗ ${target.reservation_code} → Giải phóng ô ${target.slot_code}`
    );
  };

  const handleCancelReservation = (reservationId: string) => {
    const target = reservations.find((r) => r.id === reservationId);
    const cancelled: Reservation | undefined = target
      ? { ...target, status: 'CANCELLED', cancellation_reason: 'Admin hủy đặt chỗ' }
      : undefined;
    setReservations((prev) =>
      prev.map((r) => (r.id === reservationId ? { ...r, status: 'CANCELLED' } : r))
    );
    // Giải phóng ô đỗ đang giữ chỗ (ĐANG XÁC NHẬN hoặc ĐÃ XÁC NHẬN)
    if (target?.slot_id) {
      setSlots((prev) =>
        prev.map((slot) =>
          slot.id === target.slot_id && (slot.status === 'PENDING' || slot.status === 'CONFIRMED')
            ? { ...slot, status: 'AVAILABLE', current_plate_number: undefined }
            : slot
        )
      );
    }
    if (cancelled) syncReservationToCustomer(cancelled);
    addAuditLog('HỦY_ĐẶT_CHỖ', 'Reservation', reservationId, `Hủy yêu cầu đặt chỗ ${target?.reservation_code}`);
  };

  const handleMarkInvoiceAsPaid = (invoiceId: string, method: 'CASH' | 'MOCK_QR' | 'MOCK_VNPAY') => {
    setInvoices((prev) =>
      prev.map((inv) => {
        if (inv.id === invoiceId) {
          return {
            ...inv,
            status: 'PAID',
            paid_at: new Date().toISOString(),
            payment_method: method,
            transaction_ref: 'TXN-' + method + '-' + Date.now().toString().slice(-8),
          };
        }
        return inv;
      })
    );
    addAuditLog('THANH_TOÁN_HÓA_ĐƠN', 'Invoice', invoiceId, `Xác nhận thanh toán ${method} cho hóa đơn`);
  };

  const handleMockRefund = (invoiceId: string) => {
    setInvoices((prev) =>
      prev.map((inv) => (inv.id === invoiceId ? { ...inv, status: 'CANCELLED' } : inv))
    );
    addAuditLog('HOÀN_TIỀN_MOCK', 'Invoice', invoiceId, 'Mô phỏng hoàn tiền hóa đơn');
  };

  // ── QR Gate Check-In (Staff Console) ───────────────────────────────────────

  // Đồng bộ phiên gửi xe sang app khách hàng: xe chuyển "Đang gửi xe ở ô xxx" + cấp mã QR rời cổng
  const syncSessionToCustomer = (session: ParkingSession) => {
    try {
      localStorage.setItem('sp_customer_active_session', JSON.stringify(session));
      if (session.reservation_id) {
        const raw = localStorage.getItem('sp_customer_reservations');
        if (raw) {
          const list: Reservation[] = JSON.parse(raw);
          const updated = list.map((r) =>
            r.id === session.reservation_id ? { ...r, status: 'CHECKED_IN' as const } : r
          );
          localStorage.setItem('sp_customer_reservations', JSON.stringify(updated));
        }
      }
    } catch {
      /* ignore */
    }
  };

  const clearCustomerSession = (sessionId: string) => {
    try {
      const raw = localStorage.getItem('sp_customer_active_session');
      if (raw && raw !== 'null') {
        const current: ParkingSession = JSON.parse(raw);
        if (current?.id === sessionId) localStorage.setItem('sp_customer_active_session', 'null');
      }
    } catch {
      /* ignore */
    }
  };

  const handleQRCheckIn = ({
    reservation,
    slot,
    plateNumber,
    isWalkin,
  }: {
    reservation?: Reservation;
    slot: ParkingSlot;
    plateNumber: string;
    isWalkin: boolean;
  }) => {
    const sessionCode =
      'SES-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + Math.floor(1000 + Math.random() * 9000);
    const sessionId = 'ses-gate-' + Date.now();

    const newSession: ParkingSession = {
      id: sessionId,
      session_code: sessionCode,
      vehicle_id: reservation?.vehicle_id || 'veh-walkin',
      slot_id: slot.id,
      reservation_id: reservation?.id,
      entry_at: new Date().toISOString(),
      status: 'OPEN',
      plate_number: plateNumber,
      slot_code: slot.code,
      vehicle_type: slot.vehicle_type,
    };

    // 1. Create session
    setSessions((prev) => [newSession, ...prev]);

    // 2. Mark slot OCCUPIED
    setSlots((prev) =>
      prev.map((s) =>
        s.id === slot.id
          ? { ...s, status: 'OCCUPIED', current_plate_number: plateNumber, current_session_code: sessionCode }
          : s
      )
    );

    // 3. Mark reservation CHECKED_IN
    if (reservation) {
      setReservations((prev) =>
        prev.map((r) => (r.id === reservation.id ? { ...r, status: 'CHECKED_IN' } : r))
      );
      // Đồng bộ sang app khách hàng: xe → "Đang gửi xe ở ô xxx" và cấp mã QR rời cổng
      syncSessionToCustomer(newSession);
    }

    // 4. Audit log
    addAuditLog(
      isWalkin ? 'GATE_CHECKIN_WALKIN' : 'GATE_CHECKIN_QR',
      'ParkingSession',
      sessionId,
      `${isWalkin ? '[Vãng lai]' : '[QR]'} Xe ${plateNumber} vào bãi → Ô ${slot.code} | Mã phiên: ${sessionCode}`
    );
  };

  // ── QR Gate Check-Out (Staff Console) ──────────────────────────────────────
  const handleQRCheckOut = ({
    session,
    fee,
  }: {
    session: ParkingSession;
    fee: number;
  }) => {
    const now = new Date();
    const entryMs = new Date(session.entry_at).getTime();
    const durationMin = Math.max(1, Math.floor((now.getTime() - entryMs) / 60000));
    const invCode =
      'INV-' + now.toISOString().slice(0, 10).replace(/-/g, '') + '-' + Math.floor(1000 + Math.random() * 9000);
    const invoiceId = 'inv-gate-' + Date.now();

    const matchingRule = pricingRules.find((r) => r.vehicle_type === session.vehicle_type);

    // 1. Create invoice
    const newInvoice: Invoice = {
      id: invoiceId,
      invoice_code: invCode,
      session_id: session.id,
      pricing_rule_id: matchingRule?.id,
      pricing_snapshot: {
        rule: matchingRule?.name || 'Biểu giá mặc định',
        rate: matchingRule?.rate || 20000,
        grace_period_minutes: matchingRule?.grace_period_minutes || 15,
        duration_minutes: durationMin,
      },
      duration_minutes: durationMin,
      subtotal: fee,
      discount: 0,
      total_amount: fee,
      status: 'PAID',
      issued_at: now.toISOString(),
      paid_at: now.toISOString(),
      plate_number: session.plate_number,
      session_code: session.session_code,
      payment_method: 'CASH',
      transaction_ref: 'TXN-GATE-' + Date.now().toString().slice(-8),
    };

    setInvoices((prev) => [newInvoice, ...prev]);

    // 2. Close session
    setSessions((prev) =>
      prev.map((s) => (s.id === session.id ? { ...s, status: 'CLOSED', exit_at: now.toISOString() } : s))
    );

    // Xe đã ra khỏi cổng → gỡ phiên gửi xe khỏi app khách hàng
    clearCustomerSession(session.id);

    // 3. Free the slot
    setSlots((prev) =>
      prev.map((s) =>
        s.id === session.slot_id
          ? { ...s, status: 'AVAILABLE', current_plate_number: undefined, current_session_code: undefined }
          : s
      )
    );

    // 4. Audit log
    addAuditLog(
      'GATE_CHECKOUT',
      'Invoice',
      invoiceId,
      `Xe ${session.plate_number} ra bãi → Thu ${fee.toLocaleString('vi-VN')}đ | Giải phóng ô ${session.slot_code} | Hóa đơn: ${invCode}`
    );
  };

  // Simulation: Car Entry
  const handleSimulateCarEntry = () => {    const availableSlot = slots.find((s) => s.status === 'AVAILABLE');
    if (!availableSlot) {
      alert('Tất cả các ô đỗ đều đã kín hoặc bảo trì!');
      return;
    }

    const randomPlates = ['30H-991.23', '29B-556.78', '51G-888.12', '99A-123.99'];
    const plate = randomPlates[Math.floor(Math.random() * randomPlates.length)];
    const sessionCode = 'SES-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + Math.floor(1000 + Math.random() * 9000);
    const sessionId = 'ses-' + Date.now();

    const newSession: ParkingSession = {
      id: sessionId,
      session_code: sessionCode,
      vehicle_id: 'veh-sim',
      slot_id: availableSlot.id,
      entry_at: new Date().toISOString(),
      status: 'OPEN',
      plate_number: plate,
      slot_code: availableSlot.code,
      vehicle_type: availableSlot.vehicle_type,
    };

    setSessions((prev) => [newSession, ...prev]);

    setSlots((prev) =>
      prev.map((s) => (s.id === availableSlot.id ? { ...s, status: 'OCCUPIED', current_plate_number: plate } : s))
    );

    addAuditLog(
      'MÔ_PHỎNG_XE_VÀO',
      'ParkingSession',
      sessionId,
      `Xe ${plate} vào bãi → Phân bổ ô ${availableSlot.code}, Barrier mở`
    );
  };

  // Simulation: Car Exit
  const handleSimulateCarExit = () => {
    const openSession = sessions.find((s) => s.status === 'OPEN');
    if (!openSession) {
      alert('Hiện không có xe nào đang đỗ trong bãi để mô phỏng xe ra!');
      return;
    }

    const now = new Date();
    const duration = 120; // 2 hours
    const fee = 40000;
    const invCode = 'INV-' + now.toISOString().slice(0, 10).replace(/-/g, '') + '-' + Math.floor(1000 + Math.random() * 9000);
    const invoiceId = 'inv-' + Date.now();

    const newInvoice: Invoice = {
      id: invoiceId,
      invoice_code: invCode,
      session_id: openSession.id,
      duration_minutes: duration,
      subtotal: fee,
      discount: 0,
      total_amount: fee,
      status: 'PAID',
      issued_at: now.toISOString(),
      paid_at: now.toISOString(),
      plate_number: openSession.plate_number,
      session_code: openSession.session_code,
      payment_method: 'MOCK_QR',
      transaction_ref: 'TXN-QR-' + Date.now().toString().slice(-8),
      pricing_snapshot: { rule: 'Biểu giá mô phỏng', rate: 20000, duration },
    };

    setInvoices((prev) => [newInvoice, ...prev]);

    // Close session
    setSessions((prev) =>
      prev.map((s) => (s.id === openSession.id ? { ...s, status: 'CLOSED', exit_at: now.toISOString() } : s))
    );

    // Free slot
    setSlots((prev) =>
      prev.map((s) => (s.id === openSession.slot_id ? { ...s, status: 'AVAILABLE', current_plate_number: undefined } : s))
    );

    addAuditLog(
      'MÔ_PHỎNG_XE_RA',
      'Invoice',
      invoiceId,
      `Xe ${openSession.plate_number} ra bãi → Thu ${fee.toLocaleString()} VND, giải phóng ô ${openSession.slot_code}`
    );
  };

  const handleResetSeedData = () => {
    localStorage.clear();
    setSlots(initialSlots);
    setLots(initialParkingLots);
    setFloors(initialFloors);
    setZones(initialZones);
    setVehicles(initialVehicles);
    setUsers(initialUsers);
    setPricingRules(initialPricingRules);
    setReservations(initialReservations);
    setSessions(initialSessions);
    setInvoices(initialInvoices);
    setAuditLogs(initialAuditLogs);
    setSettings(initialSystemSettings);
    alert('Đã khôi phục toàn bộ dữ liệu mẫu!');
  };

  const getTabTitle = () => {
    switch (activeTab) {
      case 'dashboard': return 'Dashboard Tổng Quan';
      case 'gate': return 'Staff Gate Console — Cổng Vào / Ra';
      case 'reservation_review': return 'Console Duyệt Đặt Trước';
      case 'lots': return 'Quản Lý Bãi Đỗ Xe';
      case 'floors_zones': return 'Quản Lý Tầng & Phân Khu';
      case 'slots': return 'Quản Lý Vị Trí Đỗ (Slots)';
      case 'vehicles': return 'Quản Lý Phương Tiện';
      case 'users': return 'Quản Lý Người Dùng & Phân Quyền';
      case 'sessions': return 'Quản Lý Vé Xe & Phiên Gửi';
      case 'reservations': return 'Quản Lý Đặt Chỗ Trước';
      case 'payments': return 'Quản Lý Hóa Đơn & Thu Phí';
      case 'pricing': return 'Quản Lý Cấu Hình Biểu Giá';
      case 'reports': return 'Báo Cáo Thống Kê & Doanh Thu';
      case 'logs': return 'Nhật Ký Thao Tác Hệ Thống';
      case 'settings': return 'Cài Đặt Hệ Thống & Tham Số';
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar */}
      <AdminSidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        currentUser={currentUser}
        onLogout={onLogout}
        isMobileOpen={isMobileMenuOpen}
        setIsMobileOpen={setIsMobileMenuOpen}
      />

      {/* Main Container */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-72">
        {/* Header */}
        <AdminHeader
          currentTabTitle={getTabTitle()}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          health={health}
          onRefreshData={onRefreshHealth}
          onSimulateVehicleEntry={handleSimulateCarEntry}
          onSimulateVehicleExit={handleSimulateCarExit}
        />

        {/* Content Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView
              slots={slots}
              sessions={sessions}
              invoices={invoices}
              metrics={metrics}
              onNavigateToSlots={() => setActiveTab('slots')}
              onNavigateToSessions={() => setActiveTab('sessions')}
              onNavigateToPayments={() => setActiveTab('payments')}
            />
          )}

          {activeTab === 'gate' && (
            <StaffGateConsole
              slots={slots}
              reservations={reservations}
              sessions={sessions}
              vehicles={vehicles}
              pricingRules={pricingRules}
              onCheckIn={handleQRCheckIn}
              onCheckOut={handleQRCheckOut}
            />
          )}

          {activeTab === 'reservation_review' && (
            <ReservationReviewConsole
              reservations={reservations}
              slots={slots}
              onApprove={handleApproveReservation}
              onReject={handleRejectReservation}
            />
          )}

          {activeTab === 'lots' && (
            <ParkingLotsView
              lots={lots}
              onAddLot={handleAddLot}
              onUpdateLotStatus={handleUpdateLotStatus}
            />
          )}

          {activeTab === 'floors_zones' && (
            <FloorsZonesView
              floors={floors}
              zones={zones}
              slots={slots}
              onAddFloor={handleAddFloor}
              onAddZone={handleAddZone}
            />
          )}

          {activeTab === 'slots' && (
            <ParkingSlotsView
              slots={slots}
              zones={zones}
              onUpdateSlotStatus={handleUpdateSlotStatus}
              onAddSlot={handleAddSlot}
            />
          )}

          {activeTab === 'vehicles' && (
            <VehiclesView
              vehicles={vehicles}
              users={users}
              onAddVehicle={handleAddVehicle}
            />
          )}

          {activeTab === 'users' && (
            <UsersView
              users={users}
              onAddUser={handleAddUser}
              onToggleUserStatus={handleToggleUserStatus}
              onChangeUserRole={handleChangeUserRole}
            />
          )}

          {activeTab === 'sessions' && (
            <SessionsView
              sessions={sessions}
              onForceCloseSession={handleForceCloseSession}
            />
          )}

          {activeTab === 'reservations' && (
            <ReservationsView
              reservations={reservations}
              onCancelReservation={handleCancelReservation}
            />
          )}

          {activeTab === 'payments' && (
            <PaymentsView
              invoices={invoices}
              onMarkAsPaid={handleMarkInvoiceAsPaid}
              onMockRefund={handleMockRefund}
            />
          )}

          {activeTab === 'pricing' && (
            <PricingRulesView
              rules={pricingRules}
              onAddRule={handleAddPricingRule}
              onToggleRuleStatus={handleToggleRuleStatus}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView
              invoices={invoices}
              sessions={sessions}
              metrics={metrics}
            />
          )}

          {activeTab === 'logs' && (
            <AuditLogsView logs={auditLogs} />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              settings={settings}
              onUpdateSettings={setSettings}
              onResetSeedData={handleResetSeedData}
            />
          )}
        </main>
      </div>
    </div>
  );
};
