import {
  AuthToken,
  HealthStatus,
  Invoice,
  ParkingFloor,
  ParkingLot,
  ParkingSession,
  ParkingSlot,
  ParkingZone,
  PricingRule,
  Reservation,
  SystemSettings,
  User,
  Vehicle,
  VehicleType,
} from '../types';
import {
  STORAGE_KEYS,
  appendAuditLog,
  ensureAllStoresSeeded,
  getStoredUsers,
  upsertUserInStore,
} from '../mock/storage';

const API_BASE_URL =
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_URL ||
  'http://localhost:8000/api/v1';
const DEFAULT_SEED_PASSWORD =
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_DEMO_PASSWORD ||
  'Admin@123';

/**
 * Storage đang giữ phiên đăng nhập hiện tại.
 * "Ghi nhớ đăng nhập" => phiên nằm ở localStorage (duy trì sau khi đóng trình duyệt);
 * không ghi nhớ => phiên nằm ở sessionStorage (hết khi đóng tab/trình duyệt).
 */
function getSessionStore(): Storage {
  return localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN) ? localStorage : sessionStorage;
}

/** Ghi phiên đăng nhập vào đúng storage theo lựa chọn "ghi nhớ", đồng thời dọn phiên ở storage còn lại. */
function writeSession(token: string, user: User, remember: boolean): void {
  const target = remember ? localStorage : sessionStorage;
  const other = remember ? sessionStorage : localStorage;
  other.removeItem(STORAGE_KEYS.AUTH_TOKEN);
  other.removeItem(STORAGE_KEYS.AUTH_USER);
  target.setItem(STORAGE_KEYS.AUTH_TOKEN, token);
  target.setItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(user));
}

function getAuthToken(): string | null {
  return (
    localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN) ??
    sessionStorage.getItem(STORAGE_KEYS.AUTH_TOKEN)
  );
}

function getAuthHeaders(): Record<string, string> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

async function requestJson<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      ...getAuthHeaders(),
      ...(options.headers as Record<string, string> | undefined),
    },
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || `API error ${res.status}: ${res.statusText}`);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json() as Promise<T>;
}

function getRegisteredCredentials(): Record<string, string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.REGISTERED_CREDENTIALS);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function saveRegisteredCredential(email: string, password: string): void {
  const credentials = getRegisteredCredentials();
  credentials[email.trim().toLowerCase()] = password;
  localStorage.setItem(STORAGE_KEYS.REGISTERED_CREDENTIALS, JSON.stringify(credentials));
}

/** Đổi khóa email trong kho thông tin đăng nhập cục bộ (giữ nguyên mật khẩu). */
function renameRegisteredCredential(oldEmail: string, newEmail: string): void {
  const credentials = getRegisteredCredentials();
  const oldKey = oldEmail.trim().toLowerCase();
  const newKey = newEmail.trim().toLowerCase();
  if (oldKey === newKey) return;

  if (Object.prototype.hasOwnProperty.call(credentials, oldKey)) {
    credentials[newKey] = credentials[oldKey];
    delete credentials[oldKey];
    localStorage.setItem(STORAGE_KEYS.REGISTERED_CREDENTIALS, JSON.stringify(credentials));
  }
}

/**
 * Mật khẩu hiện hành của một tài khoản.
 * Ưu tiên mật khẩu người dùng đã tự đổi; nếu chưa từng đổi thì dùng mật khẩu seed mặc định.
 */
export function getEffectivePasswordForEmail(email: string): string {
  return getRegisteredCredentials()[email.trim().toLowerCase()] ?? DEFAULT_SEED_PASSWORD;
}

/**
 * Tạo tài khoản CUSTOMER mới khi Backend không kết nối được.
 * Tài khoản được lưu bền vào kho dữ liệu cục bộ kèm thông tin đăng nhập
 * để có thể đăng nhập lại sau khi tải lại trang.
 */
