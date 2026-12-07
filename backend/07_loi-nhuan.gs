/* =============================================================
   LỢI NHUẬN – GIÁ VỐN TỪNG MÓN + BÁO CÁO LÃI LỖ THEO THÁNG
   -------------------------------------------------------------
   Chỉ dành cho chủ tiệm, nằm trong Google Sheet, KHÔNG gửi ra web.

   5 sheet:
     Nguyen lieu     – giá nhập nguyên liệu → tự tính giá 1 g / 1 ml / 1 quả
     Cong thuc       – mỗi bánh (từng cỡ) dùng bao nhiêu nguyên liệu → tự tính tiền
     Gia von         – mỗi bánh/cỡ + món bán kèm 1 dòng: giá bán, giá vốn, lãi, % lãi,
                       giá bán gợi ý. Thêm bánh ở sheet Banh → dòng mới TỰ XUẤT HIỆN ở đây.
     Chi phi co dinh – tiền thuê, điện, nước, lương... theo tháng
     Bao cao thang   – doanh thu, giá vốn, lãi gộp, chi phí cố định, lợi nhuận ròng từng tháng
                       (chỉ tính đơn có trạng thái "Đã giao")

   Mỗi đơn mới được ghi kèm "Giá vốn" và "Lãi gộp" tại thời điểm đặt.
   ============================================================= */

const TRANG_THAI_TINH_DOANH_THU = "Đã giao";

// Chữ cái cột (A, B, ...) của 1 trường trong 1 sheet, theo COT_BANG
function cotChu_(tenSheet, truong) {
  const so = COT_BANG[tenSheet].findIndex(([t]) => t === truong) + 1;
  if (so === 0) throw new Error(`Không có cột ${truong} trong ${tenSheet}`);
  let chu = "";
  for (let n = so; n > 0; n = Math.floor((n - 1) / 26)) chu = String.fromCharCode(65 + ((n - 1) % 26)) + chu;
  return chu;
}

function cotSo_(tenSheet, truong) {
  return COT_BANG[tenSheet].findIndex(([t]) => t === truong) + 1;
}

// Tham chiếu cả cột của sheet khác, vd 'Nguyen lieu'!$A:$A
function caCot(tenSheet, truong) {
  const c = cotChu_(tenSheet, truong);
  return `'${tenSheet}'!$${c}:$${c}`;
}

// Các cột co1..co5 (hoặc gia1..gia5) nối bằng dấu phẩy, dùng trong CHOOSE
function cacCot_(tenSheet, tienTo, tu = 1) {
  return dsSoCo_().filter((i) => i >= tu).map((i) => caCot(tenSheet, tienTo + i)).join(",");
}

/* ---------- Khởi tạo công thức, định dạng (gọi từ khoiTao hoặc menu 💰) ---------- */

