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
function goiTelegram(phuongThuc, duLieu, token) {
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
function maSheetNgan() {
  return SpreadsheetApp.getActiveSpreadsheet().getId().slice(0, 6);
}

// Bàn phím dưới tin đơn. kieu: "day-du" | "xac-nhan-huy" | "da-xong"
function banPhimDon(maDon, kieu) {
  const nut = (chu, viec) => ({ text: chu, callback_data: `tt|${maSheetNgan()}|${maDon}|${viec}` });
  if (kieu === "xac-nhan-huy") return { inline_keyboard: [[nut("⚠️ Chắc chắn HỦY đơn", "huyok"), nut("↩️ Thôi", "mo")]] };
  if (kieu === "da-xong") return { inline_keyboard: [[nut("↩️ Đổi trạng thái", "mo")]] };
  return {
    inline_keyboard: [
      [nut("💰 Đã nhận cọc", "coc"), nut("👨‍🍳 Đang làm", "lam")],
      [nut("📦 Đã giao", "giao"), nut("❌ Hủy", "huy")],
    ],
  };
}

// Nút chỉ gắn vào tin đơn khi đã bật tính năng
function nutBamDangBat() {
  return Boolean(PropertiesService.getScriptProperties().getProperty(KHOA_NUT.biMat));
}

/* ---------- Nhận yêu cầu từ Telegram (gọi từ doPost) ---------- */
function xuLyTelegram(e) {
  try {
    const kho = PropertiesService.getScriptProperties();
    const biMat = kho.getProperty(KHOA_NUT.biMat);
    if (!biMat || e.parameter.tg !== biMat) return traLoiTelegram(); // sai mã bí mật → bỏ qua

    const capNhat = JSON.parse((e.postData && e.postData.contents) || "{}");
    // Telegram có thể gửi lại cùng 1 yêu cầu → chỉ xử lý 1 lần
    const cache = CacheService.getScriptCache();
    const khoa = "tgu_" + capNhat.update_id;
    if (cache.get(khoa)) return traLoiTelegram();
    cache.put(khoa, "1", 21600);

    const tin = capNhat.message;
    if (capNhat.callback_query) xuLyNutBam(capNhat.callback_query);
    else if (tin && /^\//.test(tin.text || "")) xuLyLenh(tin);
    else if (tin && tin.reply_to_message && tin.text) xuLyNhapLieu(tin); // trả lời câu hỏi nhập liệu (13_telegram-quan-ly.gs)
  } catch (err) {
    console.error("Xử lý Telegram lỗi", err);
  }
  return traLoiTelegram();
}

// Trả lời Telegram mã 200 (HtmlService không bị chuyển hướng như ContentService)
function traLoiTelegram() {
  return HtmlService.createHtmlOutput("ok");
}

function tenNguoi(nguoi) {
  return [nguoi.first_name, nguoi.last_name].filter(Boolean).join(" ") || nguoi.username || String(nguoi.id);
}
function docDs(khoa) {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(khoa) || "{}"); } catch (e) { return {}; }
}
function ghiDs(khoa, ds) {
  PropertiesService.getScriptProperties().setProperty(khoa, JSON.stringify(ds));
}
function duocPhep(nguoi) {
  return Boolean(nguoi && docDs(KHOA_NUT.duocBam)[String(nguoi.id)]);
}

