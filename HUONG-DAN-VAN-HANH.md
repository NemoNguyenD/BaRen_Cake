# Hướng dẫn vận hành BaRen cake

Dành cho chủ tiệm và người phụ trách web. Không cần biết lập trình cho phần 1–6.

| Thứ | Ở đâu |
|---|---|
| Web cho khách | https://nemonguyend.github.io/BaRen_Cake/ |
| Web thử nghiệm | https://nemonguyend.github.io/BaRen_Cake/test/ (băng vàng "🧪 BẢN THỬ NGHIỆM") |
| Dữ liệu (menu, đơn, lãi lỗ) | Google Sheet **chính** – menu **🎂 Tiệm bánh** trên thanh công cụ |
| Báo đơn mới | Nhóm Telegram **BaRen_cake** (bot @BaRenCake_bot) |
| Code | GitHub `NemoNguyenD/BaRen_Cake` – nhánh `main` (web chính), `Test` (web thử) |

---

## 1. Việc hằng ngày: xử lý đơn

1. Có đơn → Telegram báo ngay (mã đơn, khách, ngày giờ nhận, món, tiền cọc).
   Đơn có phụ kiện → tin ghi **"🌸 Có phụ kiện – kiểm tra còn hàng rồi báo khách"**.
2. Mở Sheet → tab **Don hang** → dòng mới nhất. Gọi/Zalo khách xác nhận.
3. Đổi cột **Trạng thái** theo tiến độ:

   | Trạng thái | Khi nào |
   |---|---|
   | Mới | Vừa đặt (tự điền) |
   | Đã xác nhận | Đã gọi/nhắn khách |
   | Đã nhận cọc | Tick ô **Đã nhận cọc** → tự đổi sang trạng thái này |
   | Đang làm | Đang làm bánh |
   | Đã giao | Giao xong – **chỉ đơn "Đã giao" mới tính vào báo cáo doanh thu** |
   | Đã hủy | Khách hủy / không cọc |

4. Khách tự tra cứu trên web bằng **mã đơn + 4 số cuối điện thoại** → thấy đúng trạng thái bạn đặt.
5. Kiểm tra tiền cọc: nội dung chuyển khoản của khách = **mã đơn** (vd `DB261205-003`).

> Ghi chú riêng của tiệm → cột **Ghi chú của tiệm** (khách không thấy).
> **Không** xóa / chèn / đổi tên cột của tab Don hang (web ghi đơn theo đúng thứ tự cột).

---

## 2. Sửa menu (bánh, giá, ảnh, phụ kiện)

Sửa trực tiếp trong Sheet → web cập nhật sau tối đa **5 phút**, hoặc bấm **🎂 → Làm mới menu trên web ngay**.

### Tab `Banh` – mỗi dòng 1 bánh
| Cột | Cách điền |
|---|---|
| Mã bánh | viết thường, không dấu, không trùng: `kem-dau-tay`. **Đã có đơn thì không đổi mã** |
| Mã loại | phải trùng 1 mã ở tab `Loai banh` |
| Thành phần | cách nhau dấu `;` |
| Cỡ 1 / Giá 1 … Cỡ 5 / Giá 5 | 1–5 cỡ, **điền liền nhau** (có Cỡ 3 thì phải có Cỡ 2). Cỡ 4, 5 nằm cuối bảng |
| Phân loại cỡ 1…5 (cuối bảng) | vd `Hộp giấy; Hộp mica=20000`. Không ghi giá = không thêm tiền. Trống = cỡ đó không có phân loại. Khách bắt buộc chọn 1, tiền phân loại **tính vào cọc** |
| Ảnh | `anh/ten-anh.jpg`; nhiều ảnh cách nhau `;` (ảnh đầu hiện ở thẻ). Trống = hiện biểu tượng |
| Biểu tượng | emoji dùng khi chưa có ảnh. **Không xóa cột này** (để trống được, ẩn cột được) |
| Nhãn | `Bán chạy`, `Mới`… hoặc trống |
| Hiện trên web | `Có` / `Không` – ẩn bánh tạm hết mà không cần xóa |