function khoiTaoLoiNhuan_() {
  const NL = SHEET.NGUYEN_LIEU, CT = SHEET.CONG_THUC;

  // Nguyen lieu: giá 1 đơn vị dùng = giá mua / quy đổi (công thức mảng ở dòng 2, áp dụng cả cột)
  const nl = laySheet_(NL);
  const [gM, qD] = [cotChu_(NL, "giaMua"), cotChu_(NL, "quyDoi")];
  nl.getRange(`${cotChu_(NL, "giaDonVi")}2`).setFormula(congThuc(
    `=ARRAYFORMULA(IF(${gM}2:${gM}="","",IFERROR(${gM}2:${gM}/${qD}2:${qD},"")))`));
  nl.getRange(`${cotChu_(NL, "giaDonVi")}2:${cotChu_(NL, "giaDonVi")}`).setNumberFormat("#,##0.00");

  // Cong thuc: tự điền đơn vị, tên nguyên liệu, thành tiền theo Mã NL
  const ct = laySheet_(CT);
  const ma = cotChu_(CT, "maNL"), luong = cotChu_(CT, "luongDung");
  const bangNL = `'${NL}'!$A:$${cotChu_(NL, "ngayCapNhat")}`;
  const viTri = (truong) => COT_BANG[NL].findIndex(([t]) => t === truong) + 1;
  ct.getRange(`${cotChu_(CT, "donVi")}2`).setFormula(congThuc(
    `=ARRAYFORMULA(IF(${ma}2:${ma}="","",IFERROR(VLOOKUP(${ma}2:${ma},${bangNL},${viTri("donViDung")},FALSE),"?")))`));
  ct.getRange(`${cotChu_(CT, "thanhTien")}2`).setFormula(congThuc(
    `=ARRAYFORMULA(IF(${ma}2:${ma}="","",IFERROR(${luong}2:${luong}*VLOOKUP(${ma}2:${ma},${bangNL},${viTri("giaDonVi")},FALSE),0)))`));
  ct.getRange(`${cotChu_(CT, "tenNL")}2`).setFormula(congThuc(
    `=ARRAYFORMULA(IF(${ma}2:${ma}="","",IFERROR(VLOOKUP(${ma}2:${ma},${bangNL},${viTri("ten")},FALSE),"Chưa có mã NL này")))`));

  // Gia von: định dạng tiền, %, tô màu món lỗ / lãi thấp hơn mong muốn
  const gv = laySheet_(SHEET.GIA_VON);
  const GV = SHEET.GIA_VON;
  ["giaBan", "nlCongThuc", "nlNhapTay", "baoBi", "nhanCong", "khac", "giaVon", "laiMoiCai", "giaGoiY"]
    .forEach((t) => gv.getRange(`${cotChu_(GV, t)}2:${cotChu_(GV, t)}`).setNumberFormat("#,##0"));
  ["phanTramLai", "laiMongMuon"].forEach((t) => gv.getRange(`${cotChu_(GV, t)}2:${cotChu_(GV, t)}`).setNumberFormat("0%"));
  const [cLai, cPt, cMm] = [cotChu_(GV, "laiMoiCai"), cotChu_(GV, "phanTramLai"), cotChu_(GV, "laiMongMuon")];
  gv.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenNumberLessThan(0).setBackground("#f9d6d5")
      .setRanges([gv.getRange(`${cLai}2:${cLai}`)]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied(congThuc(`=AND(${cPt}2<>"",${cPt}2<${cMm}2)`)).setBackground("#fff3c4")
      .setRanges([gv.getRange(`${cPt}2:${cPt}`)]).build(),
  ]);

  // Chi phi co dinh: cột tháng giữ dạng chữ "2026-01"
  const cp = laySheet_(SHEET.CHI_PHI_CO_DINH);
  const cT = cotChu_(SHEET.CHI_PHI_CO_DINH, "thang");
  cp.getRange(`${cT}2:${cT}`).setNumberFormat("@");
  cp.getRange(`${cotChu_(SHEET.CHI_PHI_CO_DINH, "soTien")}2:${cotChu_(SHEET.CHI_PHI_CO_DINH, "soTien")}`).setNumberFormat("#,##0");

  taoBaoCaoNam_(new Date().getFullYear());
}

// Báo cáo 12 tháng của 1 năm + dòng tổng (chỉ tạo nếu năm đó chưa có)
function taoBaoCaoNam_(nam) {
  const bc = laySheet_(SHEET.BAO_CAO);
  const daCo = bc.getDataRange().getValues().some((d) => String(d[0]).startsWith(String(nam)));
  if (daCo) return;

  const DH = SHEET.DON_HANG, CP = SHEET.CHI_PHI_CO_DINH;
  const [thang, tt, tien, von] = [caCot(DH, "thang"), caCot(DH, "trangThai"), caCot(DH, "tamTinh"), caCot(DH, "giaVon")];
  const dongDau = bc.getLastRow() + 1;
  const dong = [];
  for (let m = 1; m <= 12; m++) {
    const r = dongDau + m - 1;
    const dk = `${thang},$A${r},${tt},"${TRANG_THAI_TINH_DOANH_THU}"`;
    dong.push([
      `${nam}-${String(m).padStart(2, "0")}`,
      `=COUNTIFS(${dk})`,
      `=SUMIFS(${tien},${dk})`,
      `=SUMIFS(${von},${dk})`,
      `=C${r}-D${r}`,
      `=SUMIFS(${caCot(CP, "soTien")},${caCot(CP, "thang")},$A${r})`,
      `=E${r}-F${r}`,
      `=IF(C${r}=0,"",G${r}/C${r})`,
    ]);
  }
  const [a, b] = [dongDau, dongDau + 11];
  dong.push([`Cả năm ${nam}`, `=SUM(B${a}:B${b})`, `=SUM(C${a}:C${b})`, `=SUM(D${a}:D${b})`,
    `=SUM(E${a}:E${b})`, `=SUM(F${a}:F${b})`, `=SUM(G${a}:G${b})`, `=IF(C${b + 1}=0,"",G${b + 1}/C${b + 1})`]);

  bc.getRange(dongDau, 1, 13, 1).setNumberFormat("@");
  ghiBang_(bc, dongDau, dong);
  bc.getRange(dongDau, 3, 13, 5).setNumberFormat("#,##0");
  bc.getRange(dongDau, 8, 13, 1).setNumberFormat("0%");
  bc.getRange(b + 1, 1, 1, 8).setFontWeight("bold").setBackground("#fbeee6");
}

