/* =============================================================
   TRA CỨU ĐƠN – KHÁCH XEM TRẠNG THÁI ĐƠN
   -------------------------------------------------------------
   Khách nhập mã đơn + 4 số cuối điện thoại. Chỉ trả về thông tin
   cần thiết (không trả tên, địa chỉ) để bảo vệ dữ liệu khách.
   ============================================================= */

function traCuuDon(maDon, sdt4) {
  maDon = String(maDon || "").trim().toUpperCase();
  sdt4 = String(sdt4 || "").trim();
  if (!/^DB\d{6}-\d{3,}$/.test(maDon) || !/^\d{4}$/.test(sdt4)) {
    return loi("Vui lòng nhập đúng mã đơn (vd DB261201-001) và 4 số cuối điện thoại.");
  }

  // Tìm đúng ô mã đơn ở cột A (nhanh, không phải đọc cả sheet)
  const sheet = laySheet(SHEET.DON_HANG);
  const o = sheet.getRange("A:A").createTextFinder(maDon).matchCase(false).matchEntireCell(true).findNext();
  const don = o && docDong(SHEET.DON_HANG, o.getRow());
  if (!don || String(don.soDienThoai).slice(-4) !== sdt4) {
    return loi("Không tìm thấy đơn. Kiểm tra lại mã đơn và số điện thoại.");
  }

  return {
    ok: true,
    don: {
      maDon: don.maDon,
      trangThai: don.trangThai,
      daNhanCoc: don.daNhanCoc === true || laCo(don.daNhanCoc),
      ngayNhan: dinhDangNgay(don.ngayNhan),
      gioNhan: dinhDangGio(don.gioNhan),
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
