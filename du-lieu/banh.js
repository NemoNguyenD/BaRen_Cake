/* =============================================================
   DỮ LIỆU BÁNH VÀ HÀNG BÁN KÈM
   -------------------------------------------------------------
   Thêm bánh mới: copy nguyên 1 khối { ... }, dán xuống dưới, sửa nội dung.
   Xóa bánh: xóa nguyên khối { ... } kèm dấu phẩy sau nó.

   Giải thích các trường của 1 bánh:
     id        : mã riêng, viết thường không dấu, không trùng (vd "kem-dau-tay")
     ten       : tên hiển thị
     loai      : mã loại, phải trùng 1 "id" trong LOAI_BANH bên dưới
     moTa      : mô tả ngắn hiện trên thẻ bánh
     yNghia    : câu chuyện / ý nghĩa của bánh (hiện khi bấm xem chi tiết)
     thanhPhan : danh sách thành phần
     kichCo    : các cỡ bánh và giá (đồng). Chỉ 1 cỡ thì để 1 dòng
                 Cỡ có phân loại (vd hộp): thêm phanLoai: [{ ten: "Hộp giấy", them: 0 }, { ten: "Hộp mica", them: 20000 }]
     anh       : ảnh bánh. Để "" sẽ hiện ảnh minh họa (emoji).
                 1 ảnh   : "anh/kem-dau-tay.jpg"
                 Nhiều ảnh: ["anh/kem-dau-tay-1.jpg", "anh/kem-dau-tay-2.jpg", "anh/kem-dau-tay-3.jpg"]
                 (ảnh đầu tiên hiện ở thẻ bánh; bấm xem chi tiết sẽ lướt được tất cả ảnh)
     bieuTuong : emoji dùng khi chưa có ảnh
     nhan      : nhãn nhỏ góc thẻ, vd "Bán chạy", "Mới". Để "" nếu không cần
   ============================================================= */

const LOAI_BANH = [
  { id: "banh-kem",     ten: "Bánh kem sinh nhật", bieuTuong: "🎂" },
  { id: "mousse",       ten: "Bánh mousse",         bieuTuong: "🍰" },
  { id: "bong-lan",     ten: "Bông lan & bánh cuộn", bieuTuong: "🧁" },
  { id: "truyen-thong", ten: "Bánh truyền thống",   bieuTuong: "🥮" },
  { id: "it-duong",     ten: "Ít đường – healthy",  bieuTuong: "🌿" },
];

