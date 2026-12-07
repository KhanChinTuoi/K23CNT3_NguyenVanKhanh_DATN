import {
  AuditLog,
  Invoice,
  ParkingSession,
  ParkingSlot,
  Reservation,
  SlotStatus,
  Vehicle,
} from '../types';

export function mapBackendSlotStatus(status: string): SlotStatus {
  const upper = status.toUpperCase();
  if (
    upper === 'AVAILABLE' ||
    upper === 'OCCUPIED' ||
    upper === 'RESERVED' ||
    upper === 'MAINTENANCE'
  ) {
    return upper as SlotStatus;
  }
  return 'AVAILABLE';
}

export function normalizeBackendSlots(rawSlots: ParkingSlot[]): ParkingSlot[] {
  return rawSlots.map((s) => ({
    ...s,
    status: mapBackendSlotStatus(s.status),
  }));
}

export function enrichReservations(
  reservations: Reservation[],
  vehicles: Vehicle[],
  slots: ParkingSlot[]
): Reservation[] {
  const vehicleById = new Map(vehicles.map((v) => [v.id, v]));
  const slotById = new Map(slots.map((s) => [s.id, s]));

  return reservations.map((r) => {
    const v = vehicleById.get(r.vehicle_id);
    const s = slotById.get(r.slot_id);
    return {
      ...r,
      plate_number: r.plate_number || v?.plate_number,
      slot_code: r.slot_code || s?.code,
      entry_code: r.entry_code || r.reservation_code,
    };
  });
}

export function enrichSessions(
  sessions: ParkingSession[],
  vehicles: Vehicle[],
  slots: ParkingSlot[]
): ParkingSession[] {
  const vehicleById = new Map(vehicles.map((v) => [v.id, v]));
  const slotById = new Map(slots.map((s) => [s.id, s]));

  return sessions.map((ses) => {
    const v = vehicleById.get(ses.vehicle_id);
    const s = slotById.get(ses.slot_id);
    return {
      ...ses,
      plate_number: ses.plate_number || v?.plate_number,
      vehicle_type: ses.vehicle_type || v?.type || s?.vehicle_type,
      slot_code: ses.slot_code || s?.code,
    };
  });
}

export function enrichInvoices(
  invoices: Invoice[],
  sessions: ParkingSession[],
  vehicles: Vehicle[]
): Invoice[] {
  const sessionById = new Map(sessions.map((s) => [s.id, s]));
  const vehicleById = new Map(vehicles.map((v) => [v.id, v]));

  return invoices.map((inv) => {
    const ses = sessionById.get(inv.session_id);
    const v = ses ? vehicleById.get(ses.vehicle_id) : undefined;
    return {
      ...inv,
      total_amount: Number(inv.total_amount),
      subtotal: Number(inv.subtotal),
      discount: Number(inv.discount),
      session_code: inv.session_code || ses?.session_code,
      plate_number: inv.plate_number || ses?.plate_number || v?.plate_number,
    };
  });
}

export function mapBackendAuditLogs(
  rows: Array<{
    id: number | string;
    actor_id?: string;
    action: string;
    entity_type: string;
    entity_id: string;
    reason?: string;
    ip_address?: string;
    created_at: string;
  }>
): AuditLog[] {
  return rows.map((row) => ({
    id: row.id,
    actor_name: row.actor_id ? `User ${row.actor_id.slice(0, 8)}` : 'Hệ thống',
    actor_email: 'backend@parking.vn',
    actor_role: 'SYSTEM',
    action: row.action,
    entity_type: row.entity_type,
    entity_id: row.entity_id,
    details: row.reason || `${row.action} trên ${row.entity_type}`,
    ip_address: row.ip_address || '127.0.0.1',
    created_at: row.created_at,
  }));
}
