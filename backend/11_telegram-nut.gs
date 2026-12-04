/* =============================================================
   NÚT BẤM TRÊN TELEGRAM – ĐỔI TRẠNG THÁI ĐƠN KHÔNG CẦN MỞ SHEET
   -------------------------------------------------------------
   Mỗi tin "🎂 ĐƠN MỚI" có 4 nút: 💰 Đã nhận cọc · 👨‍🍳 Đang làm · 📦 Đã giao · ❌ Hủy
   Bấm → Sheet cập nhật (tick cọc, trạng thái, ghi "giờ + ai bấm" vào Ghi chú của tiệm)
       → tin nhắn trong nhóm sửa lại, hiện trạng thái mới cho cả nhóm.
   Lệnh nhắn bot: /homnay  /chuacoc  /don <mã đơn>  /xinquyen  /giup

   Cài đặt (menu 🎂 Tiệm bánh):
     📲 Bật nút bấm trên Telegram  – dán link Web App (.../exec) của Sheet này
     👤 Duyệt người được bấm nút   – sau khi người đó gõ /xinquyen trong nhóm
     👤 Xóa quyền bấm nút
     📲 Tắt nút bấm trên Telegram

   An toàn:
     - Chỉ người được chủ tiệm duyệt mới bấm / gõ lệnh được.
     - Link nhận lệnh có mã bí mật ngẫu nhiên (Telegram giữ, không ai khác biết).
     - Mỗi nút ghi kèm mã nhận diện Sheet → nút của Sheet test không đổi nhầm đơn Sheet chính.
     - 1 bot chỉ nối được với 1 Sheet. Bật ở Sheet nào thì nút bấm chạy với Sheet đó.
   ============================================================= */

const KHOA_NUT = {
  biMat: "TG_BI_MAT",           // mã bí mật trong link webhook
  link: "TG_LINK_WEBAPP",       // link .../exec của Sheet này
  duocBam: "TG_NGUOI_DUOC_BAM", // { "id": "Tên" } người được bấm
  xinQuyen: "TG_XIN_QUYEN",     // { "id": "Tên" } người đang xin quyền
};

// Việc của từng nút → trạng thái đơn
const VIEC_NUT = {
  coc: "Đã nhận cọc",
  lam: "Đang làm",
  giao: "Đã giao",
  huyok: "Đã hủy",
};

/* ---------- Gọi Telegram ---------- */
function goiTelegram_(phuongThuc, duLieu, token) {
  token = token || PropertiesService.getScriptProperties().getProperty(KHOA_TELEGRAM.token);
  if (!token) return { ok: false, description: "Chưa cài Telegram" };
  const phanHoi = UrlFetchApp.fetch(`https://api.telegram.org/bot${token}/${phuongThuc}`, {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify(duLieu || {}),
    muteHttpExceptions: true,
  });
  const kq = JSON.parse(phanHoi.getContentText() || "{}");
  if (!kq.ok && !/not modified/i.test(kq.description || "")) console.error(`Telegram ${phuongThuc}:`, kq.description);
  return kq;
}

// 6 ký tự đầu mã Google Sheet – gắn vào nút để biết nút thuộc Sheet nào
function maSheetNgan_() {
  return SpreadsheetApp.getActiveSpreadsheet().getId().slice(0, 6);
}

// Bàn phím dưới tin đơn. kieu: "day-du" | "xac-nhan-huy" | "da-xong"
function banPhimDon_(maDon, kieu) {
  const nut = (chu, viec) => ({ text: chu, callback_data: `tt|${maSheetNgan_()}|${maDon}|${viec}` });
  if (kieu === "xac-nhan-huy") return { inline_keyboard: [[nut("⚠️ Chắc chắn HỦY đơn", "huyok"), nut("↩️ Thôi", "mo")]] };
  if (kieu === "da-xong") return { inline_keyboard: [[nut("↩️ Đổi trạng thái (chủ tiệm)", "mo2")]] };
  return {
    inline_keyboard: [
      [nut("💰 Đã nhận cọc", "coc"), nut("👨‍🍳 Đang làm", "lam")],
      [nut("📦 Đã giao", "giao"), nut("❌ Hủy", "huy")],
    ],
  };
}

// Nút chỉ gắn vào tin đơn khi đã bật tính năng
function nutBamDangBat_() {
  return Boolean(PropertiesService.getScriptProperties().getProperty(KHOA_NUT.biMat));
}

