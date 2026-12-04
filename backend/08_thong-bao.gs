/* =============================================================
   THÔNG BÁO ĐƠN MỚI – EMAIL VÀ/HOẶC TELEGRAM
   -------------------------------------------------------------
   Telegram: miễn phí, không giới hạn như email (Gmail thường ~100 email/ngày),
   báo tức thì lên điện thoại, gửi được vào nhóm cho cả tiệm cùng xem.

   Cài đặt: trong Google Sheet bấm "🎂 Tiệm bánh → 🔔 Cài báo đơn qua Telegram".
   Mã bot (token) và mã cuộc trò chuyện (chat ID) được cất trong
   Thuộc tính tập lệnh (Script Properties), KHÔNG nằm trong code
   → đưa code lên GitHub cũng không lộ.
   ============================================================= */

const KHOA_TELEGRAM = { token: "TELEGRAM_TOKEN", chatId: "TELEGRAM_CHAT_ID", chatIdLoi: "TELEGRAM_CHAT_ID_LOI" };

// Gọi từ taoDon_ sau khi lưu đơn. Lỗi gửi thông báo không làm hỏng đơn.
function baoDonMoi_(don) {
  try {
    if (EMAIL_BAO_DON) {
      const noiDung = COT_DON_HANG.map(([truong, ten]) => `${ten}: ${don[truong]}`).join("\n");
      MailApp.sendEmail(EMAIL_BAO_DON, `🎂 Đơn mới ${don.maDon} – ${don.hoTen} – nhận ${don.ngayNhan}`, noiDung);
    }
  } catch (err) {
    console.error("Gửi email lỗi", err);
  }
  let coTelegram = false, daBao = false;
  try {
    coTelegram = Boolean(PropertiesService.getScriptProperties().getProperty(KHOA_TELEGRAM.token));
    // Có bật nút bấm (11_telegram-nut.gs) thì gắn 4 nút đổi trạng thái dưới tin
    daBao = guiTelegram_(noiDungTelegram_(don), undefined, nutBamDangBat_() ? banPhimDon_(don.maDon, "day-du") : undefined, "don");
  } catch (err) {
    console.error("Gửi Telegram lỗi", err);
  }
  // Đã cài Telegram mà gửi không được (bot bị xóa khỏi nhóm, token đổi…) → email dự phòng cho chủ tiệm, không để mất đơn
  if (coTelegram && !daBao && !EMAIL_BAO_DON) {
    try {
      const emailChu = Session.getEffectiveUser().getEmail();
      if (emailChu) {
        MailApp.sendEmail(emailChu, `⚠️ Telegram không nhận tin – Đơn mới ${don.maDon} – ${don.hoTen}`,
          "Bot Telegram gửi tin thất bại (bot bị xóa khỏi nhóm / token đổi / Telegram lỗi?). Kiểm tra: 🎂 Tiệm bánh → 🔔 Gửi tin thử Telegram.\n\n" +
          COT_DON_HANG.map(([truong, ten]) => `${ten}: ${don[truong]}`).join("\n"));
      }
    } catch (err) {
      console.error("Gửi email dự phòng lỗi", err);
    }
  }
}

function noiDungTelegram_(don) {
  const h = maHoaHtml_;
  const tien = (so) => Number(so || 0).toLocaleString("vi-VN") + "đ";
  return [
    `🎂 <b>ĐƠN MỚI ${h(don.maDon)}</b>`,
    `👤 ${h(don.hoTen)} – ${h(don.soDienThoai)}`,
    `📅 Nhận: <b>${h(don.ngayNhan)} ${h(don.gioNhan)}</b> · ${h(don.hinhThuc)}`,
    don.diaChiGiao ? `📍 ${h(don.diaChiGiao)}` : "",
    `🧁 ${h(don.monHang)}`,
    don.chuTrenBanh ? `✍️ Chữ trên bánh: ${h(don.chuTrenBanh)}` : "",
    don.ghiChu ? `📝 ${h(don.ghiChu)}` : "",
    `💰 Bánh ${tien(don.tienBanh)}${don.tienKem > 0 ? ` · Phụ kiện ${tien(don.tienKem)}` : ""} · Tổng ${tien(don.tamTinh + (don.phiGiao || 0))}`,
    `💳 Cọc ${don.phanTramCoc}% tiền bánh: <b>${tien(don.tienCoc)}</b>`,
    don.tienKem > 0 ? "🌸 <b>Có phụ kiện – kiểm tra còn hàng rồi báo khách</b>" : "",
    TELEGRAM_HIEN_LAI && don.giaVon !== "" ? `📈 Giá vốn ${tien(don.giaVon)} · Lãi gộp ${tien(don.laiGop)}` : "",
  ].filter(Boolean).join("\n");
}