### Tab `Ban kem` – phụ kiện (hoa, hộp quà, nến, thiệp)
- 1 loại: chỉ cần cột **Giá**.
- Nhiều cỡ/loại (tối đa 5): cột cuối **Cỡ 1** = tên cỡ của cột Giá, rồi `Cỡ 2 / Giá 2`…
- Phụ kiện **không tính cọc**, chỉ đặt được khi giỏ có ít nhất 1 bánh.

### Tab `Loai banh`
Mã loại, tên, biểu tượng, thứ tự hiện trên web.

### Thêm ảnh bánh
1. Ảnh vuông hoặc 4:3, **nén dưới 200 KB** (dùng https://squoosh.app), tên không dấu: `kem-xoai-1.jpg`.
2. Đưa vào thư mục `anh/` trong GitHub (nhánh `Test` trước – xem mục 7), hoặc nhờ người phụ trách web.
3. Ghi `anh/kem-xoai-1.jpg` vào cột Ảnh.

---

## 3. Cài đặt tiệm (tab `Cai dat`)

| Mã | Ý nghĩa |
|---|---|
| `phanTramCoc` | % cọc trên **tiền bánh** (0 = không cọc) |
| `soNgayDatTruoc` | Khách phải đặt trước ít nhất bao nhiêu ngày |
| `phiGiaoHang` | Phí giao (0 = báo phí khi gọi) |
| `nhanDon` | `Có` / `Không` – **tạm ngưng nhận đơn** (nghỉ Tết, kín lịch). Khách vẫn xem bánh, không đặt được |
| `thongBao` | Câu báo khách khi tạm ngưng, vd "Tiệm nghỉ Tết đến 10/2" |
| `khauHieu` | Câu chào đầu web. Trống = câu trong `cau-hinh.js`. Sửa nhanh qua Telegram ⚙️ → ✨ Câu chào đầu web |
| `khauHieuTuDong` | Có / Không (trống = Có): tự hiện câu ngày lễ khi tới dịp – Noel 10–25/12, Tết (21 ngày trước → 7 ngày sau mùng 1), Valentine 1–14/2, 8/3 (1–8/3), Trung thu (21 ngày trước rằm), 20/10 (10–20/10), 20/11 (10–20/11); hết dịp tự về `khauHieu`. Câu mẫu / ngày âm lịch sửa trong `backend/14_khau-hieu.gs` (Tết, Trung thu có sẵn đến 2031) |

Tên tiệm, số điện thoại, Zalo, địa chỉ, giờ mở cửa, **tài khoản nhận cọc (mã QR)** nằm trong file `cau-hinh.js` → sửa theo mục 7.

---

## 4. Giá vốn & lãi lỗ (chỉ chủ tiệm thấy, không lên web)

| Tab | Làm gì |
|---|---|
| `Nguyen lieu` | Giá nhập nguyên liệu → tự tính giá 1 g / 1 ml / 1 quả |
| `Cong thuc` | Mỗi bánh (từng cỡ) dùng bao nhiêu nguyên liệu → tự tính tiền |
| `Gia von` | 1 dòng cho mỗi bánh × cỡ và mỗi phụ kiện. Tiêu đề **vàng = bạn nhập**, **xám = tự tính (đừng gõ đè)**. Ô "% lãi" tô vàng = lãi thấp hơn mong muốn, ô "Lãi mỗi cái" tô đỏ = lỗ |
| `Chi phi co dinh` | Tiền thuê, điện, lương… theo tháng (`2026-12`) |
| `Bao cao thang` | Doanh thu, giá vốn, lãi gộp, lợi nhuận ròng từng tháng (đơn "Đã giao") |

- Thêm bánh mới → dòng mới **tự xuất hiện** trong `Gia von`.
- Sang năm mới hoặc bảng bị `#ERROR!` / lộn xộn → **🎂 → 🛠 Sửa lỗi công thức & sắp xếp bảng** (giữ nguyên số bạn đã nhập).
- **Phân loại** (vd hộp mica +20.000) có dòng riêng trong `Gia von` (Loại = *Phân loại*, Số cỡ dạng `C1-P2` = cỡ 1, phân loại thứ 2): giá bán = tiền cộng thêm → nhập **phần vốn thêm** (vd tiền hộp mica) vào cột "Bao bì, hộp". Để trống = không tốn thêm.

---

## 5. Telegram

| Việc | Cách làm |
|---|---|
| Thử bot còn chạy | 🎂 → 🔔 Gửi tin thử Telegram |
| Đổi nhóm nhận tin | Thêm bot vào nhóm mới → gửi `/start@BaRenCake_bot` trong nhóm → 🎂 → 🔔 Cài báo đơn qua Telegram |
| Tắt báo | 🎂 → 🔕 Tắt báo đơn Telegram |
| Lỗi hệ thống | Tự báo "⚠️ LỖI HỆ THỐNG WEB BaRen" (tối đa 1 tin / 10 phút mỗi lỗi, tổng tối đa 10 tin / giờ) → mở Apps Script → **Lần thực thi** xem chi tiết, hoặc gửi ảnh cho người phụ trách |

### Nút bấm đổi trạng thái ngay trên Telegram
Tin đơn mới có nút **💰 Đã nhận cọc · 👨‍🍳 Đang làm · 📦 Đã giao · ❌ Hủy** → bấm là Sheet cập nhật, tin trong nhóm hiện trạng thái + ai bấm, lúc nào (cũng ghi vào cột *Ghi chú của tiệm*).

| Lệnh gõ trong nhóm | Kết quả |
|---|---|
| `/homnay` | Đơn nhận bánh hôm nay |
| `/chuacoc` | Đơn chưa nhận cọc |
| `/don DB261205-003` | Xem 1 đơn + nút đổi trạng thái (dùng cho đơn cũ) |
| `/tudong` | Bật/tắt nhắc cọc & tự hủy đơn (chủ) |
| `/trangthai` | Tình trạng bot, lịch quét, ai có quyền (chủ) |
| `/xinquyen` | Xin quyền bấm nút (chỉ trong nhóm của tiệm) |

- Bật lần đầu: 🎂 → **📲 Bật nút bấm trên Telegram** → dán link Web App của **chính Sheet đó** (`linkBackend` trong `cau-hinh.js` cho Sheet chính).
- Cấp quyền: người cần quyền gõ `/xinquyen` trong nhóm → 🎂 → **👤 Duyệt người được bấm nút** (gõ số = **nhân viên**, số + `c` = **chủ**, vd `1c,2`). Đổi chủ ↔ nhân viên: **👤 Đổi vai trò chủ / nhân viên**. Nghỉ việc → **👤 Xóa quyền bấm nút**.
  - **Nhân viên**: xem đơn, đổi trạng thái đơn đang làm, tìm đơn. **Chủ**: thêm sửa giá / menu bánh, báo cáo lãi lỗ, cài đặt tiệm, `/tudong`, mở lại đơn đã giao / đã hủy.
  - Người được duyệt từ trước bản 04/12 được coi là **chủ** → nên vào 👤 Đổi vai trò để chỉnh lại.
- Bot chỉ nhận lệnh trong **nhóm của tiệm** (nhóm đã cài ở 🔔) hoặc chat riêng với bot; thêm bot vào nhóm khác sẽ không dùng được.
- Nhập liệu (sửa giá, mô tả…): phải **trả lời (reply) đúng tin bot hỏi**; reply tin người khác không bị tính. Giá mới lệch > 50% so với giá cũ → bot hỏi lại ✅ Lưu / ↩️ Bỏ.
- Mọi thay đổi qua Telegram (giá, cài đặt, trạng thái đơn, quyền) ghi vào tab **Nhat ky** (ai, lúc nào, cũ → mới).
- Chủ đề 🧾 Đơn hàng bị xóa → tin đơn tự chuyển về phần chung của nhóm + nhắc gõ `/taovung`. Bot bị xóa khỏi nhóm / gửi Telegram lỗi → đơn mới gửi **email dự phòng** tới Gmail chủ Sheet.
- Sau khi cập nhật bản 04/12: các nút menu cũ (danh sách bánh, phụ kiện, nguyên liệu) bấm sẽ báo "không còn thấy món" → gõ `/menu` mở lại.
- Không chạy: 🎂 → **📲 Kiểm tra nút bấm** (xem lỗi gần nhất).
- **1 bot chỉ nối với 1 Sheet.** Bật ở Sheet test để thử xong → nhớ bật lại ở Sheet chính. Nút của Sheet này bấm ở Sheet kia sẽ bị từ chối (không đổi nhầm đơn).
- Đổi mã bot / cài lại Telegram bằng menu 🔔 → nút bấm tự nối lại.

### Nhắc cọc & tự hủy đơn (quét mỗi ngày 12h và 19h)
Cài 1 lần: 🎂 → **⏰ Cài quét đơn mỗi ngày (12h, 19h)** (lần đầu Google hỏi quyền chạy theo giờ → Cho phép).
Mỗi lần quét, xét đơn *Mới / Đã xác nhận* chưa tick cọc:
- Đặt quá **3 ngày** → **tự hủy** (trạng thái "Đã hủy", ghi lý do vào *Ghi chú của tiệm*).
- Còn lại → bot gửi 1 tin liệt kê đơn chưa cọc, kèm "tự hủy sau N ngày".

Bật/tắt từng mục **ngay trên Telegram**: gõ `/tudong` → bấm *Bật/Tắt ⏰ nhắc cọc* hoặc *Bật/Tắt ❌ tự hủy* (tin ghi lại ai bấm). Gỡ hẳn: 🎂 → ⏰ Gỡ quét đơn tự động. Đổi giờ quét / số ngày: `NHAC_COC` trong `backend/12_nhac-coc.gs`.

### Quản lý tiệm qua Telegram theo từng vùng (`/menu`)
Mỗi vùng là 1 **chủ đề** (topic) trong nhóm, có menu nút bấm ghim sẵn:

| Vùng | Xem | Nhập / sửa |
|---|---|---|
| 🧾 Đơn hàng | Đơn hôm nay, ngày mai, chưa cọc, tìm theo mã / SĐT. **Tin đơn mới + nhắc cọc tự vào đây** | Đổi trạng thái (nút dưới tin đơn) |
| 🎂 Menu bánh & phụ kiện | Danh sách, giá từng cỡ, phân loại, đang ẩn/hiện | Ẩn/hiện món, sửa giá, thêm cỡ, mô tả, nhãn, **thêm bánh / phụ kiện mới** |
| 📊 Báo cáo & chi phí | Lãi lỗ tháng này / trước, chi phí tháng, lãi từng món | Ghi chi phí, sửa giá mua nguyên liệu, thêm nguyên liệu |
| ⚙️ Cài đặt tiệm | % cọc, đặt trước, phí giao, đang nhận đơn? | Sửa các số trên, **tạm ngưng / mở lại nhận đơn**, câu thông báo, **✨ câu chào đầu web** (câu mẫu theo lễ / tự nhập / tự đổi theo lễ), nhắc cọc & tự hủy |

**Cài 1 lần:**
1. Nhóm Telegram → bấm tên nhóm → ✏️ Sửa → bật **Chủ đề (Topics)** → Lưu.
2. Thêm bot làm **Quản trị viên**, bật quyền **Quản lý chủ đề** + **Ghim tin nhắn**.
3. Trong nhóm gõ `/taovung` → bot tạo 4 chủ đề, ghim menu vào từng chủ đề.
   (Tự tạo chủ đề cũng được: vào từng chủ đề gõ `/ganvung don` · `menu` · `baocao` · `caidat`.)

**Dùng:** bấm nút trong menu ghim. Khi bot hỏi (✍️), **trả lời (reply) đúng tin đó**; gõ `huy` để bỏ. Giá gõ `380000`, `380.000` hoặc `380k` đều được.
Mọi thay đổi ghi thẳng vào Sheet, web cập nhật ngay; tin xác nhận ghi rõ ai sửa, giá cũ → giá mới.
Ảnh món, phân loại, thành phần, ý nghĩa: vẫn sửa trong Sheet.

> Bật Chủ đề làm Telegram đổi mã nhóm → bot tự cập nhật (khi gửi tin hoặc khi gõ `/taovung`), không cần cài lại.

**Bảo mật Telegram:**
- **Không gửi mã bot (token) cho ai**, kể cả qua chat. Lỡ lộ → BotFather → `/revoke` → cài lại bằng menu 🔔.
- Giữ **Privacy mode = Enabled** (BotFather → Bot Settings) → bot chỉ đọc lệnh, không đọc tin nhắn nhóm.
- Nhóm có nhân viên → giữ `TELEGRAM_HIEN_LAI = false` (tin không kèm giá vốn, lãi).

---

## 6. An toàn dữ liệu – BẮT BUỘC đọc

1. **Sao lưu Sheet mỗi tuần**: Tệp → Tạo bản sao → đặt tên `BaRen backup 2026-12-07` (lưu thư mục riêng trên Drive).
   Xóa nhầm → Tệp → **Nhật ký phiên bản** → khôi phục bản cũ.
2. **Chia sẻ Sheet**: chỉ người cần thiết, quyền **Người chỉnh sửa** cho người tin cậy. **Không** bật "Bất kỳ ai có đường liên kết".
3. Sheet chứa **tên + số điện thoại + địa chỉ khách** → không chụp màn hình gửi nhóm công khai, không gửi kết quả `getUpdates` của Telegram cho người khác.
4. Menu **🧪 Nạp / Xóa data mẫu (test)** chỉ dùng trên **Sheet test**. Các mục menu 🎂 chỉ chạy khi bấm trong Sheet (bị chặn nếu gọi từ ngoài). Lỡ chạy trên Sheet chính → bấm 🧪 Xóa data mẫu (chỉ xóa món có mã `test-…`).
5. Không sửa tên các tab (`Banh`, `Ban kem`, `Don hang`…) – web tìm tab theo tên.
6. Repo GitHub để **công khai** (điều kiện của GitHub Pages miễn phí) → **không bao giờ** đưa mật khẩu, token, file khách hàng vào repo. Số tài khoản ngân hàng trong `cau-hinh.js` là công khai có chủ đích (để tạo mã QR).
7. Tài khoản Google sở hữu Sheet và GitHub: bật **xác minh 2 bước**.
8. Tra cứu đơn trên web: 1 mã đơn nhập sai 4 số cuối SĐT quá 5 lần → khóa 30 phút (chống dò). Khách đặt ngày nhận xa nhất 90 ngày (`NGAY_NHAN_XA_NHAT` trong `00_cau-hinh.gs`).

---

## 7. Sửa web / cập nhật code (người phụ trách web)

**Quy tắc vàng:** luôn sửa trên nhánh `Test` → thử ở `/test/` → ổn mới gộp vào `main`.

```powershell
cd D:\...\09_pushgit\barem-cake
git switch Test
git pull                      # luôn kéo về trước (làm trên 2 máy)
# ... sửa file ...
git add -A
git commit -m "mo ta ngan"
git push                      # ~1 phút sau xem ở /test/
```

**Gộp lên web chính:**
```powershell
git switch main
git pull
git merge Test
git push
git switch Test               # quay lại nhánh Test để làm tiếp
```

| Lưu ý | Vì sao |
|---|---|
| Sửa bất kỳ file `.js` / `.css` (kể cả `cau-hinh.js`) → **tăng số `?v=` trong `index.html`** (5 chỗ, vd `20261202j` → `20261210a`) | Điện thoại khách nhớ file cũ, không tăng thì khách không thấy thay đổi |
| `cau-hinh.js`: `linkBackend` = Sheet chính, `linkBackendTest` = Sheet test | Web `/test/` tự dùng Sheet test → đơn thử không lẫn đơn thật |
| Xem web đã lên chưa: GitHub → tab **Actions** (dấu ✅ xanh) | Lỗi đỏ → mở xem, thường do push chưa xong |
| Sau khi push, điện thoại chưa đổi → mở lại trang / kéo để tải lại | |

### Backend (Google Apps Script) – thư mục `backend/`
```powershell
cd backend
.\day-len.ps1 test            # đẩy lên Sheet test → thử ở /test/
.\day-len.ps1 chinh           # ổn rồi → đẩy lên Sheet chính
```
Sau mỗi lần đẩy backend: mở lại Sheet (menu mới, cột mới tự thêm) → nếu có thay đổi bảng giá vốn/báo cáo thì bấm **🛠 Sửa lỗi công thức & sắp xếp bảng**.
Chi tiết cài clasp lần đầu: `backend/README.md`. **Không copy dán code tay** vào Apps Script (dễ mất ký tự `||`).

---

## 8. Xử lý sự cố nhanh

| Hiện tượng | Kiểm tra / xử lý |
|---|---|
| Web báo "Không kết nối được máy chủ" | Apps Script → Triển khai → quyền "Bất kỳ ai"; xem Telegram có báo lỗi không; thử lại sau 1 phút |
| Sửa menu mà web chưa đổi | Chờ 5 phút hoặc 🎂 → Làm mới menu; trên điện thoại tải lại trang |
| Bánh không hiện | Cột "Hiện trên web" = Có? Có ít nhất Cỡ 1 + Giá 1 > 0? Mã loại đúng? |
| Ô `#ERROR!` trong Sheet | 🎂 → 🛠 Sửa lỗi công thức & sắp xếp bảng |
| Không nhận tin Telegram | 🎂 → 🔔 Gửi tin thử; không được → cài lại bằng 🔔 Cài báo đơn |
| Khách báo không đặt được | Tab Cai dat: `nhanDon` = Có? Ngày nhận đủ `soNgayDatTruoc`? Giỏ có bánh (phụ kiện không đặt riêng)? |
| Đơn thử ở `/test/` vào Sheet chính | `linkBackendTest` trong `cau-hinh.js` sai, hoặc điện thoại nhớ file cũ → tăng `?v=` |
| `git push` bị từ chối (rejected) | `git pull --rebase` rồi `git push` lại |

---

## 9. Trước khi mở bán chính thức (làm 1 lần)

- [ ] Sheet chính: `.\day-len.ps1 chinh` → mở lại Sheet → **🛠 Sửa lỗi công thức & sắp xếp bảng**
- [ ] Xóa bánh/phụ kiện mẫu trong Sheet chính, nhập menu thật + ảnh thật
- [x] Xóa ảnh mẫu không dùng trong `anh/` (`kem-dau-tay-*`, `kem-socola-*`, `mousse-chanh-day-*`, `logo-goc.jpg`)
- [ ] Tab Cai dat: % cọc, số ngày đặt trước, phí giao đúng
- [ ] `cau-hinh.js`: số điện thoại, Zalo, địa chỉ, giờ mở cửa, tài khoản ngân hàng đúng
- [ ] Đặt 1 đơn thật trên web chính → nhận Telegram → quét QR thấy đúng số tiền + nội dung → hủy đơn đó
- [ ] Tạo bản sao lưu Sheet đầu tiên
