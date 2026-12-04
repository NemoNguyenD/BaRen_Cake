/* =============================================================
   QUẢN LÝ – DÀNH CHO CHỦ TIỆM TRONG GOOGLE SHEET
   -------------------------------------------------------------
   - Menu "🎂 Tiệm bánh" trên thanh công cụ của Sheet
   - Khởi tạo các sheet (chạy 1 lần), nạp menu mẫu
   - Tự cập nhật khi chủ tiệm sửa Sheet (onEdit)
   ============================================================= */

// Cấu trúc cột của các sheet menu: [trường dữ liệu, tiêu đề cột]
const COT_BANG = {
  [SHEET.CAI_DAT]: [["ma", "Mã"], ["giaTri", "Giá trị"], ["giaiThich", "Giải thích"]],
  [SHEET.LOAI_BANH]: [["id", "Mã loại"], ["ten", "Tên loại"], ["bieuTuong", "Biểu tượng"], ["thuTu", "Thứ tự"]],
  [SHEET.BANH]: [
    ["id", "Mã bánh"], ["ten", "Tên bánh"], ["loai", "Mã loại"], ["moTa", "Mô tả ngắn"], ["yNghia", "Ý nghĩa"],
    ["thanhPhan", "Thành phần (cách nhau dấu ;)"],
    ["co1", "Cỡ 1"], ["gia1", "Giá 1"], ["co2", "Cỡ 2"], ["gia2", "Giá 2"], ["co3", "Cỡ 3"], ["gia3", "Giá 3"],
    ["anh", "Ảnh (nhiều ảnh cách nhau dấu ;)"], ["bieuTuong", "Biểu tượng"], ["nhan", "Nhãn"], ["hien", "Hiện trên web"],
    // Cột thêm sau (nằm cuối để không xô lệch dữ liệu cũ)
    ["co4", "Cỡ 4"], ["gia4", "Giá 4"], ["co5", "Cỡ 5"], ["gia5", "Giá 5"],
    // Phân loại của từng cỡ (vd hộp đựng). Ghi: Hộp giấy; Hộp mica=20000  (không ghi giá = không cộng thêm)
    // Để trống = cỡ đó không có phân loại. Khách bắt buộc chọn 1, giá cộng thêm tính vào tiền bánh (có cọc).
    ["pl1", "Phân loại cỡ 1 (vd: Hộp giấy; Hộp mica=20000)"], ["pl2", "Phân loại cỡ 2"], ["pl3", "Phân loại cỡ 3"],
    ["pl4", "Phân loại cỡ 4"], ["pl5", "Phân loại cỡ 5"],
  ],
  [SHEET.BAN_KEM]: [
    ["id", "Mã"], ["ten", "Tên"], ["gia", "Giá"], ["moTa", "Mô tả"], ["bieuTuong", "Biểu tượng"],
    ["anh", "Ảnh (đường dẫn)"], ["hien", "Hiện trên web"],
    // Nhiều cỡ/loại (cột thêm sau, nằm cuối). Cột "Giá" ở trên = giá của Cỡ 1.
    // Chỉ 1 loại: để trống các cột này, chỉ cần cột "Giá".
    ["co1", "Cỡ 1 (tên, giá ở cột Giá)"], ["co2", "Cỡ 2"], ["gia2", "Giá 2"], ["co3", "Cỡ 3"], ["gia3", "Giá 3"],
    ["co4", "Cỡ 4"], ["gia4", "Giá 4"], ["co5", "Cỡ 5"], ["gia5", "Giá 5"],
  ],
  [SHEET.DON_HANG]: COT_DON_HANG,
  // Lợi nhuận (xem 07_loi-nhuan.gs)
  [SHEET.NGUYEN_LIEU]: [
    ["ma", "Mã NL"], ["ten", "Tên nguyên liệu"], ["donViMua", "Đơn vị mua"], ["giaMua", "Giá mua (đ)"],
    ["quyDoi", "Quy đổi (1 đơn vị mua = ? đơn vị dùng)"], ["donViDung", "Đơn vị dùng"],
    ["giaDonVi", "Giá 1 đơn vị dùng (tự tính)"], ["ngayCapNhat", "Ngày cập nhật giá"],
  ],
  [SHEET.CONG_THUC]: [
    ["maBanh", "Mã bánh"], ["soCo", "Số cỡ (1/2/3)"], ["maNL", "Mã NL"], ["luongDung", "Lượng dùng"],
    ["donVi", "Đơn vị (tự điền)"], ["thanhTien", "Thành tiền (tự tính)"], ["tenNL", "Tên nguyên liệu (tự điền)"],
  ],
  [SHEET.GIA_VON]: [
    ["ma", "Mã"], ["ten", "Tên"], ["loai", "Loại"], ["soCo", "Số cỡ"], ["tenCo", "Tên cỡ"], ["giaBan", "Giá bán"],
    ["nlCongThuc", "Nguyên liệu theo công thức"], ["nlNhapTay", "Nguyên liệu nhập tay"],
    ["baoBi", "Bao bì, hộp"], ["nhanCong", "Nhân công"], ["khac", "Điện, gas, khác"],
    ["giaVon", "Tổng giá vốn"], ["laiMoiCai", "Lãi mỗi cái"], ["phanTramLai", "% lãi"],
    ["laiMongMuon", "% lãi mong muốn"], ["giaGoiY", "Giá bán gợi ý"], ["conBan", "Còn bán"],
  ],
  [SHEET.CHI_PHI_CO_DINH]: [["thang", "Tháng (yyyy-MM)"], ["khoan", "Khoản chi"], ["soTien", "Số tiền"], ["ghiChu", "Ghi chú"]],
  [SHEET.BAO_CAO]: [
    ["thang", "Tháng"], ["soDon", "Số đơn đã giao"], ["doanhThu", "Doanh thu (tiền hàng)"], ["giaVon", "Giá vốn"],
    ["laiGop", "Lãi gộp"], ["chiPhiCoDinh", "Chi phí cố định"], ["loiNhuan", "Lợi nhuận ròng"], ["tyLe", "% lợi nhuận"],
  ],
};

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("🎂 Tiệm bánh")
    .addItem("1. Khởi tạo bảng tính (chạy 1 lần)", "khoiTao")
    .addItem("2. Nạp menu mẫu", "napMenuMau")
    .addItem("🧪 Nạp thêm data mẫu (test)", "napDataTest")
    .addItem("🧪 Xóa data mẫu (test)", "xoaDataTest")
    .addSeparator()
    .addItem("💰 Cập nhật bảng giá vốn & báo cáo", "capNhatLoiNhuan")
    .addItem("🛠 Sửa lỗi công thức & sắp xếp bảng", "suaVaSapXep")
    .addSeparator()
    .addItem("🔔 Cài báo đơn qua Telegram", "caiTelegram")
    .addItem("🔔 Gửi tin thử Telegram", "thuTelegram")
    .addItem("🔕 Tắt báo đơn Telegram", "tatTelegram")
    .addItem("⚠️ Thử báo lỗi hệ thống", "thuBaoLoi")
    .addItem("📲 Bật nút bấm trên Telegram", "caiNutTelegram")
    .addItem("👤 Duyệt người được bấm nút", "duyetNguoiBam")
    .addItem("👤 Xóa quyền bấm nút", "xoaQuyenBam")
    .addItem("👤 Đổi vai trò chủ / nhân viên", "doiVaiTro")
    .addItem("📲 Kiểm tra nút bấm", "kiemTraNutTelegram")
    .addItem("📲 Tắt nút bấm trên Telegram", "tatNutTelegram")
    .addItem("⏰ Cài quét đơn mỗi ngày (12h, 19h)", "batNhacCoc")
    .addItem("⏰ Gỡ quét đơn tự động", "tatNhacCoc")
    .addSeparator()
    .addItem("Làm mới menu trên web ngay", "lamMoiMenu")
    .addToUi();
  try { boSungCotThieu_(); } catch (e) { console.error("Bổ sung cột lỗi", e); }
}

