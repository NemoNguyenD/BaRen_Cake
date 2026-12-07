/* =============================================================
   QUẢN LÝ TIỆM QUA TELEGRAM – XEM & NHẬP LIỆU THEO TỪNG VÙNG
   -------------------------------------------------------------
   Nhóm Telegram bật "Chủ đề" (Topics) → mỗi vùng 1 chủ đề, menu nút bấm ghim sẵn:
     🧾 Đơn hàng            – đơn hôm nay / ngày mai / chưa cọc / tìm theo mã hoặc SĐT; tin đơn mới + nhắc cọc vào đây
     🎂 Menu bánh & phụ kiện – xem, ẩn/hiện, sửa giá, sửa mô tả/nhãn, thêm cỡ, thêm bánh / phụ kiện mới
     📊 Báo cáo & chi phí    – lãi lỗ tháng này / trước, ghi chi phí, giá nguyên liệu, lãi từng món
     ⚙️ Cài đặt tiệm        – % cọc, số ngày đặt trước, phí giao, tạm ngưng / mở nhận đơn, câu thông báo, câu chào đầu web, /tudong

   Lệnh:
     /menu              – hiện menu của vùng (gõ trong chủ đề) hoặc menu tổng
     /taovung           – bot tự tạo 4 chủ đề + ghim menu (bot phải là quản trị viên, có quyền "Quản lý chủ đề")
     /ganvung <vùng>    – gán chủ đề đang đứng cho 1 vùng: don | menu | baocao | caidat
   Nhập liệu: bot hỏi → bạn TRẢ LỜI (reply) đúng tin bot hỏi. Gõ "huy" để bỏ.
   Chỉ người được duyệt (👤 Duyệt người được bấm nút) mới xem / sửa được.
   ============================================================= */

const VUNG = {
  don: "🧾 Đơn hàng",
  menu: "🎂 Menu bánh & phụ kiện",
  baocao: "📊 Báo cáo & chi phí",
  caidat: "⚙️ Cài đặt tiệm",
};
const KHOA_VUNG = "TG_VUNG"; // { don: threadId, ... }
const SO_MON_MOI_TRANG = 8;

/* ---------- Vùng (chủ đề) ---------- */
function dsVung_() { return docDs_(KHOA_VUNG); }
function threadCuaVung_(vung) { const id = dsVung_()[vung]; return id ? Number(id) : undefined; }
function vungCuaThread_(threadId) {
  const ds = dsVung_();
  return Object.keys(ds).find((v) => String(ds[v]) === String(threadId));
}

/* ---------- Tiện ích ---------- */
const tienVN = (so) => Number(so || 0).toLocaleString("vi-VN") + "đ";
const h = (chu) => maHoaHtml_(chu);

// "350k", "350.000", "1,2tr", "350000" → số
function docSoTien_(chu) {
  const s = String(chu || "").toLowerCase().replace(/\s/g, "");
  const m = s.match(/^([\d.,]+)(k|nghin|nghìn|tr|trieu|triệu)?$/);
  if (!m) return NaN;
  const donVi = m[2] || "";
  let so = donVi ? Number(m[1].replace(",", ".")) : Number(m[1].replace(/[.,]/g, ""));
  if (["k", "nghin", "nghìn"].includes(donVi)) so *= 1000;
  if (donVi.startsWith("tr")) so *= 1e6;
  return Math.round(so);
}

function taoMa_(chu) {
  return String(chu).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "mon";
}

// Cột (số) của 1 trường theo tiêu đề thật trong sheet
function cotTruong_(tenSheet, truong) {
  const sheet = laySheet_(tenSheet);
  const tieuDe = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map((x) => String(x).trim());
  const td = (COT_BANG[tenSheet].find(([t]) => t === truong) || [])[1];
  const viTri = tieuDe.indexOf(td);
  if (viTri < 0) throw new Error(`Sheet ${tenSheet} thiếu cột "${td}" – mở Sheet để tự thêm cột`);
  return viTri + 1;
}
function ghiTruong_(tenSheet, dong, truong, giaTri) {
  laySheet_(tenSheet).getRange(dong, cotTruong_(tenSheet, truong)).setValue(chongCongThuc_(giaTri));
}
// Thêm 1 dòng theo đúng thứ tự cột thật của sheet
function themDong_(tenSheet, doiTuong) {
  const sheet = laySheet_(tenSheet);
  const tieuDe = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map((x) => String(x).trim());
  const tdSangTruong = {};
  COT_BANG[tenSheet].forEach(([t, td]) => (tdSangTruong[td] = t));
  sheet.appendRow(tieuDe.map((td) => (doiTuong[tdSangTruong[td]] === undefined ? "" : chongCongThuc_(doiTuong[tdSangTruong[td]]))));
  return sheet.getLastRow();
}
// Số dòng của món theo MÃ (cột id / ma) – nút bấm ghi mã chứ không ghi số dòng,
// nên sắp xếp / xóa dòng trong Sheet không làm sửa nhầm món. Không thấy → 0.
function dongTheoMa_(tenSheet, truong, ma) {
  if (!ma) return 0;
  const sheet = laySheet_(tenSheet);
  const soDong = sheet.getLastRow() - 1;
  if (soDong < 1) return 0;
  const o = sheet.getRange(2, cotTruong_(tenSheet, truong), soDong, 1)
    .createTextFinder(String(ma)).matchEntireCell(true).matchCase(true).findNext();
  return o ? o.getRow() : 0;
}
const KHONG_THAY_MON = "Không còn thấy món này trong Sheet (đã xóa / đổi mã?). Mở lại danh sách.";

// Giá mới lệch nhiều so với giá cũ (gõ thiếu/thừa số 0) → hỏi lại trước khi lưu
function canXacNhanGia_(cu, moi) {
  return moi < 1000 || (Number(cu) > 0 && (moi > Number(cu) * 1.5 || moi < Number(cu) * 0.5));
}
function khoaXacNhan_(chatId, nguoiId) { return `xn_${chatId}_${nguoiId}`; }

// Lưu giá (bánh / phụ kiện / nguyên liệu). p = { loai, ma, co, gia }. Trả [chữ, phím]
function apDungGia_(p, ai) {
  if (p.loai === "giaBanh") {
    const dong = dongTheoMa_(SHEET.BANH, "id", p.ma);
    if (!dong) return [KHONG_THAY_MON, [[nutM_("🎂 Danh sách bánh", "bl", "0")]]];
    const d = docDong_(SHEET.BANH, dong);
    ghiTruong_(SHEET.BANH, dong, "gia" + p.co, p.gia);
    xoaCacheMenu_();
    ghiNhatKy_(ai, "Sửa giá bánh", `${d.ten} – ${d["co" + p.co]}`, d["gia" + p.co], p.gia);
    return [`✅ ${h(ai)}: <b>${h(d.ten)}</b> – ${h(d["co" + p.co])}: ${tienVN(d["gia" + p.co])} → <b>${tienVN(p.gia)}</b>`, theBanh_(dong)[1]];
  }
  if (p.loai === "giaKem") {
    const dong = dongTheoMa_(SHEET.BAN_KEM, "id", p.ma);
    if (!dong) return [KHONG_THAY_MON, [[nutM_("🌸 Danh sách phụ kiện", "kl", "0")]]];
    const d = docDong_(SHEET.BAN_KEM, dong);
    const truong = p.co === 1 ? "gia" : "gia" + p.co;
    ghiTruong_(SHEET.BAN_KEM, dong, truong, p.gia);
    xoaCacheMenu_();
    ghiNhatKy_(ai, "Sửa giá phụ kiện", `${d.ten}${d["co" + p.co] ? " – " + d["co" + p.co] : ""}`, d[truong], p.gia);
    return [`✅ ${h(ai)}: <b>${h(d.ten)}</b>${d["co" + p.co] ? " – " + h(d["co" + p.co]) : ""}: ${tienVN(d[truong])} → <b>${tienVN(p.gia)}</b>`, thePhuKien_(dong)[1]];
  }
  if (p.loai === "giaNL") {
    const dong = dongTheoMa_(SHEET.NGUYEN_LIEU, "ma", p.ma);
    if (!dong) return [KHONG_THAY_MON, [[nutM_("🥚 Nguyên liệu", "nl", "0")]]];
    const d = docDong_(SHEET.NGUYEN_LIEU, dong);
    ghiTruong_(SHEET.NGUYEN_LIEU, dong, "giaMua", p.gia);
    ghiTruong_(SHEET.NGUYEN_LIEU, dong, "ngayCapNhat", Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "dd/MM/yyyy"));
    ghiNhatKy_(ai, "Sửa giá nguyên liệu", d.ten, d.giaMua, p.gia);
    return [`✅ ${h(ai)}: <b>${h(d.ten)}</b> ${tienVN(d.giaMua)} → <b>${tienVN(p.gia)}</b> / ${h(d.donViMua)}\nGiá vốn các bánh dùng nguyên liệu này tự tính lại.`,
      [[nutM_("🥚 Nguyên liệu khác", "nl", "0")]]];
  }
  return ["Không rõ việc cần lưu.", []];
}