/* ---------- Nhận yêu cầu từ Telegram (gọi từ doPost) ---------- */
function xuLyTelegram_(e) {
  let capNhat = {};
  try {
    const kho = PropertiesService.getScriptProperties();
    const biMat = kho.getProperty(KHOA_NUT.biMat);
    // Sai mã bí mật → trả chữ trống bằng ContentService. KHÔNG trả trang HTML (HtmlService):
    // trang HTML của Apps Script cho phép trình duyệt gọi hàm phía máy chủ (google.script.run).
    if (!biMat || e.parameter.tg !== biMat) return ContentService.createTextOutput("");

    capNhat = JSON.parse((e.postData && e.postData.contents) || "{}");
    // Telegram có thể gửi lại cùng 1 yêu cầu → chỉ xử lý 1 lần
    const cache = CacheService.getScriptCache();
    const khoa = "tgu_" + capNhat.update_id;
    if (cache.get(khoa)) return traLoiTelegram_();
    cache.put(khoa, "1", 21600);

    const tin = capNhat.message;
    // Nhóm vừa bật Chủ đề → Telegram chuyển sang mã nhóm mới: cập nhật để bot vẫn nhận lệnh từ nhóm
    if (tin && tin.migrate_from_chat_id && String(tin.migrate_from_chat_id) === String(kho.getProperty(KHOA_TELEGRAM.chatId))) {
      kho.setProperty(KHOA_TELEGRAM.chatId, String(tin.chat.id));
    }
    if (capNhat.callback_query) xuLyNutBam_(capNhat.callback_query);
    else if (tin && /^\//.test(tin.text || "")) xuLyLenh_(tin);
    // Trả lời câu hỏi nhập liệu (13_telegram-quan-ly.gs): CHỈ khi reply đúng tin của bot (reply tin đồng nghiệp không bị tính)
    else if (tin && tin.text && laTraLoiBot_(tin)) xuLyNhapLieu_(tin);
  } catch (err) {
    console.error("Xử lý Telegram lỗi", err);
    baoLoiHeThong_(err);
    const cq = capNhat && capNhat.callback_query;
    if (cq) {
      try { goiTelegram_("answerCallbackQuery", { callback_query_id: cq.id, text: "⚠️ Có lỗi, thử lại sau ít phút.", show_alert: true }); } catch (e2) { /* bỏ qua */ }
    }
  }
  return traLoiTelegram_();
}

// Tin này là reply vào 1 tin do CHÍNH bot gửi?
function laTraLoiBot_(tin) {
  const goc = tin.reply_to_message;
  const token = PropertiesService.getScriptProperties().getProperty(KHOA_TELEGRAM.token) || "";
  return Boolean(goc && goc.from && goc.from.is_bot && String(goc.from.id) === token.split(":")[0]);
}

// Trả lời Telegram mã 200 (HtmlService không bị chuyển hướng như ContentService)
function traLoiTelegram_() {
  return HtmlService.createHtmlOutput("ok");
}

function tenNguoi_(nguoi) {
  return [nguoi.first_name, nguoi.last_name].filter(Boolean).join(" ") || nguoi.username || String(nguoi.id);
}
function docDs_(khoa) {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(khoa) || "{}"); } catch (e) { return {}; }
}
function ghiDs_(khoa, ds) {
  PropertiesService.getScriptProperties().setProperty(khoa, JSON.stringify(ds));
}
// Quyền: { "id": { ten, vaiTro: "chu" | "nv" } }. Bản cũ lưu { "id": "Tên" } → coi là chủ (giữ như trước).
//   chu = chủ tiệm: mọi việc (menu bánh, giá, báo cáo lãi lỗ, cài đặt, tự động, mở lại đơn đã xong)
//   nv  = nhân viên: xem đơn, đổi trạng thái đơn đang làm, tìm đơn
function thongTinQuyen_(nguoi) {
  const v = nguoi && docDs_(KHOA_NUT.duocBam)[String(nguoi.id)];
  if (!v) return null;
  return typeof v === "string" ? { ten: v, vaiTro: "chu" } : v;
}
function duocPhep_(nguoi) {
  return Boolean(thongTinQuyen_(nguoi));
}
function laChu_(nguoi) {
  const q = thongTinQuyen_(nguoi);
  return Boolean(q && q.vaiTro === "chu");
}
function tenVaiTro_(v) {
  return typeof v === "string" ? `${v} (chủ)` : `${v.ten} (${v.vaiTro === "chu" ? "chủ" : "nhân viên"})`;
}
// Bot chỉ làm việc trong nhóm của tiệm (đã cài) hoặc chat riêng với người được duyệt
function dungNhom_(chat) {
  if (!chat) return false;
  if (chat.type === "private") return true;
  return String(chat.id) === String(PropertiesService.getScriptProperties().getProperty(KHOA_TELEGRAM.chatId));
}