// Gửi 1 tin nhắn. Chưa cài Telegram thì bỏ qua. Trả về true nếu gửi được.
// chatIdRieng: gửi tới chat khác (vd chat riêng nhận báo lỗi); bỏ trống = nhóm báo đơn.
// banPhim: nút bấm dưới tin (inline_keyboard), không bắt buộc.
// vung: gửi vào đúng chủ đề (topic) của nhóm, vd "don" – xem 13_telegram-quan-ly.gs
function guiTelegram_(noiDung, chatIdRieng, banPhim, vung) {
  const kho = PropertiesService.getScriptProperties();
  const token = kho.getProperty(KHOA_TELEGRAM.token);
  const chatId = chatIdRieng || kho.getProperty(KHOA_TELEGRAM.chatId);
  if (!token || !chatId) return false;
  const thread = !chatIdRieng && vung ? threadCuaVung_(vung) : undefined;

  const phanHoi = UrlFetchApp.fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "post",
    payload: Object.assign(
      { chat_id: chatId, text: noiDung, parse_mode: "HTML", disable_web_page_preview: "true" },
      banPhim ? { reply_markup: JSON.stringify(banPhim) } : {},
      thread ? { message_thread_id: String(thread) } : {}),
    muteHttpExceptions: true,
  });
  const kq = JSON.parse(phanHoi.getContentText() || "{}");
  // Nhóm vừa bật Chủ đề → Telegram đổi mã nhóm: tự lưu mã mới rồi gửi lại
  const maMoi = kq.parameters && kq.parameters.migrate_to_chat_id;
  if (!kq.ok && maMoi && !chatIdRieng) {
    kho.setProperty(KHOA_TELEGRAM.chatId, String(maMoi));
    return guiTelegram_(noiDung, undefined, banPhim, vung);
  }
  // Chủ đề (topic) đã bị xóa → gỡ chủ đề cũ, gửi vào phần chung của nhóm để không mất tin
  if (!kq.ok && thread && /thread|topic/i.test(kq.description || "")) {
    const ds = dsVung_();
    delete ds[vung];
    ghiDs_(KHOA_VUNG, ds);
    return guiTelegram_(noiDung + `\n\n⚠️ Chủ đề ${maHoaHtml_(VUNG[vung] || vung)} không còn – tin chuyển về phần chung. Chủ tiệm gõ /taovung để tạo lại.`,
      undefined, banPhim, undefined);
  }
  if (!kq.ok) console.error("Telegram từ chối:", kq.description);
  return Boolean(kq.ok);
}

/* ---------- Trình cài đặt (menu 🔔) ---------- */

function caiTelegram() {
  chiTrongSheet_();
  const ui = SpreadsheetApp.getUi();
  const kho = PropertiesService.getScriptProperties();

  // Bước 1: mã bot
  const b1 = ui.prompt(
    "🔔 Cài báo đơn qua Telegram (1/2)",
    "Dán mã bot (token) BotFather gửi cho bạn, dạng 123456789:AAH...",
    ui.ButtonSet.OK_CANCEL);
  if (b1.getSelectedButton() !== ui.Button.OK) return;
  const token = b1.getResponseText().trim();
  if (!/^\d+:[\w-]{30,}$/.test(token)) {
    ui.alert("Mã bot chưa đúng định dạng. Hãy copy lại nguyên dòng token từ BotFather.");
    return;
  }

  // Đang bật nút bấm (webhook) thì Telegram không cho đọc tin nhắn qua getUpdates → tạm gỡ, cài xong đặt lại
  goiTelegram_("deleteWebhook", {}, token);
  const datLaiNeuHuy = () => { if (kho.getProperty(KHOA_NUT.biMat)) datWebhook_(); }; // bỏ ngang → nối lại bot cũ

  // Bước 2: lấy chat ID từ tin nhắn bạn vừa gửi cho bot
  const b2 = ui.alert(
    "🔔 Cài báo đơn qua Telegram (2/2)",
    "Báo vào NHÓM: thêm bot vào nhóm, rồi trong nhóm gửi /start@username_cua_bot\n" +
      "Báo vào chat riêng: mở bot, bấm Start.\n\nGửi xong bấm OK.",
    ui.ButtonSet.OK_CANCEL);
  if (b2 !== ui.Button.OK) { datLaiNeuHuy(); return; }

  const chat = timChatMoiNhat_(token);
  if (!chat) {
    datLaiNeuHuy();
    ui.alert("Chưa thấy tin nhắn nào gửi tới bot. Hãy gửi /start cho bot rồi chạy lại mục này.");
    return;
  }
  const ten = chat.title || [chat.first_name, chat.last_name].filter(Boolean).join(" ");
  // Xác nhận đúng nhóm trước khi lưu (tránh nối nhầm nhóm khác vừa nhắn bot → lộ đơn khách)
  const dongY = ui.alert("🔔 Xác nhận nơi nhận đơn",
    `Báo đơn vào: "${ten}" (${chat.type === "private" ? "chat riêng" : "nhóm"}, mã ${chat.id})?\n\n` +
      "Không đúng nhóm của tiệm → bấm No, gửi lại /start trong đúng nhóm rồi chạy lại mục này.",
    ui.ButtonSet.YES_NO);
  if (dongY !== ui.Button.YES) { datLaiNeuHuy(); return; }

  kho.setProperty(KHOA_TELEGRAM.token, token);
  kho.setProperty(KHOA_TELEGRAM.chatId, String(chat.id));
  if (kho.getProperty(KHOA_NUT.biMat)) datWebhook_(token);
  ghiNhatKy_("Chủ (Sheet)", "Cài báo đơn Telegram", ten, "", String(chat.id));
  const daGui = guiTelegram_(`✅ Đã kết nối! Đơn mới của tiệm sẽ báo vào đây (${maHoaHtml_(ten)}).`);
  ui.alert(daGui
    ? `Xong! Đã gửi tin thử tới "${ten}". Từ giờ có đơn mới sẽ báo qua Telegram.`
    : "Đã lưu nhưng gửi tin thử thất bại. Kiểm tra lại token hoặc bot đã bị chặn chưa.");
}