// Danh sách dòng kèm số dòng trong sheet
function docBangCoDong_(tenSheet) {
  return docBang_(tenSheet).map((d, i) => ({ ...d, _dong: i + 2 })).filter((d) => d.id || d.ma || d.maDon);
}

// Nút: m|<mã sheet>|<việc>|<tham số...>
// Telegram giới hạn callback_data 64 byte. Dài hơn (vd mã bánh tự đặt quá dài) → cất phần tham số
// vào bộ nhớ tạm 6 giờ, nút chỉ mang mã ngắn: m|<mã sheet>|@|<mã tạm>. Hết hạn → báo gõ /menu.
const HAN_NUT_DAI = 21600;
function nutM_(chu, ...phan) {
  const sheet = maSheetNgan_();
  const data = ["m", sheet, ...phan].join("|");
  if (Utilities.newBlob(data).getBytes().length <= 64) return { text: chu, callback_data: data };
  const ma = Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, data)).replace(/[=|]/g, "").slice(0, 16);
  CacheService.getScriptCache().put("nut_" + ma, JSON.stringify(phan), HAN_NUT_DAI);
  return { text: chu, callback_data: `m|${sheet}|@|${ma}` };
}
// Đọc lại tham số của nút dài (xem nutM_). null = hết hạn.
function moNutDai_(phan) {
  if (phan[0] !== "@") return phan;
  const s = CacheService.getScriptCache().get("nut_" + String(phan[1] || ""));
  return s ? JSON.parse(s) : null;
}
const nutVe = (vung) => nutM_("⬅️ Quay lại", "v", vung);
const nutNha = () => nutM_("🏠 Menu", "v", "");

/* ---------- Menu từng vùng ---------- */
function manHinhVung_(vung, laChuTiem = true) {
  if (vung === "don") {
    return {
      chu: `<b>${VUNG.don}</b>\nXem đơn theo ngày, đơn chưa cọc, tìm đơn.\nĐổi trạng thái: bấm nút dưới tin đơn hoặc /don &lt;mã&gt;.`,
      phim: [[nutM_("📅 Hôm nay", "dh", "0"), nutM_("📆 Ngày mai", "dh", "1")],
        [nutM_("⏳ Chưa cọc", "dc"), nutM_("🔎 Tìm đơn (mã / SĐT)", "dt")], [nutNha()]],
    };
  }
  if (vung === "menu") {
    const soBanh = docBangCoDong_(SHEET.BANH).length, soKem = docBangCoDong_(SHEET.BAN_KEM).length;
    return {
      chu: `<b>${VUNG.menu}</b>\n${soBanh} bánh · ${soKem} phụ kiện.\nSửa ở đây = web cập nhật ngay.\n<i>Ảnh, phân loại, thành phần: sửa trong Sheet.</i>`,
      phim: [[nutM_("🎂 Danh sách bánh", "bl", "0"), nutM_("🌸 Danh sách phụ kiện", "kl", "0")],
        [nutM_("➕ Thêm bánh", "tb"), nutM_("➕ Thêm phụ kiện", "tk")], [nutNha()]],
    };
  }
  if (vung === "baocao") {
    return {
      chu: `<b>${VUNG.baocao}</b>\nLãi lỗ tính trên đơn "Đã giao".`,
      phim: [[nutM_("📈 Tháng này", "bc", "0"), nutM_("📉 Tháng trước", "bc", "1")],
        [nutM_("💸 Ghi chi phí", "cp"), nutM_("📋 Chi phí tháng này", "cpl")],
        [nutM_("🥚 Giá nguyên liệu", "nl", "0"), nutM_("➕ Thêm nguyên liệu", "tnl")],
        [nutM_("💹 Lãi từng món", "lai", "0")], [nutNha()]],
    };
  }
  if (vung === "caidat") {
    const cd = docCaiDat_();
    return {
      chu: `<b>${VUNG.caidat}</b>\n` +
        `💳 Cọc: <b>${cd.phanTramCoc}%</b> tiền bánh\n📅 Đặt trước ít nhất: <b>${cd.soNgayDatTruoc} ngày</b>\n` +
        `🚚 Phí giao: <b>${cd.phiGiaoHang ? tienVN(cd.phiGiaoHang) : "báo khi gọi"}</b>\n` +
        `🛎 Nhận đơn online: <b>${cd.nhanDon ? "🟢 ĐANG NHẬN" : "⏸ TẠM NGƯNG"}</b>` +
        (cd.thongBao ? `\n📝 Thông báo: ${h(cd.thongBao)}` : "") +
        `\n✨ Câu chào web: ${cd.khauHieu ? h(cd.khauHieu) : "<i>(câu mặc định của web)</i>"}`,
      phim: [[nutM_("💳 % cọc", "ci", "phanTramCoc"), nutM_("📅 Số ngày đặt trước", "ci", "soNgayDatTruoc")],
        [nutM_("🚚 Phí giao", "ci", "phiGiaoHang"), nutM_("📝 Câu thông báo", "ci", "thongBao")],
        [nutM_(cd.nhanDon ? "⏸ Tạm ngưng nhận đơn" : "▶️ Mở lại nhận đơn", "ct")],
        [nutM_("✨ Câu chào & giao diện lễ", "cc")],
        [nutM_("🤖 Nhắc cọc & tự hủy", "td")], [nutNha()]],
    };
  }
  return {
    chu: "<b>🎂 Quản lý BaRen</b>\nChọn vùng:",
    phim: Object.keys(VUNG).filter((v) => laChuTiem || v === "don").map((v) => [nutM_(VUNG[v], "v", v)]),
  };
}

// Thêm dòng Gia von cho món/cỡ mới; lỗi ở đây không được làm hỏng việc nhập liệu
function dongBoGiaVonAnToan_() {
  try { dongBoGiaVon_(); } catch (err) { console.error("Đồng bộ giá vốn lỗi", err); }
}

/* ---------- Gửi / sửa tin ---------- */
function guiVao_(chatId, thread, chu, phim) {
  return goiTelegram_("sendMessage", Object.assign(
    { chat_id: chatId, text: chu, parse_mode: "HTML", disable_web_page_preview: true },
    thread ? { message_thread_id: thread } : {},
    phim ? { reply_markup: { inline_keyboard: phim } } : {}));
}
function suaTin_(cq, chu, phim) {
  goiTelegram_("editMessageText", {
    chat_id: cq.message.chat.id, message_id: cq.message.message_id, text: chu, parse_mode: "HTML",
    disable_web_page_preview: true, reply_markup: { inline_keyboard: phim || [] },
  });
}

/* ---------- Hỏi nhập liệu (bạn trả lời tin của bot) ---------- */
function khoaNhap_(chatId, nguoiId) { return `nhap_${chatId}_${nguoiId}`; }
function hoiNhap_(chatId, thread, nguoi, cauHoi, trangThai, goiY) {
  CacheService.getScriptCache().put(khoaNhap_(chatId, nguoi.id), JSON.stringify(trangThai), 900);
  goiTelegram_("sendMessage", Object.assign({
    chat_id: chatId, parse_mode: "HTML",
    text: `<a href="tg://user?id=${nguoi.id}">${h(tenNguoi_(nguoi))}</a> ✍️ ${cauHoi}\n<i>↩️ Trả lời (reply) tin này. Gõ "huy" để bỏ.</i>`,
    reply_markup: { force_reply: true, selective: true, input_field_placeholder: goiY || "" },
  }, thread ? { message_thread_id: thread } : {}));
}

