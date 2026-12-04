/* =============================================================
   ĐƠN HÀNG – TẠO ĐƠN MỚI
   -------------------------------------------------------------
   Web chỉ gửi: thông tin khách + danh sách món (mã bánh, cỡ, số lượng).
   Giá, tiền cọc, mã đơn đều do backend tự tính từ Sheet
   → khách không thể sửa giá trên trình duyệt.
   ============================================================= */

function taoDon_(duLieu) {
  // 1. Ô bẫy chống bot: người thật không thấy ô này nên để trống
  if (duLieu.website) return loi("Yêu cầu không hợp lệ");

  // Chống tạo đơn trùng khi khách bấm gửi lại / mạng chập chờn: web gửi kèm mã lần gửi (maGui),
  // cùng maGui trong 6 giờ → trả lại đúng kết quả lần trước, không tạo đơn mới
  const cache = CacheService.getScriptCache();
  const maGui = /^[\w-]{8,64}$/.test(String(duLieu.maGui || "")) ? "gui_" + String(duLieu.maGui) : "";
  const daGui = maGui && cache.get(maGui);
  if (daGui) return JSON.parse(daGui);

  const menu = layMenu_();
  if (!menu.caiDat.nhanDon) return loi(menu.caiDat.thongBao || "Ren đang tạm ngưng nhận đơn online, vui lòng gọi điện.");

  // 2. Kiểm tra thông tin khách
  const khach = lamSachKhach_(duLieu);
  const loiKhach = kiemTraKhach_(khach, menu.caiDat);
  if (loiKhach) return loi(loiKhach);

  // 3. Tính lại giá từ menu trong Sheet
  const tinh = tinhGioHang_(duLieu.gioHang, menu);
  if (tinh.loi) return loi(tinh.loi);

  // 4. Chống spam (chỉ đếm đơn hợp lệ)
  if (!choPhepDatTiep_(khach.soDienThoai)) return loi("Bạn vừa đặt nhiều đơn, vui lòng thử lại sau ít phút hoặc gọi Ren.");
  if (!duoiGioiHanTong_()) return loi("Ren đang nhận quá nhiều đơn cùng lúc, vui lòng thử lại sau 1 phút.");

  const phiGiao = khach.hinhThuc === "Giao tận nơi" ? menu.caiDat.phiGiaoHang : 0;
  const phanTramCoc = menu.caiDat.phanTramCoc;
  // Cọc CHỈ tính trên tiền bánh; phụ kiện (hoa, quà) và phí giao không tính vào cọc
  const tienCoc = lamTronNghin_((tinh.tienBanh * phanTramCoc) / 100);
  const von = tinhGiaVonDon_(duLieu.gioHang, menu); // chỉ lưu trong Sheet, không trả về web

  // 5. Lưu đơn (khóa để 2 khách đặt cùng lúc không bị trùng mã)
  const khoa = LockService.getScriptLock();
  khoa.waitLock(15000);
  let don, ketQua;
  try {
    const daGuiTrongKhoa = maGui && cache.get(maGui);   // 2 lần gửi cùng lúc: lần sau chờ khóa rồi lấy kết quả lần trước
    if (daGuiTrongKhoa) return JSON.parse(daGuiTrongKhoa);
    don = {
      maDon: taoMaDon_(),
      thoiGianDat: Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "dd/MM/yyyy HH:mm"),
      ...khach,
      monHang: tinh.moTa,
      tamTinh: tinh.tamTinh,
      tienBanh: tinh.tienBanh,
      tienKem: tinh.tienKem,
      phiGiao,
      phanTramCoc,
      tienCoc,
      giaVon: von.giaVon,
      laiGop: von.giaVon === "" ? "" : tinh.tamTinh - von.giaVon,
      daNhanCoc: false,
      trangThai: TRANG_THAI_DON[0],
      ghiChuTiem: [
        tinh.tienKem > 0 ? "⚠ Có phụ kiện: kiểm tra còn hàng" : "",
        von.thieu.length ? `⚠ Chưa có giá vốn: ${von.thieu.join(", ")}` : "",
      ].filter(Boolean).join(" · "),
      thang: khach.ngayNhan.slice(0, 7),
    };
    ghiDongDon_(don);
    ketQua = { ok: true, maDon: don.maDon, monHang: don.monHang, tamTinh: don.tamTinh, tienBanh: don.tienBanh, tienKem: don.tienKem, phiGiao, phanTramCoc, tienCoc };
    if (maGui) cache.put(maGui, JSON.stringify(ketQua), 21600);
  } finally {
    khoa.releaseLock();
  }

  // 6. Báo đơn mới qua email / Telegram (lỗi gửi không làm hỏng đơn) – xem 08_thong-bao.gs
  baoDonMoi_(don);

  return ketQua;
}

