/* =============================================================
   MENU – ĐỌC LOẠI BÁNH, BÁNH, HÀNG BÁN KÈM, CÀI ĐẶT TỪ SHEET
   -------------------------------------------------------------
   Chủ tiệm sửa menu trực tiếp trong Google Sheet, web tự cập nhật.
   Kết quả được nhớ tạm 5 phút cho nhanh (sửa Sheet xong chờ tối đa 5 phút,
   hoặc chạy "🎂 Tiệm bánh → Làm mới menu ngay").
   ============================================================= */

const KHOA_CACHE_MENU = "menu";

function layMenu_() {
  const cache = CacheService.getScriptCache();
  const daNho = cache.get(KHOA_CACHE_MENU);
  if (daNho) return JSON.parse(daNho);

  const menu = {
    caiDat: docCaiDat_(),
    loaiBanh: docBang_(SHEET.LOAI_BANH)
      .filter((d) => d.id)
      .sort((a, b) => Number(a.thuTu || 0) - Number(b.thuTu || 0))
      .map((d) => ({ id: d.id, ten: d.ten, bieuTuong: d.bieuTuong })),
    banh: docBang_(SHEET.BANH)
      .filter((d) => d.id && laCo_(d.hien))
      .map(chuyenDongBanh_),
    banKem: docBang_(SHEET.BAN_KEM)
      .filter((d) => d.id && laCo_(d.hien))
      .map(chuyenDongBanKem_)
      .filter((k) => k.kichCo.length > 0),
  };
  cache.put(KHOA_CACHE_MENU, JSON.stringify(menu), 300);
  return menu;
}

// Danh sách số thứ tự cỡ: [1, 2, ..., SO_CO_TOI_DA]
function dsSoCo_() {
  return Array.from({ length: SO_CO_TOI_DA }, (_, i) => i + 1);
}

// 1 dòng sheet "Ban kem" → 1 phụ kiện. Cỡ 1 lấy giá ở cột "Giá"; Cỡ 2..5 ở cột Cỡ i / Giá i.
// Điền cỡ liền nhau (Cỡ 2 rồi mới Cỡ 3...), không bỏ trống ở giữa – giống sheet Banh.
function chuyenDongBanKem_(d) {
  const kichCo = dsSoCo_()
    .map((i) => ({ ten: String(d["co" + i] || "").trim(), gia: Number(i === 1 ? d.gia : d["gia" + i]) || 0 }))
    .filter((c, i) => c.gia > 0 && (i === 0 || c.ten));
  return {
    id: d.id, ten: d.ten, gia: kichCo.length ? kichCo[0].gia : 0,
    moTa: d.moTa, bieuTuong: d.bieuTuong, anh: d.anh, kichCo,
  };
}

// 1 dòng sheet "Banh" → 1 bánh. Thành phần cách nhau bởi dấu ;  Cỡ/giá ở các cột Cỡ 1..5, Giá 1..5
// (chỉ 1 cỡ thì điền Cỡ 1 + Giá 1, các cột khác để trống)
function chuyenDongBanh_(d) {
  const kichCo = dsSoCo_()
    .map((i) => {
      const co = { ten: d["co" + i], gia: Number(d["gia" + i]) || 0 };
      const pl = docPhanLoai_(d["pl" + i]);
      if (pl.length) co.phanLoai = pl;
      return co;
    })
    .filter((c) => c.ten && c.gia > 0);
  return {
    id: d.id,
    ten: d.ten,
    loai: d.loai,
    moTa: d.moTa,
    yNghia: d.yNghia,
    thanhPhan: String(d.thanhPhan || "").split(";").map((s) => s.trim()).filter(Boolean),
    kichCo,
    anh: String(d.anh || "").split(";").map((s) => s.trim()).filter(Boolean), // nhiều ảnh cách nhau dấu ;
    bieuTuong: d.bieuTuong,
    nhan: d.nhan,
  };
}

// Ô phân loại "Hộp giấy; Hộp mica=20000; Hộp gỗ = 50.000" → [{ ten, them }]
function docPhanLoai_(o) {
  return String(o || "").split(";").map((s) => s.trim()).filter(Boolean).map((s) => {
    const [ten, gia] = s.split("=");
    return { ten: ten.trim(), them: Number(String(gia || "").replace(/[^\d]/g, "")) || 0 };
  }).filter((p) => p.ten).slice(0, 10);
}

// Sheet "Cai dat": cột A = mã, cột B = giá trị
function docCaiDat_() {
  const gt = {};
  const sheet = laySheet_(SHEET.CAI_DAT);
  sheet.getDataRange().getValues().slice(1).forEach(([ma, giaTri]) => {
    if (ma) gt[String(ma).trim()] = giaTri;
  });
  return {
    phanTramCoc: Number(gt.phanTramCoc) || 0,
    soNgayDatTruoc: Number(gt.soNgayDatTruoc) || 0,
    phiGiaoHang: Number(gt.phiGiaoHang) || 0,
    nhanDon: laCo_(gt.nhanDon),
    thongBao: String(gt.thongBao || ""),
    khauHieu: khauHieuHienTai_(gt),            // "" = web dùng câu trong cau-hinh.js (xem 14_khau-hieu.gs)
    khauHieuTuDong: tuDongDoiCauChao_(gt),
    khauHieuGoc: String(gt.khauHieu || ""),
    suKienThuCong: String(gt.suKienThuCong || ""),
    suKien: suKienHienTai_(gt),                 // giao diện tự đổi từ 15 ngày trước đến hết 2 ngày sau dịp lễ
  };
}

function xoaCacheMenu_() {
  CacheService.getScriptCache().remove(KHOA_CACHE_MENU);
}