/* ---------- Bấm nút ---------- */
function xuLyNutBam_(cq) {
  const traLoi = (chu, canhBao) => goiTelegram_("answerCallbackQuery", { callback_query_id: cq.id, text: chu, show_alert: Boolean(canhBao) });
  const tachData = String(cq.data || "").split("|");
  const [loai, maSheet, maDon, viec] = tachData;
  if (!["tt", "cd", "m"].includes(loai) || !cq.message) return traLoi("");
  if (maSheet !== maSheetNgan_()) return traLoi("Nút này thuộc Sheet khác (bản test?) – không đổi được ở đây.", true);
  if (!duocPhep_(cq.from)) return traLoi("⛔ Bạn chưa được cấp quyền. Gõ /xinquyen trong nhóm để xin.", true);
  if (!dungNhom_(cq.message.chat)) return traLoi("⛔ Bot chỉ dùng trong nhóm của tiệm.", true);

  // Menu quản lý theo vùng (13_telegram-quan-ly.gs)
  if (loai === "m") return xuLyMenuBam_(cq, tachData.slice(2));

  // Công tắc tự động (lệnh /tudong): cd|<sheet>|nhac  hoặc  cd|<sheet>|huy
  if (loai === "cd") {
    const congTac = maDon; // vị trí thứ 3 = tên công tắc
    if (!KHOA_TU_DONG[congTac]) return traLoi("");
    if (!laChu_(cq.from)) return traLoi("⛔ Chỉ chủ tiệm bật/tắt được.", true);
    const batMoi = !congTacBat_(congTac);
    datCongTac_(congTac, batMoi);
    ghiNhatKy_(tenNguoi_(cq.from), congTac === "nhac" ? "Nhắc cọc" : "Tự hủy đơn", "Tự động", batMoi ? "TẮT" : "BẬT", batMoi ? "BẬT" : "TẮT");
    const luc = Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "dd/MM HH:mm");
    goiTelegram_("editMessageText", {
      chat_id: cq.message.chat.id, message_id: cq.message.message_id, parse_mode: "HTML",
      text: noiDungTuDong_() + `

👤 ${maHoaHtml_(tenNguoi_(cq.from))} ${batMoi ? "bật" : "tắt"} ${congTac === "nhac" ? "nhắc cọc" : "tự hủy"} lúc ${luc}`,
      reply_markup: banPhimTuDong_(),
    });
    return traLoi(`${congTac === "nhac" ? "Nhắc cọc" : "Tự hủy"}: ${batMoi ? "BẬT" : "TẮT"}`);
  }

  const tin = { chat_id: cq.message.chat.id, message_id: cq.message.message_id };

  // Chỉ đổi bàn phím, chưa đụng Sheet
  if (viec === "huy") {
    goiTelegram_("editMessageReplyMarkup", { ...tin, reply_markup: banPhimDon_(maDon, "xac-nhan-huy") });
    return traLoi("Bấm \"Chắc chắn HỦY\" để hủy đơn");
  }
  if (viec === "mo" || viec === "mo2") {
    if (viec === "mo2" && !laChu_(cq.from)) return traLoi("⛔ Đơn đã kết thúc – chỉ chủ tiệm mở lại được.", true);
    goiTelegram_("editMessageReplyMarkup", { ...tin, reply_markup: banPhimDon_(maDon, "day-du") });
    return traLoi("");
  }

  const trangThai = VIEC_NUT[viec];
  if (!trangThai) return traLoi("");
  const kq = capNhatTrangThaiDon_(maDon, viec, tenNguoi_(cq.from), laChu_(cq.from));
  if (!kq.ok) return traLoi(kq.loi, true);

  goiTelegram_("editMessageText", {
    ...tin,
    text: noiDungTinDon_(kq.don),
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: banPhimDon_(maDon, ["giao", "huyok"].includes(viec) ? "da-xong" : "day-du"),
  });
  traLoi(`✅ ${maDon}: ${kq.don.trangThai}`);
}