/* ---------- Lệnh /menu /taovung /ganvung ---------- */
function xuLyLenhQuanLy_(tin, lenh, thamSo) {
  const thread = tin.is_topic_message ? tin.message_thread_id : undefined;
  if (lenh === "/menu") {
    const chu = laChu_(tin.from);
    const vung = vungCuaThread_(thread) || "";
    const m = manHinhVung_(chu || vung === "don" ? vung : "", chu);
    return guiVao_(tin.chat.id, thread, m.chu, m.phim);
  }
  // /ganvung, /taovung: chỉ chủ tiệm (đã kiểm tra ở xuLyLenh_) và chỉ trong NHÓM của tiệm (không cho dời bot sang nhóm khác)
  if (tin.chat.type === "private") return guiVao_(tin.chat.id, thread, "Gõ lệnh này trong nhóm của tiệm.");
  if (lenh === "/ganvung") {
    const vung = String(thamSo[0] || "").toLowerCase();
    if (!VUNG[vung] || !thread) {
      return guiVao_(tin.chat.id, thread, "Gõ lệnh này TRONG chủ đề muốn gán, kèm tên vùng:\n/ganvung don · /ganvung menu · /ganvung baocao · /ganvung caidat");
    }
    const ds = dsVung_(); ds[vung] = thread; ghiDs_(KHOA_VUNG, ds);
    PropertiesService.getScriptProperties().setProperty(KHOA_TELEGRAM.chatId, String(tin.chat.id));
    const m = manHinhVung_(vung);
    return guiVao_(tin.chat.id, thread, `✅ Chủ đề này là vùng ${VUNG[vung]}\n\n` + m.chu, m.phim);
  }
  if (lenh === "/taovung") {
    if (!tin.chat.is_forum) {
      return guiVao_(tin.chat.id, thread,
        "Nhóm chưa bật Chủ đề (Topics).\nBấm tên nhóm → ✏️ Sửa → bật <b>Chủ đề</b> → Lưu. Rồi gõ lại /taovung.");
    }
    const ds = dsVung_();
    const loi = [];
    Object.keys(VUNG).forEach((vung) => {
      if (ds[vung]) return;
      const kq = goiTelegram_("createForumTopic", { chat_id: tin.chat.id, name: VUNG[vung] });
      if (!kq.ok) { loi.push(kq.description); return; }
      ds[vung] = kq.result.message_thread_id;
      const m = manHinhVung_(vung);
      const tinMenu = guiVao_(tin.chat.id, ds[vung], m.chu, m.phim);
      if (tinMenu.ok) goiTelegram_("pinChatMessage", { chat_id: tin.chat.id, message_id: tinMenu.result.message_id, disable_notification: true });
    });
    ghiDs_(KHOA_VUNG, ds);
    PropertiesService.getScriptProperties().setProperty(KHOA_TELEGRAM.chatId, String(tin.chat.id));
    return guiVao_(tin.chat.id, thread, loi.length
      ? `⚠️ Chưa tạo được chủ đề: ${h(loi[0])}\nCho bot làm <b>Quản trị viên</b> có quyền <b>Quản lý chủ đề</b> + <b>Ghim tin</b>, rồi gõ lại /taovung.\n(Hoặc tự tạo chủ đề rồi gõ /ganvung trong từng chủ đề.)`
      : "✅ Đã có đủ 4 chủ đề, menu được ghim trong từng chủ đề. Đơn mới + nhắc cọc sẽ vào 🧾 Đơn hàng.");
  }
}

