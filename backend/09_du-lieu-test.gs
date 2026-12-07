/* =============================================================
   DỮ LIỆU MẪU ĐỂ TEST (nhiều bánh + phụ kiện)
   -------------------------------------------------------------
   Dùng để thử lưới 2 cột trên điện thoại và nút "Xem thêm".
   Menu "🎂 Tiệm bánh → 🧪 Nạp thêm data mẫu (test)"  : thêm 20 bánh + 8 phụ kiện
   Menu "🎂 Tiệm bánh → 🧪 Xóa data mẫu (test)"       : xóa mọi dòng có mã bắt đầu "test-"
   Mọi món mẫu đều có mã "test-..." → xóa sạch được, không đụng món thật.
   Nên chạy trên Sheet TEST, không chạy trên Sheet chính.
   ============================================================= */

const TIEN_TO_TEST = "test-";

function napDataTest() {
  chiTrongSheet_();
  if (!hoiChu_("Thêm 20 bánh + 8 phụ kiện mẫu (mã test-...)? Nên chạy trên Sheet TEST.")) return;
  boSungCotThieu_(); // sheet cũ chưa có cột Cỡ 4, Cỡ 5... thì thêm vào
  const loai = laySheet_(SHEET.LOAI_BANH);
  const banh = laySheet_(SHEET.BANH);
  const kem = laySheet_(SHEET.BAN_KEM);

  // Thêm loại bánh còn thiếu (giữ nguyên loại đã có)
  const loaiDaCo = new Set(docBang_(SHEET.LOAI_BANH).map((l) => l.id));
  [
    ["banh-kem", "Bánh kem sinh nhật", "🎂", 1],
    ["mousse", "Bánh mousse", "🍰", 2],
    ["bong-lan", "Bông lan & bánh cuộn", "🧁", 3],
    ["truyen-thong", "Bánh truyền thống", "🥮", 4],
    ["it-duong", "Ít đường – healthy", "🌿", 5],
  ].filter((d) => !loaiDaCo.has(d[0])).forEach((d) => loai.appendRow(d));

  // Bỏ qua món đã nạp trước đó (chạy lại không bị trùng)
  const banhDaCo = new Set(docBang_(SHEET.BANH).map((b) => b.id));
  const kemDaCo = new Set(docBang_(SHEET.BAN_KEM).map((k) => k.id));

  // Thêm cỡ cho vài bánh để thử nhiều cỡ: [tên cỡ, giá] nối sau Cỡ 1, Cỡ 2
  const THEM_CO = {
    "kem-xoai": [["24 cm (12–15 người)", 650000], ["28 cm (18–20 người)", 850000]],                       // 4 cỡ
    "kem-tiramisu": [["24 cm", 720000], ["28 cm", 920000], ["2 tầng 16+24 cm", 1500000]],                  // 5 cỡ
    "bong-lan-trung-muoi": [["Hộp 12 miếng", 330000], ["Hộp 16 miếng", 430000], ["Hộp 20 miếng", 520000]], // 5 cỡ
  };
  // Phân loại theo cỡ (vị trí 0 = cỡ 1). Cỡ không ghi = không có phân loại.
  const PHAN_LOAI = {
    "kem-xoai": ["Hộp giấy; Hộp mica=20000", "", "Hộp giấy; Hộp mica=30000; Hộp gỗ=80000"], // cỡ 2, 4 không có
    "kem-red-velvet": ["Hộp giấy; Hộp tim đỏ=25000"],
    "cuon-socola": ["Hộp giấy; Hộp quà có nơ=15000"],
  };
  // Cột sheet Banh: id, tên, loại, mô tả, ý nghĩa, thành phần, cỡ1, giá1, cỡ2, giá2, cỡ3, giá3, ảnh, biểu tượng, nhãn, hiện, cỡ4, giá4, cỡ5, giá5
  const B = (id, ten, loai, moTa, yNghia, tp, co1, g1, co2, g2, bt, nhan) => {
    const ds = [[co1, g1], co2 ? [co2, g2] : null, ...(THEM_CO[id] || [])].filter(Boolean);
    const co = (i) => ds[i] || ["", ""];
    const pl = PHAN_LOAI[id] || [];
    return [TIEN_TO_TEST + id, ten, loai, moTa, yNghia, tp, ...co(0), ...co(1), ...co(2), "", bt, nhan || "", "Có", ...co(3), ...co(4),
      pl[0] || "", pl[1] || "", pl[2] || "", pl[3] || "", pl[4] || ""];
  };
  const dsBanh = [
    B("kem-xoai", "Bánh kem Xoài cát", "banh-kem", "Cốt vani, kem tươi, xoài cát Hòa Lộc chín thơm.", "Vị ngọt nhiệt đới – chúc một năm rực rỡ, may mắn.", "Bột mì; Trứng; Kem tươi; Xoài cát; Đường", "16 cm", 360000, "20 cm", 490000, "🥭", "Mới"),
    B("kem-tiramisu", "Bánh kem Tiramisu", "banh-kem", "Cốt cà phê, kem mascarpone, phủ cacao.", "Tiramisu nghĩa là “nâng tôi lên” – lời động viên cho người thân.", "Mascarpone; Cà phê; Bánh ladyfinger; Cacao; Trứng", "16 cm", 390000, "20 cm", 540000, "☕", "Bán chạy"),
    B("kem-red-velvet", "Bánh kem Red Velvet", "banh-kem", "Cốt nhung đỏ, kem cheese béo nhẹ.", "Màu đỏ của tình yêu – hợp Valentine, kỷ niệm.", "Bột mì; Cacao; Buttermilk; Kem cheese; Màu đỏ thực phẩm", "16 cm", 380000, "20 cm", 520000, "❤️", ""),
    B("kem-oreo", "Bánh kem Oreo cookies", "banh-kem", "Kem tươi trộn bánh Oreo nghiền, cốt socola.", "Vui tươi như tuổi thơ – hợp sinh nhật bé.", "Bánh Oreo; Kem tươi; Cốt socola; Bơ", "16 cm", 340000, "", "", "🍪", ""),
    B("mousse-viet-quat", "Mousse Việt quất", "mousse", "Mousse việt quất chua ngọt, gương thạch tím.", "Màu tím thủy chung – tặng người bạn lâu năm.", "Việt quất; Kem tươi; Gelatin; Bánh quy", "16 cm", 340000, "Hộp 4 cốc", 170000, "🫐", ""),
    B("mousse-socola", "Mousse Socola 3 tầng", "mousse", "Ba tầng socola đen, sữa, trắng.", "Ba tầng ngọt ngào – mừng gia đình sum họp.", "Socola đen; Socola sữa; Socola trắng; Kem tươi", "16 cm", 380000, "", "", "🍫", "Bán chạy"),
    B("mousse-dao", "Mousse Đào", "mousse", "Mousse đào thơm mát, có miếng đào ngâm.", "Đào tượng trưng sức khỏe, trường thọ – mừng thọ ông bà.", "Đào ngâm; Kem tươi; Gelatin; Cốt bông lan", "16 cm", 330000, "", "", "🍑", ""),
    B("mousse-sua-chua", "Mousse Sữa chua dâu", "mousse", "Sữa chua dẻo, sốt dâu tây, ít ngọt.", "Nhẹ nhàng, tươi mát – quà cho người thích vị thanh.", "Sữa chua; Dâu tây; Kem tươi; Gelatin", "16 cm", 310000, "", "", "🍓", "Mới"),
    B("cuon-socola", "Bánh cuộn Socola", "bong-lan", "Bông lan socola cuộn kem tươi.", "Món chia sẻ nhỏ cho buổi trà chiều.", "Bột mì; Cacao; Trứng; Kem tươi", "Cuộn 25 cm", 160000, "", "", "🍫", ""),
    B("bong-lan-trung-muoi", "Bông lan trứng muối", "bong-lan", "Bông lan mềm, sốt bơ, trứng muối, chà bông.", "Vị mặn ngọt hài hòa – món ăn vặt được yêu thích.", "Bột mì; Trứng; Trứng muối; Chà bông; Sốt bơ", "Hộp 4 miếng", 120000, "Hộp 8 miếng", 230000, "🥚", "Bán chạy"),
    B("cuon-tra-xanh", "Bánh cuộn Trà xanh", "bong-lan", "Bông lan matcha cuộn kem đậu đỏ.", "Bình yên như tách trà – quà cho người lớn tuổi.", "Matcha; Bột mì; Trứng; Kem tươi; Đậu đỏ", "Cuộn 25 cm", 170000, "", "", "🍵", ""),
    B("muffin-viet-quat", "Hộp Muffin việt quất", "bong-lan", "Muffin xốp, nhiều việt quất, mặt giòn.", "Bữa sáng ngọt ngào cho cả nhà.", "Bột mì; Bơ; Trứng; Việt quất", "Hộp 6 chiếc", 150000, "", "", "🧁", ""),
    B("banh-da-lon", "Bánh da lợn lá dứa", "truyen-thong", "Nhiều lớp đậu xanh – lá dứa, dẻo thơm.", "Nhiều lớp như những kỷ niệm – vị quê nhà.", "Bột năng; Đậu xanh; Lá dứa; Nước cốt dừa", "Khuôn 20 cm", 110000, "", "", "🟩", ""),
    B("banh-chuoi-hap", "Bánh chuối hấp nước cốt dừa", "truyen-thong", "Chuối xiêm chín, bột năng, rưới nước cốt dừa.", "Món quà dân dã, ấm áp.", "Chuối xiêm; Bột năng; Nước cốt dừa; Đậu phộng", "Khuôn 20 cm", 100000, "", "", "🍌", ""),
    B("banh-trung-thu", "Hộp bánh nướng thập cẩm", "truyen-thong", "Vỏ nướng vàng, nhân thập cẩm truyền thống.", "Đoàn viên ngày rằm – quà biếu Trung thu.", "Bột mì; Hạt dưa; Lạp xưởng; Mứt bí; Lá chanh", "Hộp 4 bánh", 320000, "", "", "🥮", "Theo mùa"),
    B("banh-flan", "Hộp Bánh flan caramel", "truyen-thong", "Flan mềm mịn, caramel đắng nhẹ.", "Món tráng miệng gia đình quen thuộc.", "Trứng; Sữa tươi; Đường; Vani", "Hộp 6 hũ", 90000, "Hộp 12 hũ", 170000, "🍮", ""),
    B("granola-bar", "Thanh granola hạt", "it-duong", "Yến mạch, hạt điều, hạnh nhân, mật ong.", "Năng lượng lành mạnh cho ngày bận rộn.", "Yến mạch; Hạt điều; Hạnh nhân; Mật ong", "Hộp 10 thanh", 130000, "", "", "🥜", ""),
    B("banh-mi-nguyen-cam", "Bánh mì nguyên cám hạt", "it-duong", "Bột nguyên cám, hạt bí, hạt hướng dương.", "Ăn ngon mà vẫn nhẹ nhàng cho sức khỏe.", "Bột nguyên cám; Hạt bí; Hạt hướng dương; Men", "Ổ 500 g", 90000, "", "", "🍞", ""),
    B("cheesecake-keto", "Cheesecake keto", "it-duong", "Không đường, đế hạnh nhân, cream cheese.", "Cho người ăn keto vẫn được thưởng bánh.", "Cream cheese; Bột hạnh nhân; Trứng; Đường ăn kiêng", "16 cm", 420000, "", "", "🧀", "Mới"),
    B("cookie-yen-mach", "Cookie yến mạch nho", "it-duong", "Giòn rụm, ít đường, nho khô tự nhiên.", "Món ăn vặt an tâm cho cả nhà.", "Yến mạch; Nho khô; Bơ; Đường nâu", "Hũ 300 g", 110000, "", "", "🍪", ""),
  ].filter((d) => !banhDaCo.has(d[0]));
  dsBanh.forEach((d) => banh.appendRow(d));

  // Cột sheet Ban kem: id, tên, giá (= giá cỡ 1), mô tả, biểu tượng, ảnh, hiện, tên cỡ 1, cỡ2, giá2 ... cỡ5, giá5
  // coKhac: [tên cỡ 1, [tên cỡ 2, giá 2], ...]  – bỏ trống nếu chỉ 1 loại
  const K = (id, ten, gia, moTa, bt, coKhac = []) => {
    const [ten1 = "", ...ds] = coKhac;
    const co = (i) => ds[i] || ["", ""];
    return [TIEN_TO_TEST + id, ten, gia, moTa, bt, "", "Có", ten1, ...co(0), ...co(1), ...co(2), ...co(3)];
  };
  const dsKem = [
    K("hoa-huong-duong", "Bó hướng dương (3 bông)", 180000, "Hướng dương tươi, gói giấy kraft", "🌻"),
    K("hoa-tulip", "Bó tulip", 250000, "Tulip nhập, màu theo mùa", "🌷",
      ["5 bông", ["10 bông", 450000], ["15 bông", 650000], ["20 bông", 850000], ["30 bông", 1200000]]), // 5 cỡ
    K("bong-bay", "Bộ bóng bay sinh nhật", 80000, "Bóng + dây chữ Happy Birthday", "🎈",
      ["10 bóng", ["20 bóng", 140000], ["30 bóng + cổng chữ", 250000], ["50 bóng + cổng chữ", 380000]]), // 4 cỡ
    K("mu-sinh-nhat", "Mũ sinh nhật (5 cái)", 30000, "Mũ giấy nhiều màu", "🥳"),
    K("nen-phao-hoa", "Nến pháo hoa", 25000, "Nến que lấp lánh, an toàn", "🎇"),
    K("gau-bong", "Gấu bông", 120000, "Gấu kèm nơ", "🧸", ["20 cm", ["35 cm", 220000]]), // 2 cỡ
    K("hop-socola", "Hộp socola 9 viên", 150000, "Socola nhân hạt", "🍬"),
    K("dao-dia", "Bộ dao dĩa giấy", 15000, "10 dĩa + 10 nĩa + 1 dao", "🍴"),
  ].filter((d) => !kemDaCo.has(d[0]));
  dsKem.forEach((d) => kem.appendRow(d));

  dongBoGiaVon_();
  xoaCacheMenu_();
  thongBaoChoChu_(`Đã thêm ${dsBanh.length} bánh + ${dsKem.length} phụ kiện mẫu (mã test-...). Tải lại web để xem.`);
}

function xoaDataTest() {
  chiTrongSheet_();
  if (!hoiChu_("Xóa mọi dòng có mã bắt đầu \"test-\" ở Banh, Ban kem, Gia von?")) return;
  let tong = 0;
  [SHEET.BANH, SHEET.BAN_KEM, SHEET.GIA_VON].forEach((ten) => {
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ten);
    if (!sh || sh.getLastRow() < 2) return;
    const ma = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues();
    // Xóa từ dưới lên để số dòng không bị lệch
    for (let i = ma.length - 1; i >= 0; i--) {
      if (String(ma[i][0]).startsWith(TIEN_TO_TEST)) {
        sh.deleteRow(i + 2);
        tong++;
      }
    }
  });
  xoaCacheMenu_();
  thongBaoChoChu_(`Đã xóa ${tong} dòng data mẫu test.`);
}