// Sheet tạo từ bản cũ thiếu cột mới (vd Cỡ 4, Giá 4...) → thêm tiêu đề vào CUỐI, không đụng dữ liệu cũ.
// Chỉ thêm khi các cột cũ đúng thứ tự (để công thức sheet Gia von không bị lệch).
function boSungCotThieu_() {
  const file = SpreadsheetApp.getActiveSpreadsheet();
  [SHEET.BANH, SHEET.BAN_KEM].forEach((ten) => {
    const sheet = file.getSheetByName(ten);
    if (!sheet || sheet.getLastColumn() === 0) return;
    const coSan = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map((x) => String(x).trim());
    const chuan = COT_BANG[ten].map(([, td]) => td);
    const viTriDau = coSan.length;
    if (viTriDau >= chuan.length) return;
    if (!chuan.slice(0, viTriDau).every((td, i) => td === coSan[i])) return; // chủ tiệm đã đổi cột → không tự sửa
    const them = chuan.slice(viTriDau);
    sheet.getRange(1, viTriDau + 1, 1, them.length).setValues([them]).setFontWeight("bold").setBackground("#fbeee6");
  });
}

// Sửa sheet menu → xóa bộ nhớ tạm để web thấy ngay.
// Tick "Đã nhận cọc" → tự đổi trạng thái sang "Đã nhận cọc".
function onEdit(e) {
  const sheet = e.range.getSheet();
  const ten = sheet.getName();
  if ([SHEET.CAI_DAT, SHEET.LOAI_BANH, SHEET.BANH, SHEET.BAN_KEM].includes(ten)) {
    xoaCacheMenu_();
    // Thêm bánh / món bán kèm mới → tự thêm dòng tương ứng vào sheet "Gia von"
    if ([SHEET.BANH, SHEET.BAN_KEM].includes(ten)) dongBoGiaVon_();
    return;
  }
  if (ten === SHEET.DON_HANG && e.range.getRow() > 1) {
    const cotCoc = viTriCot_("daNhanCoc");
    const cotTrangThai = viTriCot_("trangThai");
    if (e.range.getColumn() === cotCoc && e.value === "TRUE") {
      const o = sheet.getRange(e.range.getRow(), cotTrangThai);
      if (["Mới", "Đã xác nhận"].includes(o.getValue())) o.setValue("Đã nhận cọc");
    }
  }
}

