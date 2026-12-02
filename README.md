# BaRem cake – web đặt bánh

📘 **Vận hành hằng ngày, sửa menu, bảo mật, xử lý sự cố: xem [HUONG-DAN-VAN-HANH.md](HUONG-DAN-VAN-HANH.md)**

| Nhánh | Dùng để | Địa chỉ |
|---|---|---|
| `main` | **Web chính** cho khách | https://nemonguyend.github.io/barem-cake/ |
| `Test` | **Bản thử nghiệm** khi phát triển | https://nemonguyend.github.io/barem-cake/test/ |

Mỗi lần đẩy code lên `main` hoặc `Test`, GitHub tự đưa web lên (xem tab **Actions**, file `.github/workflows/dua-web-len.yml`).
Bản test có băng vàng "🧪 BẢN THỬ NGHIỆM", mã đơn bắt đầu bằng `TEST-`, email ghi `[TEST]`.

## Quy trình phát triển
1. Sửa trên nhánh `Test` → đẩy lên → kiểm tra ở `/test/`.
2. Ổn rồi → gộp `Test` vào `main` → web chính cập nhật.

## Backend (Google Apps Script)
Code nằm ở `backend/` – đẩy lên Google bằng `backend\day-len.ps1 test|chinh` (xem `backend/README.md`). Không copy dán tay.

| Bản web | Google Sheet dùng | Cấu hình |
|---|---|---|
| `/` (main) | Sheet **chính** | `linkBackend` trong `cau-hinh.js` |
| `/test/` (Test) | Sheet **test** (đơn thử không lẫn đơn thật) | `linkBackendTest` trong `cau-hinh.js` (để trống = dùng chung Sheet chính) |

Backend gặp lỗi → tự báo Telegram "⚠️ LỖI HỆ THỐNG WEB BaRem" (tối đa 1 tin / 10 phút cho mỗi lỗi).
