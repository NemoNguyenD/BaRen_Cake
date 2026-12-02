/* =============================================================
   NHẮC CỌC & TỰ HỦY ĐƠN – QUÉT MỖI NGÀY 2 LẦN (TRƯA 12H, TỐI 19H)
   -------------------------------------------------------------
   Mỗi ngày 2 lần (khoảng 12h và 19h – Google chạy trong khung 1 tiếng), xét các đơn "Mới" / "Đã xác nhận" chưa tick "Đã nhận cọc":
     - Đặt quá `huySauNgay` ngày  → TỰ HỦY (trạng thái "Đã hủy", ghi lý do vào Ghi chú của tiệm)
     - Còn lại                    → liệt kê trong 1 tin nhắc vào nhóm Telegram (kèm số ngày còn lại)
   2 công tắc riêng, bật/tắt ngay trên Telegram bằng lệnh /tudong (hoặc trong Sheet):
     ⏰ Nhắc cọc     ❌ Tự hủy đơn

   Cài 1 lần: menu 🎂 Tiệm bánh → ⏰ Cài quét đơn mỗi ngày
   ============================================================= */

const NHAC_COC = { gioQuet: [12, 19], huySauNgay: 3 }; // giờ quét trong ngày, số ngày chưa cọc thì hủy
const KHOA_TU_DONG = { nhac: "TU_DONG_NHAC_COC", huy: "TU_DONG_HUY_DON" };

function congTacBat(loai) {
  return PropertiesService.getScriptProperties().getProperty(KHOA_TU_DONG[loai]) === "1";
}
function datCongTac(loai, bat) {
  PropertiesService.getScriptProperties().setProperty(KHOA_TU_DONG[loai], bat ? "1" : "0");
}
function coTriggerQuet() {
  return ScriptApp.getProjectTriggers().some((t) => t.getHandlerFunction() === "nhacCoc");
}

// Chạy tự động mỗi ngày theo NHAC_COC.gioQuet (cũng gọi tay được để thử)
function nhacCoc() {
  const nhac = congTacBat("nhac"), huy = congTacBat("huy");
  if (!nhac && !huy) return;
  try {
    const bayGio = new Date();
    const choCoc = docBang(SHEET.DON_HANG)
      .filter((d) => d.maDon && ["Mới", "Đã xác nhận"].includes(d.trangThai))
      .map(chuanHoaDon)
      .filter((d) => !d.daNhanCoc && d.tienCoc > 0)
      .map((d) => {
        const luc = docThoiGianDat(d.thoiGianDat);
        return { ...d, soNgay: luc ? (bayGio - luc) / 864e5 : 0 };
      });

    // 1. Tự hủy đơn quá hạn
    const daHuy = [];
    if (huy) {
      choCoc.filter((d) => d.soNgay >= NHAC_COC.huySauNgay).forEach((d) => {
        const kq = huyDonTuDong(d.maDon);
        if (kq) daHuy.push(d);
      });
    }

    // 2. Nhắc các đơn còn lại
    const conCho = choCoc.filter((d) => !daHuy.includes(d));
    const tien = (so) => Number(so || 0).toLocaleString("vi-VN") + "đ";
    const phan = [];
    if (daHuy.length) {
      phan.push(`❌ <b>Đã tự hủy ${daHuy.length} đơn</b> (quá ${NHAC_COC.huySauNgay} ngày chưa cọc)\n` +
        daHuy.slice(0, 20).map((d) => `• ${maHoaHtml(d.maDon)} – ${maHoaHtml(d.hoTen)} ${maHoaHtml(d.soDienThoai)}`).join("\n"));
    }
    if (nhac && conCho.length) {
      phan.push(`⏰ <b>${conCho.length} đơn chưa cọc</b>\n` +
        conCho.sort((a, b) => b.soNgay - a.soNgay).slice(0, 20).map((d) => {
          const conLai = Math.max(0, Math.ceil(NHAC_COC.huySauNgay - d.soNgay));
          return `• <b>${maHoaHtml(d.maDon)}</b> – ${maHoaHtml(d.hoTen)} ${maHoaHtml(d.soDienThoai)}\n` +
            `   cọc ${tien(d.tienCoc)} · nhận ${maHoaHtml(d.ngayNhan)} ${maHoaHtml(d.gioNhan)}` +
            (huy ? ` · <i>tự hủy sau ${conLai} ngày</i>` : "");
        }).join("\n"));
    }
    if (!phan.length) return;
    guiTelegram(phan.join("\n\n") + "\n\nĐã nhận cọc → /don &lt;mã đơn&gt; rồi bấm 💰. Bật/tắt: /tudong", undefined, undefined, "don");
  } catch (err) {
    console.error("Quét đơn chưa cọc lỗi", err);
  }
}

