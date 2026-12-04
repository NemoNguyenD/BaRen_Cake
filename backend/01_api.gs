/* =============================================================
   API – CỔNG NHẬN YÊU CẦU TỪ WEB
   -------------------------------------------------------------
   GET  ?hanhDong=menu                         → menu + cài đặt
   GET  ?hanhDong=traCuu&maDon=..&sdt4=1234    → trạng thái đơn
   POST {"hanhDong":"datBanh", ...}            → tạo đơn mới
   Mọi phản hồi dạng JSON: { ok: true, ... } hoặc { ok: false, loi: "..." }
   ============================================================= */

function doGet(e) {
  const thamSo = (e && e.parameter) || {};
  return xuLyAnToan_(() => {
    switch (thamSo.hanhDong) {
      case "menu":
        return { ok: true, ...layMenu_() };
      case "traCuu":
        return traCuuDon_(thamSo.maDon, thamSo.sdt4);
      default:
        return { ok: true, thongDiep: "Backend tiệm bánh đang chạy" };
    }
  });
}

function doPost(e) {
  // Telegram gửi nút bấm / lệnh tới link có ?tg=<mã bí mật> (xem 11_telegram-nut.gs)
  if (e && e.parameter && e.parameter.tg) return xuLyTelegram_(e);
  // Dữ liệu sai định dạng / quá lớn: từ chối ngay, KHÔNG báo lỗi hệ thống (tránh bị lợi dụng để spam Telegram)
  const noiDung = (e && e.postData && e.postData.contents) || "";
  if (noiDung.length > 20000) return traJson_(loi("Yêu cầu quá lớn."));
  let duLieu;
  try { duLieu = JSON.parse(noiDung || "{}"); } catch (err) { return traJson_(loi("Dữ liệu gửi lên không hợp lệ.")); }
  if (!duLieu || typeof duLieu !== "object" || Array.isArray(duLieu)) return traJson_(loi("Dữ liệu gửi lên không hợp lệ."));
  return xuLyAnToan_(() => {
    switch (duLieu.hanhDong) {
      case "datBanh":
        return taoDon_(duLieu);
      default:
        return loi("Hành động không hợp lệ");
    }
  });
}

// Chạy hàm, bắt mọi lỗi và luôn trả JSON cho web
function xuLyAnToan_(ham) {
  let ketQua;
  try {
    ketQua = ham();
  } catch (err) {
    console.error(err);
    baoLoiHeThong_(err);   // báo Telegram cho chủ tiệm (xem 08_thong-bao.gs)
    ketQua = loi("Hệ thống đang bận, vui lòng thử lại hoặc liên hệ Ren.");
  }
  return traJson_(ketQua);
}

function traJson_(ketQua) {
  return ContentService.createTextOutput(JSON.stringify(ketQua)).setMimeType(ContentService.MimeType.JSON);
}
