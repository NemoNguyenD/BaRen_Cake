/* =============================================================
   SỬA LỖI CÔNG THỨC & SẮP XẾP BẢNG CHO DỄ NHÌN
   -------------------------------------------------------------
   Menu "🎂 Tiệm bánh → 🛠 Sửa lỗi công thức & sắp xếp bảng". Chạy lại bao nhiêu lần cũng được.
     - Gia von      : ghi lại toàn bộ công thức (hết #ERROR!), sắp xếp Bánh trước rồi Bán kèm,
                      theo đúng thứ tự trong sheet Banh / Ban kem, cỡ 1 → 5.
                      GIỮ NGUYÊN số chủ tiệm đã nhập (nguyên liệu nhập tay, bao bì, nhân công, khác, % lãi mong muốn).
     - Bao cao thang: tạo lại công thức các năm đang có.
     - Mọi sheet    : tiêu đề in đậm, tự xuống dòng, cố định dòng tiêu đề, độ rộng cột hợp lý,
                      định dạng tiền "1.000", tô sọc dòng cho dễ dò.
   ============================================================= */

// Cột chủ tiệm tự nhập trong sheet Gia von (giữ lại khi sắp xếp)
const COT_NHAP_GIA_VON = ["nlNhapTay", "baoBi", "nhanCong", "khac", "laiMongMuon"];

// Độ rộng cột (pixel) theo trường; trường không có ở đây dùng 110
const DO_RONG_COT = {
  id: 140, ma: 140, maBanh: 140, maNL: 110, maDon: 130,
  ten: 200, tenNL: 180, moTa: 260, yNghia: 280, thanhPhan: 240, anh: 200,
  hoTen: 150, soDienThoai: 120, diaChiGiao: 220, monHang: 300, chuTrenBanh: 160, ghiChu: 200, ghiChuTiem: 200,
  thoiGianDat: 140, giaiThich: 360, giaTri: 140, khoan: 200,
  co1: 150, co2: 110, co3: 110, co4: 110, co5: 110,
  pl1: 220, pl2: 180, pl3: 180, pl4: 180, pl5: 180,
  soCo: 70, loai: 110, hien: 90, bieuTuong: 80, nhan: 90, thuTu: 70,
};
// Cột chữ dài: cắt gọn trong ô (không làm dòng cao lên)
const COT_CHU_DAI = ["moTa", "yNghia", "thanhPhan", "anh", "monHang", "ghiChu", "ghiChuTiem", "diaChiGiao", "giaiThich"];
// Cột tiền
const COT_TIEN = ["gia", "gia1", "gia2", "gia3", "gia4", "gia5", "giaMua", "soTien",
  "tamTinh", "tienBanh", "tienKem", "phiGiao", "tienCoc", "giaVon", "laiGop"];

const MAU = { tieuDe: "#fbeee6", nhapTay: "#fff3c4", tuTinh: "#e8eaed", tong: "#fbeee6" };

function suaVaSapXep() {
  chiTrongSheet_();
  if (!hoiChu_("Sửa lỗi công thức và sắp xếp lại các bảng? (Số bạn đã nhập được giữ nguyên)")) return;
  boSungCotThieu_();
  dauCongThuc_(true); // kiểm tra lại Sheet dùng dấu "," hay ";" trong công thức
  const soDong = sapXepGiaVon_();
  const soNam = taoLaiBaoCao_();
  dinhDangTatCa_();
  xoaCacheMenu_();
  thongBaoChoChu_(`Xong! Gia von: ${soDong} dòng đã sắp xếp + sửa công thức. Bao cao thang: ${soNam} năm. Đã định dạng lại các bảng.`);
}

/* ---------- Gia von: ghi lại + sắp xếp ---------- */
function sapXepGiaVon_() {
  const GV = SHEET.GIA_VON;
  const gv = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(GV);
  if (!gv) return 0;

  // Thứ tự xuất hiện trong menu
  const thuTu = {};
  docBang_(SHEET.BANH).filter((b) => b.id).forEach((b, i) => (thuTu["Bánh|" + b.id] = i));
  docBang_(SHEET.BAN_KEM).filter((k) => k.id).forEach((k, i) => (thuTu["Bán kèm|" + k.id] = i));

  // Đọc dòng cũ, bỏ trùng, giữ số đã nhập
  const daGap = new Set();
  const dsMon = [];
  docBang_(GV).filter((d) => d.ma).forEach((d) => {
    const loai = ["Bán kèm", "Phân loại"].includes(d.loai) ? d.loai : "Bánh";
    const soCo = loai === "Phân loại" ? String(d.soCo) : Number(d.soCo) || 0;
    const khoa = `${d.ma}|${soCo}`;
    if (daGap.has(khoa)) return;
    daGap.add(khoa);
    const nhap = {};
    COT_NHAP_GIA_VON.forEach((t) => (nhap[t] = typeof d[t] === "string" && d[t].startsWith("#") ? "" : d[t]));
    dsMon.push({ ma: d.ma, loai, soCo, nhap });
  });
  // Dòng phân loại: lấy tên + giá cộng thêm mới nhất từ sheet Banh
  const dsPL = dsPhanLoaiGiaVon_();
  dsMon.filter((m) => m.loai === "Phân loại").forEach((m) => {
    const pl = dsPL[`${m.ma}|${m.soCo}`];
    m.tenCo = pl ? pl.tenCo : "(đã xóa)";
    m.giaBan = pl ? pl.giaBan : "";
  });

  const viTri = (m) => {
    const v = thuTu[`${m.loai === "Bán kèm" ? "Bán kèm" : "Bánh"}|${m.ma}`];
    return v === undefined ? 1e6 : v; // món đã xóa khỏi menu xuống cuối
  };
  // Thứ tự trong 1 bánh: cỡ 1, phân loại của cỡ 1, cỡ 2, phân loại của cỡ 2...
  const thuTuCo = (m) => {
    const pl = String(m.soCo).match(/^C(\d+)-P(\d+)$/);
    return pl ? Number(pl[1]) + Number(pl[2]) / 100 : m.soCo || 1;
  };
  const nhom = (m) => (m.loai === "Bán kèm" ? 1 : 0); // bánh + phân loại trước, bán kèm sau
  dsMon.sort((a, b) =>
    nhom(a) - nhom(b) ||
    viTri(a) - viTri(b) || String(a.ma).localeCompare(String(b.ma)) ||
    thuTuCo(a) - thuTuCo(b));

  // Xóa nội dung cũ rồi ghi lại (công thức đúng cú pháp)
  const soCot = COT_BANG[GV].length;
  if (gv.getLastRow() > 1) gv.getRange(2, 1, gv.getLastRow() - 1, soCot).clearContent();
  const dsDong = dsMon.map((m, i) => {
    const dong = dongGiaVon_(m, 2 + i);
    COT_BANG[GV].forEach(([t], j) => {
      if (COT_NHAP_GIA_VON.includes(t) && m.nhap[t] !== undefined && m.nhap[t] !== "") dong[j] = m.nhap[t];
    });
    return dong;
  });
  ghiBang_(gv, 2, dsDong);
  dongBoGiaVon_(); // thêm món/cỡ mới còn thiếu (vd cỡ 4, 5)
  khoiTaoLoiNhuan_(); // định dạng số, tô màu lãi thấp
  return gv.getLastRow() - 1;
}