// Đổi trạng thái 1 đơn trong Sheet. viec: coc | lam | giao | huyok
// Đơn đã "Đã giao" / "Đã hủy" chỉ chủ tiệm đổi lại được (laChuTiem).
function capNhatTrangThaiDon_(maDon, viec, nguoi, laChuTiem) {
  const khoa = LockService.getScriptLock();
  if (!khoa.tryLock(10000)) return { ok: false, loi: "Hệ thống đang bận, bấm lại sau vài giây." };
  try {
    const sheet = laySheet_(SHEET.DON_HANG);
    const o = sheet.getRange("A:A").createTextFinder(maDon).matchEntireCell(true).findNext();
    if (!o) return { ok: false, loi: `Không thấy đơn ${maDon} trong Sheet.` };
    const dong = o.getRow();
    const oTrangThai = sheet.getRange(dong, viTriCot_("trangThai"));
    const cu = String(oTrangThai.getValue());
    let moi = VIEC_NUT[viec];
    if (["Đã giao", "Đã hủy"].includes(cu) && !laChuTiem) {
      return { ok: false, loi: `Đơn ${maDon} đang "${cu}" – chỉ chủ tiệm đổi lại được.` };
    }

    if (viec === "coc") {
      sheet.getRange(dong, viTriCot_("daNhanCoc")).setValue(true);
      // Đơn đã ở bước sau (Đang làm, Đã giao) thì chỉ tick cọc, giữ trạng thái
      if (!["Mới", "Đã xác nhận", "Đã hủy", ""].includes(cu)) moi = cu;
    }
    oTrangThai.setValue(moi);

    const luc = Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "dd/MM HH:mm");
    const oGhiChu = sheet.getRange(dong, viTriCot_("ghiChuTiem"));
    let ghiChu = String(oGhiChu.getValue() || "");
    if (ghiChu.length > 1500) ghiChu = "…" + ghiChu.slice(-1200); // ô không phình mãi (đủ lịch sử ở sheet Nhat ky)
    oGhiChu.setValue(chongCongThuc_(`${ghiChu ? ghiChu + " | " : ""}${luc} ${nguoi}: ${viec === "coc" ? "Đã nhận cọc" : moi}`));
    ghiNhatKy_(nguoi, viec === "coc" ? "Nhận cọc" : "Đổi trạng thái đơn", maDon, cu, viec === "coc" ? "Đã nhận cọc" : moi);

    const don = docDong_(SHEET.DON_HANG, dong);
    don.nguoiCapNhat = `${nguoi}, ${luc}`;
    return { ok: true, don: chuanHoaDon_(don) };
  } finally {
    khoa.releaseLock();
  }
}

// Đơn đọc từ Sheet → đúng kiểu để in tin nhắn
function chuanHoaDon_(don) {
  ["tamTinh", "tienBanh", "tienKem", "phiGiao", "tienCoc"].forEach((t) => (don[t] = Number(don[t]) || 0));
  don.ngayNhan = dinhDangNgay_(don.ngayNhan);
  don.gioNhan = dinhDangGio_(don.gioNhan);
  don.daNhanCoc = don.daNhanCoc === true || laCo_(don.daNhanCoc);
  return don;
}

// Tin đơn + dòng trạng thái hiện tại
function noiDungTinDon_(don) {
  const bieuTuong = { "Mới": "🆕", "Đã xác nhận": "☎️", "Đã nhận cọc": "💰", "Đang làm": "👨‍🍳", "Đã giao": "📦", "Đã hủy": "❌" };
  return noiDungTelegram_(don) +
    `\n\n📌 <b>Trạng thái: ${maHoaHtml_(don.trangThai)}</b> ${bieuTuong[don.trangThai] || ""}` +
    `\n💳 Cọc: ${don.daNhanCoc ? "✅ đã nhận" : "⏳ chưa nhận"}` +
    (don.nguoiCapNhat ? `\n👤 ${maHoaHtml_(don.nguoiCapNhat)}` : "");
}