function khoiTao() {
  chiTrongSheet_();
  const file = SpreadsheetApp.getActiveSpreadsheet();
  boSungCotThieu_();
  Object.keys(COT_BANG).forEach((ten) => {
    const sheet = file.getSheetByName(ten) || file.insertSheet(ten);
    if (sheet.getLastRow() === 0) {
      const tieuDe = COT_BANG[ten].map(([, t]) => t);
      sheet.appendRow(tieuDe);
      sheet.getRange(1, 1, 1, tieuDe.length).setFontWeight("bold").setBackground("#fbeee6");
      sheet.setFrozenRows(1);
    }
  });

  // Cài đặt mặc định
  const caiDat = laySheet_(SHEET.CAI_DAT);
  if (caiDat.getLastRow() === 1) {
    [
      ["phanTramCoc", 30, "% tiền cọc trên tổng đơn. 0 = không cần cọc"],
      ["soNgayDatTruoc", 1, "Khách phải đặt trước ít nhất bao nhiêu ngày"],
      ["phiGiaoHang", 0, "Phí giao (đồng). 0 = báo phí khi gọi xác nhận"],
      ["nhanDon", "Có", "Có / Không – tạm ngưng nhận đơn online"],
      ["thongBao", "", "Câu thông báo khi tạm ngưng (vd: Tiệm nghỉ Tết đến 10/2)"],
      ["khauHieu", "", "Câu chào đầu web. Để trống = dùng câu trong cau-hinh.js"],
      ["khauHieuTuDong", "Có", "Có / Không – tự đổi câu chào, giao diện và logo theo lễ (15 ngày trước đến 2 ngày sau)"],
      ["suKienThuCong", "", "Chế độ sự kiện: để trống = theo lịch; ngay|ma = xem thử; cho|ma = chỉ đổi khi tới dịp; mac-dinh = ép về giao diện mặc định"],
    ].forEach((dong) => caiDat.appendRow(dong));
  }

  // Sheet đơn hàng: tô màu theo trạng thái cho CẢ CỘT (định dạng từng dòng do ghiDongDon_ lo)
  const don = laySheet_(SHEET.DON_HANG);
  const cotTrangThai = don.getRange(1, viTriCot_("trangThai")).getA1Notation().replace(/\d+/g, "");
  const caCot = don.getRange(`${cotTrangThai}2:${cotTrangThai}`);
  const mau = { "Mới": "#fff3c4", "Đã nhận cọc": "#d8f3e4", "Đang làm": "#dbe8ff", "Đã giao": "#e8e8e8", "Đã hủy": "#f9d6d5" };
  don.setConditionalFormatRules(Object.keys(mau).map((tt) =>
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(tt).setBackground(mau[tt]).setRanges([caCot]).build()
  ));

  // Xóa "Trang tính1" trống mặc định nếu có
  const macDinh = file.getSheetByName("Trang tính1") || file.getSheetByName("Sheet1");
  if (macDinh && macDinh.getLastRow() === 0 && file.getSheets().length > 1) file.deleteSheet(macDinh);

  khoiTaoLoiNhuan_();
  xoaCacheMenu_();
  thongBaoChoChu_("Đã khởi tạo xong. Tiếp theo: chọn \"2. Nạp menu mẫu\" hoặc tự nhập bánh vào sheet Banh.");
}

