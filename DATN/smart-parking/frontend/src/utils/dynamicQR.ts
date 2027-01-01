// QR động (TOTP-style) cho luồng vào/ra cổng không cần nhân viên.
// Mã QR đổi mỗi 30 giây và có chữ ký để chống chỉnh sửa/giả mạo.
// Lưu ý: đây là bản demo phía client; khi có backend, chữ ký phải được sinh & kiểm tra ở server.

/** Chu kỳ làm mới QR động (ms) */
export const DYNAMIC_QR_INTERVAL_MS = 30_000;

const SECRET = 'SMART_PARKING_DEMO_SECRET';

/** 'IN' = vào bãi, 'OUT' = ra bãi */
export type DynamicQrMode = 'IN' | 'OUT';

export const MODE_LABEL: Record<DynamicQrMode, string> = {
  IN: 'VÀO BÃI',
  OUT: 'RA BÃI',
};

/** Chỉ số cửa sổ thời gian hiện tại (mỗi cửa sổ 30s) */
export function currentWindow(now: number = Date.now()): number {
  return Math.floor(now / DYNAMIC_QR_INTERVAL_MS);
}

/** Số giây còn lại của cửa sổ hiện tại (1..30) */
export function secondsLeftInWindow(now: number = Date.now()): number {
  return DYNAMIC_QR_INTERVAL_MS / 1000 - Math.floor((now % DYNAMIC_QR_INTERVAL_MS) / 1000);
}

// Băm FNV-1a 32-bit → hex 8 ký tự (đủ để phát hiện sửa đổi trong demo)
function sign(payload: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < payload.length; i++) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/**
 * Sinh mã QR động: SPQR|v1|<MODE>|<ref>|<window>|<sig>
 * - ref: mã đặt chỗ/mã vào cổng (IN) hoặc mã phiên gửi xe (OUT)
 */
export function buildDynamicToken(mode: DynamicQrMode, ref: string, now: number = Date.now()): string {
  const win = currentWindow(now);
  const base = `${mode}|${ref}|${win}`;
  return `SPQR|v1|${base}|${sign(`${base}|${SECRET}`)}`;
}

export type ParsedDynamicToken =
  | { ok: true; mode: DynamicQrMode; ref: string }
  | { ok: false; reason: string };

/**
 * Phân tích mã quét được.
 * - Trả về `null` nếu KHÔNG phải mã QR động (để nơi gọi xử lý theo mã tĩnh khác).
 * - Trả về `{ ok:false }` nếu là QR động nhưng sai định dạng / sai chữ ký / hết hạn.
 */
export function parseDynamicToken(raw: string, now: number = Date.now()): ParsedDynamicToken | null {
  if (!raw.startsWith('SPQR|')) return null;

  const parts = raw.split('|');
  if (parts.length !== 6 || parts[1] !== 'v1') {
    return { ok: false, reason: 'Định dạng QR động không hợp lệ.' };
  }

  const mode = parts[2] as DynamicQrMode;
  const ref = parts[3];
  const win = Number(parts[4]);
  const sig = parts[5];

  if (mode !== 'IN' && mode !== 'OUT') {
    return { ok: false, reason: 'Loại QR động không hợp lệ.' };
  }
  const base = `${mode}|${ref}|${win}`;
  if (sign(`${base}|${SECRET}`) !== sig) {
    return { ok: false, reason: 'Chữ ký QR không hợp lệ (mã có thể đã bị chỉnh sửa).' };
  }

  const cur = currentWindow(now);
  // Cho phép trễ tối đa 1 cửa sổ (30s) để bù độ trễ khi đưa máy vào quét
  if (!Number.isFinite(win) || win < cur - 1 || win > cur) {
    return { ok: false, reason: 'Mã QR đã hết hạn. Vui lòng mở lại mã QR động trên app khách hàng.' };
  }

  return { ok: true, mode, ref };
}

// ─── Sổ đăng ký token đã quét (chống dùng lại QR) ───────────────────────────────
// Demo lưu ở localStorage; khi có backend, việc "đã quét chưa" phải do server quyết định
// trong cùng transaction với thao tác mở barrier.

const USED_TOKENS_KEY = 'sp_gate_used_tokens';
/** Dọn token cũ sau 5 phút (token chỉ có hiệu lực ~60s nên dư an toàn) */
const USED_TOKENS_TTL_MS = 5 * 60 * 1000;

interface UsedTokenRecord {
  token: string;
  used_at: number;
}

function readUsedTokens(): UsedTokenRecord[] {
  try {
    const raw = localStorage.getItem(USED_TOKENS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UsedTokenRecord[]) : [];
  } catch {
    return [];
  }
}

function writeUsedTokens(records: UsedTokenRecord[]): void {
  try {
    localStorage.setItem(USED_TOKENS_KEY, JSON.stringify(records));
  } catch {
    // Bỏ qua nếu không ghi được (chế độ riêng tư, hết dung lượng...)
  }
}

/** Mã QR động này đã được quét trước đó chưa? */
export function isTokenUsed(token: string, now: number = Date.now()): boolean {
  return readUsedTokens().some((r) => r.token === token && now - r.used_at < USED_TOKENS_TTL_MS);
}

/** Đánh dấu token QR động vừa được quét thành công (dùng một lần) */
export function markTokenUsed(token: string, now: number = Date.now()): void {
  const records = readUsedTokens().filter(
    (r) => now - r.used_at < USED_TOKENS_TTL_MS && r.token !== token
  );
  records.push({ token, used_at: now });
  writeUsedTokens(records);
}

