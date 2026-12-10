import { ensureTables, getAuthUser, json, parseBody, signToken, verifyPassword } from './_lib.js';

const WINDOW_MS = 60_000;
const MAX_FAILED_ATTEMPTS = 8;
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function getClientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') || 'unknown';
}

function isBlocked(ip: string): boolean {
  const entry = loginAttempts.get(ip);
  if (!entry) return false;
  if (entry.resetAt <= Date.now()) {
    loginAttempts.delete(ip);
    return false;
  }
  return entry.count >= MAX_FAILED_ATTEMPTS;
}

function registerFailure(ip: string): void {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
  if (loginAttempts.size > 500) {
    for (const [key, value] of loginAttempts) {
      if (value.resetAt <= now) loginAttempts.delete(key);
    }
  }
}

export async function GET(req: Request): Promise<Response> {
  const user = await getAuthUser(req);
  if (!user) return json({ error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' }, 401);
  return json({ user }, 200);
}

export async function POST(req: Request): Promise<Response> {
  const ip = getClientIp(req);
  if (isBlocked(ip)) {
    return json({ error: 'Quá nhiều lần thử đăng nhập. Vui lòng thử lại sau 1 phút.' }, 429);
  }

  const body = await parseBody(req);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  if (!email || !password) {
    return json({ error: 'Vui lòng nhập đầy đủ email và mật khẩu.' }, 400);
  }

  try {
    const db = await ensureTables();
    if (!db) return json({ error: 'Hệ thống chưa kết nối cơ sở dữ liệu.' }, 500);

    const rows = await db`SELECT id, email, password_hash, role FROM users WHERE email = ${email} LIMIT 1`;
    const row = rows[0] as { email?: string; password_hash?: string; role?: string } | undefined;

    if (!row || !row.password_hash || !(await verifyPassword(password, String(row.password_hash)))) {
      registerFailure(ip);
      return json({ error: 'Email hoặc mật khẩu không đúng' }, 401);
    }

    const user = { email: String(row.email || email), role: String(row.role || 'admin') };
    const token = await signToken(user);
    return json({ token, user }, 200);
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Lỗi hệ thống khi đăng nhập.' }, 500);
  }
}
