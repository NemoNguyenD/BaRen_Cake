/* =============================================================
   TIỆN ÍCH – HÀM DÙNG CHUNG
   ============================================================= */

function laySheet_(ten) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ten);
  if (!sheet) throw new Error(`Chưa có sheet "${ten}". Hãy chạy 🎂 Tiệm bánh → Khởi tạo bảng tính.`);
  return sheet;
}

// Đọc 1 sheet thành danh sách đối tượng { trường: giá trị }, dựa theo tiêu đề cột ở COT_BANG
function docBang_(ten) {
  const giaTri = laySheet_(ten).getDataRange().getValues();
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
function docDong_(ten, soDong) {
  const sheet = laySheet_(ten);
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

/* ---------- Công thức theo ngôn ngữ của Sheet ----------
   Code viết công thức dùng dấu "," ngăn cách (kiểu Mỹ). Sheet đặt Việt Nam / châu Âu dùng dấu ";"
   → ghi nguyên sẽ báo "Lỗi phân tích cú pháp" (#ERROR!).
   Cách làm: thử 1 công thức nhỏ trong sheet tạm để biết Sheet hiểu dấu nào, nhớ lại trong
   Thuộc tính tập lệnh, rồi đổi "," → ";" (trừ dấu phẩy nằm trong "chữ") trước khi ghi. */
const KHOA_DAU_CONG_THUC = "DAU_CONG_THUC";

function dauCongThuc_(kiemTraLai) {
  const kho = PropertiesService.getScriptProperties();
  const daNho = kho.getProperty(KHOA_DAU_CONG_THUC);
  if (daNho && !kiemTraLai) return daNho;

  const file = SpreadsheetApp.getActiveSpreadsheet();
  const dangMo = file.getActiveSheet();
  const tam = file.insertSheet("_thu_cong_thuc_" + Date.now());
  let dau = ",";
  try {
    tam.getRange("A1").setFormula("=SUM(1,2)");
    tam.getRange("A2").setFormula("=SUM(1;2)");
    SpreadsheetApp.flush();
    const [[a1], [a2]] = tam.getRange("A1:A2").getDisplayValues();
    if (a1 !== "3" && a2 === "3") dau = ";";
  } finally {
    file.deleteSheet(tam);
    if (dangMo) file.setActiveSheet(dangMo);
  }
  kho.setProperty(KHOA_DAU_CONG_THUC, dau);
  return dau;
}

// Đổi công thức viết dấu "," sang dấu mà Sheet hiểu (bỏ qua phần nằm trong ngoặc kép)
function congThuc(ct) {
  if (typeof ct !== "string" || !ct.startsWith("=") || dauCongThuc_() === ",") return ct;
  let kq = "", trongChu = false;
  for (const kyTu of ct) {
    if (kyTu === '"') trongChu = !trongChu;
    kq += !trongChu && kyTu === "," ? ";" : kyTu;
  }
  return kq;
}

// Ghi nhiều dòng có lẫn công thức (chuỗi bắt đầu "=") vào sheet, bắt đầu từ cột A.
// Công thức ghi bằng setFormula/setFormulas, đã đổi dấu theo ngôn ngữ Sheet (xem congThuc).
function ghiBang_(sheet, dongDau, dsDong) {
  if (!dsDong.length) return;
  const laCT = (v) => typeof v === "string" && v.startsWith("=");
  const soDong = dsDong.length, soCot = dsDong[0].length;
  sheet.getRange(dongDau, 1, soDong, soCot).setValues(dsDong.map((d) => d.map((v) => (laCT(v) ? "" : v))));
  for (let j = 0; j < soCot; j++) {
    const cot = dsDong.map((d) => d[j]);
    if (!cot.some(laCT)) continue;
    if (cot.every(laCT)) sheet.getRange(dongDau, j + 1, soDong, 1).setFormulas(cot.map((v) => [congThuc(v)]));
    else cot.forEach((v, i) => { if (laCT(v)) sheet.getRange(dongDau + i, j + 1).setFormula(congThuc(v)); });
  }
}

// Chặn chèn công thức: chữ khách nhập bắt đầu bằng = + - @ sẽ bị Sheet hiểu là công thức
// → thêm dấu ' phía trước để Sheet giữ nguyên là chữ
function chongCongThuc_(gt) {
  return typeof gt === "string" && /^[=+\-@]/.test(gt) ? "'" + gt : gt;
}

function quyTacTrangThai_() {
  return SpreadsheetApp.newDataValidation().requireValueInList(TRANG_THAI_DON, true).build();
}

// Vị trí cột (bắt đầu từ 1) của 1 trường trong sheet "Don hang"
function viTriCot_(truong) {
  return COT_DON_HANG.findIndex(([t]) => t === truong) + 1;
}

function laCo_(giaTri) {
  return giaTri === true || ["có", "co", "yes", "x", "true", "1"].includes(String(giaTri).trim().toLowerCase());
}

function loi(thongDiep) {
  return { ok: false, loi: thongDiep };
}

function lamTronNghin_(so) {
  return Math.round(so / 1000) * 1000;
}

// Sheet có thể tự đổi chữ "2026-12-02" / "10:00" thành kiểu ngày giờ → đưa về chữ
function dinhDangNgay_(gt) {
  return gt instanceof Date ? Utilities.formatDate(gt, "Asia/Ho_Chi_Minh", "yyyy-MM-dd") : String(gt || "");
}
function dinhDangGio_(gt) {
  return gt instanceof Date ? Utilities.formatDate(gt, "Asia/Ho_Chi_Minh", "HH:mm") : String(gt || "");
}

function thongBaoChoChu_(noiDung) {
  try { SpreadsheetApp.getUi().alert(noiDung); } catch (e) { console.log(noiDung); }
}
function hoiChu_(cauHoi) {
  const ui = SpreadsheetApp.getUi();
  return ui.alert(cauHoi, ui.ButtonSet.YES_NO) === ui.Button.YES;
}

// Hàm của menu "🎂 Tiệm bánh" chỉ chạy khi bấm trong Google Sheet.
// Chặn gọi từ bên ngoài (vd trang web Apps Script / google.script.run) – không có giao diện Sheet thì dừng ngay.
function chiTrongSheet_() {
  try { SpreadsheetApp.getUi(); } catch (e) { throw new Error("Chỉ chạy được từ menu trong Google Sheet."); }
}

// Nhật ký thao tác (sheet "Nhat ky"): ai sửa gì, lúc nào, giá trị cũ → mới. Lỗi ghi nhật ký không làm hỏng việc chính.
function ghiNhatKy_(nguoi, viec, doiTuong, cu, moi) {
  try {
    const file = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = file.getSheetByName(SHEET.NHAT_KY);
    if (!sheet) {
      sheet = file.insertSheet(SHEET.NHAT_KY);
      sheet.appendRow(["Thời gian", "Người", "Việc", "Đối tượng", "Cũ", "Mới"]);
      sheet.getRange(1, 1, 1, 6).setFontWeight("bold").setBackground("#fbeee6");
      sheet.setFrozenRows(1);
    }
    const chu = (x) => chongCongThuc_(x === undefined || x === null ? "" : String(x).slice(0, 300));
    sheet.appendRow([Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "dd/MM/yyyy HH:mm:ss"), nguoi, viec, doiTuong, cu, moi].map(chu));
  } catch (err) {
    console.error("Ghi nhật ký lỗi", err);
  }
}