/* ---------- Bao cao thang: tạo lại các năm ---------- */
function taoLaiBaoCao_() {
  const bc = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET.BAO_CAO);
  if (!bc) return 0;
  const dsNam = new Set([new Date().getFullYear()]);
  if (bc.getLastRow() > 1) {
    bc.getRange(2, 1, bc.getLastRow() - 1, 1).getDisplayValues()
      .forEach(([a]) => { const m = String(a).match(/(\d{4})/); if (m) dsNam.add(Number(m[1])); });
    bc.getRange(2, 1, bc.getLastRow() - 1, COT_BANG[SHEET.BAO_CAO].length).clear();
  }
  [...dsNam].sort().forEach((nam) => taoBaoCaoNam_(nam));
  return dsNam.size;
}

/* ---------- Định dạng mọi sheet ---------- */
function dinhDangTatCa_() {
  const file = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(COT_BANG).forEach((ten) => {
    const sheet = file.getSheetByName(ten);
    if (!sheet || sheet.getLastColumn() === 0) return;
    const cot = COT_BANG[ten];
    const soCot = Math.max(cot.length, sheet.getLastColumn());
    const soDongToiDa = sheet.getMaxRows();

    // Tiêu đề
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, soCot).setFontWeight("bold").setBackground(MAU.tieuDe)
      .setWrap(true).setVerticalAlignment("middle").setHorizontalAlignment("center");
    sheet.setRowHeight(1, 42);

    // Độ rộng, chữ dài cắt gọn, định dạng tiền
    cot.forEach(([t], j) => {
      sheet.setColumnWidth(j + 1, DO_RONG_COT[t] || 110);
      if (soDongToiDa < 2) return;
      const vung = sheet.getRange(2, j + 1, soDongToiDa - 1, 1);
      if (COT_CHU_DAI.includes(t)) vung.setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP);
      if (COT_TIEN.includes(t) && ten !== SHEET.BAO_CAO) vung.setNumberFormat("#,##0");
    });

    // Tô sọc dòng (bỏ sọc cũ trước). Đơn hàng đã tô màu theo trạng thái nên không tô sọc.
    sheet.getBandings().forEach((b) => b.remove());
    if (ten !== SHEET.DON_HANG) {
      sheet.getRange(1, 1, soDongToiDa, cot.length)
        .applyRowBanding(SpreadsheetApp.BandingTheme.LIGHT_GREY, true, false)
        .setHeaderRowColor(MAU.tieuDe);
    }
  });

  // Riêng từng sheet
  const banh = file.getSheetByName(SHEET.BANH);
  if (banh) banh.setFrozenColumns(2);
  const kem = file.getSheetByName(SHEET.BAN_KEM);
  if (kem) kem.setFrozenColumns(2);
  const don = file.getSheetByName(SHEET.DON_HANG);
  if (don) don.setFrozenColumns(3);

  const gv = file.getSheetByName(SHEET.GIA_VON);
  if (gv) {
    gv.setFrozenColumns(2);
    // Màu tiêu đề: vàng = bạn tự nhập, xám = tự tính (đừng gõ đè)
    COT_BANG[SHEET.GIA_VON].forEach(([t], j) => {
      const o = gv.getRange(1, j + 1);
      if (COT_NHAP_GIA_VON.includes(t)) o.setBackground(MAU.nhapTay).setNote("✍️ Bạn tự nhập");
      else if (!["ma", "loai", "soCo"].includes(t)) o.setBackground(MAU.tuTinh).setNote("Tự tính – không gõ đè");
    });
  }

  const bc = file.getSheetByName(SHEET.BAO_CAO);
  if (bc) {
    bc.setFrozenColumns(1);
    COT_BANG[SHEET.BAO_CAO].forEach((_, j) => bc.setColumnWidth(j + 1, j === 0 ? 120 : 140));
  }
}