/* ---------- Lệnh nhắn bot ---------- */
function xuLyLenh_(tin) {
  const [dau, ...phanSau] = tin.text.trim().split(/\s+/);
  const lenh = dau.split("@")[0].toLowerCase();
  const thread = tin.is_topic_message ? tin.message_thread_id : undefined; // trả lời đúng chủ đề đang gõ
  const gui = (chu, banPhim) =>
    goiTelegram_("sendMessage", Object.assign(
      { chat_id: tin.chat.id, text: chu, parse_mode: "HTML", disable_web_page_preview: true, reply_markup: banPhim },
      thread ? { message_thread_id: thread } : {}));

  if (lenh === "/xinquyen") {
    if (duocPhep_(tin.from)) return gui("Bạn đã có quyền rồi 👍");
    if (tin.chat.type === "private" || !dungNhom_(tin.chat)) return; // chỉ nhận trong nhóm của tiệm, nơi khác im lặng
    const ds = docDs_(KHOA_NUT.xinQuyen);
    if (!ds[String(tin.from.id)] && Object.keys(ds).length >= 20) return gui("Danh sách xin quyền đã đầy – nhờ chủ tiệm duyệt trước.");
    ds[String(tin.from.id)] = tenNguoi_(tin.from).slice(0, 60);
    ghiDs_(KHOA_NUT.xinQuyen, ds);
    return gui(`📝 ${maHoaHtml_(tenNguoi_(tin.from))} đã xin quyền.\nChủ tiệm vào Sheet: 🎂 Tiệm bánh → 👤 Duyệt người được bấm nút.`);
  }
  if (!["/homnay", "/chuacoc", "/don", "/tudong", "/giup", "/start", "/menu", "/taovung", "/ganvung", "/trangthai"].includes(lenh)) return; // lệnh lạ → im lặng
  if (!duocPhep_(tin.from)) return gui("⛔ Bạn chưa được cấp quyền. Gõ /xinquyen trong nhóm của tiệm để xin.");
  if (!dungNhom_(tin.chat)) return gui("⛔ Bot chỉ dùng trong nhóm của tiệm hoặc chat riêng với bot.");
  const chu = laChu_(tin.from);
  const CHI_CHU = ["/tudong", "/taovung", "/ganvung", "/trangthai"];
  if (CHI_CHU.includes(lenh) && !chu) return gui("⛔ Lệnh này chỉ dành cho chủ tiệm.");
  if (["/menu", "/taovung", "/ganvung"].includes(lenh)) return xuLyLenhQuanLy_(tin, lenh, phanSau);

  if (lenh === "/giup" || lenh === "/start") {
    return gui("<b>Lệnh của bot BaRen</b>\n/homnay – đơn nhận bánh hôm nay\n/chuacoc – đơn chưa nhận cọc\n/don DB261205-003 – xem 1 đơn + nút đổi trạng thái\n/menu – " +
      (chu ? "quản lý theo vùng: đơn, menu bánh, báo cáo, cài đặt\n/tudong – bật/tắt nhắc cọc &amp; tự hủy đơn\n/taovung – tạo chủ đề cho từng vùng\n/trangthai – tình trạng bot, lịch quét, người có quyền"
        : "xem đơn hôm nay / ngày mai / chưa cọc, tìm đơn") +
      "\n/xinquyen – xin quyền bấm nút");
  }

  if (lenh === "/tudong") return gui(noiDungTuDong_(), banPhimTuDong_());

  if (lenh === "/trangthai") {
    const wh = goiTelegram_("getWebhookInfo", {}).result || {};
    const nguoi = Object.values(docDs_(KHOA_NUT.duocBam)).map(tenVaiTro_);
    return gui(`<b>⚙️ Trạng thái bot</b>\n📄 Sheet: ${maHoaHtml_(SpreadsheetApp.getActiveSpreadsheet().getName())}\n` +
      `🔗 Nút bấm: ${wh.url ? "✅ đang nối" : "❌ chưa bật"} · chờ ${wh.pending_update_count || 0}` +
      (wh.last_error_message ? `\n❗ Lỗi gần nhất: ${maHoaHtml_(wh.last_error_message)}` : "") +
      `\n👤 Có quyền: ${maHoaHtml_(nguoi.join(", ") || "chưa có")}\n\n` + noiDungTuDong_());
  }

  if (lenh === "/don") {
    const ma = String(phanSau[0] || "").toUpperCase();
    if (!ma) return gui("Gõ kèm mã đơn, vd: /don DB261205-003");
    const sheet = laySheet_(SHEET.DON_HANG);
    const o = sheet.getRange("A:A").createTextFinder(ma).matchEntireCell(true).findNext();
    if (!o) return gui(`Không thấy đơn ${maHoaHtml_(ma)}.`);
    const don = chuanHoaDon_(docDong_(SHEET.DON_HANG, o.getRow()));
    const xong = ["Đã giao", "Đã hủy"].includes(don.trangThai);
    return gui(noiDungTinDon_(don), banPhimDon_(don.maDon, xong ? "da-xong" : "day-du"));
  }

  // /homnay, /chuacoc: đọc cả bảng đơn
  const dsDon = docBang_(SHEET.DON_HANG).filter((d) => d.maDon).map(chuanHoaDon_);
  const dong = (d) => `• <b>${maHoaHtml_(d.gioNhan)}</b> ${maHoaHtml_(d.maDon)} – ${maHoaHtml_(d.hoTen)} – ${maHoaHtml_(d.trangThai)}${d.daNhanCoc ? "" : " · ⏳ chưa cọc"}`;

  if (lenh === "/homnay") {
    const homNay = Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "yyyy-MM-dd");
    const ds = dsDon.filter((d) => d.ngayNhan === homNay && d.trangThai !== "Đã hủy")
      .sort((a, b) => String(a.gioNhan).localeCompare(String(b.gioNhan)));
    return gui(ds.length ? `📅 <b>Hôm nay ${ds.length} đơn</b>\n` + ds.slice(0, 30).map(dong).join("\n") + "\n\nXem + đổi trạng thái: /don &lt;mã đơn&gt;" : "📅 Hôm nay không có đơn nhận bánh.");
  }

  if (lenh === "/chuacoc") {
    const ds = dsDon.filter((d) => !d.daNhanCoc && ["Mới", "Đã xác nhận"].includes(d.trangThai) && d.tienCoc > 0)
      .sort((a, b) => (a.ngayNhan + a.gioNhan).localeCompare(b.ngayNhan + b.gioNhan));
    return gui(ds.length
      ? `⏳ <b>${ds.length} đơn chưa cọc</b>\n` + ds.slice(0, 30).map((d) => `${dong(d)} · nhận ${maHoaHtml_(d.ngayNhan)} · cọc ${Number(d.tienCoc).toLocaleString("vi-VN")}đ`).join("\n")
      : "✅ Không có đơn nào đang chờ cọc.");
  }
}