function napMenuMau() {
  chiTrongSheet_();
  const loai = laySheet_(SHEET.LOAI_BANH);
  const banh = laySheet_(SHEET.BANH);
  const kem = laySheet_(SHEET.BAN_KEM);
  if (banh.getLastRow() > 1 && !hoiChu_("Sheet Banh đã có dữ liệu. Vẫn thêm menu mẫu?")) return;

  [
    ["banh-kem", "Bánh kem sinh nhật", "🎂", 1],
    ["mousse", "Bánh mousse", "🍰", 2],
    ["bong-lan", "Bông lan & bánh cuộn", "🧁", 3],
    ["truyen-thong", "Bánh truyền thống", "🥮", 4],
    ["it-duong", "Ít đường – healthy", "🌿", 5],
  ].forEach((d) => loai.appendRow(d));

  [
    ["kem-dau-tay", "Bánh kem Dâu tây Đà Lạt", "banh-kem", "Cốt vani mềm ẩm, kem tươi nhẹ, phủ dâu tây Đà Lạt tươi.", "Dâu tây đỏ tượng trưng cho tình yêu và sự ngọt ngào – hợp sinh nhật người thương, kỷ niệm ngày yêu nhau.", "Bột mì; Trứng gà ta; Kem tươi whipping; Dâu tây Đà Lạt; Đường ít ngọt; Vani tự nhiên", "16 cm (4–6 người)", 350000, "20 cm (8–10 người)", 480000, "", "", "", "🍓", "Bán chạy", "Có"],
    ["kem-socola", "Bánh kem Socola Bỉ", "banh-kem", "Ba lớp cốt socola đậm, ganache socola Bỉ 54%.", "Socola gửi lời cảm ơn và sự trân trọng – hợp tặng bố, sếp, người bạn luôn đồng hành.", "Bột mì; Bột cacao; Socola Bỉ 54%; Kem tươi; Bơ lạt; Trứng", "16 cm (4–6 người)", 380000, "20 cm (8–10 người)", 520000, "", "", "", "🍫", "", "Có"],
    ["kem-hoa-bo", "Bánh kem Hoa bơ Hàn Quốc", "banh-kem", "Hoa kem bơ bắt tay từng cánh, màu pastel theo yêu cầu.", "Mỗi bông hoa là một lời chúc riêng – dành cho mẹ, cô giáo, dịp 8/3, 20/10.", "Cốt bông lan vani; Kem bơ Hàn Quốc; Màu thực phẩm tự nhiên; Mứt việt quất", "16 cm", 450000, "20 cm", 620000, "", "", "", "🌸", "Mới", "Có"],
    ["mousse-chanh-day", "Mousse Chanh dây", "mousse", "Mousse chua nhẹ, mát lạnh, đế bánh quy bơ giòn.", "Vị chua thanh như ngày mới – mừng tốt nghiệp, lên chức, khởi đầu mới.", "Chanh dây tươi; Kem tươi; Gelatin; Bánh quy bơ; Đường", "16 cm", 320000, "Hộp 4 cốc nhỏ", 160000, "", "", "", "💛", "", "Có"],
    ["mousse-tra-xanh", "Mousse Trà xanh Uji", "mousse", "Matcha Uji Nhật Bản, đắng nhẹ hậu ngọt, lớp đậu đỏ ở giữa.", "Trà xanh là sự bình yên – quà nhẹ nhàng cho người lớn tuổi, người thích vị thanh.", "Bột matcha Uji; Kem tươi; Đậu đỏ sên; Gelatin; Cốt bông lan trà xanh", "16 cm", 360000, "", "", "", "", "", "🍵", "", "Có"],
    ["cuon-la-dua", "Bánh cuộn Lá dứa cốt dừa", "bong-lan", "Bông lan lá dứa xanh tự nhiên, nhân kem cốt dừa.", "Hương lá dứa gợi nhớ gian bếp quê nhà – món bánh của sự sum vầy.", "Lá dứa tươi; Nước cốt dừa; Bột mì; Trứng; Kem tươi", "Cuộn 25 cm", 150000, "", "", "", "", "", "🥥", "", "Có"],
    ["cupcake-hop-6", "Hộp Cupcake mix vị", "bong-lan", "Cupcake vani, socola, red velvet – trang trí theo chủ đề.", "Nhỏ xinh để chia sẻ – tiệc văn phòng, tiệc trẻ em, quà cảm ơn.", "Bột mì; Bơ; Trứng; Cacao; Kem cheese", "Hộp 6 chiếc", 180000, "Hộp 12 chiếc", 340000, "", "", "", "🧁", "", "Có"],
    ["banh-bo-nuong", "Bánh bò nướng lá dứa", "truyen-thong", "Ruột rễ tre đều, vỏ vàng giòn nhẹ, thơm dừa nướng.", "Món bánh tuổi thơ – mang vị truyền thống đến bàn tiệc hiện đại.", "Bột năng; Nước cốt dừa; Lá dứa; Trứng; Đường thốt nốt", "Khuôn 22 cm", 120000, "", "", "", "", "", "🍮", "", "Có"],
    ["banh-deo-hat-sen", "Hộp bánh dẻo nhân hạt sen", "truyen-thong", "Vỏ dẻo mềm, nhân sen bùi, ít ngọt. Đặt theo mùa.", "Hình tròn tượng trưng cho đoàn viên – quà biếu ý nghĩa dịp lễ Tết.", "Bột nếp rang; Hạt sen; Đường phèn; Nước hoa bưởi", "Hộp 4 bánh", 260000, "", "", "", "", "", "🥮", "Theo mùa", "Có"],
    ["chuoi-yen-mach", "Bánh chuối yến mạch không đường", "it-duong", "Ngọt tự nhiên từ chuối chín, nhiều chất xơ.", "Cho người ăn kiêng, người lớn tuổi – quan tâm sức khỏe là cách yêu thương.", "Chuối chín; Yến mạch; Trứng; Hạt óc chó; Mật ong", "Ổ 18 cm", 140000, "", "", "", "", "", "🍌", "", "Có"],
  ].forEach((d) => banh.appendRow(d));

  [
    ["bo-hoa-hong", "Bó hoa hồng mini (5 bông)", 150000, "Hoa hồng tươi gói giấy Hàn Quốc", "🌹", "", "Có"],
    ["hop-hoa-sap", "Hộp hoa sáp thơm", 220000, "Giữ được lâu, kèm thiệp nhỏ", "💐", "", "Có"],
    ["hop-qua", "Hộp quà cao cấp", 60000, "Hộp cứng có nơ, vừa bánh 16 cm", "🎁", "", "Có"],
    ["nen-so", "Nến số", 15000, "Ghi số tuổi ở phần ghi chú", "🕯️", "", "Có"],
    ["thiep", "Thiệp viết tay", 20000, "Ghi lời chúc ở phần ghi chú", "💌", "", "Có"],
  ].forEach((d) => kem.appendRow(d));

  napNguyenLieuMau_();
  dongBoGiaVon_();
  xoaCacheMenu_();
  thongBaoChoChu_("Đã nạp menu mẫu (kèm vài nguyên liệu + công thức mẫu cho Bánh kem Dâu tây cỡ 1). Sửa trực tiếp các sheet Loai banh / Banh / Ban kem để thành menu thật.");
}

function lamMoiMenu() {
  chiTrongSheet_();
  xoaCacheMenu_();
  thongBaoChoChu_("Đã làm mới. Web sẽ hiện menu mới khi khách tải lại trang.");
}
