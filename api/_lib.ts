import { neon } from '@neondatabase/serverless';
import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';

export const LEAD_STATUSES = ['new', 'contacted', 'quoted', 'done', 'spam'] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export interface AuthUser {
  email: string;
  role: string;
}

let tablesReady = false;

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export function getSql() {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  return neon(url);
}

export const sql = getSql();

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET || '';
  if (secret.length < 32) {
    throw new Error('JWT_SECRET chưa được cấu hình an toàn (tối thiểu 32 ký tự).');
  }
  return new TextEncoder().encode(secret);
}

export async function signToken(user: AuthUser): Promise<string> {
  return new SignJWT({ email: user.email, role: user.role })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.email)
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getJwtSecret());
}

export async function verifyToken(token: string): Promise<AuthUser | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    const email = typeof payload.email === 'string' ? payload.email : '';
    if (!email) return null;
    return { email, role: typeof payload.role === 'string' ? payload.role : 'admin' };
  } catch {
    return null;
  }
}

export async function getAuthUser(req: Request): Promise<AuthUser | null> {
  const header = req.headers.get('authorization') || '';
  if (!header.toLowerCase().startsWith('bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  return verifyToken(token);
}

export async function parseBody(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await req.json();
    if (body && typeof body === 'object' && !Array.isArray(body)) {
      return body as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

export async function ensureTables() {
  const db = getSql();
  if (!db) return null;
  if (tablesReady) return db;

  await db`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'admin',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await db`
    CREATE TABLE IF NOT EXISTS leads (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      car_model TEXT,
      service TEXT,
      note TEXT,
      status TEXT NOT NULL DEFAULT 'new',
      cskh_note TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await db`ALTER TABLE leads ADD COLUMN IF NOT EXISTS car_model TEXT`;
  await db`ALTER TABLE leads ADD COLUMN IF NOT EXISTS service TEXT`;
  await db`ALTER TABLE leads ADD COLUMN IF NOT EXISTS note TEXT`;
  await db`ALTER TABLE leads ADD COLUMN IF NOT EXISTS cskh_note TEXT`;
  await db`ALTER TABLE leads ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'new'`;
  await db`CREATE INDEX IF NOT EXISTS leads_created_at_idx ON leads (created_at DESC)`;

  const seedEmail = (process.env.SEED_ADMIN_EMAIL || '').trim().toLowerCase();
  const seedPassword = process.env.SEED_ADMIN_PASSWORD || '';
  if (seedEmail && seedPassword) {
    const existing = await db`SELECT id FROM users WHERE email = ${seedEmail} LIMIT 1`;
    if (existing.length === 0) {
      const hash = await hashPassword(seedPassword);
      await db`
        INSERT INTO users (email, password_hash, role)
        VALUES (${seedEmail}, ${hash}, 'admin')
        ON CONFLICT (email) DO NOTHING
      `;
    }
  }

  tablesReady = true;
  return db;
}
