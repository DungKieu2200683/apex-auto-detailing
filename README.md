# APEX Auto Detailing Studio — Landing Page Fullstack

Landing page thương mại + API serverless + trang quản trị khách đăng ký cho **APEX Auto Detailing Studio**.

- Slogan: *Bảo vệ sơn chuẩn showroom — Nâng tầm đẳng cấp xế yêu*
- Địa chỉ: 168 Nguyễn Văn Linh, Quận 7, TP.HCM
- Hotline / Zalo: 0909 888 168 · Email: booking@apexdetailing.vn
- Giờ mở cửa: 08:00 – 19:30 (Thứ 2 – Chủ nhật)
- Website: https://apex-auto-detailing-snowy.vercel.app

## Tính năng

- Trang chủ landing page chuẩn SEO (canonical, OpenGraph, Twitter card, `robots.txt`, `sitemap.xml`, favicon SVG).
- Form đăng ký tư vấn lưu trực tiếp vào PostgreSQL (Neon) qua `POST /api/leads`.
- Đăng nhập quản trị bằng JWT (HS256, `jose`) + mật khẩu băm `bcryptjs`.
- Trang `/admin`: xem danh sách khách mới nhất trước, lọc trạng thái, ghi chú CSKH, cập nhật trạng thái, xóa.
- Trạng thái lead: `new` | `contacted` | `quoted` | `done` | `spam`.
- Trang `/chinh-sach-bao-mat` phục vụ yêu cầu pháp lý khi chạy quảng cáo.
- `GET /api/health` kiểm tra kết nối cơ sở dữ liệu.

## Cấu trúc thư mục

```
index.html              # HTML gốc (SEO, font Be Vietnam Pro)
public/                 # robots.txt, sitemap.xml, favicon.svg
src/
  main.tsx              # Điểm vào React 18
  App.tsx               # Router: /, /chinh-sach-bao-mat, /login, /admin
  index.css             # Tailwind + biến màu + keyframes hiệu ứng
  contexts/AuthContext.tsx
  pages/                # LandingHomePage, PrivacyPolicyPage, AuthPage, AdminPage
api/
  _lib.ts               # Helper dùng chung (DB, JWT, bcrypt, JSON)
  health.ts             # GET /api/health
  auth.ts               # POST đăng nhập, GET kiểm phiên
  leads.ts              # POST public, GET/PATCH/DELETE (Bearer)
vercel.json             # Framework vite, rewrite SPA (không đụng /api)
project-meta.json       # Thông tin dự án (không chứa secret)
```

## Chạy local

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # tsc --noEmit && vite build → dist/
npm run preview
```

## Biến môi trường

Chỉ liệt kê **tên biến** — giá trị được cấu hình trên Vercel, tuyệt đối không lưu trong repo:

| Biến | Mục đích |
| --- | --- |
| `DATABASE_URL` | Chuỗi kết nối Neon PostgreSQL |
| `JWT_SECRET` | Khóa ký JWT HS256 (tối thiểu 32 ký tự) |
| `SEED_ADMIN_EMAIL` | Email tài khoản quản trị khởi tạo |
| `SEED_ADMIN_PASSWORD` | Mật khẩu tài khoản quản trị khởi tạo |

Tài khoản quản trị chỉ được tạo **khi email chưa tồn tại** trong bảng `users`. Đổi giá trị biến môi trường không tự đổi mật khẩu đã lưu trong cơ sở dữ liệu.

## Ghi chú dữ liệu & ảnh mẫu

- Bảng `leads` và `users` được tạo tự động (idempotent) ở lần gọi API đầu tiên.
- Ảnh minh họa trên trang chủ là ảnh mẫu, cần thay bằng ảnh thật của studio trước khi chạy quảng cáo.
- Thông tin liên hệ (địa chỉ, hotline, giờ mở cửa) lấy từ hồ sơ thương hiệu; cần xác nhận lại với chủ dự án trước khi bàn giao chính thức.
