import {
  initialAuditLogs,
  initialFloors,
  initialInvoices,
  initialMonthlyPasses,
  initialMonthlyPassPlans,
  initialParkingLots,
  initialPricingRules,
  initialPromotions,
  initialReservations,
  initialSessions,
  initialSlots,
  initialSystemSettings,
  initialUsers,
  initialVehicles,
  initialWalletTransactions,
  initialZones,
} from './adminMockData';
import { AuditLog, User } from '../types';

export const STORAGE_KEYS = {
  AUTH_TOKEN: 'auth_token',
  AUTH_USER: 'auth_user',
  REMEMBER_EMAIL: 'sp_remember_email',
  // Bản ghi thông tin đăng nhập của tài khoản tự đăng ký — chỉ dùng khi Backend offline
  REGISTERED_CREDENTIALS: 'sp_registered_credentials',
  USERS: 'sp_admin_users',
  VEHICLES: 'sp_admin_vehicles',
  RESERVATIONS: 'sp_admin_reservations',
  SESSIONS: 'sp_admin_sessions',
  INVOICES: 'sp_admin_invoices',
  SLOTS: 'sp_admin_slots',
  PRICING: 'sp_admin_pricing',
  PROMOTIONS: 'sp_admin_promotions',
  MONTHLY_PASS_PLANS: 'sp_admin_monthly_pass_plans',
  MONTHLY_PASSES: 'sp_admin_monthly_passes',
  WALLET_TRANSACTIONS: 'sp_admin_wallet_transactions',
  LOTS: 'sp_admin_lots',
  FLOORS: 'sp_admin_floors',
  ZONES: 'sp_admin_zones',
  LOGS: 'sp_admin_logs',
  SETTINGS: 'sp_admin_settings',
  // ID các thông báo khách đã đọc (chuông CustomerNavbar)
  NOTIFICATION_READ: 'sp_notification_read',
} as const;

export function readOrSeed<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      return JSON.parse(raw) as T;
    }
  } catch {
    // Nếu dữ liệu cũ bị lỗi định dạng thì khởi tạo lại từ seed
  }
  localStorage.setItem(key, JSON.stringify(fallback));
  return fallback;
}

export function writeStore<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

export function getStoredUsers(): User[] {
  return readOrSeed<User[]>(STORAGE_KEYS.USERS, initialUsers);
}

export function saveStoredUsers(users: User[]): void {
  writeStore(STORAGE_KEYS.USERS, users);
}

/**
 * Cập nhật hoặc thêm người dùng vào danh sách Admin (`sp_admin_users`)
 * mỗi khi đăng nhập thành công để trang Admin luôn đồng bộ.
 */
export function upsertUserInStore(user: User): User[] {
  const users = getStoredUsers();
  const normalizedEmail = user.email.trim().toLowerCase();
  const idx = users.findIndex(
    (u) => u.id === user.id || u.email.trim().toLowerCase() === normalizedEmail
  );

  let updated: User[];
  if (idx >= 0) {
    updated = users.map((u, i) =>
      i === idx
        ? {
            ...u,
            ...user,
            roles: user.roles?.length ? user.roles : u.roles,
          }
        : u
    );
  } else {
    updated = [user, ...users];
  }

  saveStoredUsers(updated);
  return updated;
}

export function appendAuditLog(entry: Omit<AuditLog, 'id' | 'created_at'>): void {
  const logs = readOrSeed<AuditLog[]>(STORAGE_KEYS.LOGS, initialAuditLogs);
  const next: AuditLog = {
    ...entry,
    id: Date.now(),
    created_at: new Date().toISOString(),
  };
  writeStore(STORAGE_KEYS.LOGS, [next, ...logs]);
}

export function ensureAllStoresSeeded(): void {
  readOrSeed(STORAGE_KEYS.USERS, initialUsers);
  readOrSeed(STORAGE_KEYS.VEHICLES, initialVehicles);
  readOrSeed(STORAGE_KEYS.RESERVATIONS, initialReservations);
  readOrSeed(STORAGE_KEYS.SESSIONS, initialSessions);
  readOrSeed(STORAGE_KEYS.INVOICES, initialInvoices);
  readOrSeed(STORAGE_KEYS.SLOTS, initialSlots);
  readOrSeed(STORAGE_KEYS.PRICING, initialPricingRules);
  readOrSeed(STORAGE_KEYS.PROMOTIONS, initialPromotions);
  readOrSeed(STORAGE_KEYS.MONTHLY_PASS_PLANS, initialMonthlyPassPlans);
  readOrSeed(STORAGE_KEYS.MONTHLY_PASSES, initialMonthlyPasses);
  readOrSeed(STORAGE_KEYS.WALLET_TRANSACTIONS, initialWalletTransactions);
  readOrSeed(STORAGE_KEYS.LOTS, initialParkingLots);
  readOrSeed(STORAGE_KEYS.FLOORS, initialFloors);
  readOrSeed(STORAGE_KEYS.ZONES, initialZones);
  readOrSeed(STORAGE_KEYS.LOGS, initialAuditLogs);
  readOrSeed(STORAGE_KEYS.SETTINGS, initialSystemSettings);
}