/* ---------- Bấm nút ---------- */
function xuLyNutBam(cq) {
  const traLoi = (chu, canhBao) => goiTelegram("answerCallbackQuery", { callback_query_id: cq.id, text: chu, show_alert: Boolean(canhBao) });
  const tachData = String(cq.data || "").split("|");
  const [loai, maSheet, maDon, viec] = tachData;
  if (!["tt", "cd", "m"].includes(loai) || !cq.message) return traLoi("");
  if (maSheet !== maSheetNgan()) return traLoi("Nút này thuộc Sheet khác (bản test?) – không đổi được ở đây.", true);
  if (!duocPhep(cq.from)) return traLoi("⛔ Bạn chưa được cấp quyền. Gõ /xinquyen trong nhóm để xin.", true);

  // Menu quản lý theo vùng (13_telegram-quan-ly.gs)
  if (loai === "m") return xuLyMenuBam(cq, tachData.slice(2));

  // Công tắc tự động (lệnh /tudong): cd|<sheet>|nhac  hoặc  cd|<sheet>|huy
  if (loai === "cd") {
    const congTac = maDon; // vị trí thứ 3 = tên công tắc
    if (!KHOA_TU_DONG[congTac]) return traLoi("");
    const batMoi = !congTacBat(congTac);
    datCongTac(congTac, batMoi);
    const luc = Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "dd/MM HH:mm");
    goiTelegram("editMessageText", {
      chat_id: cq.message.chat.id, message_id: cq.message.message_id, parse_mode: "HTML",
      text: noiDungTuDong() + `

👤 ${maHoaHtml(tenNguoi(cq.from))} ${batMoi ? "bật" : "tắt"} ${congTac === "nhac" ? "nhắc cọc" : "tự hủy"} lúc ${luc}`,
      reply_markup: banPhimTuDong(),
    });
    return traLoi(`${congTac === "nhac" ? "Nhắc cọc" : "Tự hủy"}: ${batMoi ? "BẬT" : "TẮT"}`);
  }

  const tin = { chat_id: cq.message.chat.id, message_id: cq.message.message_id };

  // Chỉ đổi bàn phím, chưa đụng Sheet
  if (viec === "huy") {
    goiTelegram("editMessageReplyMarkup", { ...tin, reply_markup: banPhimDon(maDon, "xac-nhan-huy") });
    return traLoi("Bấm \"Chắc chắn HỦY\" để hủy đơn");
  }
  if (viec === "mo") {
    goiTelegram("editMessageReplyMarkup", { ...tin, reply_markup: banPhimDon(maDon, "day-du") });
    return traLoi("");
  }

  const trangThai = VIEC_NUT[viec];
  if (!trangThai) return traLoi("");
  const kq = capNhatTrangThaiDon(maDon, viec, tenNguoi(cq.from));
  if (!kq.ok) return traLoi(kq.loi, true);

  goiTelegram("editMessageText", {
    ...tin,
    text: noiDungTinDon(kq.don),
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: banPhimDon(maDon, ["giao", "huyok"].includes(viec) ? "da-xong" : "day-du"),
  });
  traLoi(`✅ ${maDon}: ${kq.don.trangThai}`);
}

// Đổi trạng thái 1 đơn trong Sheet. viec: coc | lam | giao | huyok
function capNhatTrangThaiDon(maDon, viec, nguoi) {
  const khoa = LockService.getScriptLock();
  if (!khoa.tryLock(10000)) return { ok: false, loi: "Hệ thống đang bận, bấm lại sau vài giây." };
  try {
    const sheet = laySheet(SHEET.DON_HANG);
    const o = sheet.getRange("A:A").createTextFinder(maDon).matchEntireCell(true).findNext();
    if (!o) return { ok: false, loi: `Không thấy đơn ${maDon} trong Sheet.` };
    const dong = o.getRow();
    const oTrangThai = sheet.getRange(dong, viTriCot("trangThai"));
    const cu = String(oTrangThai.getValue());
    let moi = VIEC_NUT[viec];

    if (viec === "coc") {
      sheet.getRange(dong, viTriCot("daNhanCoc")).setValue(true);
      // Đơn đã ở bước sau (Đang làm, Đã giao) thì chỉ tick cọc, giữ trạng thái
      if (!["Mới", "Đã xác nhận", "Đã hủy", ""].includes(cu)) moi = cu;
    }
    oTrangThai.setValue(moi);

    const luc = Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "dd/MM HH:mm");
    const oGhiChu = sheet.getRange(dong, viTriCot("ghiChuTiem"));
    const ghiChu = String(oGhiChu.getValue() || "");
    oGhiChu.setValue(chongCongThuc(`${ghiChu ? ghiChu + " | " : ""}${luc} ${nguoi}: ${viec === "coc" ? "Đã nhận cọc" : moi}`));

    const don = docDong(SHEET.DON_HANG, dong);
    don.nguoiCapNhat = `${nguoi}, ${luc}`;
    return { ok: true, don: chuanHoaDon(don) };
  } finally {
    khoa.releaseLock();
  }
}

// Đơn đọc từ Sheet → đúng kiểu để in tin nhắn
function chuanHoaDon(don) {
  ["tamTinh", "tienBanh", "tienKem", "phiGiao", "tienCoc"].forEach((t) => (don[t] = Number(don[t]) || 0));
  don.ngayNhan = dinhDangNgay(don.ngayNhan);
  don.gioNhan = dinhDangGio(don.gioNhan);
  don.daNhanCoc = don.daNhanCoc === true || laCo(don.daNhanCoc);
  return don;
}

// Tin đơn + dòng trạng thái hiện tại
function noiDungTinDon(don) {
  const bieuTuong = { "Mới": "🆕", "Đã xác nhận": "☎️", "Đã nhận cọc": "💰", "Đang làm": "👨‍🍳", "Đã giao": "📦", "Đã hủy": "❌" };
  return noiDungTelegram(don) +
    `\n\n📌 <b>Trạng thái: ${maHoaHtml(don.trangThai)}</b> ${bieuTuong[don.trangThai] || ""}` +
    `\n💳 Cọc: ${don.daNhanCoc ? "✅ đã nhận" : "⏳ chưa nhận"}` +
    (don.nguoiCapNhat ? `\n👤 ${maHoaHtml(don.nguoiCapNhat)}` : "");
}

