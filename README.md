# BaRen cake – web đặt bánh

Web bán bánh làm tay cho tiệm nhỏ: khách xem bánh, chọn cỡ, đặt online, cọc bằng mã QR; chủ tiệm quản lý đơn, menu, lãi lỗ ngay trong Google Sheet và đổi trạng thái đơn bằng nút bấm trên Telegram.
**Chi phí vận hành: 0đ** (GitHub Pages + Google Apps Script + Google Sheet + Telegram bot).

🌐 Web: https://nemonguyend.github.io/BaRen_Cake/ · 📘 Vận hành: [HUONG-DAN-VAN-HANH.md](HUONG-DAN-VAN-HANH.md)

## ✨ Đã làm được

**Cho khách**
- Menu theo loại bánh, tìm kiếm, mỗi bánh có thành phần + ý nghĩa + nhiều ảnh lướt được
- Mỗi bánh 1–5 cỡ; từng cỡ có thể có **phân loại** riêng (vd hộp giấy / hộp mica +20.000đ)
- Phụ kiện bán kèm (hoa, hộp quà, nến, thiệp) 1–5 cỡ/loại – chỉ đặt kèm khi có bánh
- Giỏ hàng nhớ trên máy, tự cập nhật khi tiệm đổi giá
- Đặt bánh: chọn ngày/giờ nhận, lấy ở nhà Ren hoặc giao tận nơi, chữ trên bánh, ghi chú
- **Cọc % tiền bánh** (không tính phụ kiện, phí giao) + **mã QR VietQR** điền sẵn số tiền và nội dung = mã đơn
- Hóa đơn tạm, gửi đơn qua Zalo, **tra cứu trạng thái đơn** bằng mã đơn + 4 số cuối điện thoại
- Giao diện điện thoại 2 cột, nút "Xem thêm", thẻ chia sẻ đẹp khi gửi link Zalo/Facebook
- Giao diện sự kiện: từ 15 ngày trước đến hết 2 ngày sau lễ, web tự đổi màu sắc, họa tiết và câu chào rồi trở về mặc định. Logo lớn lấy ảnh đầu vào cho Noel, Tết, Valentine, Trung thu; dịp khác giữ logo lớn mặc định, logo nhỏ luôn giữ logo thương hiệu. Trong Telegram → ⚙️ Cài đặt tiệm → ✨ Câu chào & giao diện lễ, có thể bật/tắt lịch, xem thử một dịp ngay, chờ đúng dịp đã chọn hoặc dùng lịch tự động cho mọi dịp.
- Riêng Noel: nền đỏ ấm, chấm cốm được thay bằng họa tiết hộp quà và kẹo Giáng sinh.
- Riêng Tết Việt: bảng đỏ son – vàng ấm, nền điểm mây vàng, đèn lồng đỏ và hoa mai; phần mở đầu có sắc xuân vàng nhẹ.
- Các dịp còn lại có tông và họa tiết riêng: Valentine (trái tim/hoa hồng), 8/3 và 20/10 (hoa), Trung thu (trăng/đèn lồng), 20/11 (sách/bút), mùa hè (mặt trời/lá/nước). Logo lớn dùng PNG nền trong suốt; ảnh JPG gốc được giữ nguyên làm bản dự phòng.

**Cho chủ tiệm**
- Sửa menu, giá, % cọc, tạm ngưng nhận đơn **ngay trong Google Sheet** – web tự cập nhật
- Đơn mới báo **Telegram** tức thì; **nút bấm dưới tin** để đổi trạng thái (💰 Đã nhận cọc · 👨‍🍳 Đang làm · 📦 Đã giao · ❌ Hủy), ghi lại ai bấm lúc nào
- **Quản lý qua Telegram theo vùng** (`/menu`, mỗi vùng 1 chủ đề): 🧾 Đơn hàng · 🎂 Menu (ẩn/hiện, sửa giá, thêm món) · 📊 Báo cáo & chi phí (lãi lỗ tháng, ghi chi phí, giá nguyên liệu) · ⚙️ Cài đặt (% cọc, tạm ngưng nhận đơn…)
- Lệnh bot: `/homnay` (đơn hôm nay), `/chuacoc` (đơn chờ cọc), `/don <mã>` (xem 1 đơn)
- **Câu chào đầu web đổi theo mùa / lễ** qua Telegram (câu mẫu Noel, Tết, Valentine, 8/3, Trung thu, 20/10, 20/11, hè hoặc tự nhập) + tự đổi khi tới dịp lễ
- **Quét đơn mỗi ngày 12h & 19h**: nhắc đơn chưa cọc, **tự hủy đơn quá 3 ngày chưa cọc** – bật/tắt ngay trên Telegram bằng `/tudong`
- **Giá vốn & lợi nhuận**: nguyên liệu → công thức → giá vốn từng bánh/cỡ/phân loại → lãi mỗi cái, giá bán gợi ý → báo cáo lãi lỗ theo tháng
- Báo lỗi hệ thống qua Telegram; bản **test** tách riêng (web `/test/` + Sheet test) để thử không ảnh hưởng đơn thật