/* ---------- Bấm nút m|... ---------- */
function xuLyMenuBam_(cq, phan) {
  const traLoi = (chu, canhBao) => goiTelegram_("answerCallbackQuery", { callback_query_id: cq.id, text: chu || "", show_alert: Boolean(canhBao) });
  phan = moNutDai_(phan);
  if (!phan) return traLoi("Nút này đã hết hạn (quá 6 giờ) – gõ /menu để mở lại.", true);
  const [viec, a, b] = phan;
  const chatId = cq.message.chat.id;
  const thread = cq.message.is_topic_message ? cq.message.message_thread_id : undefined;
  const nguoi = cq.from;

  // Phân quyền: nhân viên chỉ dùng vùng Đơn hàng; còn lại (menu bánh, giá, báo cáo, cài đặt) chỉ chủ tiệm
  const chu = laChu_(nguoi);
  if (!["v", "dh", "dc", "dt"].includes(viec) && !chu) return traLoi("⛔ Chỉ chủ tiệm làm được việc này.", true);
  if (viec === "v" && a && a !== "don" && !chu) return traLoi("⛔ Vùng này chỉ dành cho chủ tiệm.", true);

  // Điều hướng
  if (viec === "v") { const m = manHinhVung_(a, chu); suaTin_(cq, m.chu, m.phim); return traLoi(); }

  // Xác nhận giá lệch nhiều (xem canXacNhanGia_)
  if (viec === "xn") {
    const cache = CacheService.getScriptCache();
    const khoa = khoaXacNhan_(chatId, nguoi.id);
    const cho = cache.get(khoa);
    cache.remove(khoa);
    if (!cho) { suaTin_(cq, "Phiên xác nhận đã hết (15 phút) – nhập lại giá.", []); return traLoi(); }
    if (a !== "ok") { suaTin_(cq, "↩️ Đã bỏ, giá giữ nguyên.", []); return traLoi("Đã bỏ"); }
    const [chuKq, phimKq] = apDungGia_(JSON.parse(cho), tenNguoi_(nguoi));
    suaTin_(cq, chuKq, phimKq);
    return traLoi("Đã lưu");
  }

  // ----- Đơn hàng -----
  if (viec === "dh") {
    const ngay = Utilities.formatDate(new Date(Date.now() + Number(a) * 864e5), "Asia/Ho_Chi_Minh", "yyyy-MM-dd");
    const ds = docBang_(SHEET.DON_HANG).filter((d) => d.maDon).map(chuanHoaDon_)
      .filter((d) => d.ngayNhan === ngay && d.trangThai !== "Đã hủy").sort((x, y) => String(x.gioNhan).localeCompare(String(y.gioNhan)));
    suaTin_(cq, `<b>${a === "0" ? "📅 Hôm nay" : "📆 Ngày mai"} (${ngay}) – ${ds.length} đơn</b>\n` +
      (ds.length ? ds.slice(0, 30).map(dongDonNgan_).join("\n") + "\n\nXem + đổi trạng thái: /don &lt;mã&gt;" : "Không có đơn."), [[nutVe("don")]]);
    return traLoi();
  }
  if (viec === "dc") {
    const ds = docBang_(SHEET.DON_HANG).filter((d) => d.maDon).map(chuanHoaDon_)
      .filter((d) => !d.daNhanCoc && ["Mới", "Đã xác nhận"].includes(d.trangThai) && d.tienCoc > 0);
    suaTin_(cq, `<b>⏳ ${ds.length} đơn chưa cọc</b>\n` + (ds.length ? ds.slice(0, 30).map((d) => `${dongDonNgan_(d)} · cọc ${tienVN(d.tienCoc)}`).join("\n") : "Không có."), [[nutVe("don")]]);
    return traLoi();
  }
  if (viec === "dt") { hoiNhap_(chatId, thread, nguoi, "Nhập <b>mã đơn</b> hoặc <b>số điện thoại</b> (đủ số hoặc vài số cuối):", { viec: "timDon" }, "DB261205-003 hoặc 0901234567"); return traLoi(); }

  // ----- Bánh -----
  if (viec === "bl") { suaTin_(cq, ...dsNutMon_(SHEET.BANH, Number(a) || 0)); return traLoi(); }
  // Nút món ghi MÃ món (a) → tìm số dòng lúc bấm
  const dongBanh = ["bd", "bh", "bg", "bgc", "bm", "bn"].includes(viec) ? dongTheoMa_(SHEET.BANH, "id", a) : 0;
  const dongKem = ["kd", "kh", "kg", "kgc"].includes(viec) ? dongTheoMa_(SHEET.BAN_KEM, "id", a) : 0;
  if ((["bd", "bh", "bg", "bgc", "bm", "bn"].includes(viec) && !dongBanh) || (["kd", "kh", "kg", "kgc"].includes(viec) && !dongKem)) {
    return traLoi(KHONG_THAY_MON, true);
  }
  if (viec === "bd") { suaTin_(cq, ...theBanh_(dongBanh)); return traLoi(); }
  if (viec === "bh") {
    const d = docDong_(SHEET.BANH, dongBanh);
    ghiTruong_(SHEET.BANH, dongBanh, "hien", laCo_(d.hien) ? "Không" : "Có");
    xoaCacheMenu_();
    ghiNhatKy_(tenNguoi_(nguoi), "Ẩn/hiện bánh", d.ten, laCo_(d.hien) ? "hiện" : "ẩn", laCo_(d.hien) ? "ẩn" : "hiện");
    suaTin_(cq, ...theBanh_(dongBanh));
    return traLoi(laCo_(d.hien) ? "Đã ẩn khỏi web" : "Đã hiện lên web");
  }
  if (viec === "bg") {
    const d = docDong_(SHEET.BANH, dongBanh);
    const hang = dsSoCo_().filter((i) => d["co" + i]).map((i) => [nutM_(`${d["co" + i]} – ${tienVN(d["gia" + i])}`, "bgc", a, String(i))]);
    if (hang.length < SO_CO_TOI_DA) hang.push([nutM_("➕ Thêm cỡ mới", "bgc", a, "moi")]);
    hang.push([nutM_("⬅️ Quay lại", "bd", a)]);
    suaTin_(cq, `<b>💰 Sửa giá: ${h(d.ten)}</b>\nChọn cỡ:`, hang);
    return traLoi();
  }
  if (viec === "bgc") {
    const d = docDong_(SHEET.BANH, dongBanh);
    if (b === "moi") hoiNhap_(chatId, thread, nguoi, `Thêm cỡ cho <b>${h(d.ten)}</b>, dạng <code>Tên cỡ = Giá</code>`, { viec: "themCoBanh", ma: a }, "24 cm = 650000");
    else hoiNhap_(chatId, thread, nguoi, `Giá mới cho <b>${h(d.ten)}</b> – ${h(d["co" + b])} (đang ${tienVN(d["gia" + b])}):`, { viec: "giaBanh", ma: a, co: Number(b) }, "380000 hoặc 380k");
    return traLoi();
  }
  if (viec === "bm") { const d = docDong_(SHEET.BANH, dongBanh); hoiNhap_(chatId, thread, nguoi, `Mô tả ngắn mới cho <b>${h(d.ten)}</b>:`, { viec: "truongBanh", ma: a, truong: "moTa" }); return traLoi(); }
  if (viec === "bn") { const d = docDong_(SHEET.BANH, dongBanh); hoiNhap_(chatId, thread, nguoi, `Nhãn cho <b>${h(d.ten)}</b> (vd Bán chạy, Mới). Gõ <code>-</code> để bỏ nhãn:`, { viec: "truongBanh", ma: a, truong: "nhan" }); return traLoi(); }
  if (viec === "tb") { hoiNhap_(chatId, thread, nguoi, "➕ <b>Thêm bánh</b> (1/4) – Tên bánh:", { viec: "tb_ten" }, "Bánh kem Xoài cát"); return traLoi(); }
  if (viec === "tbl") {
    const tt = docTrangThaiNhap_(chatId, nguoi);
    if (!tt || tt.viec !== "tb_loai") return traLoi("Phiên thêm bánh đã hết, bấm ➕ Thêm bánh lại.", true);
    const loai = docBang_(SHEET.LOAI_BANH).filter((l) => l.id)[Number(a)];
    if (!loai) return traLoi("Danh sách loại bánh vừa thay đổi – bấm ➕ Thêm bánh lại.", true);
    hoiNhap_(chatId, thread, nguoi, `➕ <b>${h(tt.ten)}</b> (3/4) – Cỡ và giá, cách nhau dấu <code>;</code> (tối đa 5 cỡ):`,
      { viec: "tb_co", ten: tt.ten, loai: loai.id, bieuTuong: loai.bieuTuong }, "16 cm = 350000; 20 cm = 480000");
    suaTin_(cq, `Loại: <b>${h(loai.ten)}</b> ✓`, []);
    return traLoi();
  }

  // ----- Phụ kiện -----
  if (viec === "kl") { suaTin_(cq, ...dsNutMon_(SHEET.BAN_KEM, Number(a) || 0)); return traLoi(); }
  if (viec === "kd") { suaTin_(cq, ...thePhuKien_(dongKem)); return traLoi(); }
  if (viec === "kh") {
    const d = docDong_(SHEET.BAN_KEM, dongKem);
    ghiTruong_(SHEET.BAN_KEM, dongKem, "hien", laCo_(d.hien) ? "Không" : "Có");
    xoaCacheMenu_();
    ghiNhatKy_(tenNguoi_(nguoi), "Ẩn/hiện phụ kiện", d.ten, laCo_(d.hien) ? "hiện" : "ẩn", laCo_(d.hien) ? "ẩn" : "hiện");
    suaTin_(cq, ...thePhuKien_(dongKem));
    return traLoi(laCo_(d.hien) ? "Đã ẩn khỏi web" : "Đã hiện lên web");
  }
  if (viec === "kg") {
    const d = docDong_(SHEET.BAN_KEM, dongKem);
    const hang = dsSoCo_().filter((i) => i === 1 || d["co" + i]).map((i) => {
      const gia = i === 1 ? d.gia : d["gia" + i];
      return [nutM_(`${d["co" + i] || "Giá"} – ${tienVN(gia)}`, "kgc", a, String(i))];
    });
    hang.push([nutM_("⬅️ Quay lại", "kd", a)]);
    suaTin_(cq, `<b>💰 Sửa giá: ${h(d.ten)}</b>`, hang);
    return traLoi();
  }
  if (viec === "kgc") { const d = docDong_(SHEET.BAN_KEM, dongKem); hoiNhap_(chatId, thread, nguoi, `Giá mới cho <b>${h(d.ten)}</b>${d["co" + b] ? " – " + h(d["co" + b]) : ""}:`, { viec: "giaKem", ma: a, co: Number(b) }, "150000 hoặc 150k"); return traLoi(); }
  if (viec === "tk") { hoiNhap_(chatId, thread, nguoi, "➕ <b>Thêm phụ kiện</b> (1/3) – Tên:", { viec: "tk_ten" }, "Bó hoa hồng 10 bông"); return traLoi(); }

  // ----- Cài đặt -----
  if (viec === "ci") {
    const ten = { phanTramCoc: "% cọc trên tiền bánh (0 = không cọc)", soNgayDatTruoc: "số ngày phải đặt trước", phiGiaoHang: "phí giao (0 = báo khi gọi)", thongBao: "câu thông báo cho khách khi tạm ngưng (gõ - để xóa)" }[a];
    hoiNhap_(chatId, thread, nguoi, `Nhập ${ten}:`, { viec: "caiDat", ma: a });
    return traLoi();
  }
  if (viec === "ct") {
    const dangNhan = docCaiDat_().nhanDon;
    ghiCaiDat_("nhanDon", dangNhan ? "Không" : "Có");
    xoaCacheMenu_();
    ghiNhatKy_(tenNguoi_(nguoi), "Nhận đơn online", "Cài đặt", dangNhan ? "Có" : "Không", dangNhan ? "Không" : "Có");
    const m = manHinhVung_("caidat");
    suaTin_(cq, m.chu + `\n\n👤 ${h(tenNguoi_(nguoi))} ${dangNhan ? "TẠM NGƯNG" : "MỞ LẠI"} nhận đơn`, m.phim);
    return traLoi(dangNhan ? "Đã tạm ngưng nhận đơn" : "Đã mở lại nhận đơn");
  }
  if (viec === "td") { guiVao_(chatId, thread, noiDungTuDong_(), banPhimTuDong_().inline_keyboard); return traLoi(); }
  // ----- Câu chào đầu web (14_khau-hieu.gs) -----
  if (viec === "cc") { const m = manHinhKhauHieu_(); suaTin_(cq, m.chu, m.phim); return traLoi(); }
  if (viec === "ccx") { const m = manHinhXemGiaoDienLe_(); suaTin_(cq, m.chu, m.phim); return traLoi(); }
  if (viec === "ccs") {
    const le = CAU_CHAO_MAU.find((m) => m.ma === a && !m.khongTuDong);
    if (!le) return traLoi("Không tìm thấy sự kiện");
    const logo = le.logo ? "Có logo riêng." : "Hiện dùng logo thương hiệu.";
    suaTin_(cq, `<b>${h(le.ten)} – chọn cách áp dụng</b>\n${logo}\n\nChọn xem thử ngay hoặc chỉ tự đổi trong khoảng ngày lễ.`, [
      [nutM_("⚡ Đổi ngay", "ccp", "ngay", le.ma), nutM_("🗓 Chờ đến dịp", "ccp", "cho", le.ma)],
      [nutM_("↩️ Quay lại danh sách", "ccx")],
    ]);
    return traLoi();
  }
  if (viec === "ccp") {
    const cheDoMoi = a === "ngay" || a === "cho"
      ? `${a}|${b}`
      : a === "mac-dinh" ? "mac-dinh" : "";
    if ((a === "ngay" || a === "cho") && !CAU_CHAO_MAU.some((m) => m.ma === b && !m.khongTuDong)) return traLoi("Không tìm thấy sự kiện");
    const truoc = String(docCaiDat_().suKienThuCong || "") || "Theo lịch tất cả sự kiện";
    if (a === "auto") {
      ghiCaiDat_("suKienThuCong", "");
      ghiCaiDat_("khauHieuTuDong", "Có");
    } else {
      if (!cheDoMoi) return traLoi("Chế độ không hợp lệ");
      ghiCaiDat_("suKienThuCong", cheDoMoi);
      if (a === "cho") ghiCaiDat_("khauHieuTuDong", "Có");
    }
    xoaCacheMenu_();
    const sau = a === "auto" ? "Theo lịch tất cả sự kiện" : cheDoMoi;
    ghiNhatKy_(tenNguoi_(nguoi), "Chọn giao diện sự kiện", "Cài đặt", truoc, sau);
    const m = manHinhKhauHieu_();
    suaTin_(cq, m.chu, m.phim);
    return traLoi(a === "ngay" ? "Đang xem thử giao diện sự kiện ngay" : a === "cho" ? "Đã đặt chờ đúng dịp lễ" : a === "auto" ? "Đã trở lại lịch tự động tất cả sự kiện" : "Đã chuyển về giao diện mặc định");
  }
  if (viec === "ccm") {
    const mau = CAU_CHAO_MAU[Number(a)];
    if (!mau) return traLoi("Không tìm thấy câu mẫu");
    ghiCaiDat_("khauHieu", mau.cau); xoaCacheMenu_();
    ghiNhatKy_(tenNguoi_(nguoi), "Câu chào web", "Cài đặt", docCaiDat_().khauHieuGoc || "", mau.cau);
    const m = manHinhKhauHieu_();
    suaTin_(cq, m.chu + `\n\n👤 ${h(tenNguoi_(nguoi))} chọn: ${h(mau.ten)}`, m.phim);
    return traLoi("Đã đổi câu chào");
  }
  if (viec === "ccn") { hoiNhap_(chatId, thread, nguoi, "✍️ Nhập câu chào đầu web (tối đa 120 ký tự, gõ - để về câu mặc định):", { viec: "caiDat", ma: "khauHieu" }, "Bánh làm tay mỗi ngày – ngọt vừa, thơm lâu"); return traLoi(); }
  if (viec === "ccd") {
    ghiCaiDat_("khauHieu", ""); xoaCacheMenu_();
    ghiNhatKy_(tenNguoi_(nguoi), "Câu chào web", "Cài đặt", "", "(mặc định)");
    const m = manHinhKhauHieu_(); suaTin_(cq, m.chu, m.phim); return traLoi("Đã về câu mặc định");
  }
  if (viec === "cct") {
    const cdTruoc = docCaiDat_();
    const bat = !cdTruoc.khauHieuTuDong;
    ghiCaiDat_("khauHieuTuDong", bat ? "Có" : "Không");
    ghiCaiDat_("suKienThuCong", "");
    xoaCacheMenu_();
    ghiNhatKy_(tenNguoi_(nguoi), "Câu chào/giao diện/logo tự đổi lễ", "Cài đặt", bat ? "Tắt" : "Bật", bat ? "Bật lịch" : "Tắt lịch; bỏ chế độ xem thử/chờ riêng");
    const m = manHinhKhauHieu_(); suaTin_(cq, m.chu, m.phim);
    return traLoi(bat ? "Đã bật tự đổi câu chào, giao diện và logo theo lễ" : "Đã tắt tự đổi câu chào, giao diện và logo theo lễ");
  }

  // ----- Báo cáo & chi phí -----
  if (viec === "bc") { suaTin_(cq, baoCaoThang_(Number(a)), [[nutM_("📈 Tháng này", "bc", "0"), nutM_("📉 Tháng trước", "bc", "1")], [nutVe("baocao")]]); return traLoi(); }
  if (viec === "cp") { hoiNhap_(chatId, thread, nguoi, "💸 Ghi chi phí tháng này, dạng <code>Khoản; Số tiền</code>:", { viec: "chiPhi" }, "Tiền điện; 850000"); return traLoi(); }
  if (viec === "cpl") {
    const thang = Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "yyyy-MM");
    const ds = docBang_(SHEET.CHI_PHI_CO_DINH).filter((c) => String(c.thang) === thang);
    const tong = ds.reduce((t, c) => t + (Number(c.soTien) || 0), 0);
    suaTin_(cq, `<b>📋 Chi phí ${thang}: ${tienVN(tong)}</b>\n` + (ds.length ? ds.map((c) => `• ${h(c.khoan)}: ${tienVN(c.soTien)}`).join("\n") : "Chưa có."),
      [[nutM_("💸 Ghi chi phí", "cp")], [nutVe("baocao")]]);
    return traLoi();
  }
  if (viec === "nl") { suaTin_(cq, ...dsNguyenLieu_(Number(a) || 0)); return traLoi(); }
  if (viec === "nld") {
    const dongNL = dongTheoMa_(SHEET.NGUYEN_LIEU, "ma", a);
    if (!dongNL) return traLoi(KHONG_THAY_MON, true);
    const d = docDong_(SHEET.NGUYEN_LIEU, dongNL);
    hoiNhap_(chatId, thread, nguoi, `Giá mua mới cho <b>${h(d.ten)}</b> (${h(d.donViMua)}, đang ${tienVN(d.giaMua)}):`, { viec: "giaNL", ma: a }, "95000");
    return traLoi();
  }
  if (viec === "tnl") {
    hoiNhap_(chatId, thread, nguoi, "➕ Nguyên liệu mới, dạng:\n<code>Mã; Tên; Đơn vị mua; Giá mua; Quy đổi; Đơn vị dùng</code>\nvd <code>BO; Bơ lạt; Khối 500 g; 85000; 500; g</code>", { viec: "themNL" }, "BO; Bơ lạt; Khối 500 g; 85000; 500; g");
    return traLoi();
  }
  if (viec === "lai") { suaTin_(cq, ...laiTungMon_(Number(a) || 0)); return traLoi(); }

  return traLoi();
}