// Đọc các tin nhắn gần đây bot nhận được.
// Ưu tiên NHÓM / KÊNH mới nhất (để không bị nhầm sang chat riêng); không có nhóm thì lấy chat riêng mới nhất.
function timChatMoiNhat_(token) {
  const phanHoi = UrlFetchApp.fetch(`https://api.telegram.org/bot${token}/getUpdates`, { muteHttpExceptions: true });
  const kq = JSON.parse(phanHoi.getContentText() || "{}");
  if (!kq.ok || !kq.result || kq.result.length === 0) return null;

  const dsChat = kq.result
    .map((u) => (u.message || u.channel_post || u.my_chat_member || u.edited_message || {}).chat)
    .filter(Boolean);
  if (dsChat.length === 0) return null;

  const dsNhom = dsChat.filter((c) => c.type !== "private");
  const ds = dsNhom.length ? dsNhom : dsChat;
  return ds[ds.length - 1];
}

/* ---------- Báo lỗi hệ thống ---------- */
// Gọi khi backend gặp lỗi bất ngờ. Không bao giờ ném lỗi ra ngoài.
function baoLoiHeThong_(err) {
  try {
    if (!BAO_LOI.batBaoLoi) return;
    const thongDiep = String((err && err.message) || err).slice(0, 300);
    // Chống spam: cùng một lỗi chỉ báo 1 lần trong BAO_LOI.phut phút
    const cache = CacheService.getScriptCache();
    const khoa = "baoLoi_" + Utilities.base64Encode(thongDiep).slice(0, 200);
    if (cache.get(khoa)) return;
    cache.put(khoa, "1", BAO_LOI.phut * 60);
    // Giới hạn tổng số tin báo lỗi mỗi giờ (lỗi khác nhau liên tục cũng không làm ngập nhóm)
    const khoaGio = "baoLoiGio_" + Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "yyyyMMddHH");
    const soTin = Number(cache.get(khoaGio) || 0);
    if (soTin >= BAO_LOI.toiDaMoiGio) return;
    cache.put(khoaGio, String(soTin + 1), 3700);
    const ghiChuGioiHan = soTin + 1 === BAO_LOI.toiDaMoiGio ? `\n🔇 Đã ${BAO_LOI.toiDaMoiGio} tin lỗi trong giờ này – tạm ngưng báo đến hết giờ.` : "";

    const luc = Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "dd/MM/yyyy HH:mm");
    const chatLoi = PropertiesService.getScriptProperties().getProperty(KHOA_TELEGRAM.chatIdLoi);
    guiTelegram_(
      `⚠️ <b>LỖI HỆ THỐNG WEB BaRen</b>\n🕒 ${luc}\n❗ ${maHoaHtml_(thongDiep)}\n` +
      `👉 Khách có thể không đặt được bánh. Xem chi tiết: Apps Script → Lần thực thi.` + ghiChuGioiHan,
      chatLoi || undefined);
  } catch (e) {
    console.error("Báo lỗi hệ thống thất bại", e);
  }
}

function thuBaoLoi() {
  chiTrongSheet_();
  CacheService.getScriptCache().remove("baoLoi_" + Utilities.base64Encode("Thử báo lỗi hệ thống").slice(0, 200));
  baoLoiHeThong_(new Error("Thử báo lỗi hệ thống"));
  thongBaoChoChu_("Đã gửi tin thử báo lỗi (nếu đã cài Telegram).");
}

function thuTelegram() {
  chiTrongSheet_();
  const daGui = guiTelegram_("🔔 Tin thử từ Tiệm bánh – kết nối Telegram vẫn hoạt động.");
  thongBaoChoChu_(daGui ? "Đã gửi tin thử qua Telegram." : "Chưa cài Telegram hoặc gửi thất bại.");
}

function tatTelegram() {
  chiTrongSheet_();
  const kho = PropertiesService.getScriptProperties();
  kho.deleteProperty(KHOA_TELEGRAM.token);
  kho.deleteProperty(KHOA_TELEGRAM.chatId);
  thongBaoChoChu_("Đã tắt báo đơn qua Telegram.");
}

// Telegram dùng HTML đơn giản: phải đổi < > & để chữ khách nhập không làm hỏng tin nhắn
function maHoaHtml_(chu) {
  return String(chu ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