/* ---------- Đồng bộ sheet "Gia von" với menu ---------- */
// Mỗi bánh × cỡ và mỗi món bán kèm có đúng 1 dòng. Chỉ THÊM dòng còn thiếu,
// không xóa/ghi đè số chủ tiệm đã nhập. Món đã xóa khỏi menu → cột "Còn bán" = Không.

function dongBoGiaVon_() {
  const gv = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET.GIA_VON);
  if (!gv) return; // chưa khởi tạo

  const GV = SHEET.GIA_VON;
  const daCo = new Set(docBang_(GV).map((d) => `${d.ma}|${d.soCo}`));
  const canThem = [];
  docBang_(SHEET.BANH).filter((b) => b.id).forEach((b) => {
    dsSoCo_().forEach((i) => {
      if (b["co" + i] && !daCo.has(`${b.id}|${i}`)) canThem.push({ ma: b.id, loai: "Bánh", soCo: i });
    });
  });
  // Phụ kiện: cỡ 1 dùng số cỡ 0 (giữ như bản cũ), cỡ 2..5 dùng số cỡ 2..5
  // Phân loại của bánh (vd hộp mica): 1 dòng riêng, giá bán = tiền cộng thêm, bạn nhập phần vốn thêm
  const dsPL = dsPhanLoaiGiaVon_();
  Object.values(dsPL).forEach((pl) => {
    if (!daCo.has(`${pl.ma}|${pl.soCo}`)) canThem.push(pl);
  });
  capNhatDongPhanLoai_(gv, dsPL);
  docBang_(SHEET.BAN_KEM).filter((k) => k.id).forEach((k) => {
    if (!daCo.has(`${k.id}|0`)) canThem.push({ ma: k.id, loai: "Bán kèm", soCo: 0 });
    dsSoCo_().slice(1).forEach((i) => {
      if (k["co" + i] && !daCo.has(`${k.id}|${i}`)) canThem.push({ ma: k.id, loai: "Bán kèm", soCo: i });
    });
  });
  if (canThem.length === 0) return;

  const dongDau = gv.getLastRow() + 1;
  ghiBang_(gv, dongDau, canThem.map((mon, i) => dongGiaVon_(mon, dongDau + i)));
}

// Mọi phân loại đang có trong sheet Banh → { "ma|C1-P2": { ma, loai, soCo, tenCo, giaBan } }
// Số cỡ ghi dạng chữ "C1-P2" (cỡ 1, phân loại thứ 2) để Sheet không tự đổi thành ngày.
function dsPhanLoaiGiaVon_() {
  const ds = {};
  docBang_(SHEET.BANH).filter((b) => b.id).forEach((b) => {
    dsSoCo_().forEach((i) => {
      if (!b["co" + i]) return;
      docPhanLoai_(b["pl" + i]).forEach((pl, j) => {
        const soCo = `C${i}-P${j + 1}`;
        ds[`${b.id}|${soCo}`] = { ma: b.id, loai: "Phân loại", soCo, tenCo: `${b["co" + i]} · ${pl.ten}`, giaBan: pl.them };
      });
    });
  });
  return ds;
}

