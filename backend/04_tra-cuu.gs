/* =============================================================
   TRA CỨU ĐƠN – KHÁCH XEM TRẠNG THÁI ĐƠN
   -------------------------------------------------------------
   Khách nhập mã đơn + 4 số cuối điện thoại. Chỉ trả về thông tin
   cần thiết (không trả tên, địa chỉ) để bảo vệ dữ liệu khách.
   ============================================================= */

function traCuuDon_(maDon, sdt4) {
  maDon = String(maDon || "").trim().toUpperCase();
  sdt4 = String(sdt4 || "").trim();
  if (!/^DB\d{6}-\d{3,}$/.test(maDon) || !/^\d{4}$/.test(sdt4)) {
    return loi("Vui lòng nhập đúng mã đơn (vd DB261201-001) và 4 số cuối điện thoại.");
  }

  // Chống dò mã đơn + 4 số cuối: giới hạn lượt tra cứu toàn web và số lần sai của từng mã đơn
  const cache = CacheService.getScriptCache();
  const khoaTong = "tc_" + Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "yyyyMMddHHmm");
  const tong = Number(cache.get(khoaTong) || 0);
  if (tong >= TRA_CUU.moiPhut) return loi("Hệ thống đang bận, vui lòng thử lại sau 1 phút.");
  cache.put(khoaTong, String(tong + 1), 120);
  const khoaSai = "tcSai_" + maDon;
  const soSai = Number(cache.get(khoaSai) || 0);
  if (soSai >= TRA_CUU.soLanSai) {
    return loi(`Bạn đã nhập sai nhiều lần. Vui lòng thử lại sau ${TRA_CUU.phut} phút hoặc nhắn Ren.`);
  }

  // Tìm đúng ô mã đơn ở cột A (nhanh, không phải đọc cả sheet)
  const sheet = laySheet_(SHEET.DON_HANG);
  const o = sheet.getRange("A:A").createTextFinder(maDon).matchCase(false).matchEntireCell(true).findNext();
  const don = o && docDong_(SHEET.DON_HANG, o.getRow());
  if (!don || String(don.soDienThoai).slice(-4) !== sdt4) {
    cache.put(khoaSai, String(soSai + 1), TRA_CUU.phut * 60);
    return loi("Không tìm thấy đơn. Kiểm tra lại mã đơn và số điện thoại.");
  }

  return {
    ok: true,
    don: {
      maDon: don.maDon,
      trangThai: don.trangThai,
      daNhanCoc: don.daNhanCoc === true || laCo_(don.daNhanCoc),
      ngayNhan: dinhDangNgay_(don.ngayNhan),
      gioNhan: dinhDangGio_(don.gioNhan),
      hinhThuc: don.hinhThuc,
      monHang: don.monHang,
      tamTinh: Number(don.tamTinh) || 0,
      tienBanh: Number(don.tienBanh) || 0,
      tienKem: Number(don.tienKem) || 0,
      phiGiao: Number(don.phiGiao) || 0,
      tienCoc: Number(don.tienCoc) || 0,
    },
  };
}