/* ---------- Màn hình chi tiết ---------- */
function dongDonNgan_(d) {
  return `• <b>${h(d.gioNhan)}</b> ${h(d.maDon)} – ${h(d.hoTen)} – ${h(d.trangThai)}${d.daNhanCoc ? "" : " · ⏳ chưa cọc"}`;
}

// Danh sách nút món (bánh hoặc phụ kiện), có trang
function dsNutMon_(tenSheet, trang) {
  const laBanh = tenSheet === SHEET.BANH;
  const ds = docBangCoDong_(tenSheet).filter((d) => d.id);
  const soTrang = Math.max(1, Math.ceil(ds.length / SO_MON_MOI_TRANG));
  trang = Math.min(Math.max(0, trang), soTrang - 1);
  const phim = ds.slice(trang * SO_MON_MOI_TRANG, (trang + 1) * SO_MON_MOI_TRANG)
    .map((d) => [nutM_(`${laCo_(d.hien) ? "" : "🙈 "}${d.ten}`.slice(0, 60), laBanh ? "bd" : "kd", String(d.id))]);
  const chuyen = [];
  if (trang > 0) chuyen.push(nutM_("◀️ Trước", laBanh ? "bl" : "kl", String(trang - 1)));
  if (trang < soTrang - 1) chuyen.push(nutM_("Sau ▶️", laBanh ? "bl" : "kl", String(trang + 1)));
  if (chuyen.length) phim.push(chuyen);
  phim.push([nutVe("menu")]);
  return [`<b>${laBanh ? "🎂 Bánh" : "🌸 Phụ kiện"}</b> (${ds.length} món, trang ${trang + 1}/${soTrang})\n🙈 = đang ẩn khỏi web. Chọn món:`, phim];
}

function theBanh_(dong) {
  const d = docDong_(SHEET.BANH, dong);
  const co = dsSoCo_().filter((i) => d["co" + i]).map((i) =>
    `• ${h(d["co" + i])}: <b>${tienVN(d["gia" + i])}</b>${d["pl" + i] ? `\n   ↳ phân loại: ${h(d["pl" + i])}` : ""}`).join("\n");
  const chu = `<b>${h(d.bieuTuong || "🎂")} ${h(d.ten)}</b>  <code>${h(d.id)}</code>\n` +
    `${laCo_(d.hien) ? "👁 Đang hiện trên web" : "🙈 Đang ẩn khỏi web"}${d.nhan ? ` · 🏷 ${h(d.nhan)}` : ""}\n` +
    `${h(d.moTa || "")}\n\n${co || "Chưa có cỡ/giá"}`;
  const s = String(d.id);
  return [chu, [
    [nutM_(laCo_(d.hien) ? "🙈 Ẩn khỏi web" : "👁 Hiện lên web", "bh", s), nutM_("💰 Sửa giá / thêm cỡ", "bg", s)],
    [nutM_("✏️ Mô tả", "bm", s), nutM_("🏷 Nhãn", "bn", s)],
    [nutM_("⬅️ Danh sách", "bl", "0")],
  ]];
}