/* ---------- Menu cài đặt trong Sheet ---------- */
function caiNutTelegram() {
  chiTrongSheet_();
  const ui = SpreadsheetApp.getUi();
  const kho = PropertiesService.getScriptProperties();
  if (!kho.getProperty(KHOA_TELEGRAM.token)) {
    ui.alert("Cần cài báo đơn Telegram trước: 🎂 → 🔔 Cài báo đơn qua Telegram.");
    return;
  }
  const hoi = ui.prompt(
    "📲 Bật nút bấm trên Telegram",
    "Dán link Web App của CHÍNH Sheet này (dạng https://script.google.com/macros/s/.../exec).\n" +
      "Sheet chính = linkBackend, Sheet test = linkBackendTest trong cau-hinh.js.\n\n" +
      "Lưu ý: 1 bot chỉ nối với 1 Sheet – bật ở đây thì Sheet kia không nhận nút bấm nữa.",
    ui.ButtonSet.OK_CANCEL);
  if (hoi.getSelectedButton() !== ui.Button.OK) return;
  const link = hoi.getResponseText().trim();
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(link)) {
    ui.alert("Link chưa đúng. Phải bắt đầu bằng https://script.google.com/macros/s/ và kết thúc bằng /exec");
    return;
  }
  const biMat = Utilities.getUuid().replace(/-/g, "");
  kho.setProperty(KHOA_NUT.biMat, biMat);
  kho.setProperty(KHOA_NUT.link, link);
  const kq = datWebhook_();
  if (!kq.ok) {
    kho.deleteProperty(KHOA_NUT.biMat);
    ui.alert("Telegram từ chối: " + (kq.description || "không rõ") + "\nKiểm tra lại link và thử lại.");
    return;
  }
  goiTelegram_("setMyCommands", {
    commands: [
      { command: "menu", description: "Quản lý: đơn, menu bánh, báo cáo, cài đặt" },
      { command: "homnay", description: "Đơn nhận bánh hôm nay" },
      { command: "chuacoc", description: "Đơn chưa nhận cọc" },
      { command: "don", description: "Xem 1 đơn: /don DB261205-003" },
      { command: "xinquyen", description: "Xin quyền bấm nút" },
      { command: "tudong", description: "Bật/tắt nhắc cọc & tự hủy đơn (chủ)" },
      { command: "trangthai", description: "Tình trạng bot, người có quyền (chủ)" },
      { command: "giup", description: "Danh sách lệnh" },
    ],
  });
  ui.alert(
    "✅ Đã bật nút bấm.\n\nBước tiếp theo:\n" +
      "1. Trong nhóm Telegram, từng người cần quyền gõ: /xinquyen\n" +
      "2. Quay lại đây: 🎂 → 👤 Duyệt người được bấm nút\n" +
      "3. Thử: gõ /giup trong nhóm.\n\nĐơn mới từ giờ sẽ có nút bấm (đơn cũ: gõ /don <mã đơn>).");
}