/* ---------- Lệnh nhắn bot ---------- */
function xuLyLenh(tin) {
  const [dau, ...phanSau] = tin.text.trim().split(/\s+/);
  const lenh = dau.split("@")[0].toLowerCase();
  const thread = tin.is_topic_message ? tin.message_thread_id : undefined; // trả lời đúng chủ đề đang gõ
  const gui = (chu, banPhim) =>
    goiTelegram("sendMessage", Object.assign(
      { chat_id: tin.chat.id, text: chu, parse_mode: "HTML", disable_web_page_preview: true, reply_markup: banPhim },
      thread ? { message_thread_id: thread } : {}));

  if (lenh === "/xinquyen") {
    if (duocPhep(tin.from)) return gui("Bạn đã có quyền rồi 👍");
    const ds = docDs(KHOA_NUT.xinQuyen);
    ds[String(tin.from.id)] = tenNguoi(tin.from);
    ghiDs(KHOA_NUT.xinQuyen, ds);
    return gui(`📝 ${maHoaHtml(tenNguoi(tin.from))} đã xin quyền.\nChủ tiệm vào Sheet: 🎂 Tiệm bánh → 👤 Duyệt người được bấm nút.`);
  }
  if (!["/homnay", "/chuacoc", "/don", "/tudong", "/giup", "/start", "/menu", "/taovung", "/ganvung"].includes(lenh)) return; // lệnh lạ → im lặng
  if (!duocPhep(tin.from)) return gui("⛔ Bạn chưa được cấp quyền. Gõ /xinquyen để xin.");
  if (["/menu", "/taovung", "/ganvung"].includes(lenh)) return xuLyLenhQuanLy(tin, lenh, phanSau);

  if (lenh === "/giup" || lenh === "/start") {
    return gui("<b>Lệnh của bot BaRen</b>\n/homnay – đơn nhận bánh hôm nay\n/chuacoc – đơn chưa nhận cọc\n/don DB261205-003 – xem 1 đơn + nút đổi trạng thái\n/menu – quản lý theo vùng: đơn, menu bánh, báo cáo, cài đặt\n/tudong – bật/tắt nhắc cọc &amp; tự hủy đơn\n/taovung – tạo chủ đề cho từng vùng\n/xinquyen – xin quyền bấm nút");
  }

  if (lenh === "/tudong") return gui(noiDungTuDong(), banPhimTuDong());

  if (lenh === "/don") {
    const ma = String(phanSau[0] || "").toUpperCase();
    if (!ma) return gui("Gõ kèm mã đơn, vd: /don DB261205-003");
    const sheet = laySheet(SHEET.DON_HANG);
    const o = sheet.getRange("A:A").createTextFinder(ma).matchEntireCell(true).findNext();
    if (!o) return gui(`Không thấy đơn ${maHoaHtml(ma)}.`);
    const don = chuanHoaDon(docDong(SHEET.DON_HANG, o.getRow()));
    const xong = ["Đã giao", "Đã hủy"].includes(don.trangThai);
    return gui(noiDungTinDon(don), banPhimDon(don.maDon, xong ? "da-xong" : "day-du"));
  }

  // /homnay, /chuacoc: đọc cả bảng đơn
  const dsDon = docBang(SHEET.DON_HANG).filter((d) => d.maDon).map(chuanHoaDon);
  const dong = (d) => `• <b>${maHoaHtml(d.gioNhan)}</b> ${maHoaHtml(d.maDon)} – ${maHoaHtml(d.hoTen)} – ${maHoaHtml(d.trangThai)}${d.daNhanCoc ? "" : " · ⏳ chưa cọc"}`;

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
      ? `⏳ <b>${ds.length} đơn chưa cọc</b>\n` + ds.slice(0, 30).map((d) => `${dong(d)} · nhận ${maHoaHtml(d.ngayNhan)} · cọc ${Number(d.tienCoc).toLocaleString("vi-VN")}đ`).join("\n")
      : "✅ Không có đơn nào đang chờ cọc.");
  }
}