function thePhuKien_(dong) {
  const d = docDong_(SHEET.BAN_KEM, dong);
  const co = dsSoCo_().filter((i) => i === 1 || d["co" + i])
    .map((i) => `• ${h(d["co" + i] || "Giá")}: <b>${tienVN(i === 1 ? d.gia : d["gia" + i])}</b>`).join("\n");
  const chu = `<b>${h(d.bieuTuong || "🌸")} ${h(d.ten)}</b>  <code>${h(d.id)}</code>\n` +
    `${laCo_(d.hien) ? "👁 Đang hiện trên web" : "🙈 Đang ẩn khỏi web"}\n${h(d.moTa || "")}\n\n${co}`;
  const s = String(d.id);
  return [chu, [
    [nutM_(laCo_(d.hien) ? "🙈 Ẩn khỏi web" : "👁 Hiện lên web", "kh", s), nutM_("💰 Sửa giá", "kg", s)],
    [nutM_("⬅️ Danh sách", "kl", "0")],
  ]];
}

function dsNguyenLieu_(trang) {
  const ds = docBang_(SHEET.NGUYEN_LIEU).map((d, i) => ({ ...d, _dong: i + 2 })).filter((d) => d.ma);
  const soTrang = Math.max(1, Math.ceil(ds.length / SO_MON_MOI_TRANG));
  trang = Math.min(Math.max(0, trang), soTrang - 1);
  const phim = ds.slice(trang * SO_MON_MOI_TRANG, (trang + 1) * SO_MON_MOI_TRANG)
    .map((d) => [nutM_(`${d.ten} – ${tienVN(d.giaMua)}/${d.donViMua}`.slice(0, 60), "nld", String(d.ma))]);
  const chuyen = [];
  if (trang > 0) chuyen.push(nutM_("◀️ Trước", "nl", String(trang - 1)));
  if (trang < soTrang - 1) chuyen.push(nutM_("Sau ▶️", "nl", String(trang + 1)));
  if (chuyen.length) phim.push(chuyen);
  phim.push([nutM_("➕ Thêm nguyên liệu", "tnl")], [nutVe("baocao")]);
  return [`<b>🥚 Nguyên liệu</b> (${ds.length}, trang ${trang + 1}/${soTrang})\nBấm để sửa giá mua:`, phim];
}

function laiTungMon_(trang) {
  const ds = docBang_(SHEET.GIA_VON).filter((d) => d.ma && Number(d.giaBan) > 0 && d.conBan !== "Không");
  const moiTrang = 20;
  const soTrang = Math.max(1, Math.ceil(ds.length / moiTrang));
  trang = Math.min(Math.max(0, trang), soTrang - 1);
  const dong = ds.slice(trang * moiTrang, (trang + 1) * moiTrang).map((d) => {
    const von = Number(d.giaVon) || 0;
    const pt = von ? Math.round((1 - von / Number(d.giaBan)) * 100) : null;
    return `• ${h(d.ten)}${d.tenCo && d.tenCo !== "—" ? " · " + h(d.tenCo) : ""}: bán ${tienVN(d.giaBan)}, ` +
      (von ? `vốn ${tienVN(von)}, lãi <b>${pt}%</b>${pt < 0 ? " 🔴" : ""}` : "⚠️ chưa nhập vốn");
  });
  const phim = [];
  const chuyen = [];
  if (trang > 0) chuyen.push(nutM_("◀️ Trước", "lai", String(trang - 1)));
  if (trang < soTrang - 1) chuyen.push(nutM_("Sau ▶️", "lai", String(trang + 1)));
  if (chuyen.length) phim.push(chuyen);
  phim.push([nutVe("baocao")]);
  return [`<b>💹 Lãi từng món</b> (trang ${trang + 1}/${soTrang})\n<i>Nhập giá vốn trong Sheet tab Gia von.</i>\n` + (dong.join("\n") || "Chưa có dữ liệu."), phim];
}

function baoCaoThang_(luiThang) {
  const bayGio = new Date();
  const ngay = new Date(Date.UTC(bayGio.getUTCFullYear(), bayGio.getUTCMonth() - luiThang, 15));
  const thang = Utilities.formatDate(ngay, "Asia/Ho_Chi_Minh", "yyyy-MM");
  const dsDon = docBang_(SHEET.DON_HANG).filter((d) => d.maDon && String(d.thang) === thang);
  const daGiao = dsDon.filter((d) => d.trangThai === TRANG_THAI_TINH_DOANH_THU);
  const dangCho = dsDon.filter((d) => !["Đã giao", "Đã hủy"].includes(d.trangThai));
  const doanhThu = daGiao.reduce((t, d) => t + (Number(d.tamTinh) || 0), 0);
  const giaVon = daGiao.reduce((t, d) => t + (Number(d.giaVon) || 0), 0);
  const chiPhi = docBang_(SHEET.CHI_PHI_CO_DINH).filter((c) => String(c.thang) === thang).reduce((t, c) => t + (Number(c.soTien) || 0), 0);
  const laiGop = doanhThu - giaVon, loiNhuan = laiGop - chiPhi;
  return `<b>📊 Tháng ${thang}</b>\n` +
    `📦 Đã giao: <b>${daGiao.length} đơn</b> · ⏳ chưa giao: ${dangCho.length} đơn (${tienVN(dangCho.reduce((t, d) => t + (Number(d.tamTinh) || 0), 0))})\n` +
    `💰 Doanh thu: <b>${tienVN(doanhThu)}</b>\n🥚 Giá vốn: ${tienVN(giaVon)}\n📈 Lãi gộp: ${tienVN(laiGop)}\n` +
    `🏠 Chi phí cố định: ${tienVN(chiPhi)}\n${loiNhuan >= 0 ? "✅" : "🔴"} <b>Lợi nhuận ròng: ${tienVN(loiNhuan)}</b>` +
    (doanhThu ? ` (${Math.round((loiNhuan / doanhThu) * 100)}%)` : "");
}

// Màn hình chọn câu chào đầu web
function manHinhKhauHieu_() {
  const cd = docCaiDat_();
  const le = dipLeHomNay_();
  const cheDo = String(cd.suKienThuCong || "");
  let hienThiCheDo = "Theo lịch tất cả sự kiện";
  if (cheDo === "mac-dinh") hienThiCheDo = "Giao diện mặc định";
  else if (cheDo) {
    const [kieu, ma] = cheDo.split("|");
    const suKien = CAU_CHAO_MAU.find((m) => m.ma === ma);
    if (suKien) hienThiCheDo = `${kieu === "ngay" ? "Xem thử ngay" : "Chờ dịp"}: ${suKien.ten}`;
  }
  const chu = `<b>✨ Câu chào & giao diện lễ</b>\n` +
    `Đang hiện: ${cd.khauHieu ? "<i>" + h(cd.khauHieu) + "</i>" : "<i>(câu mặc định trong cau-hinh.js)</i>"}\n` +
    `🎨 Chế độ giao diện: <b>${h(hienThiCheDo)}</b>\n` +
    `🤖 Tự đổi câu chào, giao diện & logo: <b>${cd.khauHieuTuDong ? "BẬT" : "TẮT"}</b>` +
    (cd.khauHieuTuDong && le ? ` – đang dịp ${h(le.ten)}` : "") +
    (cd.khauHieuTuDong && le && cd.khauHieuGoc ? `\n(hết dịp sẽ về: <i>${h(cd.khauHieuGoc)}</i>)` : "") +
    `\n\nChọn câu mẫu (đặt làm câu cố định), hoặc tự nhập:`;
  const mau = CAU_CHAO_MAU.map((m, i) => nutM_(m.ten, "ccm", String(i)));
  const hang = [];
  for (let i = 0; i < mau.length; i += 2) hang.push(mau.slice(i, i + 2));
  hang.push([nutM_("✍️ Tự nhập câu", "ccn"), nutM_("↩️ Câu mặc định", "ccd")]);
  hang.push([nutM_("🎨 Chọn sự kiện / xem thử", "ccx")]);
  hang.push([nutM_(cd.khauHieuTuDong ? "🤖 Tắt tự đổi (câu/giao diện/logo)" : "🤖 Bật tự đổi (câu/giao diện/logo)", "cct")]);
  hang.push([nutM_("🗓 Dùng lịch tự động tất cả sự kiện", "ccp", "auto")]);
  hang.push([nutVe("caidat")]);
  return { chu, phim: hang };
}

