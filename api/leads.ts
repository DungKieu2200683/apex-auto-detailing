import { ensureTables, getAuthUser, json, LEAD_STATUSES, parseBody } from './_lib.js';

const PHONE_REGEX = /^(0|\+84)\d{8,10}$/;

function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

function normalizePhone(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\s.\-()]/g, '');
}

export async function POST(req: Request): Promise<Response> {
  const body = await parseBody(req);
  if (!body) return json({ error: 'Dữ liệu gửi lên không hợp lệ.' }, 400);

  const name = cleanText(body.name, 120);
  const phone = normalizePhone(body.phone);
  const carModel = cleanText(body.carModel, 120);
  const service = cleanText(body.service, 160);
  const note = cleanText(body.note, 1000);

  if (name.length < 2) {
    return json({ error: 'Vui lòng nhập họ tên (tối thiểu 2 ký tự).' }, 400);
  }
  if (!PHONE_REGEX.test(phone)) {
    return json({ error: 'Số điện thoại không hợp lệ. Vui lòng nhập số Việt Nam (ví dụ: 0909888168).' }, 400);
  }

  try {
    const db = await ensureTables();
    if (!db) return json({ error: 'Hệ thống chưa kết nối cơ sở dữ liệu.' }, 500);

    const rows = await db`
      INSERT INTO leads (name, phone, car_model, service, note, status)
      VALUES (${name}, ${phone}, ${carModel || null}, ${service || null}, ${note || null}, 'new')
      RETURNING id
    `;
    const created = rows[0] as { id?: number } | undefined;
    return json({ ok: true, id: created?.id ?? null }, 201);
  } catch (err) {
    return json(
      { error: err instanceof Error ? err.message : 'Không thể lưu thông tin. Vui lòng thử lại.' },
      500
    );
  }
}

export async function GET(req: Request): Promise<Response> {
  const user = await getAuthUser(req);
  if (!user) return json({ error: 'Bạn cần đăng nhập quản trị để xem danh sách khách hàng.' }, 401);

  try {
    const db = await ensureTables();
    if (!db) return json({ error: 'Hệ thống chưa kết nối cơ sở dữ liệu.' }, 500);

    const rows = await db`
      SELECT id, name, phone, car_model, service, note, status, cskh_note, created_at
      FROM leads
      ORDER BY created_at DESC, id DESC
      LIMIT 500
    `;

    const leads = rows.map((row) => ({
      id: Number(row.id),
      name: String(row.name ?? ''),
      phone: String(row.phone ?? ''),
      carModel: row.car_model ? String(row.car_model) : '',
      service: row.service ? String(row.service) : '',
      note: row.note ? String(row.note) : '',
      status: String(row.status ?? 'new'),
      cskhNote: row.cskh_note ? String(row.cskh_note) : '',
      createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at ?? ''),
    }));

    return json({ leads }, 200);
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Không thể tải danh sách khách hàng.' }, 500);
  }
}

export async function PATCH(req: Request): Promise<Response> {
  const user = await getAuthUser(req);
  if (!user) return json({ error: 'Bạn cần đăng nhập quản trị để cập nhật.' }, 401);

  const body = await parseBody(req);
  if (!body) return json({ error: 'Dữ liệu gửi lên không hợp lệ.' }, 400);

  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) return json({ error: 'Mã khách hàng không hợp lệ.' }, 400);

  const hasStatus = typeof body.status === 'string';
  const hasNote = typeof body.cskhNote === 'string';
  if (!hasStatus && !hasNote) return json({ error: 'Không có dữ liệu cần cập nhật.' }, 400);

  const status = hasStatus ? String(body.status).trim() : undefined;
  const cskhNote = hasNote ? String(body.cskhNote).trim().slice(0, 2000) : undefined;

  if (status !== undefined && !(LEAD_STATUSES as readonly string[]).includes(status)) {
    return json({ error: 'Trạng thái không hợp lệ.' }, 400);
  }

  try {
    const db = await ensureTables();
    if (!db) return json({ error: 'Hệ thống chưa kết nối cơ sở dữ liệu.' }, 500);

    if (status !== undefined && cskhNote !== undefined) {
      await db`UPDATE leads SET status = ${status}, cskh_note = ${cskhNote} WHERE id = ${id}`;
    } else if (status !== undefined) {
      await db`UPDATE leads SET status = ${status} WHERE id = ${id}`;
    } else if (cskhNote !== undefined) {
      await db`UPDATE leads SET cskh_note = ${cskhNote} WHERE id = ${id}`;
    }

    return json({ ok: true }, 200);
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Cập nhật thất bại.' }, 500);
  }
}

export async function DELETE(req: Request): Promise<Response> {
  const user = await getAuthUser(req);
  if (!user) return json({ error: 'Bạn cần đăng nhập quản trị để xóa.' }, 401);

  const id = Number(new URL(req.url).searchParams.get('id'));
  if (!Number.isInteger(id) || id <= 0) return json({ error: 'Mã khách hàng không hợp lệ.' }, 400);

  try {
    const db = await ensureTables();
    if (!db) return json({ error: 'Hệ thống chưa kết nối cơ sở dữ liệu.' }, 500);

    await db`DELETE FROM leads WHERE id = ${id}`;
    return json({ ok: true }, 200);
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Xóa thất bại.' }, 500);
  }
}