// Đặt (hoặc đặt lại) webhook theo link + mã bí mật đã lưu. token: dùng khi vừa đổi bot.
function datWebhook_(token) {
  const kho = PropertiesService.getScriptProperties();
  const biMat = kho.getProperty(KHOA_NUT.biMat), link = kho.getProperty(KHOA_NUT.link);
  if (!biMat || !link) return { ok: false, description: "Chưa bật nút bấm" };
  return goiTelegram_("setWebhook", {
    url: `${link}?tg=${biMat}`,
    allowed_updates: ["message", "callback_query"],
    drop_pending_updates: true,
  }, token);
}

// Xem Telegram có gọi được Sheet không (lỗi gần nhất, số yêu cầu đang chờ)
function kiemTraNutTelegram() {
  chiTrongSheet_();
  const kq = goiTelegram_("getWebhookInfo", {});
  const r = kq.result || {};
  const biMat = PropertiesService.getScriptProperties().getProperty(KHOA_NUT.biMat);
  const dungSheet = Boolean(biMat && String(r.url || "").includes(biMat));
  const nguoi = Object.values(docDs_(KHOA_NUT.duocBam)).map(tenVaiTro_);
  thongBaoChoChu_(
    `Nút bấm: ${r.url ? (dungSheet ? "✅ đang nối với Sheet NÀY" : "⚠️ đang nối với Sheet KHÁC") : "❌ chưa bật"}\n` +
    `Yêu cầu đang chờ: ${r.pending_update_count || 0}\n` +
    `Lỗi gần nhất: ${r.last_error_message ? r.last_error_message + " (" + new Date(r.last_error_date * 1000).toLocaleString("vi-VN") + ")" : "không có"}\n` +
    `Người được bấm: ${nguoi.length ? nguoi.join(", ") : "chưa có ai"}`);
}

function tatNutTelegram() {
  chiTrongSheet_();
  goiTelegram_("deleteWebhook", { drop_pending_updates: true });
  PropertiesService.getScriptProperties().deleteProperty(KHOA_NUT.biMat);
  thongBaoChoChu_("Đã tắt nút bấm. Tin đơn mới không còn nút; bấm nút ở tin cũ sẽ không có tác dụng.");
}

function duyetNguoiBam() {
  chiTrongSheet_();
  const ui = SpreadsheetApp.getUi();
  const xin = docDs_(KHOA_NUT.xinQuyen);
  const ids = Object.keys(xin);
  if (!ids.length) {
    ui.alert("Chưa có ai xin quyền. Người cần quyền gõ /xinquyen trong nhóm Telegram rồi chạy lại mục này.");
    return;
  }
  const hoi = ui.prompt("👤 Duyệt người được bấm nút",
    ids.map((id, i) => `${i + 1}. ${xin[id]}`).join("\n") +
      "\n\nGõ số người được duyệt (vd: 1 hoặc 1,3) → quyền NHÂN VIÊN (xem đơn, đổi trạng thái).\n" +
      "Thêm chữ c sau số để cấp quyền CHỦ (sửa giá, cài đặt, xem lãi lỗ), vd: 1c,3\nĐể trống + OK = từ chối hết.",
    ui.ButtonSet.OK_CANCEL);
  if (hoi.getSelectedButton() !== ui.Button.OK) return;
  const duocBam = docDs_(KHOA_NUT.duocBam);
  const ten = [];
  hoi.getResponseText().split(/[,\s]+/).forEach((phan) => {
    const m = phan.trim().match(/^(\d+)(c?)$/i);
    const n = m ? Number(m[1]) : 0;
    if (n < 1 || n > ids.length) return;
    const id = ids[n - 1];
    const vaiTro = m[2] ? "chu" : "nv";
    duocBam[id] = { ten: xin[id], vaiTro };
    ten.push(`${xin[id]} (${vaiTro === "chu" ? "chủ" : "nhân viên"})`);
    ghiNhatKy_("Chủ (Sheet)", "Duyệt quyền", xin[id], "", vaiTro === "chu" ? "chủ" : "nhân viên");
  });
  ghiDs_(KHOA_NUT.duocBam, duocBam);
  ghiDs_(KHOA_NUT.xinQuyen, {}); // xử lý xong danh sách xin
  if (ten.length) guiTelegram_(`✅ Đã cấp quyền bấm nút cho: ${maHoaHtml_(ten.join(", "))}`);
  ui.alert(ten.length ? `Đã duyệt: ${ten.join(", ")}` : "Không duyệt ai.");
}

