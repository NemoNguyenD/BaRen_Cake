/* =============================================================
   KẾT NỐI BACKEND (Google Apps Script)
   -------------------------------------------------------------
   Mọi lời gọi tới backend nằm ở file này. app.js chỉ dùng 4 hàm:
     coBackend()          – đã điền linkBackend trong cau-hinh.js chưa
     layMenuTuBackend()   – lấy menu + cài đặt từ Google Sheet
     guiDonDatBanh(don)   – gửi đơn, nhận mã đơn + tiền cọc do backend tính
     traCuuDonHang(ma, sdt4) – tra cứu trạng thái đơn
   Khi CHƯA có backend: guiDonQuaEmail(don) gửi đơn về email tiệm bằng Web3Forms.
   Mỗi hàm trả về { ok: true, ... } hoặc { ok: false, loi: "..." }.
   ============================================================= */

const THOI_GIAN_CHO_TOI_DA = 15000; // 15 giây

// Bản test (.../test/) dùng Google Sheet test nếu có khai báo linkBackendTest
function linkBackendDangDung() {
  const laBanTest = /\/test\//i.test(location.pathname) || CAU_HINH.banTest === true;
  return (laBanTest && CAU_HINH.linkBackendTest) || CAU_HINH.linkBackend;
}

function coBackend() {
  return Boolean(linkBackendDangDung());
}

async function goiBackend(thamSoGet, duLieuPost) {
  const url = new URL(linkBackendDangDung());
  Object.entries(thamSoGet || {}).forEach(([k, v]) => url.searchParams.set(k, v));

  const huy = new AbortController();
  const hen = setTimeout(() => huy.abort(), THOI_GIAN_CHO_TOI_DA);
  try {
    const phanHoi = await fetch(url, duLieuPost
      ? {
          method: "POST",
          // text/plain để trình duyệt không chặn (Apps Script không hỗ trợ kiểm tra CORS trước)
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(duLieuPost),
          signal: huy.signal,
        }
      : { signal: huy.signal });
    return await phanHoi.json();
  } catch (err) {
    console.error("Lỗi gọi backend:", err);
    return { ok: false, loi: "Không kết nối được máy chủ.", loiMang: true };
  } finally {
    clearTimeout(hen);
  }
}

function layMenuTuBackend() {
  return goiBackend({ hanhDong: "menu" });
}

function guiDonDatBanh(don) {
  return goiBackend(null, { hanhDong: "datBanh", ...don });
}

function traCuuDonHang(maDon, sdt4) {
  return goiBackend({ hanhDong: "traCuu", maDon, sdt4 });
}

/* ---------- Nhận đơn qua email (Web3Forms) – khi chưa có backend ---------- */

function coNhanDonQuaEmail() {
  return Boolean(CAU_HINH.web3formsKey);
}

// Gửi 1 đơn về email tiệm. Trả về { ok: true } hoặc { ok: false, loi }.
async function guiDonQuaEmail(don) {
  const tien = (so) => Number(so || 0).toLocaleString("vi-VN") + "đ";
  const duLieu = {
    access_key: CAU_HINH.web3formsKey,
    subject: `${typeof LA_BAN_TEST !== "undefined" && LA_BAN_TEST ? "🧪 [TEST] " : ""}🎂 Đơn mới ${don.maDon} – ${don.hoTen} – nhận ${dinhDangNgayVN(don.ngayNhan)} ${don.gioNhan}`,
    from_name: CAU_HINH.tenTiem,
    botcheck: "", // ô chống bot của Web3Forms
    "Mã đơn": don.maDon,
    "Khách": don.hoTen,
    "Số điện thoại": don.soDienThoai,
    "Ngày đặt": don.thoiGianDat || "",
    "Ngày nhận": `${dinhDangNgayVN(don.ngayNhan)} ${don.gioNhan}`,
    "Hình thức": don.hinhThuc + (don.diaChiGiao ? ` – ${don.diaChiGiao}` : ""),
    "Món": don.monHang,
    "Chữ trên bánh": don.chuTrenBanh || "—",
    "Ghi chú": don.ghiChu || "—",
    "Tiền bánh": tien(don.tienBanh),
    "Phụ kiện": don.tienKem > 0 ? `${tien(don.tienKem)} – ⚠ CẦN KIỂM TRA CÒN HÀNG, chưa tính vào cọc` : "—",
    "Tổng tạm tính": tien(don.tamTinh + (don.phiGiao || 0)),
    "Tiền cọc": `${tien(don.tienCoc)} (${don.phanTramCoc}% tiền bánh) – nội dung CK: ${don.maDon}`,
  };

  const huy = new AbortController();
  const hen = setTimeout(() => huy.abort(), THOI_GIAN_CHO_TOI_DA);
  try {
    const phanHoi = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(duLieu),
      signal: huy.signal,
    });
    const kq = await phanHoi.json();
    return kq.success ? { ok: true } : { ok: false, loi: kq.message || "Gửi đơn thất bại." };
  } catch (err) {
    console.error("Lỗi gửi đơn qua email:", err);
    return { ok: false, loi: "Không kết nối được máy chủ." };
  } finally {
    clearTimeout(hen);
  }
}

/* ---------- Báo đơn mới qua Telegram (trạm Cloudflare Worker) ---------- */
// Gửi kiểu "bắn rồi quên": lỗi Telegram không ảnh hưởng tới đơn của khách.
function baoDonTelegram(don) {
  if (!CAU_HINH.linkTelegram) return;
  try {
    fetch(CAU_HINH.linkTelegram, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...don, ngayNhanVN: dinhDangNgayVN(don.ngayNhan) }),
      keepalive: true, // vẫn gửi xong dù khách đóng trang ngay
    }).catch((err) => console.warn("Báo Telegram lỗi:", err));
  } catch (err) {
    console.warn("Báo Telegram lỗi:", err);
  }
}