const DANH_SACH_BANH = [
  {
    id: "kem-dau-tay",
    ten: "Bánh kem Dâu tây Đà Lạt",
    loai: "banh-kem",
    moTa: "Cốt vani mềm ẩm, kem tươi nhẹ, phủ dâu tây Đà Lạt tươi.",
    yNghia: "Dâu tây đỏ tượng trưng cho tình yêu và sự ngọt ngào – món quà hợp cho sinh nhật người thương hoặc kỷ niệm ngày yêu nhau.",
    thanhPhan: ["Bột mì", "Trứng gà ta", "Kem tươi whipping", "Dâu tây Đà Lạt", "Đường ít ngọt", "Vani tự nhiên"],
    kichCo: [
      { ten: "16 cm (4–6 người)", gia: 350000, phanLoai: [{ ten: "Hộp giấy", them: 0 }, { ten: "Hộp mica", them: 20000 }] },
      { ten: "20 cm (8–10 người)", gia: 480000 },
      { ten: "24 cm (12–15 người)", gia: 650000 },
      { ten: "28 cm (18–20 người)", gia: 850000 },
    ],
    anh: ["anh/kem-dau-tay-1.jpg", "anh/kem-dau-tay-2.jpg"],   // ảnh mẫu để thử – thay bằng ảnh thật
    bieuTuong: "🍓",
    nhan: "Bán chạy",
  },
  {
    id: "kem-socola",
    ten: "Bánh kem Socola Bỉ",
    loai: "banh-kem",
    moTa: "Ba lớp cốt socola đậm, ganache socola Bỉ 54%.",
    yNghia: "Socola gửi lời cảm ơn và sự trân trọng – hợp tặng bố, sếp hoặc người bạn đã luôn đồng hành.",
    thanhPhan: ["Bột mì", "Bột cacao", "Socola Bỉ 54%", "Kem tươi", "Bơ lạt", "Trứng"],
    kichCo: [
      { ten: "16 cm (4–6 người)", gia: 380000 },
      { ten: "20 cm (8–10 người)", gia: 520000 },
    ],
    anh: ["anh/kem-socola-1.jpg", "anh/kem-socola-2.jpg"],     // ảnh mẫu để thử
    bieuTuong: "🍫",
    nhan: "",
  },
  {
    id: "kem-hoa-bo",
    ten: "Bánh kem Hoa bơ Hàn Quốc",
    loai: "banh-kem",
    moTa: "Trang trí hoa kem bơ bắt tay từng cánh, màu pastel theo yêu cầu.",
    yNghia: "Mỗi bông hoa được bắt bằng tay như một lời chúc riêng – dành cho mẹ, cô giáo, hoặc dịp 8/3, 20/10.",
    thanhPhan: ["Cốt bông lan vani", "Kem bơ Hàn Quốc", "Màu thực phẩm tự nhiên", "Mứt việt quất"],
    kichCo: [
      { ten: "16 cm", gia: 450000 },
      { ten: "20 cm", gia: 620000 },
    ],
    anh: "",
    bieuTuong: "🌸",
    nhan: "Mới",
  },
  {
    id: "mousse-chanh-day",
    ten: "Mousse Chanh dây",
    loai: "mousse",
    moTa: "Mousse chua nhẹ, mát lạnh, đế bánh quy bơ giòn.",
    yNghia: "Vị chua thanh như những ngày tươi mới – hợp mừng tốt nghiệp, lên chức, bắt đầu hành trình mới.",
    thanhPhan: ["Chanh dây tươi", "Kem tươi", "Gelatin", "Bánh quy bơ", "Đường"],
    kichCo: [
      { ten: "16 cm", gia: 320000 },
      { ten: "Hộp 4 cốc nhỏ", gia: 160000 },
    ],
    anh: ["anh/mousse-chanh-day-1.jpg", "anh/mousse-chanh-day-2.jpg"], // ảnh mẫu để thử
    bieuTuong: "💛",
    nhan: "",
  },
  {
    id: "mousse-tra-xanh",
    ten: "Mousse Trà xanh Uji",
    loai: "mousse",
    moTa: "Matcha Uji Nhật Bản, vị đắng nhẹ hậu ngọt, lớp đậu đỏ ở giữa.",
    yNghia: "Trà xanh là sự bình yên – món quà nhẹ nhàng cho người lớn tuổi hoặc người thích vị thanh.",
    thanhPhan: ["Bột matcha Uji", "Kem tươi", "Đậu đỏ sên", "Gelatin", "Cốt bông lan trà xanh"],
    kichCo: [{ ten: "16 cm", gia: 360000 }],
    anh: "",
    bieuTuong: "🍵",
    nhan: "",
  },
  {
    id: "cuon-la-dua",
    ten: "Bánh cuộn Lá dứa cốt dừa",
    loai: "bong-lan",
    moTa: "Bông lan lá dứa xanh tự nhiên, nhân kem cốt dừa béo nhẹ.",
    yNghia: "Hương lá dứa gợi nhớ gian bếp quê nhà – món bánh của sự sum vầy.",
    thanhPhan: ["Lá dứa tươi", "Nước cốt dừa", "Bột mì", "Trứng", "Kem tươi"],
    kichCo: [{ ten: "Cuộn 25 cm", gia: 150000 }],
    anh: "",
    bieuTuong: "🥥",
    nhan: "",
  },
  {
    id: "cupcake-hop-6",
    ten: "Hộp 6 Cupcake mix vị",
    loai: "bong-lan",
    moTa: "6 chiếc cupcake: vani, socola, red velvet – trang trí kem theo chủ đề.",
    yNghia: "Nhỏ xinh để chia sẻ – hợp cho tiệc văn phòng, tiệc trẻ em, quà cảm ơn.",
    thanhPhan: ["Bột mì", "Bơ", "Trứng", "Cacao", "Kem cheese"],
    kichCo: [
      { ten: "Hộp 6 chiếc", gia: 180000 },
      { ten: "Hộp 12 chiếc", gia: 340000 },
    ],
    anh: "",
    bieuTuong: "🧁",
    nhan: "",
  },
  {
    id: "banh-bo-nuong",
    ten: "Bánh bò nướng lá dứa",
    loai: "truyen-thong",
    moTa: "Ruột rễ tre đều, vỏ vàng giòn nhẹ, thơm mùi dừa nướng.",
    yNghia: "Món bánh tuổi thơ – mang vị truyền thống đến bàn tiệc hiện đại.",
    thanhPhan: ["Bột năng", "Nước cốt dừa", "Lá dứa", "Trứng", "Đường thốt nốt"],
    kichCo: [{ ten: "Khuôn 22 cm", gia: 120000 }],
    anh: "",
    bieuTuong: "🍮",
    nhan: "",
  },
  {
    id: "banh-trung-thu-hop",
    ten: "Hộp bánh dẻo nhân hạt sen",
    loai: "truyen-thong",
    moTa: "Vỏ dẻo mềm, nhân sen bùi, ít ngọt. Đặt theo mùa.",
    yNghia: "Hình tròn tượng trưng cho đoàn viên – quà biếu ý nghĩa dịp lễ Tết.",
    thanhPhan: ["Bột nếp rang", "Hạt sen", "Đường phèn", "Nước hoa bưởi"],
    kichCo: [{ ten: "Hộp 4 bánh", gia: 260000 }],
    anh: "",
    bieuTuong: "🥮",
    nhan: "Theo mùa",
  },
  {
    id: "healthy-chuoi-yen-mach",
    ten: "Bánh chuối yến mạch không đường",
    loai: "it-duong",
    moTa: "Ngọt tự nhiên từ chuối chín, nhiều chất xơ, không bột mì trắng.",
    yNghia: "Dành cho người đang ăn kiêng hoặc người lớn tuổi – quan tâm sức khỏe là cách yêu thương.",
    thanhPhan: ["Chuối chín", "Yến mạch", "Trứng", "Hạt óc chó", "Mật ong"],
    kichCo: [{ ten: "Ổ 18 cm", gia: 140000 }],
    anh: "",
    bieuTuong: "🍌",
    nhan: "",
  },
];