// Đổi 1 đơn sang "Đã hủy" + ghi lý do. Trả về true nếu hủy được.
function huyDonTuDong(maDon) {
  const khoa = LockService.getScriptLock();
  if (!khoa.tryLock(10000)) return false;
  try {
    const sheet = laySheet(SHEET.DON_HANG);
    const o = sheet.getRange("A:A").createTextFinder(maDon).matchEntireCell(true).findNext();
    if (!o) return false;
    const dong = o.getRow();
    const oTrangThai = sheet.getRange(dong, viTriCot("trangThai"));
    const daCoc = sheet.getRange(dong, viTriCot("daNhanCoc")).getValue();
    // Kiểm tra lại ngay lúc hủy (phòng vừa có người tick cọc)
    if (!["Mới", "Đã xác nhận"].includes(String(oTrangThai.getValue())) || daCoc === true || laCo(daCoc)) return false;
    oTrangThai.setValue("Đã hủy");
    const luc = Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "dd/MM HH:mm");
    const oGhiChu = sheet.getRange(dong, viTriCot("ghiChuTiem"));
    const ghiChu = String(oGhiChu.getValue() || "");
    oGhiChu.setValue(`${ghiChu ? ghiChu + " | " : ""}${luc} Tự hủy: quá ${NHAC_COC.huySauNgay} ngày chưa cọc`);
    return true;
  } finally {
    khoa.releaseLock();
  }
}

// "05/12/2026 14:32" (chữ) hoặc ô ngày giờ của Sheet → Date
function docThoiGianDat(gt) {
  if (gt instanceof Date) return gt;
  const m = String(gt || "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})/);
  if (!m) return null;
  // Giờ Việt Nam (UTC+7) → Date
  return new Date(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1]), Number(m[4]) - 7, Number(m[5])));
}

// Tin trạng thái + 2 nút bật/tắt (dùng cho lệnh /tudong)
function noiDungTuDong() {
  const bat = (b) => (b ? "🟢 BẬT" : "⚪ TẮT");
  return `<b>Quét đơn chưa cọc mỗi ngày lúc ${NHAC_COC.gioQuet.map((g) => g + "h").join(" và ")}</b>\n` +
    `⏰ Nhắc cọc: ${bat(congTacBat("nhac"))}\n` +
    `❌ Tự hủy đơn quá ${NHAC_COC.huySauNgay} ngày chưa cọc: ${bat(congTacBat("huy"))}` +
    (coTriggerQuet() ? "" : "\n\n⚠️ Chưa cài lịch quét: trong Sheet bấm 🎂 → ⏰ Cài quét đơn mỗi ngày");
}
function banPhimTuDong() {
  const nut = (loai, ten) => ({ text: `${congTacBat(loai) ? "Tắt" : "Bật"} ${ten}`, callback_data: `cd|${maSheetNgan()}|${loai}` });
  return { inline_keyboard: [[nut("nhac", "⏰ nhắc cọc"), nut("huy", "❌ tự hủy")]] };
}

/* ---------- Menu trong Sheet ---------- */
function batNhacCoc() {
  tatTriggerNhacCoc();
  NHAC_COC.gioQuet.forEach((gio) =>
    ScriptApp.newTrigger("nhacCoc").timeBased().atHour(gio).everyDays(1).inTimezone("Asia/Ho_Chi_Minh").create());
  datCongTac("nhac", true);
  datCongTac("huy", true);
  thongBaoChoChu(
    `Đã cài: mỗi ngày quét đơn chưa cọc lúc ${NHAC_COC.gioQuet.map((g) => g + "h").join(" và ")} (Google chạy trong khung 1 tiếng).\n` +
    `⏰ Nhắc cọc: BẬT\n❌ Tự hủy đơn quá ${NHAC_COC.huySauNgay} ngày chưa cọc: BẬT\n\n` +
    "Bật/tắt từng mục ngay trên Telegram: gõ /tudong trong nhóm.");
}

function tatNhacCoc() {
  tatTriggerNhacCoc();
  thongBaoChoChu("Đã gỡ lịch quét đơn (không nhắc, không tự hủy nữa).");
}

function tatTriggerNhacCoc() {
  ScriptApp.getProjectTriggers().filter((t) => t.getHandlerFunction() === "nhacCoc").forEach((t) => ScriptApp.deleteTrigger(t));
}