function xoaQuyenBam() {
  chiTrongSheet_();
  const ui = SpreadsheetApp.getUi();
  const duocBam = docDs_(KHOA_NUT.duocBam);
  const ids = Object.keys(duocBam);
  if (!ids.length) { ui.alert("Chưa có ai được cấp quyền."); return; }
  const hoi = ui.prompt("👤 Xóa quyền bấm nút",
    ids.map((id, i) => `${i + 1}. ${tenVaiTro_(duocBam[id])}`).join("\n") + "\n\nGõ số người cần XÓA quyền (vd: 2 hoặc 1,3).",
    ui.ButtonSet.OK_CANCEL);
  if (hoi.getSelectedButton() !== ui.Button.OK) return;
  const xoa = hoi.getResponseText().split(/[,\s]+/).map(Number).filter((n) => n >= 1 && n <= ids.length);
  const ten = xoa.map((n) => { const id = ids[n - 1]; const t = tenVaiTro_(duocBam[id]); delete duocBam[id]; return t; });
  ghiDs_(KHOA_NUT.duocBam, duocBam);
  ten.forEach((t) => ghiNhatKy_("Chủ (Sheet)", "Xóa quyền", t, "", ""));
  ui.alert(ten.length ? `Đã xóa quyền: ${ten.join(", ")}` : "Không xóa ai.");
}

// Đổi vai trò chủ ↔ nhân viên cho người đã được duyệt
function doiVaiTro() {
  chiTrongSheet_();
  const ui = SpreadsheetApp.getUi();
  const duocBam = docDs_(KHOA_NUT.duocBam);
  const ids = Object.keys(duocBam);
  if (!ids.length) { ui.alert("Chưa có ai được cấp quyền."); return; }
  const hoi = ui.prompt("👤 Đổi vai trò chủ / nhân viên",
    ids.map((id, i) => `${i + 1}. ${tenVaiTro_(duocBam[id])}`).join("\n") +
      "\n\nGõ số người cần ĐỔI vai trò (chủ ↔ nhân viên), vd: 2 hoặc 1,3.\n" +
      "Chủ: sửa giá, cài đặt, xem lãi lỗ, bật/tắt tự động. Nhân viên: xem đơn, đổi trạng thái đơn.",
    ui.ButtonSet.OK_CANCEL);
  if (hoi.getSelectedButton() !== ui.Button.OK) return;
  const doi = hoi.getResponseText().split(/[,\s]+/).map(Number).filter((n) => n >= 1 && n <= ids.length);
  const kq = doi.map((n) => {
    const id = ids[n - 1];
    const cu = typeof duocBam[id] === "string" ? { ten: duocBam[id], vaiTro: "chu" } : duocBam[id];
    duocBam[id] = { ten: cu.ten, vaiTro: cu.vaiTro === "chu" ? "nv" : "chu" };
    ghiNhatKy_("Chủ (Sheet)", "Đổi vai trò", cu.ten, cu.vaiTro, duocBam[id].vaiTro);
    return tenVaiTro_(duocBam[id]);
  });
  ghiDs_(KHOA_NUT.duocBam, duocBam);
  ui.alert(kq.length ? `Đã đổi: ${kq.join(", ")}` : "Không đổi ai.");
}