/* Hàng bán kèm (phụ kiện): hoa, hộp quà, nến, thiệp...
   1 loại: chỉ cần gia.
   Nhiều cỡ/loại (tối đa 5): thêm kichCo: [{ ten: "5 bông", gia: 350000 }, { ten: "10 bông", gia: 650000 }]
   (khi có kichCo thì gia = giá cỡ đầu tiên)
   anh: 1 ảnh "anh/bo-hoa.jpg" hoặc nhiều ảnh ["anh/bo-hoa-1.jpg", "anh/bo-hoa-2.jpg"]
   (dùng Google Sheet: cột Ảnh của sheet Ban kem, nhiều ảnh cách nhau dấu ;) */
const HANG_BAN_KEM = [
  // --- Hoa ---
  { id: "bo-hoa-hong",     ten: "Bó hoa hồng mini (5 bông)",  gia: 150000, moTa: "Hoa hồng tươi gói giấy Hàn Quốc",        bieuTuong: "🌹", anh: "" },
  { id: "bo-hong-do-10",   ten: "Bó hồng đỏ 10 bông",         gia: 280000, moTa: "Hồng đỏ Đà Lạt, kèm thiệp nhỏ",           bieuTuong: "🌹", anh: "" },
  { id: "bo-baby-trang",   ten: "Bó hoa baby trắng",          gia: 180000, moTa: "Baby trắng nhẹ nhàng, gói giấy kraft",    bieuTuong: "🤍", anh: "" },
  { id: "bo-huong-duong",  ten: "Bó hướng dương 3 bông",      gia: 200000, moTa: "Rực rỡ, hợp mừng tốt nghiệp, khai trương", bieuTuong: "🌻", anh: "" },
  { id: "bo-tulip",        ten: "Bó tulip",                   gia: 350000, moTa: "Tulip nhập, màu theo mùa",                bieuTuong: "🌷", anh: "",
    kichCo: [{ ten: "5 bông", gia: 350000 }, { ten: "10 bông", gia: 650000 }, { ten: "20 bông", gia: 1200000 }] },
  { id: "gio-cam-tu-cau",  ten: "Giỏ hoa cẩm tú cầu",         gia: 320000, moTa: "Giỏ mây nhỏ, cẩm tú cầu xanh hoặc hồng",  bieuTuong: "💠", anh: "" },
  { id: "bo-cuc-hoa-mi",   ten: "Bó cúc họa mi",              gia: 160000, moTa: "Theo mùa (tháng 11–12)",                  bieuTuong: "🌼", anh: "" },
  { id: "hop-hoa-sap",     ten: "Hộp hoa sáp thơm",           gia: 220000, moTa: "Giữ được lâu, kèm thiệp nhỏ",             bieuTuong: "💐", anh: "" },
  // --- Quà & đồ dùng ---
  { id: "hop-qua",         ten: "Hộp quà cao cấp",            gia: 60000,  moTa: "Hộp cứng có nơ, đựng vừa bánh 16 cm",     bieuTuong: "🎁", anh: "" },
  { id: "nen-so",          ten: "Nến số",                     gia: 15000,  moTa: "Ghi số tuổi ở phần ghi chú",              bieuTuong: "🕯️", anh: "" },
  { id: "thiep",           ten: "Thiệp viết tay",             gia: 20000,  moTa: "Ghi lời chúc ở phần ghi chú",             bieuTuong: "💌", anh: "" },
];