function manHinhXemGiaoDienLe_() {
  const ds = CAU_CHAO_MAU.filter((m) => !m.khongTuDong);
  const nut = ds.map((m) => nutM_(m.ten, "ccs", m.ma));
  const hang = [];
  for (let i = 0; i < nut.length; i += 2) hang.push(nut.slice(i, i + 2));
  hang.push([nutM_("🤖 Theo lịch tất cả sự kiện", "ccp", "auto"), nutM_("🏠 Giao diện mặc định", "ccp", "mac-dinh")]);
  hang.push([nutM_("↩️ Quay lại", "cc")]);
  return {
    chu: "<b>🎨 Chọn sự kiện</b>\nChọn một dịp để xem thử ngay hoặc đặt chờ tới đúng khoảng ngày lễ.\nCác dịp chưa có ảnh riêng sẽ giữ logo thương hiệu.",
    phim: hang,
  };
}

function ghiCaiDat_(ma, giaTri) {
  const sheet = laySheet_(SHEET.CAI_DAT);
  const ds = sheet.getRange(1, 1, Math.max(1, sheet.getLastRow()), 1).getValues().map((r) => String(r[0]).trim());
  const viTri = ds.indexOf(ma);
  if (viTri >= 0) sheet.getRange(viTri + 1, 2).setValue(chongCongThuc_(giaTri));
  else sheet.appendRow([ma, chongCongThuc_(giaTri), ""]);
}

/* ---------- Nhận câu trả lời nhập liệu ---------- */
function docTrangThaiNhap_(chatId, nguoi) {
  const s = CacheService.getScriptCache().get(khoaNhap_(chatId, nguoi.id));
  return s ? JSON.parse(s) : null;
}