// Số di động Việt Nam (giống web): bỏ khoảng trắng/chấm/gạch/ngoặc, đổi +84/84 → 0; 10 số, đầu 03x/05x/07x/08x/09x.
const SDT_HOP_LE = /^0(3[2-9]|5[25689]|7[06-9]|8[1-9]|9\d)\d{7}$/;
function chuanHoaSdt_(so) {
  let s = String(so || "").replace(/[\s.\-()]/g, "").slice(0, 20);
  if (/^\+?84\d{9}$/.test(s)) s = "0" + s.replace(/^\+?84/, "");
  return s.slice(0, 15);
}

function lamSachKhach_(d) {
  const ngan = (s) => String(s || "").trim().slice(0, DO_DAI_TOI_DA.ngan);
  const dai = (s) => String(s || "").trim().slice(0, DO_DAI_TOI_DA.dai);
  const hinhThuc = d.hinhThuc === "Giao tận nơi" ? "Giao tận nơi" : "Lấy ở nhà Ren";
  return {
    hoTen: ngan(d.hoTen),
    soDienThoai: chuanHoaSdt_(d.soDienThoai),
    ngayNhan: ngan(d.ngayNhan),
    gioNhan: ngan(d.gioNhan),
    hinhThuc,
    diaChiGiao: hinhThuc === "Giao tận nơi" ? dai(d.diaChiGiao) : "",
    chuTrenBanh: ngan(d.chuTrenBanh),
    ghiChu: dai(d.ghiChu),
  };
}

function kiemTraKhach_(k, caiDat) {
  if (!k.hoTen) return "Vui lòng nhập họ tên.";
  if (!SDT_HOP_LE.test(k.soDienThoai)) return "Số điện thoại chưa đúng – cần số di động Việt Nam 10 số, VD: 0912345678.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(k.ngayNhan)) return "Ngày nhận chưa đúng.";
  if (!/^\d{2}:\d{2}$/.test(k.gioNhan)) return "Giờ nhận chưa đúng.";
  // Ngày có thật (không nhận 2026-02-31) và giờ trong 00:00–23:59
  const [nam, thang, ngay] = k.ngayNhan.split("-").map(Number);
  const ngayThat = new Date(Date.UTC(nam, thang - 1, ngay));
  if (ngayThat.getUTCMonth() !== thang - 1 || ngayThat.getUTCDate() !== ngay) return "Ngày nhận chưa đúng.";
  const [gio, phut] = k.gioNhan.split(":").map(Number);
  if (gio > 23 || phut > 59) return "Giờ nhận chưa đúng.";
  const ngaySomNhat = Utilities.formatDate(
    new Date(Date.now() + caiDat.soNgayDatTruoc * 86400000), "Asia/Ho_Chi_Minh", "yyyy-MM-dd");
  if (k.ngayNhan < ngaySomNhat) return `Vui lòng đặt trước ít nhất ${caiDat.soNgayDatTruoc} ngày.`;
  const ngayXaNhat = Utilities.formatDate(
    new Date(Date.now() + NGAY_NHAN_XA_NHAT * 86400000), "Asia/Ho_Chi_Minh", "yyyy-MM-dd");
  if (k.ngayNhan > ngayXaNhat) return `Ren chỉ nhận đặt trước tối đa ${NGAY_NHAN_XA_NHAT} ngày.`;
  if (k.hinhThuc === "Giao tận nơi" && !k.diaChiGiao) return "Vui lòng nhập địa chỉ giao.";
  return "";
}

