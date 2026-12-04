/* =============================================================
   CÂU CHÀO ĐẦU WEB (khẩu hiệu) – ĐỔI THEO MÙA / NGÀY LỄ
   -------------------------------------------------------------
   Sheet "Cai dat":
     khauHieu        – câu chào đang dùng ("" = dùng câu trong cau-hinh.js của web)
     khauHieuTuDong  – Có / Không (trống = Có): tự đổi câu chào, giao diện và logo từ 15 ngày trước đến hết 2 ngày sau dịp
   Sửa qua Telegram: vùng ⚙️ Cài đặt tiệm → ✨ Câu chào & giao diện lễ (chọn câu, bật/tắt lịch tự động, xem thử ngay hoặc chờ một sự kiện cụ thể).
   Sửa câu mẫu / thêm dịp: sửa danh sách CAU_CHAO_MAU bên dưới.
   ============================================================= */

// tu/den: "MM-DD" (dịp cố định) – hoặc amLich: ngày theo từng năm (Tết, Trung thu), truoc/sau = số ngày hiện câu
const CAU_CHAO_MAU = [
  { ma: "noel", ten: "🎄 Giáng sinh", tu: "12-10", den: "12-27", logo: "anh/logo-noel.jpg", trangTri: ["🎄", "❄️", "🎁", "✨"],
    cau: "Giáng sinh an lành – bánh ấm áp cho đêm Noel thêm ngọt ngào 🎄" },
  { ma: "tet", ten: "🧧 Tết", truoc: 15, sau: 2, logo: "anh/logo-tet.jpg", trangTri: ["🧧", "🌸", "✨", "🏮"],
    amLich: ["2027-02-06", "2028-01-26", "2029-02-13", "2030-02-03", "2031-01-23"],
    cau: "Xuân sang an khang – bánh ngọt sum vầy, Tết thêm đủ đầy 🧧" },
  { ma: "valentine", ten: "💝 Valentine", tu: "01-30", den: "02-16", logo: "anh/logo-valentine.jpg", trangTri: ["💗", "💝", "💌", "🌹"],
    cau: "Valentine ngọt ngào – gửi yêu thương qua từng lớp bánh 💝" },
  { ma: "8-3", ten: "🌷 8/3", tu: "02-21", den: "03-10", trangTri: ["🌷", "🌸", "💐", "✨"],
    cau: "Mừng 8/3 – tặng nàng chiếc bánh xinh như nụ cười 🌷" },
  { ma: "trung-thu", ten: "🥮 Trung thu", truoc: 15, sau: 2, logo: "anh/logo-trung-thu.jpg", trangTri: ["🏮", "🌙", "🥮", "⭐"],
    amLich: ["2027-09-15", "2028-10-03", "2029-09-22", "2030-09-12", "2031-10-01"],
    cau: "Trung thu đoàn viên – bánh thơm, trăng tròn, nhà vui 🥮" },
  { ma: "20-10", ten: "💐 20/10", tu: "10-05", den: "10-22", trangTri: ["💐", "🌷", "💝", "✨"],
    cau: "Mừng 20/10 – bánh đẹp thay lời yêu thương gửi phái đẹp 💐" },
  { ma: "20-11", ten: "📚 20/11", tu: "11-05", den: "11-22", trangTri: ["📚", "🌼", "✏️", "💐"],
    cau: "Tri ân thầy cô 20/11 – món quà ngọt từ trái tim 📚" },
  { ma: "he", ten: "☀️ Mùa hè", tu: "05-15", den: "08-15", khongTuDong: true,
    cau: "Mùa hè mát lạnh – mousse, bánh lạnh cho ngày nắng ☀️" },
];

// Dịp lễ đang diễn ra hôm nay (giờ Việt Nam), không có → null
function dipLeHomNay_(homNay) {
  const ngay = homNay || Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "yyyy-MM-dd");
  return CAU_CHAO_MAU.find((m) => !m.khongTuDong && trongKhoangLe_(m, ngay)) || null;
}

// Kiểm tra một dịp cụ thể, dùng chung cho lịch tự động và chế độ chờ một sự kiện đã chọn.
function trongKhoangLe_(m, ngay) {
  const md = ngay.slice(5);
  const cong = (iso, soNgay) => {
    const d = new Date(iso + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() + soNgay);
    return d.toISOString().slice(0, 10);
  };
  if (m.amLich) return m.amLich.some((le) => ngay >= cong(le, -m.truoc) && ngay <= cong(le, m.sau));
  return m.tu <= m.den ? md >= m.tu && md <= m.den : md >= m.tu || md <= m.den;
}

// Tự đổi theo lễ: chưa có dòng khauHieuTuDong trong Cai dat → coi như BẬT
function tuDongDoiCauChao_(gt) {
  return gt.khauHieuTuDong === undefined || gt.khauHieuTuDong === "" ? true : laCo_(gt.khauHieuTuDong);
}

// Thông tin dịp áp dụng cho giao diện web; có thể xem thử ngay hoặc chờ một dịp đã chọn.
function suKienHienTai_(gt) {
  const cheDo = String(gt.suKienThuCong || "").trim();
  if (cheDo === "mac-dinh") return null;
  if (cheDo) {
    const [kieu, ma] = cheDo.split("|");
    const le = CAU_CHAO_MAU.find((m) => m.ma === ma && !m.khongTuDong);
    if (!le) return null;
    if (kieu === "ngay") return { ma: le.ma, ten: le.ten, logo: le.logo, trangTri: le.trangTri };
    if (kieu === "cho" && tuDongDoiCauChao_(gt)) {
      const homNay = Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "yyyy-MM-dd");
      if (trongKhoangLe_(le, homNay)) return { ma: le.ma, ten: le.ten, logo: le.logo, trangTri: le.trangTri };
    }
    return null;
  }
  if (!tuDongDoiCauChao_(gt)) return null;
  const le = dipLeHomNay_();
  return le ? { ma: le.ma, ten: le.ten, logo: le.logo, trangTri: le.trangTri } : null;
}

// Câu chào web sẽ hiện (gt = các giá trị thô của sheet Cai dat)
function khauHieuHienTai_(gt) {
  const coDinh = String(gt.khauHieu || "").trim();
  const cheDo = String(gt.suKienThuCong || "").trim();
  if (cheDo === "mac-dinh") return coDinh;
  if (cheDo) {
    const [kieu, ma] = cheDo.split("|");
    const le = CAU_CHAO_MAU.find((m) => m.ma === ma && !m.khongTuDong);
    if (le && kieu === "ngay") return le.cau;
    if (le && kieu === "cho" && tuDongDoiCauChao_(gt)) {
      const homNay = Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "yyyy-MM-dd");
      if (trongKhoangLe_(le, homNay)) return le.cau;
    }
    return coDinh;
  }
  if (tuDongDoiCauChao_(gt)) {
    const le = dipLeHomNay_();
    if (le) return le.cau;
  }
  return coDinh;
}
