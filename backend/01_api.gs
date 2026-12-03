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
  return xuLyAnToan(() => {
    switch (thamSo.hanhDong) {
      case "menu":
        return { ok: true, ...layMenu() };
      case "traCuu":
        return traCuuDon(thamSo.maDon, thamSo.sdt4);
      default:
        return { ok: true, thongDiep: "Backend tiệm bánh đang chạy" };
    }
  });
}

function doPost(e) {
  // Telegram gửi nút bấm / lệnh tới link có ?tg=<mã bí mật> (xem 11_telegram-nut.gs)
  if (e && e.parameter && e.parameter.tg) return xuLyTelegram(e);
  return xuLyAnToan(() => {
    const duLieu = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    switch (duLieu.hanhDong) {
      case "datBanh":
        return taoDon(duLieu);
      default:
        return loi("Hành động không hợp lệ");
    }
  });
}

// Chạy hàm, bắt mọi lỗi và luôn trả JSON cho web
function xuLyAnToan(ham) {
  let ketQua;
  try {
    ketQua = ham();
  } catch (err) {
    console.error(err);
    baoLoiHeThong(err);   // báo Telegram cho chủ tiệm (xem 08_thong-bao.gs)
    ketQua = loi("Hệ thống đang bận, vui lòng thử lại hoặc liên hệ Ren.");
  }
  return ContentService.createTextOutput(JSON.stringify(ketQua)).setMimeType(ContentService.MimeType.JSON);
}