// gioHang: [{ loai: "banh", id, viTriCo, viTriPL (phân loại, nếu cỡ có), soLuong } | { loai: "kem", id, viTriCo (bỏ trống = 0), soLuong }]
function tinhGioHang_(gioHang, menu) {
  if (!Array.isArray(gioHang) || gioHang.length === 0) return { loi: "Giỏ hàng đang trống." };
  if (gioHang.length > 30) return { loi: "Giỏ hàng quá nhiều món." };

  let tienBanh = 0;
  let tienKem = 0;
  const dong = [];
  for (const mon of gioHang) {
    const soLuong = Math.floor(Number(mon.soLuong));
    if (!(soLuong >= 1 && soLuong <= 50)) return { loi: "Số lượng không hợp lệ." };

    if (mon.loai === "banh") {
      const banh = menu.banh.find((b) => b.id === mon.id);
      const co = banh && banh.kichCo[Number(mon.viTriCo)];
      if (!co) return { loi: "Có bánh không còn bán hoặc đã đổi cỡ/giá." };
      let gia = co.gia, ghiChuCo = co.ten;
      if (co.phanLoai && co.phanLoai.length) {
        const pl = co.phanLoai[Number(mon.viTriPL) || 0];
        if (!pl) return { loi: "Có bánh đã đổi phân loại, vui lòng chọn lại." };
        gia += pl.them;
        ghiChuCo += `, ${pl.ten}`;
      }
      tienBanh += gia * soLuong;
      dong.push(`${banh.ten} (${ghiChuCo}) x${soLuong}`);
    } else if (mon.loai === "kem") {
      const kem = menu.banKem.find((k) => k.id === mon.id);
      const co = kem && kem.kichCo[Number(mon.viTriCo) || 0];
      if (!co) return { loi: "Có phụ kiện không còn bán hoặc đã đổi cỡ/giá." };
      tienKem += co.gia * soLuong;
      dong.push(`${kem.ten}${co.ten ? ` (${co.ten})` : ""} x${soLuong}`);
    } else {
      return { loi: "Món hàng không hợp lệ." };
    }
  }
  // Phụ kiện chỉ được đặt kèm ít nhất 1 chiếc bánh
  if (tienBanh === 0) return { loi: "Úi, bạn sót bánh rồi! Phụ kiện chỉ đặt kèm khi có ít nhất 1 chiếc bánh nhé 🎂" };
  return { tamTinh: tienBanh + tienKem, tienBanh, tienKem, moTa: dong.join("; ") };
}

// Ghi 1 đơn xuống dòng mới của sheet "Don hang", kèm định dạng cho riêng dòng đó
// (không phụ thuộc định dạng sẵn → đơn thứ bao nhiêu cũng đúng)
function ghiDongDon_(don) {
  const sheet = laySheet_(SHEET.DON_HANG);
  const dong = sheet.getLastRow() + 1;
  if (dong > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 50);

  const vung = sheet.getRange(dong, 1, 1, COT_DON_HANG.length);
  vung.setNumberFormats([COT_DON_HANG.map(([t]) => (COT_DANG_CHU.includes(t) ? "@" : "General"))]);
  vung.setValues([COT_DON_HANG.map(([t]) => chongCongThuc_(don[t]))]);

  sheet.getRange(dong, viTriCot_("daNhanCoc")).insertCheckboxes();
  sheet.getRange(dong, viTriCot_("trangThai")).setDataValidation(quyTacTrangThai_());
}

// Mã đơn dạng DB261201-001: ngày + số thứ tự trong ngày (dùng khi đã giữ khóa)
function taoMaDon_() {
  const ngay = Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "yyMMdd");
  const kho = PropertiesService.getScriptProperties();
  const khoa = "soDon_" + ngay;
  const so = Number(kho.getProperty(khoa) || 0) + 1;
  kho.setProperty(khoa, String(so));
  // Dọn bộ đếm của các ngày trước (không cần nữa)
  kho.getKeys().filter((k) => k.startsWith("soDon_") && k !== khoa).forEach((k) => kho.deleteProperty(k));
  return `DB${ngay}-${String(so).padStart(3, "0")}`;
}

// Giới hạn tổng số đơn toàn tiệm mỗi phút
function duoiGioiHanTong_() {
  const cache = CacheService.getScriptCache();
  const khoa = "tong_" + Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "yyyyMMddHHmm");
  const daDat = Number(cache.get(khoa) || 0);
  if (daDat >= CHONG_SPAM.tongDonMoiPhut) return false;
  cache.put(khoa, String(daDat + 1), 120);
  return true;
}

function choPhepDatTiep_(soDienThoai) {
  const cache = CacheService.getScriptCache();
  const khoa = "spam_" + soDienThoai;
  const daDat = Number(cache.get(khoa) || 0);
  if (daDat >= CHONG_SPAM.soDonToiDa) return false;
  cache.put(khoa, String(daDat + 1), CHONG_SPAM.trongSoPhut * 60);
  return true;
}