// Dòng phân loại đã có trong Gia von: cập nhật lại tên + giá cộng thêm theo sheet Banh
function capNhatDongPhanLoai_(gv, dsPL) {
  const GV = SHEET.GIA_VON;
  if (gv.getLastRow() < 2) return;
  const [cMa, cLoai, cSo, cTen, cGia] = ["ma", "loai", "soCo", "tenCo", "giaBan"].map((t) => cotSo_(GV, t));
  const giaTri = gv.getRange(2, 1, gv.getLastRow() - 1, COT_BANG[GV].length).getValues();
  giaTri.forEach((d, i) => {
    if (d[cLoai - 1] !== "Phân loại") return;
    const pl = dsPL[`${d[cMa - 1]}|${d[cSo - 1]}`];
    const ten = pl ? pl.tenCo : "(đã xóa)", gia = pl ? pl.giaBan : "";
    if (d[cTen - 1] !== ten) gv.getRange(i + 2, cTen).setValue(ten);
    if (d[cGia - 1] !== gia) gv.getRange(i + 2, cGia).setValue(gia);
  });
}

// Giá trị + công thức của 1 dòng sheet "Gia von"
function dongGiaVon_(mon, r) {
  const GV = SHEET.GIA_VON, B = SHEET.BANH, K = SHEET.BAN_KEM;
  const c = (t) => `${cotChu_(GV, t)}${r}`;
  const laPL = mon.loai === "Phân loại";
  const laBanh = mon.loai === "Bánh" || laPL;
  const tim = laBanh ? `MATCH($A${r},${caCot(B, "id")},0)` : `MATCH($A${r},${caCot(K, "id")},0)`;
  const congThuc = {
    ma: mon.ma,
    ten: laBanh ? `=IFERROR(INDEX(${caCot(B, "ten")},${tim}),"(đã xóa)")` : `=IFERROR(INDEX(${caCot(K, "ten")},${tim}),"(đã xóa)")`,
    loai: mon.loai,
    soCo: mon.soCo,
    tenCo: laPL ? mon.tenCo : laBanh
      ? `=IFERROR(INDEX(CHOOSE($D${r},${cacCot_(B, "co")}),${tim}),"")`
      : `=IFERROR(INDEX(CHOOSE(MAX(1,$D${r}),${cacCot_(K, "co")}),${tim}),"")`,
    giaBan: laPL ? mon.giaBan : laBanh
      ? `=IFERROR(INDEX(CHOOSE($D${r},${cacCot_(B, "gia")}),${tim}),"")`
      : `=IFERROR(INDEX(CHOOSE(MAX(1,$D${r}),${caCot(K, "gia")},${cacCot_(K, "gia", 2)}),${tim}),"")`,
    nlCongThuc: laPL ? "" : `=SUMIFS(${caCot(SHEET.CONG_THUC, "thanhTien")},${caCot(SHEET.CONG_THUC, "maBanh")},$A${r},${caCot(SHEET.CONG_THUC, "soCo")},$D${r})`,
    nlNhapTay: "",
    baoBi: "",
    nhanCong: "",
    khac: "",
    // Có công thức nguyên liệu thì dùng công thức, không thì dùng số nhập tay
    giaVon: `=IF(${c("nlCongThuc")}>0,${c("nlCongThuc")},N(${c("nlNhapTay")}))+N(${c("baoBi")})+N(${c("nhanCong")})+N(${c("khac")})`,
    laiMoiCai: `=IF(${c("giaBan")}="","",${c("giaBan")}-${c("giaVon")})`,
    phanTramLai: `=IF(N(${c("giaBan")})=0,"",${c("laiMoiCai")}/${c("giaBan")})`,
    laiMongMuon: LAI_MONG_MUON_MAC_DINH,
    // Giá để đạt % lãi mong muốn, làm tròn lên nghìn
    giaGoiY: `=IF(N(${c("giaVon")})=0,"",CEILING(${c("giaVon")}/(1-${c("laiMongMuon")}),1000))`,
    conBan: `=IF(ISNA(${tim}),"Không","Có")`,
  };
  return COT_BANG[GV].map(([t]) => congThuc[t]);
}

