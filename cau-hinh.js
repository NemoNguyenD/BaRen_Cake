/* =============================================================
   CẤU HÌNH TIỆM BÁNH
   -------------------------------------------------------------
   Đây là file bạn sửa nhiều nhất. Chỉ cần đổi giá trị bên phải
   dấu hai chấm, giữ nguyên dấu ngoặc kép "" và dấu phẩy cuối dòng.
   ============================================================= */

const CAU_HINH = {
  // ----- Thông tin tiệm -----
  tenTiem: "BaRen cake",
  khauHieu: "Bánh làm tay mỗi ngày – ngọt vừa, thơm lâu, đẹp như lời chúc",
  soDienThoai: "0356650719",
  zalo: "0356650719",          // số Zalo, viết liền không cách
  facebook: "https://www.facebook.com/profile.php?id=61596857684204",                 // link trang Facebook, vd "https://www.facebook.com/barencake" – để "" nếu chưa có
  messenger: "61596857684204",                // username hoặc ID của Trang Facebook, vd "barencake" → nút 💬 Messenger (m.me). "" = ẩn
  diaChi: "200/2 Vĩnh Hưng",
  gioMoCua: "8:00 – 20:00 mỗi ngày",

  // ----- Tạm ngưng nhận đơn (nghỉ Tết, hết slot...) -----
  // nhanDon: true  = đang nhận đơn bình thường
  // nhanDon: false = tạm ngưng: web hiện thông báo trên cùng, khách vẫn xem bánh nhưng không đặt được
  // thongBaoNgung : câu hiện cho khách khi tạm ngưng (để "" thì dùng câu mặc định)
  // (Khi đã dùng Google Sheet thì bật/tắt ở sheet "Cai dat", dòng nhanDon)
  nhanDon: true,
  thongBaoNgung: "",

  // ----- Đặt bánh (dự phòng khi chưa có backend; có backend thì sửa trong sheet "Cai dat") -----
  phanTramCoc: 30,              // % tiền cọc. Ví dụ 30 = cọc 30% tổng đơn. Đặt 0 nếu không cần cọc
  soNgayDatTruoc: 1,            // phải đặt trước ít nhất bao nhiêu ngày
  phiGiaoHang: 0,               // phí giao hàng (đồng). 0 = báo phí sau khi liên hệ

  // ----- Chuyển khoản cọc (mã QR tự tạo theo chuẩn VietQR) -----
  // maNganHang: mã ngân hàng viết tắt, ví dụ: VCB, TCB, MB, ACB, VPB, BIDV, ICB (VietinBank)
  // Để soTaiKhoan là "" nếu chưa muốn hiện mã QR.
  nganHang: {
    maNganHang: "TCB",
    soTaiKhoan: "4616150121",
    chuTaiKhoan: "NGUYEN DINH DAT",
  },

  // ----- Backend (Google Apps Script + Google Sheet) -----
  // Dán link Web App của backend vào đây (xem hướng dẫn mục 4).
  // Khi CÓ link:  menu, % cọc, số ngày đặt trước, phí giao lấy từ Google Sheet
  //               (các giá trị cùng tên trong file này và du-lieu/banh.js chỉ dùng dự phòng);
  //               đơn được lưu vào Sheet; khách tra cứu được đơn.
  // Khi để "":    web dùng menu trong du-lieu/banh.js, đơn KHÔNG được lưu,
  //               khách được nhắc gửi đơn qua Zalo.
  // linkBackendTest: link backend của Google Sheet BẢN TEST. Bản web ở .../test/ sẽ dùng link này,
  // để đơn thử KHÔNG lẫn vào Sheet thật. Để "" thì bản test dùng chung linkBackend.
  linkBackendTest: "https://script.google.com/macros/s/AKfycbzdsQLIPukLoPJCj84FvZfZ2nbwWDnQ3pA41D5GErSOMBL7Hxy5UlRsugG1TDie1MHJfQ/exec",
  linkBackend: "https://script.google.com/macros/s/AKfycbwveB9q_KORxyQ8WM2Nv6qrpLB7oCZT7knnqXZWpulGb6NEwpAGPrsEK-X2gs3Ssj6E/exec",

  // ----- Nhận đơn qua EMAIL bằng Web3Forms (dùng khi CHƯA có backend Google Sheet) -----
  // Vào https://web3forms.com → nhập email của tiệm → bấm "Create Access Key"
  // → mở email, copy mã (dạng xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx) dán vào đây.
  // Mỗi đơn khách đặt sẽ được gửi về email đó. Miễn phí 250 đơn/tháng.
  // Mã này để công khai trên web là bình thường (chỉ dùng được để GỬI về email của bạn).
  web3formsKey: "1c850095-7ea1-454c-9658-8ae5cb58b8f8",

  // ----- Báo đơn mới qua TELEGRAM (trạm Cloudflare Worker, xem hướng dẫn mục 11) -----
  // Dán link Worker vào đây, vd "https://baren-tele.ten-ban.workers.dev". Để "" = không báo Telegram.
  // Link này để công khai là bình thường: mã bot nằm trong Cloudflare, không nằm ở đây.
  linkTelegram: "",
};
