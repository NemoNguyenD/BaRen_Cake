# Backend BaRen cake (Google Apps Script + Google Sheet)

Code backend nằm trong Git, **không copy dán tay** nữa. Đẩy lên Google bằng 1 lệnh nhờ công cụ **clasp** của Google.

| File | Dùng để |
|---|---|
| `00_cau-hinh.gs` … `08_thong-bao.gs` | Code backend (sửa ở đây, commit vào Git) |
| `appsscript.json` | Cài đặt dự án Apps Script (múi giờ, quyền Ứng dụng web) |
| `clasp-chinh.json` / `clasp-test.json` | Script ID của Google Sheet **bản chính** / **bản test** |
| `trien-khai.json` | Deployment ID (giữ nguyên link web) của 2 bản |
| `day-len.ps1` | Lệnh đẩy code: `.\day-len.ps1 test` hoặc `.\day-len.ps1 chinh` |

Thư mục này **không** được đưa lên trang web (đã loại trong `.github/workflows/dua-web-len.yml`).

## Cài đặt 1 lần (khoảng 15 phút)
1. Cài **Node.js LTS** (nodejs.org) → mở PowerShell mới: `npm install -g @google/clasp`
2. Bật Apps Script API: mở https://script.google.com/home/usersettings → **Google Apps Script API: Bật**.
3. Đăng nhập: `clasp login` → trình duyệt mở → chọn **tài khoản Google đang sở hữu Google Sheet**.
4. **Script ID**: mở Google Sheet → Tiện ích mở rộng → Apps Script → ⚙️ **Cài đặt dự án** → copy **Mã tập lệnh (Script ID)**
   → dán vào `clasp-chinh.json` (bản chính) và làm tương tự với Sheet test cho `clasp-test.json`.
5. **Deployment ID**: trong thư mục `backend`:
   ```powershell
   Copy-Item clasp-chinh.json .clasp.json; clasp deployments; Remove-Item .clasp.json
   ```
   → copy mã dài ở dòng của Ứng dụng web (không phải dòng `@HEAD`) → dán vào `trien-khai.json` mục `chinh`.
   Làm tương tự với `clasp-test.json` cho mục `test`.
   (Mã này cũng thấy ở Apps Script → Triển khai → Quản lý triển khai → **Mã triển khai**.)

> Lần đầu `clasp push` sẽ **thay toàn bộ file** trong dự án Apps Script bằng các file ở đây – các file cũ (kể cả file gộp 1 file) bị xóa. Đó là điều mong muốn.

## Quy trình sửa backend
```powershell
cd ...\09_pushgit\barem-cake\backend
.\day-len.ps1 test      # đẩy lên Sheet test → thử trên https://nemonguyend.github.io/BaRen_Cake/test/
# ổn rồi:
.\day-len.ps1 chinh     # đẩy lên Sheet chính (hỏi xác nhận)
```
Sau đó commit + push Git như bình thường để lưu lịch sử.

## Lỗi thường gặp
| Lỗi | Xử lý |
|---|---|
| `User has not enabled the Apps Script API` | Làm bước 2 |
| `clasp : không được nhận dạng` | Chưa cài clasp (bước 1) hoặc chưa mở PowerShell mới |
| `running scripts is disabled` | Chạy 1 lần: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| Đẩy xong web không đổi | Thiếu Deployment ID đúng → lệnh deploy tạo link mới thay vì cập nhật link cũ |

## Quy ước an toàn (từ 04/12)
- Chỉ `doGet`, `doPost`, `onOpen`, `onEdit`, `nhacCoc` và các hàm của menu 🎂 là hàm công khai; mọi hàm nội bộ có hậu tố `_` (Apps Script không cho gọi hàm `_` từ bên ngoài). Thêm hàm mới: đặt tên có `_` trừ khi là mục menu / trigger.
- Hàm menu gọi `chiTrongSheet_()` ở dòng đầu (chặn chạy ngoài Sheet).
- Webhook Telegram sai mã bí mật trả `ContentService`, không trả trang HTML.