function registerWithLocalMock(payload: {
  full_name: string;
  email: string;
  password: string;
  phone_number?: string;
}): User {
  ensureAllStoresSeeded();
  const normalizedEmail = payload.email.trim().toLowerCase();
  const users = getStoredUsers();

  if (users.some((u) => u.email.trim().toLowerCase() === normalizedEmail)) {
    throw new Error('Email này đã được sử dụng trên hệ thống.');
  }

  const newUser: User = {
    id: `local-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    email: payload.email.trim(),
    full_name: payload.full_name.trim(),
    phone_number: payload.phone_number?.trim() || undefined,
    status: 'ACTIVE',
    roles: [{ id: 3, code: 'CUSTOMER', name: 'Khách hàng' }],
    created_at: new Date().toISOString(),
  };

  saveRegisteredCredential(newUser.email, payload.password);
  return newUser;
}

function loginWithLocalMock(email: string, password: string): AuthToken {
  ensureAllStoresSeeded();
  const users = getStoredUsers();
  const normalizedEmail = email.trim().toLowerCase();
  const matched = users.find((u) => u.email.trim().toLowerCase() === normalizedEmail);

  // Tài khoản tự đăng ký dùng mật khẩu riêng; tài khoản mẫu dùng mật khẩu seed mặc định
  const expectedPassword = getRegisteredCredentials()[normalizedEmail] ?? DEFAULT_SEED_PASSWORD;

  if (!matched || password !== expectedPassword) {
    throw new Error('Email hoặc mật khẩu không chính xác.');
  }

  if (matched.status !== 'ACTIVE') {
    throw new Error(
      `Tài khoản hiện đang ở trạng thái ${
        matched.status === 'LOCKED' ? 'BỊ KHÓA' : matched.status
      }, không thể đăng nhập.`
    );
  }

  return {
    access_token: `local-session-${matched.id}-${Date.now()}`,
    token_type: 'bearer',
    user: matched,
  };
}

export const apiClient = {
  /** Trả về true nếu đang đăng nhập bằng JWT thật từ Backend (không phải token mock offline) */
  hasRealToken(): boolean {
    const token = getAuthToken();
    return Boolean(token && !token.startsWith('local-session-'));
  },

  async getHealth(): Promise<HealthStatus> {
    const res = await fetch(`${API_BASE_URL}/health`);
    if (!res.ok) {
      throw new Error(`Health check failed: ${res.statusText}`);
    }
    return res.json();
  },

  async login(email: string, password: string, remember = false): Promise<AuthToken> {
    let data: AuthToken;

    try {
      const res = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.detail || 'Email hoặc mật khẩu không chính xác.');
      }

      data = await res.json();
    } catch (err: unknown) {
      // Chỉ dùng dữ liệu mock khi không kết nối được Backend (lỗi mạng)
      const isNetworkError =
        err instanceof TypeError ||
        (err instanceof Error && /failed to fetch|network|err_connection/i.test(err.message));

      if (!isNetworkError) {
        throw err instanceof Error ? err : new Error('Đăng nhập không thành công.');
      }

      data = loginWithLocalMock(email, password);
    }

    ensureAllStoresSeeded();
    const userWithLogin: User = {
      ...data.user,
      last_login_at: new Date().toISOString(),
    };

    upsertUserInStore(userWithLogin);
    appendAuditLog({
      actor_name: userWithLogin.full_name,
      actor_email: userWithLogin.email,
      actor_role: userWithLogin.roles[0]?.code || 'CUSTOMER',
      action: 'ĐĂNG_NHẬP',
      entity_type: 'User',
      entity_id: userWithLogin.id,
      details: `Đăng nhập hệ thống thành công (${userWithLogin.roles.map((r) => r.code).join(', ')})`,
      ip_address: '127.0.0.1',
    });

    // "Ghi nhớ đăng nhập": lưu phiên bền (localStorage); ngược lại chỉ lưu trong phiên tab (sessionStorage)
    writeSession(data.access_token, userWithLogin, remember);

    return {
      ...data,
      user: userWithLogin,
    };
  },

  /**
   * Đăng ký tài khoản khách hàng mới.
   * Ưu tiên gọi Backend để lưu bền vào PostgreSQL; nếu mất kết nối thì lưu cục bộ.
   * Trả về User vừa tạo (đã gán vai trò CUSTOMER).
   */
  async register(payload: {
    full_name: string;
    email: string;
    password: string;
    phone_number?: string;
  }): Promise<User> {
    const email = payload.email.trim();
    let created: User | null = null;

    try {
      const res = await fetch(`${API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          full_name: payload.full_name.trim(),
          email,
          password: payload.password,
          phone_number: payload.phone_number?.trim() || null,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.detail || 'Đăng ký không thành công.');
      }

      created = (await res.json()) as User;
    } catch (err: unknown) {
      // Chỉ lưu cục bộ khi không kết nối được Backend (lỗi mạng)
      const isNetworkError =
        err instanceof TypeError ||
        (err instanceof Error && /failed to fetch|network|err_connection/i.test(err.message));

      if (!isNetworkError) {
        throw err instanceof Error ? err : new Error('Đăng ký không thành công.');
      }

      created = registerWithLocalMock(payload);
    }

    if (!created) {
      throw new Error('Đăng ký không thành công.');
    }

    // Đồng bộ tài khoản mới vào kho dữ liệu để trang Admin và luồng đăng nhập nhận diện được
    ensureAllStoresSeeded();
    upsertUserInStore(created);
    appendAuditLog({
      actor_name: created.full_name,
      actor_email: created.email,
      actor_role: 'CUSTOMER',
      action: 'ĐĂNG_KÝ',
      entity_type: 'User',
      entity_id: created.id,
      details: `Đăng ký tài khoản khách hàng mới: ${created.email}`,
      ip_address: '127.0.0.1',
    });

    return created;
  },

  logout() {
    const current = this.getCurrentUser();
    if (current) {
      appendAuditLog({
        actor_name: current.full_name,
        actor_email: current.email,
        actor_role: current.roles?.[0]?.code || 'CUSTOMER',
        action: 'ĐĂNG_XUẤT',
        entity_type: 'User',
        entity_id: current.id,
        details: 'Người dùng đăng xuất khỏi hệ thống (dữ liệu phiên làm việc được giữ nguyên)',
        ip_address: '127.0.0.1',
      });
    }

    [localStorage, sessionStorage].forEach((store) => {
      store.removeItem(STORAGE_KEYS.AUTH_TOKEN);
      store.removeItem(STORAGE_KEYS.AUTH_USER);
    });
  },

  getCurrentUser(): User | null {
    try {
      const userStr =
        localStorage.getItem(STORAGE_KEYS.AUTH_USER) ??
        sessionStorage.getItem(STORAGE_KEYS.AUTH_USER);
      return userStr ? (JSON.parse(userStr) as User) : null;
    } catch {
      return null;
    }
  },

  /** Lưu người dùng hiện tại vào phiên đăng nhập và kho dữ liệu dùng chung. */
  saveCurrentUser(user: User): void {
    getSessionStore().setItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(user));
    upsertUserInStore(user);
  },

  /** Đổi họ tên của tài khoản đang đăng nhập. */
  async updateMyName(fullName: string): Promise<User> {
    const current = this.getCurrentUser();
    if (!current) {
      throw new Error('Bạn cần đăng nhập để thực hiện thao tác này.');
    }

    const trimmed = fullName.trim();
    let updated: User;

    if (this.hasRealToken()) {
      updated = await requestJson<User>('/auth/me/name', {
        method: 'PATCH',
        body: JSON.stringify({ full_name: trimmed }),
      });
    } else {
      // Nhánh offline: cập nhật trực tiếp kho dữ liệu cục bộ
      updated = { ...current, full_name: trimmed };
    }

    this.saveCurrentUser(updated);
    return updated;
  },

  /** Đổi email của tài khoản đang đăng nhập (chỉ chặn trùng email). */
  async updateMyEmail(email: string): Promise<User> {
    const current = this.getCurrentUser();
    if (!current) {
      throw new Error('Bạn cần đăng nhập để thực hiện thao tác này.');
    }

    const trimmed = email.trim();
    let updated: User;

    if (this.hasRealToken()) {
      updated = await requestJson<User>('/auth/me/email', {
        method: 'PATCH',
        body: JSON.stringify({ email: trimmed }),
      });
    } else {
      // Nhánh offline: cập nhật trực tiếp kho dữ liệu cục bộ
      const normalized = trimmed.toLowerCase();
      const duplicated = getStoredUsers().some(
        (u) => u.id !== current.id && u.email.trim().toLowerCase() === normalized
      );
      if (duplicated) {
        throw new Error('Email này đã được sử dụng trên hệ thống.');
      }
      updated = { ...current, email: trimmed };
    }

    if (updated.email.trim().toLowerCase() !== current.email.trim().toLowerCase()) {
      renameRegisteredCredential(current.email, updated.email);
      // Đồng bộ email đã ghi nhớ ở màn hình đăng nhập để không hiển thị email cũ
      const remembered = localStorage.getItem(STORAGE_KEYS.REMEMBER_EMAIL);
      if (remembered && remembered.trim().toLowerCase() === current.email.trim().toLowerCase()) {
        localStorage.setItem(STORAGE_KEYS.REMEMBER_EMAIL, updated.email);
      }
    }
    this.saveCurrentUser(updated);
    return updated;
  },

  /** Đổi mật khẩu của tài khoản đang đăng nhập. */
  async updateMyPassword(newPassword: string): Promise<void> {
    const current = this.getCurrentUser();
    if (!current) {
      throw new Error('Bạn cần đăng nhập để thực hiện thao tác này.');
    }

    if (this.hasRealToken()) {
      await requestJson<{ success: boolean; message: string }>('/auth/me/password', {
        method: 'PATCH',
        body: JSON.stringify({ new_password: newPassword }),
      });
      return;
    }

    // Nhánh offline: cập nhật mật khẩu trong kho thông tin đăng nhập cục bộ
    saveRegisteredCredential(current.email, newPassword);
  },

  // ─── Parking Infrastructure ──────────────────────────────────────────────────
  getParkingLots(): Promise<ParkingLot[]> {
    return requestJson<ParkingLot[]>('/parking-lots');
  },

  getSlotsByLot(
    lotId: string,
    params?: { vehicle_type?: string; slot_status?: string; floor_number?: number }
  ): Promise<ParkingSlot[]> {
    const qs = new URLSearchParams();
    if (params?.vehicle_type) qs.set('vehicle_type', params.vehicle_type);
    if (params?.slot_status) qs.set('slot_status', params.slot_status);
    if (params?.floor_number !== undefined) qs.set('floor_number', String(params.floor_number));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return requestJson<ParkingSlot[]>(`/parking-lots/${lotId}/slots${suffix}`);
  },

  createParkingLot(body: { name: string; address: string; description?: string }): Promise<ParkingLot> {
    return requestJson<ParkingLot>('/parking-lots', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  createFloor(lotId: string, body: { name: string; floor_number: number }): Promise<ParkingFloor> {
    return requestJson<ParkingFloor>(`/parking-lots/${lotId}/floors`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  createZone(floorId: string, body: { name: string; description?: string }): Promise<ParkingZone> {
    return requestJson<ParkingZone>(`/floors/${floorId}/zones`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  createSlot(zoneId: string, body: { code: string; vehicle_type: string }): Promise<ParkingSlot> {
    return requestJson<ParkingSlot>(`/zones/${zoneId}/slots`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  updateSlotStatus(slotId: string, status: 'AVAILABLE' | 'MAINTENANCE'): Promise<ParkingSlot> {
    return requestJson<ParkingSlot>(`/slots/${slotId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  updateParkingLot(
    lotId: string,
    body: { name?: string; address?: string; description?: string; status?: 'ACTIVE' | 'INACTIVE' }
  ): Promise<ParkingLot> {
    return requestJson<ParkingLot>(`/parking-lots/${lotId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },

  getFloorsByLot(lotId: string): Promise<ParkingFloor[]> {
    return requestJson<ParkingFloor[]>(`/parking-lots/${lotId}/floors`);
  },

  getZonesByFloor(floorId: string): Promise<ParkingZone[]> {
    return requestJson<ParkingZone[]>(`/floors/${floorId}/zones`);
  },

  // ─── Pricing Rules ───────────────────────────────────────────────────────────
  getPricingRules(parkingLotId?: string): Promise<PricingRule[]> {
    const suffix = parkingLotId ? `?parking_lot_id=${encodeURIComponent(parkingLotId)}` : '';
    return requestJson<PricingRule[]>(`/pricing-rules${suffix}`);
  },

  createPricingRule(body: Omit<PricingRule, 'id'>): Promise<PricingRule> {
    return requestJson<PricingRule>('/pricing-rules', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  updatePricingRule(ruleId: string, body: Partial<Omit<PricingRule, 'id'>>): Promise<PricingRule> {
    return requestJson<PricingRule>(`/pricing-rules/${ruleId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },

  deletePricingRule(ruleId: string): Promise<{ success: boolean; message: string }> {
    return requestJson(`/pricing-rules/${ruleId}`, { method: 'DELETE' });
  },

  // ─── Users & RBAC ────────────────────────────────────────────────────────────
  getUsers(): Promise<User[]> {
    return requestJson<User[]>('/users');
  },

  updateUserRoles(userId: string, roleCodes: Array<'ADMIN' | 'STAFF' | 'CUSTOMER'>): Promise<User> {
    return requestJson<User>(`/users/${userId}/roles`, {
      method: 'PATCH',
      body: JSON.stringify({ role_codes: roleCodes }),
    });
  },

  updateUserStatus(userId: string, status: 'ACTIVE' | 'INACTIVE' | 'LOCKED'): Promise<User> {
    return requestJson<User>(`/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  deleteUser(userId: string): Promise<void> {
    return requestJson<void>(`/users/${userId}`, { method: 'DELETE' });
  },

  // ─── System Settings (Cấu hình hệ thống) ─────────────────────────────────────
  getSystemSettings(): Promise<SystemSettings> {
    return requestJson<SystemSettings>('/settings');
  },

  updateSystemSettings(body: Partial<SystemSettings>): Promise<SystemSettings> {
    return requestJson<SystemSettings>('/settings', {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },

  // ─── Vehicles ────────────────────────────────────────────────────────────────
  getVehicles(userId?: string): Promise<Vehicle[]> {
    const suffix = userId ? `?user_id=${encodeURIComponent(userId)}` : '';
    return requestJson<Vehicle[]>(`/vehicles${suffix}`);
  },

  createVehicle(body: {
    plate_number: string;
    type: VehicleType;
    brand_model?: string;
    color?: string;
  }): Promise<Vehicle> {
    return requestJson<Vehicle>('/vehicles', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  updateVehicle(
    vehicleId: string,
    body: { plate_number: string; type: VehicleType; brand_model?: string; color?: string }
  ): Promise<Vehicle> {
    return requestJson<Vehicle>(`/vehicles/${vehicleId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },

  deleteVehicle(vehicleId: string): Promise<void> {
    return requestJson<void>(`/vehicles/${vehicleId}`, {
      method: 'DELETE',
    });
  },

  // ─── Reservations ────────────────────────────────────────────────────────────
  getReservations(statusFilter?: string): Promise<Reservation[]> {
    const suffix = statusFilter ? `?status_filter=${encodeURIComponent(statusFilter)}` : '';
    return requestJson<Reservation[]>(`/reservations${suffix}`);
  },

  createReservation(body: {
    vehicle_id: string;
    slot_id: string;
    start_at: string;
    end_at: string;
  }): Promise<Reservation> {
    return requestJson<Reservation>('/reservations', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  cancelReservation(reservationId: string, reason?: string): Promise<Reservation> {
    return requestJson<Reservation>(`/reservations/${reservationId}`, {
      method: 'DELETE',
      body: JSON.stringify({ reason: reason || 'Khách hàng hủy' }),
    });
  },

  // ─── Sessions & Invoices & Payments ──────────────────────────────────────────
  getSessions(): Promise<ParkingSession[]> {
    return requestJson<ParkingSession[]>('/sessions');
  },

  checkIn(body: {
    vehicle_id: string;
    slot_id: string;
    reservation_id?: string;
  }): Promise<ParkingSession> {
    return requestJson<ParkingSession>('/sessions/check-in', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  checkOut(sessionId: string): Promise<Invoice> {
    return requestJson<Invoice>(`/sessions/${sessionId}/check-out`, {
      method: 'POST',
    });
  },

  getInvoices(): Promise<Invoice[]> {
    return requestJson<Invoice[]>('/invoices');
  },

  payInvoice(
    invoiceId: string,
    payment_method: 'CASH' | 'MOCK_QR' | 'MOCK_VNPAY'
  ): Promise<{ id: string; transaction_ref: string; status: string; paid_at?: string }> {
    return requestJson(`/invoices/${invoiceId}/pay`, {
      method: 'POST',
      body: JSON.stringify({ payment_method }),
    });
  },

  applyInvoiceDiscount(
    invoiceId: string,
    discountAmount: number,
    reason?: string
  ): Promise<Invoice> {
    return requestJson<Invoice>(`/invoices/${invoiceId}/discount`, {
      method: 'POST',
      body: JSON.stringify({ discount_amount: discountAmount, reason }),
    });
  },

  // ─── Reports & Audit Logs ────────────────────────────────────────────────────
  getDashboardMetrics(): Promise<{
    total_slots: number;
    available_slots: number;
    occupied_slots: number;
    maintenance_slots: number;
    active_sessions: number;
    today_revenue: number | string;
    today_check_ins: number;
    today_check_outs: number;
    occupancy_rate_percent: number;
  }> {
    return requestJson('/reports/dashboard');
  },

  getAuditLogs(offset = 0, limit = 50): Promise<
    Array<{
      id: number | string;
      actor_id?: string;
      action: string;
      entity_type: string;
      entity_id: string;
      reason?: string;
      ip_address?: string;
      created_at: string;
    }>
  > {
    return requestJson(`/admin/audit-logs?offset=${offset}&limit=${limit}`);
  },
};
