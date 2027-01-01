import React, { useState, useEffect } from 'react';
import { AdminSidebar, AdminTab, canAccessTab, getDefaultTab } from './AdminSidebar';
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
import { MonthlyPassesView } from './MonthlyPassesView';
import { ReportsView } from './ReportsView';
import { AuditLogsView } from './AuditLogsView';
import { SettingsView } from './SettingsView';
import { StaffGateConsole } from './StaffGateConsole';
import { apiClient } from '../../api/client';
import { calcSessionCharge } from '../../utils/pricing';
import {
  computePassEndDate,
  genMonthlyPassCode,
  getActiveMonthlyPass,
  getActivePassByPlate,
  getMonthlyPassPrice,
} from '../../utils/monthlyPass';
import {
  enrichInvoices,
  enrichSessions,
  mapBackendAuditLogs,
  normalizeBackendSlots,
} from '../../api/syncHelpers';

import {
  initialParkingLots,
  initialFloors,
  initialZones,
  initialSlots,
  initialVehicles,
  initialUsers,
  initialPricingRules,
  initialPromotions,
  initialMonthlyPasses,
  initialMonthlyPassPlans,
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
  Promotion,
  MonthlyPass,
  MonthlyPassPlan,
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
  // Phân quyền giao diện: vai trò quyết định tab mặc định và tab được phép truy cập
  const roleCodes = currentUser?.roles.map((r) => r.code) ?? [];
  const isAdmin = roleCodes.includes('ADMIN');
  const primaryRole = isAdmin ? 'ADMIN' : roleCodes.includes('STAFF') ? 'STAFF' : 'CUSTOMER';

  const [activeTab, setActiveTab] = useState<AdminTab>(() => getDefaultTab(roleCodes));
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Chỉ render tab hợp lệ với vai trò hiện tại (chặn cả trường hợp state bị đặt sai)
  const allowedTab: AdminTab = canAccessTab(activeTab, roleCodes) ? activeTab : getDefaultTab(roleCodes);

  // Khi đổi tài khoản/vai trò, đưa về tab mặc định nếu tab hiện tại không có quyền
  useEffect(() => {
    setActiveTab((prev) => (canAccessTab(prev, roleCodes) ? prev : getDefaultTab(roleCodes)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id]);

  // Core Data States (đọc từ kho dùng chung, khởi tạo từ mock seed nếu chưa có)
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

  const [promotions, setPromotions] = useState<Promotion[]>(() => {
    const saved = localStorage.getItem('sp_admin_promotions');
    return saved ? JSON.parse(saved) : initialPromotions;
  });

  const [monthlyPassPlans, setMonthlyPassPlans] = useState<MonthlyPassPlan[]>(() => {
    const saved = localStorage.getItem('sp_admin_monthly_pass_plans');
    return saved ? JSON.parse(saved) : initialMonthlyPassPlans;
  });

  const [monthlyPasses, setMonthlyPasses] = useState<MonthlyPass[]>(() => {
    const saved = localStorage.getItem('sp_admin_monthly_passes');
    return saved ? JSON.parse(saved) : initialMonthlyPasses;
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
    localStorage.setItem('sp_admin_promotions', JSON.stringify(promotions));
    localStorage.setItem('sp_admin_monthly_pass_plans', JSON.stringify(monthlyPassPlans));
    localStorage.setItem('sp_admin_monthly_passes', JSON.stringify(monthlyPasses));
    localStorage.setItem('sp_admin_reservations', JSON.stringify(reservations));
    localStorage.setItem('sp_admin_settings', JSON.stringify(settings));
  }, [slots, sessions, invoices, auditLogs, lots, floors, zones, vehicles, users, pricingRules, promotions, monthlyPassPlans, monthlyPasses, reservations, settings]);

  // Đồng bộ dữ liệu thật từ Backend API khi đăng nhập bằng JWT hợp lệ
  useEffect(() => {
    if (!apiClient.hasRealToken()) return;
    let cancelled = false;

    const syncAdminFromBackend = async () => {
      try {
        const lotsRes = await apiClient.getParkingLots();
        if (cancelled) return;

        if (lotsRes.length > 0) {
          setLots(lotsRes);
        }

        const primaryLotId = lotsRes[0]?.id;
        const [slotsRes, vehiclesRes, sessionsRes, invoicesRes, logsRes, floorsRes, pricingRes, usersRes, settingsRes] =
          await Promise.allSettled([
            primaryLotId ? apiClient.getSlotsByLot(primaryLotId) : Promise.resolve([]),
            apiClient.getVehicles(),
            apiClient.getSessions(),
            apiClient.getInvoices(),
            isAdmin ? apiClient.getAuditLogs(0, 50) : Promise.resolve([]),
            primaryLotId ? apiClient.getFloorsByLot(primaryLotId) : Promise.resolve([]),
            isAdmin ? apiClient.getPricingRules() : Promise.resolve([]),
            isAdmin ? apiClient.getUsers() : Promise.resolve([]),
            apiClient.getSystemSettings(),
          ]);

        if (cancelled) return;

        const nextSlots =
          slotsRes.status === 'fulfilled' && slotsRes.value.length > 0
            ? normalizeBackendSlots(slotsRes.value)
            : slots;
        if (slotsRes.status === 'fulfilled' && slotsRes.value.length > 0) {
          setSlots(nextSlots);
        }

        const nextVehicles =
          vehiclesRes.status === 'fulfilled' ? vehiclesRes.value : vehicles;
        if (vehiclesRes.status === 'fulfilled') {
          setVehicles(nextVehicles);
        }

        const nextSessions =
          sessionsRes.status === 'fulfilled'
            ? enrichSessions(sessionsRes.value, nextVehicles, nextSlots)
            : sessions;
        if (sessionsRes.status === 'fulfilled') {
          setSessions(nextSessions);
        }

        if (invoicesRes.status === 'fulfilled') {
          setInvoices(enrichInvoices(invoicesRes.value, nextSessions, nextVehicles));
        }

        if (logsRes.status === 'fulfilled' && logsRes.value.length > 0) {
          setAuditLogs(mapBackendAuditLogs(logsRes.value));
        }

        if (floorsRes.status === 'fulfilled' && floorsRes.value.length > 0) {
          const backendFloors = floorsRes.value;
          setFloors(backendFloors);
          const zonesResults = await Promise.allSettled(
            backendFloors.map((f) => apiClient.getZonesByFloor(f.id))
          );
          if (cancelled) return;
          const backendZones = zonesResults
            .filter((r): r is PromiseFulfilledResult<ParkingZone[]> => r.status === 'fulfilled')
            .flatMap((r) => r.value);
          if (backendZones.length > 0) {
            setZones(backendZones);
          }
        }

        if (pricingRes.status === 'fulfilled' && pricingRes.value.length > 0) {
          setPricingRules(pricingRes.value);
        }

        if (usersRes.status === 'fulfilled' && usersRes.value.length > 0) {
          setUsers(usersRes.value);
        }

        if (settingsRes.status === 'fulfilled') {
          setSettings({ ...settingsRes.value, tax_code: settingsRes.value.tax_code ?? '' });
        }
      } catch {
        // Giữ nguyên dữ liệu cache localStorage nếu Backend tạm thời không phản hồi
      }
    };

    syncAdminFromBackend();
    return () => {
      cancelled = true;
    };
  }, [currentUser?.id]);

  // Compute 8 KPI Metrics dynamically
  const totalSlots = slots.length;
  const availableSlots = slots.filter((s) => s.status === 'AVAILABLE').length;
  const occupiedSlots = slots.filter((s) => s.status === 'OCCUPIED').length;
  const maintenanceSlots = slots.filter((s) => s.status === 'MAINTENANCE').length;
  // Ô đang giữ chỗ cho một lượt đặt trước
  const reservedSlots = slots.filter((s) => s.status === 'RESERVED').length;
  const isToday = (iso?: string): boolean => {
    if (!iso) return false;
    const d = new Date(iso);
    const t = new Date();
    return (
      d.getFullYear() === t.getFullYear() &&
      d.getMonth() === t.getMonth() &&
      d.getDate() === t.getDate()
    );
  };
  const currentlyParked = sessions.filter((s) => s.status === 'OPEN').length;
  const todayRevenue = invoices
    .filter((i) => i.status === 'PAID' && isToday(i.paid_at || i.issued_at))
    .reduce((sum, i) => sum + i.total_amount, 0);
  const entriesToday = sessions.filter((s) => isToday(s.entry_at)).length;
  const exitsToday = sessions.filter((s) => s.status === 'CLOSED' && isToday(s.exit_at)).length;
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
      actor_role: primaryRole,
      action,
      entity_type: entityType,
      entity_id: entityId,
      details,
      ip_address: '192.168.1.10',
      created_at: new Date().toISOString(),
    };
    setAuditLogs((prev) => [newLog, ...prev]);
  };

  // Cập nhật cấu hình hệ thống: lưu cục bộ và đồng bộ lên Backend khi có JWT thật
  const handleUpdateSettings = async (next: SystemSettings) => {
    setSettings(next);
    if (apiClient.hasRealToken()) {
      try {
        const saved = await apiClient.updateSystemSettings(next);
        setSettings(saved);
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Không thể lưu cấu hình hệ thống lên máy chủ.');
      }
    }
  };

  // Handlers for Slot Updates
  const handleUpdateSlotStatus = async (slotId: string, newStatus: SlotStatus) => {
    if (apiClient.hasRealToken() && (newStatus === 'AVAILABLE' || newStatus === 'MAINTENANCE')) {
      try {
        await apiClient.updateSlotStatus(slotId, newStatus);
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái ô đỗ.');
        return;
      }
    }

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

  const handleAddSlot = async (newSlotData: Omit<ParkingSlot, 'id'>) => {
    let createdId = 'slot-' + Date.now();
    if (apiClient.hasRealToken()) {
      try {
        const created = await apiClient.createSlot(newSlotData.zone_id, {
          code: newSlotData.code,
          vehicle_type: newSlotData.vehicle_type,
        });
        createdId = created.id;
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Không thể tạo ô đỗ mới.');
        return;
      }
    }

    const newSlot: ParkingSlot = {
      ...newSlotData,
      id: createdId,
    };
    setSlots((prev) => [...prev, newSlot]);
    addAuditLog('TẠO_Ô_ĐỖ', 'ParkingSlot', createdId, `Tạo mới ô đỗ ${newSlot.code} (${newSlot.vehicle_type})`);
  };

  // Handlers for Lots
  const handleAddLot = async (lotData: Omit<ParkingLot, 'id'>) => {
    let createdId = 'lot-' + Date.now();
    if (apiClient.hasRealToken()) {
      try {
        const created = await apiClient.createParkingLot({
          name: lotData.name,
          address: lotData.address,
          description: lotData.description,
        });
        createdId = created.id;
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Không thể tạo bãi đỗ xe.');
        return;
      }
    }
    const newLot: ParkingLot = { ...lotData, id: createdId };
    setLots((prev) => [...prev, newLot]);
    addAuditLog('TẠO_BÃI_ĐỖ', 'ParkingLot', createdId, `Khởi tạo bãi đỗ mới: ${newLot.name}`);
  };

  const handleUpdateLotStatus = async (lotId: string, status: ParkingLot['status']) => {
    if (apiClient.hasRealToken()) {
      const backendStatus = status === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE';
      try {
        await apiClient.updateParkingLot(lotId, { status: backendStatus });
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái bãi xe.');
        return;
      }
    }
    setLots((prev) => prev.map((l) => (l.id === lotId ? { ...l, status } : l)));
    addAuditLog('ĐỔI_TRẠNG_THÁI_BÃI', 'ParkingLot', lotId, `Đổi trạng thái bãi sang ${status}`);
  };

  // Handlers for Floors & Zones
  const handleAddFloor = async (floorData: Omit<ParkingFloor, 'id'>) => {
    let createdId = 'floor-' + Date.now();
    if (apiClient.hasRealToken()) {
      try {
        const created = await apiClient.createFloor(floorData.parking_lot_id, {
          name: floorData.name,
          floor_number: floorData.floor_number,
        });
        createdId = created.id;
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Không thể tạo tầng mới.');
        return;
      }
    }
    setFloors((prev) => [...prev, { ...floorData, id: createdId }]);
    addAuditLog('TẠO_TẦNG', 'ParkingFloor', createdId, `Tạo mới sàn: ${floorData.name}`);
  };

  const handleAddZone = async (zoneData: Omit<ParkingZone, 'id'>) => {
    let createdId = 'zone-' + Date.now();
    if (apiClient.hasRealToken()) {
      try {
        const created = await apiClient.createZone(zoneData.floor_id, {
          name: zoneData.name,
          description: zoneData.description,
        });
        createdId = created.id;
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Không thể tạo khu vực mới.');
        return;
      }
    }
    setZones((prev) => [...prev, { ...zoneData, id: createdId }]);
    addAuditLog('TẠO_KHU_VỰC', 'ParkingZone', createdId, `Tạo mới khu vực: ${zoneData.name}`);
  };

  // Handlers for Vehicles
  const handleAddVehicle = async (vehicleData: Omit<Vehicle, 'id' | 'created_at'>) => {
    let createdVeh: Vehicle | null = null;
    if (apiClient.hasRealToken()) {
      try {
        createdVeh = await apiClient.createVehicle({
          plate_number: vehicleData.plate_number,
          type: vehicleData.type,
          brand_model: vehicleData.brand_model,
          color: vehicleData.color,
        });
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Không thể đăng ký phương tiện.');
        return;
      }
    }

    const id = createdVeh?.id || 'veh-' + Date.now();
    const newVeh: Vehicle = createdVeh
      ? { ...vehicleData, ...createdVeh }
      : {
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

  const handleToggleUserStatus = async (userId: string) => {
    const target = users.find((u) => u.id === userId);
    if (!target) return;
    const newStatus: User['status'] = target.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE';

    if (apiClient.hasRealToken() && isAdmin) {
      try {
        const updated = await apiClient.updateUserStatus(userId, newStatus);
        setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, ...updated } : u)));
        addAuditLog('KHÓA_MỞ_TÀI_KHOẢN', 'User', userId, `Đổi trạng thái ${target.email} sang ${newStatus}`);
        return;
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái tài khoản.');
        return;
      }
    }

    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, status: newStatus } : u)));
    addAuditLog('KHÓA_MỞ_TÀI_KHOẢN', 'User', userId, `Đổi trạng thái ${target.email} sang ${newStatus}`);
  };

  const handleChangeUserRole = async (userId: string, newRoleCode: 'ADMIN' | 'STAFF' | 'CUSTOMER') => {
    if (apiClient.hasRealToken() && isAdmin) {
      try {
        const updated = await apiClient.updateUserRoles(userId, [newRoleCode]);
        setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, ...updated } : u)));
        addAuditLog('ĐỔI_VAI_TRÒ', 'User', userId, `Gán vai trò ${newRoleCode}`);
        return;
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Không thể đổi vai trò người dùng.');
        return;
      }
    }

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

  const handleDeleteUser = async (userId: string) => {
    const target = users.find((u) => u.id === userId);
    if (!target) return;

    if (apiClient.hasRealToken() && isAdmin) {
      try {
        await apiClient.deleteUser(userId);
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Không thể xóa tài khoản người dùng.');
        return;
      }
    }

    setUsers((prev) => prev.filter((u) => u.id !== userId));
    setVehicles((prev) => prev.filter((v) => v.user_id !== userId));
    addAuditLog('XÓA_NGƯỜI_DÙNG', 'User', userId, `Xóa tài khoản ${target.full_name} (${target.email})`);
  };

  // Handlers for Pricing Rules
  const handleAddPricingRule = async (ruleData: Omit<PricingRule, 'id'>) => {
    if (apiClient.hasRealToken()) {
      try {
        const created = await apiClient.createPricingRule({
          ...ruleData,
          // Gắn biểu giá vào bãi xe thật đang quản lý thay vì ID mẫu
          parking_lot_id: lots[0]?.id || ruleData.parking_lot_id,
        });
        setPricingRules((prev) => [...prev, created]);
        addAuditLog('TẠO_QUY_TẮC_GIÁ', 'PricingRule', created.id, `Tạo biểu giá mới: ${created.name}`);
        return;
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Không thể tạo biểu giá.');
        return;
      }
    }

    const id = 'rule-' + Date.now();
    setPricingRules((prev) => [...prev, { ...ruleData, id }]);
    addAuditLog('TẠO_QUY_TẮC_GIÁ', 'PricingRule', id, `Tạo biểu giá mới: ${ruleData.name}`);
  };

  const handleUpdatePricingRule = async (ruleId: string, ruleData: Omit<PricingRule, 'id'>) => {
    if (apiClient.hasRealToken()) {
      try {
        const updated = await apiClient.updatePricingRule(ruleId, {
          ...ruleData,
          parking_lot_id: lots[0]?.id || ruleData.parking_lot_id,
        });
        setPricingRules((prev) => prev.map((r) => (r.id === ruleId ? { ...r, ...updated, id: ruleId } : r)));
        addAuditLog('CẬP_NHẬT_QUY_TẮC_GIÁ', 'PricingRule', ruleId, `Cập nhật biểu giá: ${ruleData.name}`);
        return;
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Không thể cập nhật biểu giá.');
        return;
      }
    }

    setPricingRules((prev) => prev.map((r) => (r.id === ruleId ? { ...ruleData, id: ruleId } : r)));
    addAuditLog('CẬP_NHẬT_QUY_TẮC_GIÁ', 'PricingRule', ruleId, `Cập nhật biểu giá: ${ruleData.name}`);
  };

  const handleToggleRuleStatus = async (ruleId: string) => {
    const target = pricingRules.find((r) => r.id === ruleId);
    if (!target) return;
    const nextActive = !target.is_active;

    if (apiClient.hasRealToken()) {
      try {
        const updated = await apiClient.updatePricingRule(ruleId, { is_active: nextActive });
        setPricingRules((prev) => prev.map((r) => (r.id === ruleId ? { ...r, ...updated } : r)));
        addAuditLog('BẬT_TẮT_QUY_TẮC_GIÁ', 'PricingRule', ruleId, `Đổi trạng thái ${target.name} sang ${nextActive}`);
        return;
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái biểu giá.');
        return;
      }
    }

    setPricingRules((prev) => prev.map((r) => (r.id === ruleId ? { ...r, is_active: nextActive } : r)));
    addAuditLog('BẬT_TẮT_QUY_TẮC_GIÁ', 'PricingRule', ruleId, `Đổi trạng thái ${target.name} sang ${nextActive}`);
  };

  // Handlers for Hourly Promotions
  const handleAddPromotion = (promoData: Omit<Promotion, 'id'>) => {
    const id = 'promo-' + Date.now();
    setPromotions((prev) => [...prev, { ...promoData, id }]);
    addAuditLog(
      'TẠO_KHUYẾN_MÃI',
      'Promotion',
      id,
      `Tạo khuyến mãi "${promoData.name}": ${promoData.start_hour}h–${promoData.end_hour}h giảm ${promoData.discount_percent}% cho ${promoData.vehicle_type}`
    );
  };

  const handleUpdatePromotion = (promotionId: string, promoData: Omit<Promotion, 'id'>) => {
    setPromotions((prev) => prev.map((p) => (p.id === promotionId ? { ...promoData, id: promotionId } : p)));
    addAuditLog(
      'CẬP_NHẬT_KHUYẾN_MÃI',
      'Promotion',
      promotionId,
      `Cập nhật khuyến mãi "${promoData.name}": ${promoData.start_hour}h–${promoData.end_hour}h giảm ${promoData.discount_percent}% cho ${promoData.vehicle_type}`
    );
  };

  const handleTogglePromotionStatus = (promotionId: string) => {
    const target = promotions.find((p) => p.id === promotionId);
    if (!target) return;
    const nextActive = !target.is_active;
    setPromotions((prev) => prev.map((p) => (p.id === promotionId ? { ...p, is_active: nextActive } : p)));
    addAuditLog('BẬT_TẮT_KHUYẾN_MÃI', 'Promotion', promotionId, `Đổi trạng thái khuyến mãi ${target.name} sang ${nextActive}`);
  };

  const handleDeletePromotion = (promotionId: string) => {
    const target = promotions.find((p) => p.id === promotionId);
    if (!target) return;
    setPromotions((prev) => prev.filter((p) => p.id !== promotionId));
    addAuditLog('XÓA_KHUYẾN_MÃI', 'Promotion', promotionId, `Xóa khuyến mãi ${target.name}`);
  };

  // ── Vé tháng: bán tại quầy, hủy vé & cấu hình bảng giá ──────────────────────
  const handleSellMonthlyPass = ({
    userId,
    vehicleId,
    months,
    paymentMethod,
  }: {
    userId: string;
    vehicleId: string;
    months: number;
    paymentMethod: MonthlyPass['payment_method'];
  }) => {
    const vehicle = vehicles.find((v) => v.id === vehicleId);
    if (!vehicle) {
      alert('Không tìm thấy xe cần bán vé tháng.');
      return;
    }
    const pricePerMonth = getMonthlyPassPrice(vehicle.type, monthlyPassPlans);
    if (pricePerMonth <= 0) {
      alert('Loại xe này chưa được cấu hình giá vé tháng.');
      return;
    }
    const buyer = users.find((u) => u.id === userId);
    // Còn vé hiệu lực → cộng dồn tiếp từ ngày hết hạn cũ
    const existing = getActiveMonthlyPass(vehicleId, monthlyPasses);
    const startAt = existing ? new Date(existing.end_date) : new Date();
    const newPass: MonthlyPass = {
      id: `mp-${Date.now()}`,
      pass_code: genMonthlyPassCode(),
      user_id: userId,
      vehicle_id: vehicleId,
      vehicle_type: vehicle.type,
      plate_number: vehicle.plate_number,
      start_date: startAt.toISOString(),
      end_date: computePassEndDate(startAt, months),
      price: pricePerMonth * months,
      status: 'ACTIVE',
      created_at: new Date().toISOString(),
      payment_method: paymentMethod,
      user_name: buyer?.full_name || vehicle.owner_name,
      sold_by: isAdmin ? 'ADMIN' : 'STAFF',
    };
    setMonthlyPasses((prev) => [newPass, ...prev]);
    addAuditLog(
      'BÁN_VÉ_THÁNG',
      'MonthlyPass',
      newPass.id,
      `Bán vé tháng ${newPass.pass_code} cho xe ${newPass.plate_number} (${months} tháng, ${newPass.price.toLocaleString('vi-VN')}đ)`
    );
  };

  const handleCancelMonthlyPass = (passId: string) => {
    const target = monthlyPasses.find((p) => p.id === passId);
    if (!target) return;
    setMonthlyPasses((prev) =>
      prev.map((p) => (p.id === passId ? { ...p, status: 'CANCELLED' as const } : p))
    );
    addAuditLog(
      'HỦY_VÉ_THÁNG',
      'MonthlyPass',
      passId,
      `Hủy vé tháng ${target.pass_code} của xe ${target.plate_number}`
    );
  };

  const handleUpdateMonthlyPassPlan = (planId: string, pricePerMonth: number, isActive: boolean) => {
    const target = monthlyPassPlans.find((p) => p.id === planId);
    setMonthlyPassPlans((prev) =>
      prev.map((p) =>
        p.id === planId ? { ...p, price_per_month: pricePerMonth, is_active: isActive } : p
      )
    );
    addAuditLog(
      'CẬP_NHẬT_GIÁ_VÉ_THÁNG',
      'MonthlyPassPlan',
      planId,
      `Cập nhật giá vé tháng ${target?.vehicle_type || ''}: ${pricePerMonth.toLocaleString('vi-VN')}đ/tháng (${isActive ? 'đang áp dụng' : 'tạm ngừng'})`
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

  // ── Hủy đặt trước ──────────────────────────────────────────────────────────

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

  const handleCancelReservation = (reservationId: string) => {
    const target = reservations.find((r) => r.id === reservationId);
    const cancelled: Reservation | undefined = target
      ? { ...target, status: 'CANCELLED', cancellation_reason: 'Admin hủy đặt chỗ' }
      : undefined;
    setReservations((prev) =>
      prev.map((r) => (r.id === reservationId ? { ...r, status: 'CANCELLED' } : r))
    );
    // Giải phóng ô đỗ đang giữ chỗ cho lượt đặt trước
    if (target?.slot_id) {
      setSlots((prev) =>
        prev.map((slot) =>
          slot.id === target.slot_id && slot.status === 'RESERVED'
            ? { ...slot, status: 'AVAILABLE', current_plate_number: undefined }
            : slot
        )
      );
    }
    if (cancelled) syncReservationToCustomer(cancelled);
    addAuditLog('HỦY_ĐẶT_CHỖ', 'Reservation', reservationId, `Hủy yêu cầu đặt chỗ ${target?.reservation_code}`);
  };

  const handleMarkInvoiceAsPaid = async (invoiceId: string, method: 'CASH' | 'MOCK_QR' | 'MOCK_VNPAY') => {
    let txnRef = 'TXN-' + method + '-' + Date.now().toString().slice(-8);
    let paidAt = new Date().toISOString();

    if (apiClient.hasRealToken()) {
      try {
        const payment = await apiClient.payInvoice(invoiceId, method);
        txnRef = payment.transaction_ref || txnRef;
        paidAt = payment.paid_at || paidAt;
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Thanh toán hóa đơn không thành công.');
        return;
      }
    }

    setInvoices((prev) =>
      prev.map((inv) => {
        if (inv.id === invoiceId) {
          return {
            ...inv,
            status: 'PAID',
            paid_at: paidAt,
            payment_method: method,
            transaction_ref: txnRef,
          };
        }
        return inv;
      })
    );
    addAuditLog('THANH_TOÁN_HÓA_ĐƠN', 'Invoice', invoiceId, `Xác nhận thanh toán ${method} cho hóa đơn`);
  };

  const handleApplyInvoiceDiscount = async (invoiceId: string, discountAmount: number, reason?: string) => {
    const target = invoices.find((inv) => inv.id === invoiceId);
    if (!target) return;
    if (discountAmount < 0) {
      alert('Số tiền giảm giá không được âm.');
      return;
    }
    if (discountAmount > target.subtotal) {
      alert('Số tiền giảm giá không được lớn hơn tiền gốc.');
      return;
    }

    let finalDiscount = discountAmount;

    if (apiClient.hasRealToken()) {
      try {
        const updated = await apiClient.applyInvoiceDiscount(invoiceId, discountAmount, reason);
        finalDiscount = Number(updated.discount);
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Áp dụng giảm giá không thành công.');
        return;
      }
    }

    setInvoices((prev) =>
      prev.map((inv) =>
        inv.id === invoiceId
          ? { ...inv, discount: finalDiscount, total_amount: Math.max(0, inv.subtotal - finalDiscount) }
          : inv
      )
    );
    addAuditLog(
      'ÁP_DỤNG_GIẢM_GIÁ',
      'Invoice',
      invoiceId,
      `Áp dụng giảm giá ${finalDiscount.toLocaleString('vi-VN')}đ${reason ? ` — lý do: ${reason}` : ''}`
    );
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

  const handleQRCheckIn = async ({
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
    let sessionCode =
      'SES-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + Math.floor(1000 + Math.random() * 9000);
    let sessionId = 'ses-gate-' + Date.now();
    let entryAt = new Date().toISOString();

    const matchedVehicle =
      vehicles.find((v) => v.id === reservation?.vehicle_id) ||
      vehicles.find((v) => v.plate_number.toUpperCase() === plateNumber.toUpperCase());

    if (apiClient.hasRealToken() && matchedVehicle) {
      try {
        const created = await apiClient.checkIn({
          vehicle_id: matchedVehicle.id,
          slot_id: slot.id,
          reservation_id: reservation?.id,
        });
        sessionCode = created.session_code;
        sessionId = created.id;
        entryAt = created.entry_at;
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Check-in thất bại.');
        return;
      }
    }

    const newSession: ParkingSession = {
      id: sessionId,
      session_code: sessionCode,
      vehicle_id: reservation?.vehicle_id || matchedVehicle?.id || 'veh-walkin',
      slot_id: slot.id,
      reservation_id: reservation?.id,
      entry_at: entryAt,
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
  const handleQRCheckOut = async ({
    session,
  }: {
    session: ParkingSession;
    fee: number;
  }) => {
    const now = new Date();
    let apiInvoice: Invoice | null = null;

    if (apiClient.hasRealToken()) {
      try {
        apiInvoice = await apiClient.checkOut(session.id);
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Check-out thất bại.');
        return;
      }
    }

    // Tính phí: biểu giá đúng loại xe + khuyến mãi theo khung giờ tại thời điểm xe ra
    const charge = calcSessionCharge(
      session.entry_at,
      session.vehicle_type,
      pricingRules,
      promotions,
      now
    );
    const matchingRule = charge.rule;
    // Xe có vé tháng còn hiệu lực → miễn phí ra cổng (thu 0đ)
    const monthlyPass =
      getActiveMonthlyPass(session.vehicle_id, monthlyPasses) ||
      getActivePassByPlate(session.plate_number, monthlyPasses);
    const finalTotal = monthlyPass ? 0 : charge.total;
    const finalDiscount = monthlyPass ? charge.subtotal : charge.discount;
    const durationMin = apiInvoice?.duration_minutes ?? charge.durationMin;
    const invCode =
      apiInvoice?.invoice_code ||
      'INV-' + now.toISOString().slice(0, 10).replace(/-/g, '') + '-' + Math.floor(1000 + Math.random() * 9000);
    const invoiceId = apiInvoice?.id || 'inv-gate-' + Date.now();

    // 1. Create invoice
    const newInvoice: Invoice = apiInvoice
      ? {
          ...apiInvoice,
          total_amount: Number(apiInvoice.total_amount),
          subtotal: Number(apiInvoice.subtotal),
          discount: Number(apiInvoice.discount),
          plate_number: session.plate_number,
          session_code: session.session_code,
        }
      : {
          id: invoiceId,
          invoice_code: invCode,
          session_id: session.id,
          pricing_rule_id: matchingRule?.id,
          pricing_snapshot: {
            rule: monthlyPass
              ? `Miễn phí — Vé tháng ${monthlyPass.pass_code}`
              : matchingRule?.name || 'Không tìm thấy bảng giá — miễn phí',
            rate: matchingRule?.rate ?? 0,
            grace_period_minutes: matchingRule?.grace_period_minutes ?? 0,
            duration_minutes: durationMin,
            promotion: charge.promotion
              ? { name: charge.promotion.name, discount_percent: charge.promotion.discount_percent }
              : null,
          },
          duration_minutes: durationMin,
          subtotal: charge.subtotal,
          discount: finalDiscount,
          total_amount: finalTotal,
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
      `Xe ${session.plate_number} ra bãi → Thu ${finalTotal.toLocaleString('vi-VN')}đ${
        monthlyPass ? ` (miễn phí — vé tháng ${monthlyPass.pass_code})` : ''
      } | Giải phóng ô ${session.slot_code} | Hóa đơn: ${invCode}`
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

    // Tính phí (biểu giá đúng loại xe + khuyến mãi theo khung giờ tại thời điểm xe ra)
    const { durationMin: duration, rule, promotion, subtotal, discount, total } = calcSessionCharge(
      openSession.entry_at,
      openSession.vehicle_type,
      pricingRules,
      promotions,
      now
    );
    // Xe có vé tháng còn hiệu lực → miễn phí ra cổng
    const monthlyPass =
      getActiveMonthlyPass(openSession.vehicle_id, monthlyPasses) ||
      getActivePassByPlate(openSession.plate_number, monthlyPasses);
    const finalDiscount = monthlyPass ? subtotal : discount;
    const finalTotal = monthlyPass ? 0 : total;
    const fee = finalTotal;

    const invCode = 'INV-' + now.toISOString().slice(0, 10).replace(/-/g, '') + '-' + Math.floor(1000 + Math.random() * 9000);
    const invoiceId = 'inv-' + Date.now();

    const newInvoice: Invoice = {
      id: invoiceId,
      invoice_code: invCode,
      session_id: openSession.id,
      pricing_rule_id: rule?.id,
      duration_minutes: duration,
      subtotal,
      discount: finalDiscount,
      total_amount: finalTotal,
      status: 'PAID',
      issued_at: now.toISOString(),
      paid_at: now.toISOString(),
      plate_number: openSession.plate_number,
      session_code: openSession.session_code,
      payment_method: 'MOCK_QR',
      transaction_ref: 'TXN-QR-' + Date.now().toString().slice(-8),
      pricing_snapshot: {
        rule: monthlyPass
          ? `Miễn phí — Vé tháng ${monthlyPass.pass_code}`
          : rule?.name || 'Không tìm thấy bảng giá — miễn phí',
        rate: rule?.rate ?? 0,
        grace_period_minutes: rule?.grace_period_minutes ?? 0,
        duration_minutes: duration,
        promotion: promotion ? { name: promotion.name, discount_percent: promotion.discount_percent } : null,
      },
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
    setPromotions(initialPromotions);
    setReservations(initialReservations);
    setSessions(initialSessions);
    setInvoices(initialInvoices);
    setAuditLogs(initialAuditLogs);
    setSettings(initialSystemSettings);
    alert('Đã khôi phục toàn bộ dữ liệu mẫu!');
  };

  const getTabTitle = (tab: AdminTab) => {
    switch (tab) {
      case 'dashboard': return 'Dashboard Tổng Quan';
      case 'gate': return 'Staff Gate Console — Cổng Vào / Ra';
      case 'lots': return 'Quản Lý Bãi Đỗ Xe';
      case 'floors_zones': return 'Quản Lý Tầng & Phân Khu';
      case 'slots': return 'Quản Lý Vị Trí Đỗ (Slots)';
      case 'vehicles': return 'Quản Lý Phương Tiện';
      case 'users': return 'Quản Lý Người Dùng & Phân Quyền';
      case 'sessions': return 'Quản Lý Vé Xe & Phiên Gửi';
      case 'reservations': return 'Quản Lý Đặt Chỗ Trước';
      case 'monthly_passes': return 'Quản Lý Vé Tháng & Bảng Giá';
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
        activeTab={allowedTab}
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
          currentTabTitle={getTabTitle(allowedTab)}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          health={health}
          onRefreshData={onRefreshHealth}
          onSimulateVehicleEntry={handleSimulateCarEntry}
          onSimulateVehicleExit={handleSimulateCarExit}
        />

        {/* Content Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {allowedTab === 'dashboard' && (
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

          {allowedTab === 'gate' && (
            <StaffGateConsole
              slots={slots}
              reservations={reservations}
              sessions={sessions}
              vehicles={vehicles}
              pricingRules={pricingRules}
              promotions={promotions}
              monthlyPasses={monthlyPasses}
              onCheckIn={handleQRCheckIn}
              onCheckOut={handleQRCheckOut}
            />
          )}

          {allowedTab === 'lots' && (
            <ParkingLotsView
              lots={lots}
              onAddLot={handleAddLot}
              onUpdateLotStatus={handleUpdateLotStatus}
            />
          )}

          {allowedTab === 'floors_zones' && (
            <FloorsZonesView
              floors={floors}
              zones={zones}
              slots={slots}
              onAddFloor={handleAddFloor}
              onAddZone={handleAddZone}
            />
          )}

          {allowedTab === 'slots' && (
            <ParkingSlotsView
              slots={slots}
              zones={zones}
              onUpdateSlotStatus={handleUpdateSlotStatus}
              onAddSlot={handleAddSlot}
            />
          )}

          {allowedTab === 'vehicles' && (
            <VehiclesView
              vehicles={vehicles}
              users={users}
              onAddVehicle={handleAddVehicle}
            />
          )}

          {allowedTab === 'users' && (
            <UsersView
              users={users}
              currentUserId={currentUser?.id}
              onAddUser={handleAddUser}
              onToggleUserStatus={handleToggleUserStatus}
              onChangeUserRole={handleChangeUserRole}
              onDeleteUser={handleDeleteUser}
            />
          )}

          {allowedTab === 'sessions' && (
            <SessionsView
              sessions={sessions}
              onForceCloseSession={handleForceCloseSession}
            />
          )}

          {allowedTab === 'reservations' && (
            <ReservationsView
              reservations={reservations}
              onCancelReservation={handleCancelReservation}
            />
          )}

          {allowedTab === 'monthly_passes' && (
            <MonthlyPassesView
              passes={monthlyPasses}
              plans={monthlyPassPlans}
              users={users}
              vehicles={vehicles}
              isAdmin={isAdmin}
              onSellPass={handleSellMonthlyPass}
              onCancelPass={handleCancelMonthlyPass}
              onUpdatePlan={handleUpdateMonthlyPassPlan}
            />
          )}

          {allowedTab === 'payments' && (
            <PaymentsView
              invoices={invoices}
              onMarkAsPaid={handleMarkInvoiceAsPaid}
              onApplyDiscount={handleApplyInvoiceDiscount}
            />
          )}

          {allowedTab === 'pricing' && (
            <PricingRulesView
              rules={pricingRules}
              onAddRule={handleAddPricingRule}
              onUpdateRule={handleUpdatePricingRule}
              onToggleRuleStatus={handleToggleRuleStatus}
              promotions={promotions}
              onAddPromotion={handleAddPromotion}
              onUpdatePromotion={handleUpdatePromotion}
              onTogglePromotionStatus={handleTogglePromotionStatus}
              onDeletePromotion={handleDeletePromotion}
            />
          )}

          {allowedTab === 'reports' && (
            <ReportsView
              invoices={invoices}
              sessions={sessions}
              users={users}
              vehicles={vehicles}
              monthlyPasses={monthlyPasses}
            />
          )}

          {allowedTab === 'logs' && (
            <AuditLogsView logs={auditLogs} />
          )}

          {allowedTab === 'settings' && (
            <SettingsView
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onResetSeedData={handleResetSeedData}
            />
          )}
        </main>
      </div>
    </div>
  );
};
