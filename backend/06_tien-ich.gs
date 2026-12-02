/* =============================================================
   TIỆN ÍCH – HÀM DÙNG CHUNG
   ============================================================= */

function laySheet(ten) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ten);
  if (!sheet) throw new Error(`Chưa có sheet "${ten}". Hãy chạy 🎂 Tiệm bánh → Khởi tạo bảng tính.`);
  return sheet;
}

// Đọc 1 sheet thành danh sách đối tượng { trường: giá trị }, dựa theo tiêu đề cột ở COT_BANG
function docBang(ten) {
  const giaTri = laySheet(ten).getDataRange().getValues();
  if (giaTri.length < 2) return [];
  const tieuDeSangTruong = {};
  COT_BANG[ten].forEach(([truong, tieuDe]) => (tieuDeSangTruong[tieuDe] = truong));
  const truongCuaCot = giaTri[0].map((tieuDe) => tieuDeSangTruong[String(tieuDe).trim()]);
  return giaTri.slice(1).map((dong) => {
    const dt = {};
    truongCuaCot.forEach((truong, i) => {
      if (truong) dt[truong] = typeof dong[i] === "string" ? dong[i].trim() : dong[i];
    });
    return dt;
  });
}

// Đọc 1 dòng (số dòng tính từ 1) của sheet thành đối tượng, theo tiêu đề cột
function docDong(ten, soDong) {
  const sheet = laySheet(ten);
  const soCot = sheet.getLastColumn();
  const tieuDe = sheet.getRange(1, 1, 1, soCot).getValues()[0];
  const giaTri = sheet.getRange(soDong, 1, 1, soCot).getValues()[0];
  const tieuDeSangTruong = {};
  COT_BANG[ten].forEach(([truong, td]) => (tieuDeSangTruong[td] = truong));
  const dt = {};
  tieuDe.forEach((td, i) => {
    const truong = tieuDeSangTruong[String(td).trim()];
    if (truong) dt[truong] = giaTri[i];
  });
  return dt;
}

// Chặn chèn công thức: chữ khách nhập bắt đầu bằng = + - @ sẽ bị Sheet hiểu là công thức
// → thêm dấu ' phía trước để Sheet giữ nguyên là chữ
function chongCongThuc(gt) {
  return typeof gt === "string" && /^[=+\-@]/.test(gt) ? "'" + gt : gt;
}

function quyTacTrangThai() {
  return SpreadsheetApp.newDataValidation().requireValueInList(TRANG_THAI_DON, true).build();
}

// Vị trí cột (bắt đầu từ 1) của 1 trường trong sheet "Don hang"
function viTriCot(truong) {
  return COT_DON_HANG.findIndex(([t]) => t === truong) + 1;
}

function laCo(giaTri) {
  return giaTri === true || ["có", "co", "yes", "x", "true", "1"].includes(String(giaTri).trim().toLowerCase());
}

function loi(thongDiep) {
  return { ok: false, loi: thongDiep };
}

function lamTronNghin(so) {
  return Math.round(so / 1000) * 1000;
}

// Sheet có thể tự đổi chữ "2026-12-02" / "10:00" thành kiểu ngày giờ → đưa về chữ
function dinhDangNgay(gt) {
  return gt instanceof Date ? Utilities.formatDate(gt, "Asia/Ho_Chi_Minh", "yyyy-MM-dd") : String(gt || "");
}
function dinhDangGio(gt) {
  return gt instanceof Date ? Utilities.formatDate(gt, "Asia/Ho_Chi_Minh", "HH:mm") : String(gt || "");
}

function thongBaoChoChu(noiDung) {
  try { SpreadsheetApp.getUi().alert(noiDung); } catch (e) { console.log(noiDung); }
}
function hoiChu(cauHoi) {
  const ui = SpreadsheetApp.getUi();
  return ui.alert(cauHoi, ui.ButtonSet.YES_NO) === ui.Button.YES;
}
