/* =============================================================
   BACKEND TIỆM BÁNH – CẤU HÌNH
   -------------------------------------------------------------
   Backend chạy trên Google Apps Script, dữ liệu nằm trong Google Sheet.
   Các file trong dự án Apps Script (dùng chung biến, đọc theo thứ tự số):
     00_cau-hinh.gs   – hằng số, tên sheet, email báo đơn   ← file duy nhất thường sửa
     01_api.gs        – cổng nhận yêu cầu từ web (doGet / doPost)
     02_menu.gs       – đọc menu + cài đặt từ Sheet
     03_don-hang.gs   – tạo đơn: kiểm tra, tính lại giá, lưu, báo email
     04_tra-cuu.gs    – khách tra cứu trạng thái đơn
     05_quan-ly.gs    – menu "🎂 Tiệm bánh" trong Sheet: khởi tạo, nạp menu mẫu
     06_tien-ich.gs   – hàm dùng chung
     07_loi-nhuan.gs  – giá vốn, lợi nhuận từng món, báo cáo lãi lỗ theo tháng (chỉ chủ tiệm xem)
     08_thong-bao.gs  – báo đơn mới qua email / Telegram

   Lưu ý: % cọc, số ngày đặt trước, phí giao... KHÔNG sửa ở đây
   mà sửa trực tiếp trong sheet "Cai dat" (đổi là web cập nhật ngay).
   ============================================================= */

// Email nhận thông báo khi có đơn mới. Để "" nếu không cần.
const EMAIL_BAO_DON = "";

// Báo đơn qua Telegram: cài bằng menu "🎂 Tiệm bánh → 🔔 Cài báo đơn qua Telegram"
// (mã bot không ghi ở đây). true = tin nhắn kèm giá vốn & lãi gộp
// (để false nếu gửi vào nhóm có nhân viên).
const TELEGRAM_HIEN_LAI = false;

// Báo lỗi hệ thống qua Telegram: khi web gọi backend bị lỗi, gửi tin cho chủ tiệm.
// Tối đa 1 tin cho mỗi loại lỗi trong `phut` phút để không bị spam.
// Muốn báo lỗi về chat RIÊNG (không vào nhóm có nhân viên): thêm Thuộc tính tập lệnh
// TELEGRAM_CHAT_ID_LOI = mã chat riêng của bạn. Không có thì gửi vào nhóm báo đơn.
const BAO_LOI = { batBaoLoi: true, phut: 10, toiDaMoiGio: 10 };   // toiDaMoiGio: tổng số tin báo lỗi tối đa mỗi giờ

// Tra cứu đơn: 1 mã đơn sai quá `soLanSai` lần → khóa `phut` phút; toàn web tối đa `moiPhut` lượt/phút
const TRA_CUU = { soLanSai: 5, phut: 30, moiPhut: 60 };

// Ngày nhận bánh xa nhất khách được chọn (số ngày tính từ hôm nay)
const NGAY_NHAN_XA_NHAT = 90;

// Tên các sheet (tab) trong Google Sheet
const SHEET = {
  CAI_DAT: "Cai dat",
  LOAI_BANH: "Loai banh",
  BANH: "Banh",
  BAN_KEM: "Ban kem",
  DON_HANG: "Don hang",
  // Quản lý lợi nhuận – chỉ nằm trong Sheet, KHÔNG bao giờ gửi ra web
  NGUYEN_LIEU: "Nguyen lieu",
  CONG_THUC: "Cong thuc",
  GIA_VON: "Gia von",
  CHI_PHI_CO_DINH: "Chi phi co dinh",
  BAO_CAO: "Bao cao thang",
  NHAT_KY: "Nhat ky",            // ai sửa gì qua Telegram (giá, cài đặt, trạng thái đơn…)
};

// Số cỡ tối đa cho 1 bánh / 1 phụ kiện (cột Cỡ 1..5, Giá 1..5). 1 cỡ thì chỉ điền Cỡ 1 + Giá 1.
const SO_CO_TOI_DA = 5;

// % lãi mong muốn mặc định khi thêm món mới vào sheet "Gia von" (0.5 = 50% giá bán)
const LAI_MONG_MUON_MAC_DINH = 0.5;

// Trạng thái đơn – hiện thành danh sách chọn ở cột "Trạng thái"
const TRANG_THAI_DON = ["Mới", "Đã xác nhận", "Đã nhận cọc", "Đang làm", "Đã giao", "Đã hủy"];

// Chống spam:
//   mỗi số điện thoại tối đa `soDonToiDa` đơn trong `trongSoPhut` phút
//   toàn tiệm tối đa `tongDonMoiPhut` đơn mỗi phút (chặn gửi dồn bằng nhiều số khác nhau)
const CHONG_SPAM = { soDonToiDa: 3, trongSoPhut: 10, tongDonMoiPhut: 20 };

// Giới hạn độ dài chữ khách nhập
const DO_DAI_TOI_DA = { ngan: 100, dai: 500 };

// Các cột của sheet "Don hang" phải giữ dạng chữ (giữ số 0 đầu SĐT, không tự đổi thành ngày giờ)
const COT_DANG_CHU = ["soDienThoai", "ngayNhan", "gioNhan", "thang"];

// Cột của sheet "Don hang" (trường dữ liệu, tiêu đề hiển thị)
const COT_DON_HANG = [
  ["maDon", "Mã đơn"],
  ["thoiGianDat", "Thời gian đặt"],
  ["hoTen", "Họ tên"],
  ["soDienThoai", "Số điện thoại"],
  ["ngayNhan", "Ngày nhận"],
  ["gioNhan", "Giờ nhận"],
  ["hinhThuc", "Hình thức"],
  ["diaChiGiao", "Địa chỉ giao"],
  ["monHang", "Món hàng"],
  ["chuTrenBanh", "Chữ trên bánh"],
  ["ghiChu", "Ghi chú khách"],
  ["tamTinh", "Tạm tính"],
  ["tienBanh", "Tiền bánh"],     // tiền cọc chỉ tính trên khoản này
  ["tienKem", "Phụ kiện"],       // hoa, hộp quà, nến, thiệp – cần kiểm tra còn hàng
  ["phiGiao", "Phí giao"],
  ["phanTramCoc", "% cọc"],
  ["tienCoc", "Tiền cọc"],
  ["giaVon", "Giá vốn"],          // tính lúc đặt từ sheet "Gia von" (giữ nguyên dù sau này đổi giá nhập)
  ["laiGop", "Lãi gộp"],          // = Tạm tính − Giá vốn
  ["daNhanCoc", "Đã nhận cọc"],
  ["trangThai", "Trạng thái"],
  ["ghiChuTiem", "Ghi chú của tiệm"],
  ["thang", "Tháng nhận"],        // yyyy-MM, dùng cho báo cáo tháng
];