// Trả true nếu tin này là câu trả lời nhập liệu (đã xử lý)
function xuLyNhapLieu_(tin) {
  const tt = docTrangThaiNhap_(tin.chat.id, tin.from);
  if (!tt) return false;
  if (!duocPhep_(tin.from)) return true;
  if (tt.viec !== "timDon" && !laChu_(tin.from)) return true; // nhập liệu sửa menu/giá/cài đặt: chỉ chủ tiệm
  const cache = CacheService.getScriptCache();
  const khoa = khoaNhap_(tin.chat.id, tin.from.id);
  const thread = tin.is_topic_message ? tin.message_thread_id : undefined;
  const gui = (chu, phim) => guiVao_(tin.chat.id, thread, chu, phim);
  const hoi = (cauHoi, trangThai, goiY) => hoiNhap_(tin.chat.id, thread, tin.from, cauHoi, trangThai, goiY);
  const chu = String(tin.text || "").trim();
  const ai = h(tenNguoi_(tin.from));

  if (/^(huy|hủy|\/huy)$/i.test(chu)) { cache.remove(khoa); gui("Đã bỏ."); return true; }
  cache.remove(khoa); // mặc định xong 1 bước; bước sau sẽ đặt lại

  const soLoi = (s) => isNaN(s) || s < 0;
  const khoaLai = () => { cache.put(khoa, JSON.stringify(tt), 900); };
  // Giá lệch nhiều → hỏi lại (nút ✅ Lưu / ↩️ Bỏ, xem viec "xn"); không lệch → lưu luôn
  const luuGia = (p, cu) => {
    if (canXacNhanGia_(cu, p.gia)) {
      cache.put(khoaXacNhan_(tin.chat.id, tin.from.id), JSON.stringify(p), 900);
      gui(`⚠️ Giá mới <b>${tienVN(p.gia)}</b> lệch nhiều so với giá cũ ${tienVN(cu)}. Lưu không?`,
        [[nutM_("✅ Lưu", "xn", "ok"), nutM_("↩️ Bỏ", "xn", "bo")]]);
      return true;
    }
    const [chuKq, phimKq] = apDungGia_(p, tenNguoi_(tin.from));
    gui(chuKq, phimKq);
    return true;
  };

  switch (tt.viec) {
    case "timDon": {
      const ds = docBang_(SHEET.DON_HANG).filter((d) => d.maDon).map(chuanHoaDon_);
      const ma = chu.toUpperCase();
      const mot = ds.find((d) => d.maDon === ma);
      if (mot) { gui(noiDungTinDon_(mot), banPhimDon_(mot.maDon, ["Đã giao", "Đã hủy"].includes(mot.trangThai) ? "da-xong" : "day-du").inline_keyboard); return true; }
      const so = chu.replace(/\D/g, "");
      const kq = so.length >= 3 ? ds.filter((d) => String(d.soDienThoai).endsWith(so)).slice(-10).reverse() : [];
      gui(kq.length ? `🔎 ${kq.length} đơn:\n` + kq.map((d) => `${dongDonNgan_(d)} · nhận ${h(d.ngayNhan)}`).join("\n") + "\n\nXem chi tiết: /don &lt;mã&gt;" : "Không tìm thấy đơn.");
      return true;
    }
    case "giaBanh": {
      const gia = docSoTien_(chu);
      if (soLoi(gia)) { khoaLai(); gui("Giá chưa đúng, nhập lại (vd 380000 hoặc 380k)."); return true; }
      const dong = dongTheoMa_(SHEET.BANH, "id", tt.ma);
      if (!dong) { gui(KHONG_THAY_MON); return true; }
      return luuGia({ loai: "giaBanh", ma: tt.ma, co: tt.co, gia }, docDong_(SHEET.BANH, dong)["gia" + tt.co]);
    }
    case "themCoBanh": {
      const [tenCo, giaChu] = chu.split("=").map((s) => s.trim());
      const gia = docSoTien_(giaChu);
      if (!tenCo || soLoi(gia) || gia < 1000) { khoaLai(); gui("Nhập dạng <code>Tên cỡ = Giá</code>, vd <code>24 cm = 650000</code>."); return true; }
      const dong = dongTheoMa_(SHEET.BANH, "id", tt.ma);
      if (!dong) { gui(KHONG_THAY_MON); return true; }
      const d = docDong_(SHEET.BANH, dong);
      const trong = dsSoCo_().find((i) => !d["co" + i]);
      if (!trong) { gui("Bánh đã đủ 5 cỡ."); return true; }
      ghiTruong_(SHEET.BANH, dong, "co" + trong, tenCo.slice(0, 40));
      ghiTruong_(SHEET.BANH, dong, "gia" + trong, gia);
      xoaCacheMenu_(); dongBoGiaVonAnToan_();
      ghiNhatKy_(tenNguoi_(tin.from), "Thêm cỡ bánh", d.ten, "", `${tenCo} = ${gia}`);
      gui(`✅ ${ai}: thêm cỡ <b>${h(tenCo)}</b> ${tienVN(gia)} cho ${h(d.ten)}`, theBanh_(dong)[1]);
      return true;
    }
    case "truongBanh": {
      const gt = chu === "-" ? "" : chu.slice(0, tt.truong === "nhan" ? 20 : 200);
      const dong = dongTheoMa_(SHEET.BANH, "id", tt.ma);
      if (!dong) { gui(KHONG_THAY_MON); return true; }
      const cu = docDong_(SHEET.BANH, dong)[tt.truong];
      ghiTruong_(SHEET.BANH, dong, tt.truong, gt);
      xoaCacheMenu_();
      ghiNhatKy_(tenNguoi_(tin.from), tt.truong === "nhan" ? "Sửa nhãn bánh" : "Sửa mô tả bánh", tt.ma, cu, gt);
      const [the, phim] = theBanh_(dong);
      gui(`✅ ${ai} đã sửa ${tt.truong === "nhan" ? "nhãn" : "mô tả"}\n\n` + the, phim);
      return true;
    }
    case "tb_ten": {
      if (!chu) { khoaLai(); return true; }
      const dsLoai = docBang_(SHEET.LOAI_BANH).filter((l) => l.id);
      cache.put(khoa, JSON.stringify({ viec: "tb_loai", ten: chu.slice(0, 80) }), 900);
      gui(`➕ <b>${h(chu)}</b> (2/4) – Chọn loại:`, dsLoai.map((l, i) => [nutM_(`${l.bieuTuong || ""} ${l.ten}`, "tbl", String(i))]));
      return true;
    }
    case "tb_co": {
      const dsCo = chu.split(";").map((s) => s.split("=").map((x) => x.trim())).filter(([t]) => t)
        .map(([t, g]) => [t, docSoTien_(g)]).slice(0, SO_CO_TOI_DA);
      if (!dsCo.length || dsCo.some(([, g]) => soLoi(g) || !g)) { khoaLai(); gui("Nhập dạng <code>16 cm = 350000; 20 cm = 480000</code>"); return true; }
      hoi(`➕ <b>${h(tt.ten)}</b> (4/4) – Mô tả ngắn (gõ <code>-</code> để bỏ qua):`, { ...tt, viec: "tb_moTa", dsCo }, "Cốt vani mềm, kem tươi, xoài cát Hòa Lộc");
      return true;
    }
    case "tb_moTa": {
      const daCo = new Set(docBang_(SHEET.BANH).map((b) => b.id));
      let id = taoMa_(tt.ten), n = 2;
      while (daCo.has(id)) id = `${taoMa_(tt.ten)}-${n++}`;
      const mon = { id, ten: tt.ten, loai: tt.loai, moTa: chu === "-" ? "" : chu.slice(0, 200), bieuTuong: tt.bieuTuong || "🎂", hien: "Có" };
      tt.dsCo.forEach(([t, g], i) => { mon["co" + (i + 1)] = t; mon["gia" + (i + 1)] = g; });
      const dong = themDong_(SHEET.BANH, mon);
      xoaCacheMenu_(); dongBoGiaVonAnToan_();
      ghiNhatKy_(tenNguoi_(tin.from), "Thêm bánh", tt.ten, "", tt.dsCo.map(([t, g]) => `${t}=${g}`).join("; "));
      const [the, phim] = theBanh_(dong);
      gui(`✅ ${ai} đã thêm bánh mới – đang hiện trên web.\n<i>Thêm ảnh, thành phần, ý nghĩa trong Sheet.</i>\n\n` + the, phim);
      return true;
    }
    case "giaKem": {
      const gia = docSoTien_(chu);
      if (soLoi(gia)) { khoaLai(); gui("Giá chưa đúng, nhập lại (vd 150000 hoặc 150k)."); return true; }
      const dong = dongTheoMa_(SHEET.BAN_KEM, "id", tt.ma);
      if (!dong) { gui(KHONG_THAY_MON); return true; }
      const d = docDong_(SHEET.BAN_KEM, dong);
      return luuGia({ loai: "giaKem", ma: tt.ma, co: tt.co, gia }, tt.co === 1 ? d.gia : d["gia" + tt.co]);
    }
    case "tk_ten": {
      if (!chu) { khoaLai(); return true; }
      hoi(`➕ <b>${h(chu)}</b> (2/3) – Giá:`, { viec: "tk_gia", ten: chu.slice(0, 80) }, "150000");
      return true;
    }
    case "tk_gia": {
      const gia = docSoTien_(chu);
      if (soLoi(gia) || !gia) { khoaLai(); gui("Giá chưa đúng, nhập lại."); return true; }
      hoi(`➕ <b>${h(tt.ten)}</b> (3/3) – Mô tả ngắn (gõ <code>-</code> để bỏ qua):`, { ...tt, viec: "tk_moTa", gia }, "Hoa tươi gói giấy Hàn Quốc");
      return true;
    }
    case "tk_moTa": {
      const daCo = new Set(docBang_(SHEET.BAN_KEM).map((k) => k.id));
      let id = taoMa_(tt.ten), n = 2;
      while (daCo.has(id)) id = `${taoMa_(tt.ten)}-${n++}`;
      const dong = themDong_(SHEET.BAN_KEM, { id, ten: tt.ten, gia: tt.gia, moTa: chu === "-" ? "" : chu.slice(0, 200), bieuTuong: "🌸", hien: "Có" });
      xoaCacheMenu_(); dongBoGiaVonAnToan_();
      ghiNhatKy_(tenNguoi_(tin.from), "Thêm phụ kiện", tt.ten, "", tt.gia);
      const [the, phim] = thePhuKien_(dong);
      gui(`✅ ${ai} đã thêm phụ kiện mới – đang hiện trên web.\n\n` + the, phim);
      return true;
    }
    case "caiDat": {
      let gt = chu;
      if (tt.ma === "khauHieu") {
        gt = chu === "-" ? "" : chu.slice(0, 120);
      } else if (tt.ma !== "thongBao") {
        gt = tt.ma === "phiGiaoHang" ? docSoTien_(chu) : Number(chu.replace(",", "."));
        // Giới hạn hợp lý cho từng mục (gõ nhầm không làm hỏng web)
        const [nho, lon] = { phanTramCoc: [0, 100], soNgayDatTruoc: [0, 60], phiGiaoHang: [0, 2000000] }[tt.ma] || [0, 1e9];
        if (soLoi(gt) || gt < nho || gt > lon || (tt.ma === "soNgayDatTruoc" && !Number.isInteger(gt))) {
          khoaLai(); gui(`Số chưa đúng (cho phép ${nho}–${lon.toLocaleString("vi-VN")}), nhập lại.`); return true;
        }
      } else gt = chu === "-" ? "" : chu.slice(0, 200);
      const cu = docCaiDat_()[tt.ma];
      ghiCaiDat_(tt.ma, gt);
      xoaCacheMenu_();
      ghiNhatKy_(tenNguoi_(tin.from), "Sửa cài đặt", tt.ma, cu, gt);
      const m = manHinhVung_("caidat");
      gui(`✅ ${ai} đã cập nhật.\n\n` + m.chu, m.phim);
      return true;
    }
    case "chiPhi": {
      const [khoan, tienChu] = chu.split(";").map((s) => s.trim());
      const soTien = docSoTien_(tienChu);
      if (!khoan || soLoi(soTien) || !soTien) { khoaLai(); gui("Nhập dạng <code>Tiền điện; 850000</code>"); return true; }
      const thang = Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "yyyy-MM");
      themDong_(SHEET.CHI_PHI_CO_DINH, { thang, khoan: khoan.slice(0, 100), soTien, ghiChu: `Ghi từ Telegram – ${tenNguoi_(tin.from)}` });
      ghiNhatKy_(tenNguoi_(tin.from), "Ghi chi phí", `${khoan} (${thang})`, "", soTien);
      gui(`✅ ${ai}: ghi chi phí <b>${h(khoan)}</b> ${tienVN(soTien)} vào tháng ${thang}`, [[nutM_("💸 Ghi thêm", "cp"), nutM_("📋 Chi phí tháng này", "cpl")]]);
      return true;
    }
    case "giaNL": {
      const gia = docSoTien_(chu);
      if (soLoi(gia) || !gia) { khoaLai(); gui("Giá chưa đúng, nhập lại."); return true; }
      const dong = dongTheoMa_(SHEET.NGUYEN_LIEU, "ma", tt.ma);
      if (!dong) { gui(KHONG_THAY_MON); return true; }
      return luuGia({ loai: "giaNL", ma: tt.ma, gia }, docDong_(SHEET.NGUYEN_LIEU, dong).giaMua);
    }
    case "themNL": {
      const p = chu.split(";").map((s) => s.trim());
      const gia = docSoTien_(p[3]), quyDoi = Number(String(p[4] || "").replace(",", "."));
      if (p.length < 6 || !p[0] || !p[1] || soLoi(gia) || !(quyDoi > 0)) { khoaLai(); gui("Cần đủ 6 phần: <code>Mã; Tên; Đơn vị mua; Giá mua; Quy đổi; Đơn vị dùng</code>"); return true; }
      const ma = p[0].toUpperCase().replace(/\s+/g, "-").slice(0, 20);
      if (docBang_(SHEET.NGUYEN_LIEU).some((d) => String(d.ma).toUpperCase() === ma)) { khoaLai(); gui(`Mã ${h(ma)} đã có, chọn mã khác.`); return true; }
      // Không dùng appendRow (cột giá đơn vị là công thức mảng) → ghi vào dòng trống đầu tiên
      const nl = laySheet_(SHEET.NGUYEN_LIEU);
      const cotA = nl.getRange(1, 1, Math.max(1, nl.getLastRow()), 1).getValues();
      let dong = cotA.length + 1;
      for (let i = 1; i < cotA.length; i++) if (cotA[i][0] === "") { dong = i + 1; break; }
      nl.getRange(dong, 1, 1, 6).setValues([[ma, p[1], p[2], gia, quyDoi, p[5]].map(chongCongThuc_)]);
      ghiTruong_(SHEET.NGUYEN_LIEU, dong, "ngayCapNhat", Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "dd/MM/yyyy"));
      ghiNhatKy_(tenNguoi_(tin.from), "Thêm nguyên liệu", `${p[1]} (${ma})`, "", `${gia}/${p[2]}`);
      gui(`✅ ${ai}: thêm nguyên liệu <b>${h(p[1])}</b> (${h(ma)}) – ${tienVN(gia)}/${h(p[2])} = ${Math.round((gia / quyDoi) * 100) / 100}đ/${h(p[5])}`,
        [[nutM_("🥚 Danh sách nguyên liệu", "nl", "0")]]);
      return true;
    }
  }
  return true;
}