/* ---------- Menu cài đặt trong Sheet ---------- */
function caiNutTelegram() {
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
  const kq = datWebhook();
  if (!kq.ok) {
    kho.deleteProperty(KHOA_NUT.biMat);
    ui.alert("Telegram từ chối: " + (kq.description || "không rõ") + "\nKiểm tra lại link và thử lại.");
    return;
  }
  goiTelegram("setMyCommands", {
    commands: [
      { command: "menu", description: "Quản lý: đơn, menu bánh, báo cáo, cài đặt" },
      { command: "homnay", description: "Đơn nhận bánh hôm nay" },
      { command: "chuacoc", description: "Đơn chưa nhận cọc" },
      { command: "don", description: "Xem 1 đơn: /don DB261205-003" },
      { command: "xinquyen", description: "Xin quyền bấm nút" },
      { command: "tudong", description: "Bật/tắt nhắc cọc & tự hủy đơn" },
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
function datWebhook(token) {
  const kho = PropertiesService.getScriptProperties();
  const biMat = kho.getProperty(KHOA_NUT.biMat), link = kho.getProperty(KHOA_NUT.link);
  if (!biMat || !link) return { ok: false, description: "Chưa bật nút bấm" };
  return goiTelegram("setWebhook", {
    url: `${link}?tg=${biMat}`,
    allowed_updates: ["message", "callback_query"],
    drop_pending_updates: true,
  }, token);
}

// Xem Telegram có gọi được Sheet không (lỗi gần nhất, số yêu cầu đang chờ)
function kiemTraNutTelegram() {
  const kq = goiTelegram("getWebhookInfo", {});
  const r = kq.result || {};
  const biMat = PropertiesService.getScriptProperties().getProperty(KHOA_NUT.biMat);
  const dungSheet = Boolean(biMat && String(r.url || "").includes(biMat));
  const nguoi = Object.values(docDs(KHOA_NUT.duocBam));
  thongBaoChoChu(
    `Nút bấm: ${r.url ? (dungSheet ? "✅ đang nối với Sheet NÀY" : "⚠️ đang nối với Sheet KHÁC") : "❌ chưa bật"}\n` +
    `Yêu cầu đang chờ: ${r.pending_update_count || 0}\n` +
    `Lỗi gần nhất: ${r.last_error_message ? r.last_error_message + " (" + new Date(r.last_error_date * 1000).toLocaleString("vi-VN") + ")" : "không có"}\n` +
    `Người được bấm: ${nguoi.length ? nguoi.join(", ") : "chưa có ai"}`);
}

function tatNutTelegram() {
  goiTelegram("deleteWebhook", { drop_pending_updates: true });
  PropertiesService.getScriptProperties().deleteProperty(KHOA_NUT.biMat);
  thongBaoChoChu("Đã tắt nút bấm. Tin đơn mới không còn nút; bấm nút ở tin cũ sẽ không có tác dụng.");
}

function duyetNguoiBam() {
  const ui = SpreadsheetApp.getUi();
  const xin = docDs(KHOA_NUT.xinQuyen);
  const ids = Object.keys(xin);
  if (!ids.length) {
    ui.alert("Chưa có ai xin quyền. Người cần quyền gõ /xinquyen trong nhóm Telegram rồi chạy lại mục này.");
    return;
  }
  const hoi = ui.prompt("👤 Duyệt người được bấm nút",
    ids.map((id, i) => `${i + 1}. ${xin[id]}`).join("\n") + "\n\nGõ số người được duyệt (vd: 1 hoặc 1,3). Để trống + OK = từ chối hết.",
    ui.ButtonSet.OK_CANCEL);
  if (hoi.getSelectedButton() !== ui.Button.OK) return;
  const chon = hoi.getResponseText().split(/[,\s]+/).map(Number).filter((n) => n >= 1 && n <= ids.length);
  const duocBam = docDs(KHOA_NUT.duocBam);
  const ten = [];
  chon.forEach((n) => { const id = ids[n - 1]; duocBam[id] = xin[id]; ten.push(xin[id]); });
  ghiDs(KHOA_NUT.duocBam, duocBam);
  ghiDs(KHOA_NUT.xinQuyen, {}); // xử lý xong danh sách xin
  if (ten.length) guiTelegram(`✅ Đã cấp quyền bấm nút cho: ${maHoaHtml(ten.join(", "))}`);
  ui.alert(ten.length ? `Đã duyệt: ${ten.join(", ")}` : "Không duyệt ai.");
}

function xoaQuyenBam() {
  const ui = SpreadsheetApp.getUi();
  const duocBam = docDs(KHOA_NUT.duocBam);
  const ids = Object.keys(duocBam);
  if (!ids.length) { ui.alert("Chưa có ai được cấp quyền."); return; }
  const hoi = ui.prompt("👤 Xóa quyền bấm nút",
    ids.map((id, i) => `${i + 1}. ${duocBam[id]}`).join("\n") + "\n\nGõ số người cần XÓA quyền (vd: 2 hoặc 1,3).",
    ui.ButtonSet.OK_CANCEL);
  if (hoi.getSelectedButton() !== ui.Button.OK) return;
  const xoa = hoi.getResponseText().split(/[,\s]+/).map(Number).filter((n) => n >= 1 && n <= ids.length);
  const ten = xoa.map((n) => { const id = ids[n - 1]; const t = duocBam[id]; delete duocBam[id]; return t; });
  ghiDs(KHOA_NUT.duocBam, duocBam);
  ui.alert(ten.length ? `Đã xóa quyền: ${ten.join(", ")}` : "Không xóa ai.");
}