**An toàn**
- Giá, tiền cọc, mã đơn **tính lại ở máy chủ** từ Sheet – khách không sửa giá được trên trình duyệt
- Chống spam (ô bẫy bot, giới hạn đơn theo số điện thoại và toàn tiệm), chống chèn mã/công thức
- Mã bot Telegram cất trong Script Properties (không nằm trong code); nút bấm chỉ người được duyệt mới dùng được

## 🔄 Luồng 1 đơn hàng

```mermaid
flowchart TD
    A["👤 Khách chọn bánh, cỡ, phân loại<br/>+ phụ kiện → giỏ hàng"] --> B["📝 Điền thông tin nhận bánh<br/>→ bấm Đặt bánh"]
    B --> C["⚙️ Apps Script kiểm tra<br/>tính lại giá + tiền cọc từ Sheet<br/>chống spam, tạo mã đơn DB…"]
    C --> D[("📊 Google Sheet<br/>tab Don hang – trạng thái: Mới")]
    C --> E["📱 Web hiện mã đơn + QR cọc<br/>(nội dung CK = mã đơn)"]
    C --> F["🔔 Telegram nhóm tiệm:<br/>tin đơn mới + 4 nút bấm"]
    E --> G["💳 Khách chuyển khoản cọc"]
    G --> H["💰 Tiệm kiểm tra tiền<br/>→ bấm Đã nhận cọc"]
    F --> H
    H --> I["👨‍🍳 Đang làm"] --> J["📦 Đã giao"]
    J --> K["📈 Tính vào báo cáo<br/>doanh thu, lãi lỗ tháng"]
    F -. "khách hủy / không cọc" .-> X["❌ Hủy (bấm xác nhận 2 lần)"]
    D -. "khách tra cứu: mã đơn + 4 số cuối SĐT" .-> L["🔍 Trạng thái trên web"]
```

| Bước | Ai | Ở đâu | Trạng thái đơn |
|---|---|---|---|
| 1. Đặt bánh, nhận mã đơn + QR | Khách | Web | Mới |
| 2. Gọi/nhắn xác nhận (phụ kiện: báo còn hàng) | Tiệm | Điện thoại / Zalo | Đã xác nhận |
| 3. Nhận tiền cọc | Tiệm | Nút Telegram hoặc tick trong Sheet | Đã nhận cọc |
| 4. Làm bánh | Tiệm | Nút Telegram | Đang làm |
| 5. Giao / khách nhận | Tiệm | Nút Telegram | Đã giao → vào báo cáo tháng |
| Bất kỳ lúc nào: xem trạng thái | Khách | Web → Tra cứu đơn | — |

## 🧱 Kiến trúc

| Phần | Công nghệ | Thư mục |
|---|---|---|
| Web (giao diện) | HTML/CSS/JS thuần, GitHub Pages | `index.html`, `css/`, `js/`, `anh/`, `cau-hinh.js` |
| Máy chủ (backend) | Google Apps Script (Web App) | `backend/` |
| Dữ liệu | Google Sheet (menu, đơn, giá vốn, báo cáo) | – |
| Thông báo | Telegram Bot API (webhook về Apps Script) | `backend/08_thong-bao.gs`, `11_telegram-nut.gs` |

---

| Nhánh | Dùng để | Địa chỉ |
|---|---|---|
| `main` | **Web chính** cho khách | https://nemonguyend.github.io/BaRen_Cake/ |
| `Test` | **Bản thử nghiệm** khi phát triển | https://nemonguyend.github.io/BaRen_Cake/test/ |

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

Backend gặp lỗi → tự báo Telegram "⚠️ LỖI HỆ THỐNG WEB BaRen" (tối đa 1 tin / 10 phút cho mỗi lỗi).

- Giao diện gọn hơn: giới hạn bề ngang và giảm khoảng đệm của Tra cứu đơn; chân trang liên hệ hẹp, thấp và các nút sát nhau hơn.

