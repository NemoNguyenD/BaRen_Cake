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

// Gọi từ taoDon sau khi lưu đơn. Lỗi gửi thông báo không làm hỏng đơn.
function baoDonMoi(don) {
  try {
    if (EMAIL_BAO_DON) {
      const noiDung = COT_DON_HANG.map(([truong, ten]) => `${ten}: ${don[truong]}`).join("\n");
      MailApp.sendEmail(EMAIL_BAO_DON, `🎂 Đơn mới ${don.maDon} – ${don.hoTen} – nhận ${don.ngayNhan}`, noiDung);
    }
  } catch (err) {
    console.error("Gửi email lỗi", err);
  }
  try {
    // Có bật nút bấm (11_telegram-nut.gs) thì gắn 4 nút đổi trạng thái dưới tin
    guiTelegram(noiDungTelegram(don), undefined, nutBamDangBat() ? banPhimDon(don.maDon, "day-du") : undefined, "don");
  } catch (err) {
    console.error("Gửi Telegram lỗi", err);
  }
}

function noiDungTelegram(don) {
  const h = maHoaHtml;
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
function guiTelegram(noiDung, chatIdRieng, banPhim, vung) {
  const kho = PropertiesService.getScriptProperties();
  const token = kho.getProperty(KHOA_TELEGRAM.token);
  const chatId = chatIdRieng || kho.getProperty(KHOA_TELEGRAM.chatId);
  if (!token || !chatId) return false;
  const thread = !chatIdRieng && vung ? threadCuaVung(vung) : undefined;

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
    return guiTelegram(noiDung, undefined, banPhim, vung);
  }
  if (!kq.ok) console.error("Telegram từ chối:", kq.description);
  return Boolean(kq.ok);
}

/* ---------- Trình cài đặt (menu 🔔) ---------- */

function caiTelegram() {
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
  goiTelegram("deleteWebhook", {}, token);

  // Bước 2: lấy chat ID từ tin nhắn bạn vừa gửi cho bot
  const b2 = ui.alert(
    "🔔 Cài báo đơn qua Telegram (2/2)",
    "Báo vào NHÓM: thêm bot vào nhóm, rồi trong nhóm gửi /start@username_cua_bot\n" +
      "Báo vào chat riêng: mở bot, bấm Start.\n\nGửi xong bấm OK.",
    ui.ButtonSet.OK_CANCEL);
  if (b2 !== ui.Button.OK) return;

  const chat = timChatMoiNhat(token);
  if (!chat) {
    ui.alert("Chưa thấy tin nhắn nào gửi tới bot. Hãy gửi /start cho bot rồi chạy lại mục này.");
    return;
  }

  kho.setProperty(KHOA_TELEGRAM.token, token);
  kho.setProperty(KHOA_TELEGRAM.chatId, String(chat.id));
  if (kho.getProperty(KHOA_NUT.biMat)) datWebhook(token);
  const ten = chat.title || [chat.first_name, chat.last_name].filter(Boolean).join(" ");
  const daGui = guiTelegram(`✅ Đã kết nối! Đơn mới của tiệm sẽ báo vào đây (${maHoaHtml(ten)}).`);
  ui.alert(daGui
    ? `Xong! Đã gửi tin thử tới "${ten}". Từ giờ có đơn mới sẽ báo qua Telegram.`
    : "Đã lưu nhưng gửi tin thử thất bại. Kiểm tra lại token hoặc bot đã bị chặn chưa.");
}

// Đọc các tin nhắn gần đây bot nhận được.
// Ưu tiên NHÓM / KÊNH mới nhất (để không bị nhầm sang chat riêng); không có nhóm thì lấy chat riêng mới nhất.
function timChatMoiNhat(token) {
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
function baoLoiHeThong(err) {
  try {
    if (!BAO_LOI.batBaoLoi) return;
    const thongDiep = String((err && err.message) || err).slice(0, 300);
    // Chống spam: cùng một lỗi chỉ báo 1 lần trong BAO_LOI.phut phút
    const cache = CacheService.getScriptCache();
    const khoa = "baoLoi_" + Utilities.base64Encode(thongDiep).slice(0, 200);
    if (cache.get(khoa)) return;
    cache.put(khoa, "1", BAO_LOI.phut * 60);

    const luc = Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "dd/MM/yyyy HH:mm");
    const chatLoi = PropertiesService.getScriptProperties().getProperty(KHOA_TELEGRAM.chatIdLoi);
    guiTelegram(
      `⚠️ <b>LỖI HỆ THỐNG WEB BaRem</b>\n🕒 ${luc}\n❗ ${maHoaHtml(thongDiep)}\n` +
      `👉 Khách có thể không đặt được bánh. Xem chi tiết: Apps Script → Lần thực thi.`,
      chatLoi || undefined);
  } catch (e) {
    console.error("Báo lỗi hệ thống thất bại", e);
  }
}

function thuBaoLoi() {
  CacheService.getScriptCache().remove("baoLoi_" + Utilities.base64Encode("Thử báo lỗi hệ thống").slice(0, 200));
  baoLoiHeThong(new Error("Thử báo lỗi hệ thống"));
  thongBaoChoChu("Đã gửi tin thử báo lỗi (nếu đã cài Telegram).");
}

function thuTelegram() {
  const daGui = guiTelegram("🔔 Tin thử từ Tiệm bánh – kết nối Telegram vẫn hoạt động.");
  thongBaoChoChu(daGui ? "Đã gửi tin thử qua Telegram." : "Chưa cài Telegram hoặc gửi thất bại.");
}

function tatTelegram() {
  const kho = PropertiesService.getScriptProperties();
  kho.deleteProperty(KHOA_TELEGRAM.token);
  kho.deleteProperty(KHOA_TELEGRAM.chatId);
  thongBaoChoChu("Đã tắt báo đơn qua Telegram.");
}

// Telegram dùng HTML đơn giản: phải đổi < > & để chữ khách nhập không làm hỏng tin nhắn
function maHoaHtml(chu) {
  return String(chu ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