/* ---------- Giá vốn của 1 đơn (gọi khi tạo đơn) ---------- */
// Trả về { giaVon, thieu: [tên món chưa nhập giá vốn] }. Lỗi/chưa có sheet → giaVon = "".
function tinhGiaVonDon_(gioHang, menu) {
  try {
    const bang = {};
    docBang_(SHEET.GIA_VON).forEach((d) => (bang[`${d.ma}|${d.soCo}`] = Number(d.giaVon) || 0));
    let giaVon = 0;
    const thieu = [];
    gioHang.forEach((mon) => {
      const viTri = Number(mon.viTriCo) || 0;
      const khoa = mon.loai === "banh" ? `${mon.id}|${viTri + 1}` : `${mon.id}|${viTri === 0 ? 0 : viTri + 1}`;
      const von = bang[khoa] || 0;
      if (!von) {
        const ten = mon.loai === "banh"
          ? (menu.banh.find((b) => b.id === mon.id) || {}).ten
          : (menu.banKem.find((k) => k.id === mon.id) || {}).ten;
        thieu.push(ten || mon.id);
      }
      // Phân loại (vd hộp mica): cộng phần vốn thêm nếu bạn đã nhập (không có = 0, không báo thiếu)
      const viTriPL = mon.viTriPL;
      const vonPL = mon.loai === "banh" && viTriPL !== null && viTriPL !== undefined && viTriPL !== ""
        ? bang[`${mon.id}|C${viTri + 1}-P${Number(viTriPL) + 1}`] || 0 : 0;
      giaVon += (von + vonPL) * Math.floor(Number(mon.soLuong));
    });
    return { giaVon, thieu };
  } catch (err) {
    console.error("Tính giá vốn lỗi", err);
    return { giaVon: "", thieu: [] };
  }
}

/* ---------- Menu 💰 và dữ liệu mẫu ---------- */

function capNhatLoiNhuan() {
  chiTrongSheet_();
  const file = SpreadsheetApp.getActiveSpreadsheet();
  [SHEET.NGUYEN_LIEU, SHEET.CONG_THUC, SHEET.GIA_VON, SHEET.CHI_PHI_CO_DINH, SHEET.BAO_CAO].forEach((ten) => {
    if (!file.getSheetByName(ten)) {
      const sheet = file.insertSheet(ten);
      const tieuDe = COT_BANG[ten].map(([, t]) => t);
      sheet.appendRow(tieuDe);
      sheet.getRange(1, 1, 1, tieuDe.length).setFontWeight("bold").setBackground("#e6f4ea");
      sheet.setFrozenRows(1);
    }
  });
  khoiTaoLoiNhuan_();
  dongBoGiaVon_();
  thongBaoChoChu_("Đã cập nhật bảng giá vốn và báo cáo tháng. Nhập giá nguyên liệu, công thức hoặc giá vốn nhập tay để thấy lãi từng món.");
}

// Ghi từ dòng 2 (không dùng appendRow vì cột công thức mảng làm sheet "có vẻ" đã đầy)
function napNguyenLieuMau_() {
  const nl = laySheet_(SHEET.NGUYEN_LIEU);
  if (nl.getRange("A2").getValue() !== "") return; // đã có dữ liệu thì không nạp
  const homNay = Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "dd/MM/yyyy");
  [
    ["BOT-MI", "Bột mì đa dụng", "Bao 1 kg", 25000, 1000, "g", "", homNay],
    ["TRUNG", "Trứng gà", "Vỉ 10 quả", 35000, 10, "quả", "", homNay],
    ["KEM-TUOI", "Kem tươi whipping", "Hộp 1 lít", 120000, 1000, "ml", "", homNay],
    ["DAU-TAY", "Dâu tây Đà Lạt", "Hộp 500 g", 90000, 500, "g", "", homNay],
    ["DUONG", "Đường cát trắng", "Gói 1 kg", 22000, 1000, "g", "", homNay],
  ].map((d) => d.slice(0, 6)).forEach((d, i) => nl.getRange(2 + i, 1, 1, 6).setValues([d]));
  nl.getRange(2, cotSo_(SHEET.NGUYEN_LIEU, "ngayCapNhat"), 5, 1).setValue(homNay);

  const ct = laySheet_(SHEET.CONG_THUC);
  if (ct.getRange("A2").getValue() !== "") return;
  // Công thức mẫu: Bánh kem Dâu tây cỡ 1 (16 cm)
  [
    ["kem-dau-tay", 1, "BOT-MI", 120],
    ["kem-dau-tay", 1, "TRUNG", 4],
    ["kem-dau-tay", 1, "KEM-TUOI", 300],
    ["kem-dau-tay", 1, "DAU-TAY", 200],
    ["kem-dau-tay", 1, "DUONG", 80],
  ].forEach((d, i) => ct.getRange(2 + i, 1, 1, 4).setValues([d]));
}
