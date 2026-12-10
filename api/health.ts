import { ensureTables, json } from './_lib.js';

export async function GET(): Promise<Response> {
  try {
    const db = await ensureTables();
    if (!db) {
      return json({ ok: false, db: false, error: 'Thiếu biến môi trường DATABASE_URL.' }, 500);
    }
    await db`SELECT 1 AS ok`;
    return json({ ok: true, db: true }, 200);
  } catch (err) {
    return json(
      {
        ok: false,
        db: false,
        error: err instanceof Error ? err.message : 'Không thể kết nối cơ sở dữ liệu.',
      },
      500
    );
  }
}
