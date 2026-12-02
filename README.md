# BaRem cake – web đặt bánh

| Nhánh | Dùng để | Địa chỉ |
|---|---|---|
| `main` | **Web chính** cho khách | https://nemonguyend.github.io/barem-cake/ |
| `Test` | **Bản thử nghiệm** khi phát triển | https://nemonguyend.github.io/barem-cake/test/ |

Mỗi lần đẩy code lên `main` hoặc `Test`, GitHub tự đưa web lên (xem tab **Actions**, file `.github/workflows/dua-web-len.yml`).
Bản test có băng vàng "🧪 BẢN THỬ NGHIỆM", mã đơn bắt đầu bằng `TEST-`, email ghi `[TEST]`.

## Quy trình phát triển
1. Sửa trên nhánh `Test` → đẩy lên → kiểm tra ở `/test/`.
2. Ổn rồi → gộp `Test` vào `main` → web chính cập nhật.
