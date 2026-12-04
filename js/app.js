/* =============================================================
   CHƯƠNG TRÌNH CHÍNH CỦA TRANG WEB
   -------------------------------------------------------------
   Thông thường bạn KHÔNG cần sửa file này.
   - Đổi thông tin tiệm, ngân hàng, link backend → cau-hinh.js
   - Sửa menu, % cọc khi đã có backend      → Google Sheet (sheet Banh, Cai dat...)
   - Menu dự phòng khi chưa có backend      → du-lieu/banh.js
   - Gọi backend (Google Apps Script)       → js/ket-noi-backend.js
   - Đổi màu sắc, cỡ chữ                    → css/style.css

   Các phần trong file:
     1. Hàm tiện ích
     2. Điền thông tin tiệm
     3. Danh sách bánh (lọc theo loại + tìm kiếm)
     4. Hộp chi tiết bánh
     5. Hàng bán kèm
     6. Giỏ hàng
     7. Form đặt bánh + gửi đơn
     8. Tra cứu đơn
     9. Hiệu ứng (cuộn trang, hiện dần)
    10. Khởi động (nạp menu từ backend nếu có)
   ============================================================= */

/* ---------- 1. HÀM TIỆN ÍCH ---------- */

// Lấy phần tử theo id cho gọn
const $ = (id) => document.getElementById(id);

// 350000 → "350.000đ"
function dinhDangTien(so) {
  return so.toLocaleString("vi-VN") + "đ";
}

// Chống lỗi hiển thị khi chữ có ký tự đặc biệt như < > &
function anToan(chu) {
  return String(chu ?? "").replace(/[&<>"']/g, (k) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[k]));
}

// Bỏ dấu tiếng Việt để tìm kiếm: "Dâu tây" → "dau tay"
function boDau(chu) {
  return chu.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
}

// Danh sách ảnh của 1 món. Trường "anh" có thể là:
//   ""                                   → chưa có ảnh
//   "anh/a.jpg"                          → 1 ảnh
//   ["anh/a.jpg", "anh/b.jpg", ...]      → nhiều ảnh (ảnh đầu tiên là ảnh đại diện)
function dsAnh(mon) {
  const anh = Array.isArray(mon.anh) ? mon.anh : String(mon.anh || "").split(";");
  return anh.map((a) => String(a).trim()).filter(Boolean);
}

// Ảnh đại diện: có ảnh thì dùng ảnh đầu tiên, chưa có thì hiện emoji minh họa
function htmlAnh(mon, lop) {
  const anh = dsAnh(mon);
  if (anh.length) {
    return `<img class="${lop}" src="${anToan(anh[0])}" alt="${anToan(mon.ten)}" loading="lazy">`;
  }
  return `<div class="${lop} anh-tam" aria-hidden="true">${mon.bieuTuong || "🍰"}</div>`;
}

// Bộ ảnh trong hộp chi tiết: ảnh lớn + nút trái/phải + ảnh nhỏ bên dưới (vuốt được trên điện thoại)
function htmlBoAnh(mon) {
  const anh = dsAnh(mon);
  if (anh.length <= 1) return htmlAnh(mon, "chi-tiet__anh");
  return `
    <div class="bo-anh">
      <div class="bo-anh__khung" id="khungAnh">
        <img class="chi-tiet__anh" id="anhLon" src="${anToan(anh[0])}" alt="${anToan(mon.ten)}">
        <button type="button" class="bo-anh__nut bo-anh__nut--trai" data-buoc="-1" aria-label="Ảnh trước">‹</button>
        <button type="button" class="bo-anh__nut bo-anh__nut--phai" data-buoc="1" aria-label="Ảnh sau">›</button>
        <span class="bo-anh__dem" id="demAnh">1/${anh.length}</span>
      </div>
      <div class="bo-anh__nho">
        ${anh.map((a, i) => `
          <button type="button" class="bo-anh__thu ${i === 0 ? "dang-chon" : ""}" data-vi-tri="${i}" aria-label="Ảnh ${i + 1}">
            <img src="${anToan(a)}" alt="" loading="lazy">
          </button>`).join("")}
      </div>
    </div>`;
}

// Gắn thao tác cho bộ ảnh vừa vẽ: bấm nút, bấm ảnh nhỏ, vuốt trái/phải
function ganBoAnh(mon) {
  const anh = dsAnh(mon);
  if (anh.length <= 1) return;
  let dangXem = 0;
  const xem = (i) => {
    dangXem = (i + anh.length) % anh.length;
    $("anhLon").src = anh[dangXem];
    $("demAnh").textContent = `${dangXem + 1}/${anh.length}`;
    document.querySelectorAll(".bo-anh__thu").forEach((n, k) => n.classList.toggle("dang-chon", k === dangXem));
  };
  document.querySelectorAll(".bo-anh [data-buoc]").forEach((n) =>
    n.addEventListener("click", () => xem(dangXem + Number(n.dataset.buoc))));
  document.querySelectorAll(".bo-anh__thu").forEach((n) =>
    n.addEventListener("click", () => xem(Number(n.dataset.viTri))));
  let xBatDau = null;
  const khung = $("khungAnh");
  khung.addEventListener("touchstart", (e) => (xBatDau = e.touches[0].clientX), { passive: true });
  khung.addEventListener("touchend", (e) => {
    if (xBatDau === null) return;
    const doi = e.changedTouches[0].clientX - xBatDau;
    if (Math.abs(doi) > 40) xem(dangXem + (doi < 0 ? 1 : -1));
    xBatDau = null;
  });
}

// "2026-12-02" → "02/12/2026"
function dinhDangNgayVN(iso) {
  const [y, m, d] = String(iso || "").split("-");
  return d ? `${d}/${m}/${y}` : String(iso || "");
}

// Thời điểm hiện tại dạng "01/12/2026 15:41"
function thoiDiemVN() {
  const n = new Date();
  const hai = (so) => String(so).padStart(2, "0");
  return `${hai(n.getDate())}/${hai(n.getMonth() + 1)}/${n.getFullYear()} ${hai(n.getHours())}:${hai(n.getMinutes())}`;
}

// Cách gọi tiệm trong các câu thông báo (vd "Ren sẽ gọi lại…") và ở các tiêu đề lớn (vd "Cảm ơn… tại BaRen").
// Đổi được trong cau-hinh.js bằng 2 dòng: tenGoi: "Ren", tenLon: "BaRen",
const TEN_GOI = CAU_HINH.tenGoi || "Ren";
const TEN_LON = CAU_HINH.tenLon || "BaRen";

// BẢN THỬ NGHIỆM: web chạy ở đường dẫn .../test/ (nhánh Test trên GitHub) hoặc cau-hinh.js có banTest: true.
// Khi đó: hiện băng "BẢN THỬ NGHIỆM", mã đơn có chữ TEST-, email/Telegram ghi rõ là đơn thử.
const LA_BAN_TEST = /\/test\//i.test(location.pathname) || CAU_HINH.banTest === true;

// Khung giờ nhận bánh (có thể khai báo gioNhanTu / gioNhanDen trong cau-hinh.js)
const GIO_NHAN = { tu: CAU_HINH.gioNhanTu || "08:00", den: CAU_HINH.gioNhanDen || "20:00" };

// Điện thoại / trình duyệt trong Zalo, Facebook… thường không in được và hay chặn sao chép tự động
// Khách mở web từ Facebook / Messenger / Instagram (trình duyệt trong app hoặc link có fbclid) → ưu tiên nút Messenger
const TU_FACEBOOK = /FBAN|FBAV|FB_IAB|Messenger|Instagram/i.test(navigator.userAgent) ||
  /[?&]fbclid=/.test(location.search) || /facebook\.com|messenger\.com|instagram\.com/i.test(document.referrer);
const linkMessenger = () => `https://m.me/${encodeURIComponent(CAU_HINH.messenger)}`;
const LA_DIEN_THOAI = (window.matchMedia && matchMedia("(pointer: coarse)").matches) || /Zalo|FBAN|FBAV|Instagram|Line\//i.test(navigator.userAgent);

// Sao chép chữ: thử cách mới → cách cũ. Trả về true nếu sao chép được.
async function saoChepChu(chu) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(chu);
      return true;
    }
  } catch { /* chuyển sang cách cũ */ }
  try {
    const o = document.createElement("textarea");
    o.value = chu;
    o.setAttribute("readonly", "");
    o.style.position = "fixed"; o.style.opacity = "0";
    document.body.appendChild(o);
    o.select(); o.setSelectionRange(0, chu.length);
    const duoc = document.execCommand("copy");
    o.remove();
    return duoc;
  } catch {
    return false;
  }
}

// Hiện thông báo nhỏ ở góc màn hình trong 2,5 giây
function thongBao(noiDung) {
  const o = $("thongBao");
  o.textContent = noiDung;
  o.classList.add("hien");
  clearTimeout(thongBao.hen);
  thongBao.hen = setTimeout(() => o.classList.remove("hien"), 2500);
}

/* ---------- 2. ĐIỀN THÔNG TIN TIỆM ---------- */

const KHAU_HIEU_GOC = CAU_HINH.khauHieu; // câu chào trong cau-hinh.js – dùng khi Sheet để trống

// Giao diện, logo và họa tiết đổi theo dịp do backend trả về; ngoài dịp dùng logo gốc.
function ganSuKienWeb_(suKien) {
  const ma = suKien && /^[a-z0-9-]+$/.test(String(suKien.ma || "")) ? suKien.ma : "";
  if (ma) document.documentElement.dataset.suKien = ma;
  else delete document.documentElement.dataset.suKien;

  const duongDanLogo = ma && /^anh\/logo-(?:noel|tet|valentine|trung-thu)\.jpg$/.test(String(suKien.logo || ""))
    ? suKien.logo.replace(/\.jpg$/, "-trong.png") + "?v=20261205g"
    : "";
  const logoLon = document.querySelector(".mo-dau__logo");
  if (logoLon) logoLon.src = duongDanLogo || "anh/logo-lon-trong.png?v=20261205g";

  const macDinh = ["🍓", "🧁", "🍬", "🌸"];
  document.querySelectorAll(".mo-dau__hinh .bay").forEach((el, i) => {
    el.textContent = Array.isArray(suKien?.trangTri) ? (suKien.trangTri[i] || macDinh[i]) : macDinh[i];
  });
}

function dienThongTinTiem() {
  document.title = (LA_BAN_TEST ? "[TEST] " : "") + CAU_HINH.tenTiem;
  document.querySelectorAll("[data-ten-tiem]").forEach((el) => (el.textContent = CAU_HINH.tenTiem));
  $("khauHieu").textContent = CAU_HINH.khauHieu;
  $("diaChi").textContent = "📍 " + CAU_HINH.diaChi;
  $("gioMoCua").textContent = "🕗 " + CAU_HINH.gioMoCua;

  document.querySelectorAll(".phan-tram-coc").forEach((el) => {
    el.textContent = CAU_HINH.phanTramCoc > 0 ? CAU_HINH.phanTramCoc + "%" : "";
  });
  $("ghiChuDatTruoc").textContent =
    `Vui lòng đặt trước ít nhất ${CAU_HINH.soNgayDatTruoc} ngày. ` +
    (CAU_HINH.phanTramCoc > 0
      ? `Đơn được giữ khi ${TEN_GOI} nhận đủ cọc ${CAU_HINH.phanTramCoc}% tiền bánh. Phụ kiện (hoa, hộp quà, nến, thiệp) không tính vào cọc – vui lòng nhắn Zalo để ${TEN_GOI} kiểm tra còn hàng.`
      : "Không cần đặt cọc.");

  let lienHe = `<a class="nut nut--chinh" href="tel:${anToan(CAU_HINH.soDienThoai.replace(/\s/g, ""))}">📞 ${anToan(CAU_HINH.soDienThoai)}</a>`;
  if (CAU_HINH.zalo) lienHe += `<a class="nut nut--vien" href="https://zalo.me/${anToan(CAU_HINH.zalo)}" target="_blank" rel="noopener">💬 Zalo</a>`;
  if (CAU_HINH.messenger) lienHe += `<a class="nut nut--vien" href="${linkMessenger()}" target="_blank" rel="noopener">💬 Messenger</a>`;
  if (CAU_HINH.facebook) lienHe += `<a class="nut nut--vien" href="${anToan(CAU_HINH.facebook)}" target="_blank" rel="noopener">📘 Facebook</a>`;
  $("lienHe").innerHTML = lienHe;
}

/* ---------- 3. DANH SÁCH BÁNH ---------- */

let loaiDangChon = "tat-ca";

// Hiện từng đợt để trang không quá dài: điện thoại 6 món, máy tính 8 món; bấm "Xem thêm" hiện tiếp
const SO_MOI_LAN = LA_DIEN_THOAI ? 6 : 8;
let soHienBanh = SO_MOI_LAN;
let soHienKem = SO_MOI_LAN;

// Nút "Xem thêm" / "Thu gọn" ngay dưới lưới (loai: "banh" | "kem")
function veNutXemThem(loai, tong, dangHien) {
  const luoi = $(loai === "banh" ? "luoiBanh" : "luoiBanKem");
  let o = $("xemThem-" + loai);
  if (!o) {
    o = document.createElement("div");
    o.id = "xemThem-" + loai;
    o.className = "xem-them";
    luoi.after(o);
  }
  const ten = loai === "banh" ? "bánh" : "phụ kiện";
  if (tong > dangHien) {
    o.innerHTML = `<button type="button" class="nut nut--vien" data-xem-them="${loai}">Xem thêm ${tong - dangHien} ${ten} ▾</button>
      <small>Đang xem ${dangHien}/${tong}</small>`;
  } else if (tong > SO_MOI_LAN) {
    o.innerHTML = `<button type="button" class="nut nut--vien" data-thu-gon="${loai}">Thu gọn ▴</button>`;
  } else {
    o.innerHTML = "";
  }
}

function veNutLoai() {
  const tatCa = [{ id: "tat-ca", ten: "Tất cả", bieuTuong: "✨" }, ...LOAI_BANH];
  $("theLoai").innerHTML = tatCa
    .map((loai) => `
      <button class="chip ${loai.id === loaiDangChon ? "dang-chon" : ""}" data-loai="${loai.id}">
        ${loai.bieuTuong} ${anToan(loai.ten)}
      </button>`)
    .join("");
}

function veDanhSachBanh() {
  const tuKhoa = boDau($("oTimKiem").value.trim());

  const ketQua = DANH_SACH_BANH.filter((banh) => {
    const dungLoai = loaiDangChon === "tat-ca" || banh.loai === loaiDangChon;
    const noiDungTim = boDau([banh.ten, banh.moTa, banh.thanhPhan.join(" ")].join(" "));
    return dungLoai && noiDungTim.includes(tuKhoa);
  });

  const luoi = $("luoiBanh");
  // Kiểu "theo-loai" (đặt data-kieu trong index.html): xếp bánh thành từng kệ theo loại
  if (luoi.dataset.kieu === "theo-loai" && loaiDangChon === "tat-ca") {
    luoi.innerHTML = LOAI_BANH
      .map((loai) => {
        const banhCuaLoai = ketQua.filter((b) => b.loai === loai.id);
        if (banhCuaLoai.length === 0) return "";
        return `
          <div class="ke">
            <h3 class="ke__ten">${loai.bieuTuong} ${anToan(loai.ten)}</h3>
            <div class="ke__hang">${banhCuaLoai.map(htmlTheBanh).join("")}</div>
          </div>`;
      })
      .join("");
  } else {
    luoi.innerHTML = ketQua.slice(0, soHienBanh).map(htmlTheBanh).join("");
  }
  const xepKe = luoi.dataset.kieu === "theo-loai" && loaiDangChon === "tat-ca";
  veNutXemThem("banh", xepKe ? 0 : ketQua.length, soHienBanh);

  $("khongCoKetQua").hidden = ketQua.length > 0;
  ganHieuUngThe(luoi);
}

// HTML của 1 thẻ bánh
function htmlTheBanh(banh) {
  const giaThapNhat = Math.min(...banh.kichCo.map(giaThapNhatCuaCo));
  const nhieuCo = banh.kichCo.length > 1 || banh.kichCo.some((c) => (c.phanLoai || []).some((p) => p.them > 0)) ? "Từ " : "";
  return `
    <article class="the" data-id="${banh.id}" tabindex="0" role="button" aria-label="Xem ${anToan(banh.ten)}">
      ${banh.nhan ? `<span class="the__nhan">${anToan(banh.nhan)}</span>` : ""}
      ${htmlAnh(banh, "the__anh")}
      ${dsAnh(banh).length > 1 ? `<span class="the__so-anh">📷 ${dsAnh(banh).length}</span>` : ""}
      <div class="the__than">
        <h3>${anToan(banh.ten)}</h3>
        <p>${anToan(banh.moTa)}</p>
        <div class="the__chan">
          <span class="gia">${nhieuCo}${dinhDangTien(giaThapNhat)}</span>
          <span class="lien-ket">Xem chi tiết →</span>
        </div>
      </div>
    </article>`;
}

/* ---------- 4. HỘP CHI TIẾT BÁNH ---------- */

// Phân loại (vd hộp giấy / hộp mica) của 1 cỡ. Không có → []
function phanLoaiCuaCo(co) {
  return (co && co.phanLoai) || [];
}
function giaThapNhatCuaCo(co) {
  const pl = phanLoaiCuaCo(co);
  return co.gia + (pl.length ? Math.min(...pl.map((p) => p.them || 0)) : 0);
}
// Giá + chữ hiển thị của 1 cỡ + phân loại đã chọn
function giaVaTenCo(co, viTriPL) {
  const pl = phanLoaiCuaCo(co)[viTriPL || 0];
  return pl ? { gia: co.gia + (pl.them || 0), ten: `${co.ten} · ${pl.ten}` } : { gia: co.gia, ten: co.ten };
}
// Ô chọn phân loại cho cỡ đang chọn (ẩn nếu cỡ đó không có phân loại)
function htmlPhanLoai(co) {
  const pl = phanLoaiCuaCo(co);
  if (!pl.length) return "";
  return `
        <h4>Phân loại</h4>
        <div class="chon-co chon-co--phan-loai">
          ${pl.map((p, i) => `
            <label class="chon-co__muc">
              <input type="radio" name="phanLoai" value="${i}" ${i === 0 ? "checked" : ""}>
              <span>${anToan(p.ten)}<b>${p.them ? "+" + dinhDangTien(p.them) : "Không thêm tiền"}</b></span>
            </label>`).join("")}
        </div>`;
}

function moChiTiet(id) {
  const banh = DANH_SACH_BANH.find((b) => b.id === id);
  if (!banh) return;
  const tenLoai = (LOAI_BANH.find((l) => l.id === banh.loai) || {}).ten || "";

  $("noiDungChiTiet").innerHTML = `
    <div class="chi-tiet">
      ${htmlBoAnh(banh)}
      <div>
        <p class="chi-tiet__loai">${anToan(tenLoai)}</p>
        <h2>${anToan(banh.ten)}</h2>
        <p>${anToan(banh.moTa)}</p>

        <h4>Ý nghĩa</h4>
        <p class="y-nghia">${anToan(banh.yNghia)}</p>

        <h4>Thành phần</h4>
        <ul class="thanh-phan">${banh.thanhPhan.map((tp) => `<li>${anToan(tp)}</li>`).join("")}</ul>

        <h4>Chọn cỡ</h4>${htmlChonCo(banh.kichCo, "kichCo")}
        <div id="khungPhanLoai">${htmlPhanLoai(banh.kichCo[0])}</div>
        <p class="gia chi-tiet__gia" id="giaDangChon"></p>

        <div class="them-gio">
          <div class="so-luong">
            <button type="button" data-doi="-1" aria-label="Bớt">−</button>
            <span id="soLuongChon">1</span>
            <button type="button" data-doi="1" aria-label="Thêm">+</button>
          </div>
          <button class="nut nut--chinh" id="nutThemGio">Thêm vào giỏ</button>
        </div>
      </div>
    </div>`;

  let soLuong = 1;
  $("noiDungChiTiet").querySelectorAll("[data-doi]").forEach((nut) =>
    nut.addEventListener("click", () => {
      soLuong = Math.max(1, soLuong + Number(nut.dataset.doi));
      $("soLuongChon").textContent = soLuong;
    })
  );
  // Cỡ + phân loại đang chọn
  const dangChon = () => {
    const viTri = Number(document.querySelector('input[name="kichCo"]:checked').value);
    const o = document.querySelector('input[name="phanLoai"]:checked');
    const co = banh.kichCo[viTri];
    const viTriPL = phanLoaiCuaCo(co).length ? Number(o ? o.value : 0) : null;
    return { viTri, viTriPL, co, ...giaVaTenCo(co, viTriPL) };
  };
  const capNhatGia = () => {
    const c = dangChon();
    $("giaDangChon").textContent = phanLoaiCuaCo(c.co).length ? `${c.ten}: ${dinhDangTien(c.gia)}` : "";
  };
  // Đổi cỡ → vẽ lại phân loại của cỡ đó
  $("noiDungChiTiet").onchange = (e) => {
    if (e.target.name === "kichCo") $("khungPhanLoai").innerHTML = htmlPhanLoai(banh.kichCo[Number(e.target.value)]);
    if (e.target.name === "kichCo" || e.target.name === "phanLoai") capNhatGia();
  };
  capNhatGia();

  $("nutThemGio").addEventListener("click", () => {
    const c = dangChon();
    const ma = banh.id + "|" + c.viTri + (c.viTriPL !== null ? "|" + c.viTriPL : "");
    themVaoGio({ ma, loaiMon: "banh", id: banh.id, viTriCo: c.viTri, viTriPL: c.viTriPL, ten: banh.ten, chiTiet: c.ten, gia: c.gia }, soLuong);
    $("hopChiTiet").close();
  });

  ganBoAnh(banh);
  $("hopChiTiet").showModal();
}

/* ---------- 5. HÀNG BÁN KÈM ---------- */

// Các cỡ/loại của 1 phụ kiện. Phụ kiện chỉ có 1 giá (dữ liệu cũ) → 1 cỡ không tên.
function coCuaKem(mon) {
  return mon.kichCo && mon.kichCo.length ? mon.kichCo : [{ ten: "", gia: mon.gia }];
}

// Ô chọn cỡ dùng chung cho bánh và phụ kiện (ten = tên nhóm radio)
function htmlChonCo(dsCo, ten) {
  return `
        <div class="chon-co">
          ${dsCo.map((co, i) => `
            <label class="chon-co__muc">
              <input type="radio" name="${ten}" value="${i}" ${i === 0 ? "checked" : ""}>
              <span>${anToan(co.ten || "Tiêu chuẩn")}<b>${dinhDangTien(co.gia)}</b></span>
            </label>`).join("")}
        </div>`;
}

function veHangBanKem() {
  $("luoiBanKem").innerHTML = HANG_BAN_KEM
    .slice(0, soHienKem)
    .map((mon) => `
      <article class="the the--nho" data-id-kem="${anToan(mon.id)}" tabindex="0" role="button" aria-label="Xem ${anToan(mon.ten)}">
        ${htmlAnh(mon, "the__anh")}
        ${dsAnh(mon).length > 1 ? `<span class="the__so-anh">📷 ${dsAnh(mon).length}</span>` : ""}
        <div class="the__than">
          <h3>${anToan(mon.ten)}</h3>
          <p>${anToan(mon.moTa)}</p>
          <div class="the__chan">
            <span class="gia">${coCuaKem(mon).length > 1 ? "Từ " : ""}${dinhDangTien(Math.min(...coCuaKem(mon).map((c) => c.gia)))}</span>
            ${coCuaKem(mon).length > 1
              ? `<button class="nut nut--nho" data-chon-co-kem="${anToan(mon.id)}">Chọn cỡ</button>`
              : `<button class="nut nut--nho" data-them-kem="${anToan(mon.id)}">+ Thêm</button>`}
          </div>
        </div>
      </article>`)
    .join("");
  ganHieuUngThe($("luoiBanKem"));
  veNutXemThem("kem", HANG_BAN_KEM.length, soHienKem);
}

// Chữ "chi tiết" của phụ kiện trong giỏ: "Phụ kiện" hoặc "Phụ kiện · 10 bông"
function chiTietKem(co) {
  return co.ten ? `Phụ kiện · ${co.ten}` : "Phụ kiện";
}

function themHangBanKem(id, soLuong = 1, viTri = 0) {
  const mon = HANG_BAN_KEM.find((m) => m.id === id);
  const co = mon && coCuaKem(mon)[viTri];
  if (!co) return;
  // Cỡ 1 giữ mã cũ "kem|id" để giỏ đã lưu trước đây vẫn khớp
  const ma = "kem|" + mon.id + (viTri ? "|" + viTri : "");
  themVaoGio({ ma, loaiMon: "kem", id: mon.id, viTriCo: viTri, ten: mon.ten, chiTiet: chiTietKem(co), gia: co.gia }, soLuong);
  if (!coBanhTrongGio()) thongBao(`Đã thêm “${mon.ten}” – nhớ chọn thêm 1 chiếc bánh nhé 🎂`);
}

// Hộp chi tiết phụ kiện: bộ nhiều ảnh (lướt được) + mô tả + giá + số lượng
function moChiTietKem(id) {
  const mon = HANG_BAN_KEM.find((m) => m.id === id);
  if (!mon) return;
  $("noiDungChiTiet").innerHTML = `
    <div class="chi-tiet">
      ${htmlBoAnh(mon)}
      <div>
        <p class="chi-tiet__loai">🌸 Phụ kiện</p>
        <h2>${anToan(mon.ten)}</h2>
        <p>${anToan(mon.moTa || "")}</p>
        ${coCuaKem(mon).length > 1
          ? `<h4>Chọn cỡ</h4>${htmlChonCo(coCuaKem(mon), "coKem")}`
          : `<p class="gia chi-tiet__gia">${dinhDangTien(coCuaKem(mon)[0].gia)}</p>`}
        <p class="nhac-hoa-qua">Phụ kiện không tính vào tiền cọc. Đặt kèm thì nhắn Zalo để ${anToan(TEN_GOI)} kiểm tra còn hàng nhé!</p>
        <div class="them-gio">
          <div class="so-luong">
            <button type="button" data-doi="-1" aria-label="Bớt">−</button>
            <span id="soLuongChon">1</span>
            <button type="button" data-doi="1" aria-label="Thêm">+</button>
          </div>
          <button class="nut nut--chinh" id="nutThemGio">Thêm vào giỏ</button>
        </div>
      </div>
    </div>`;
  let soLuong = 1;
  $("noiDungChiTiet").querySelectorAll("[data-doi]").forEach((nut) =>
    nut.addEventListener("click", () => {
      soLuong = Math.max(1, soLuong + Number(nut.dataset.doi));
      $("soLuongChon").textContent = soLuong;
    })
  );
  $("nutThemGio").addEventListener("click", () => {
    const chon = document.querySelector('input[name="coKem"]:checked');
    themHangBanKem(mon.id, soLuong, chon ? Number(chon.value) : 0);
    $("hopChiTiet").close();
  });
  ganBoAnh(mon);
  $("hopChiTiet").showModal();
}

/* ---------- 6. GIỎ HÀNG ---------- */
// Mỗi món trong giỏ: { ma, loaiMon ("banh" | "kem"), id, viTriCo, ten, chiTiet, gia, soLuong }
// Giỏ được nhớ trên trình duyệt của khách (localStorage) để không mất khi tải lại trang.

const KHOA_LUU_GIO = "gio-hang";
let gioHang = docGio();

function docGio() {
  try {
    const gio = JSON.parse(localStorage.getItem(KHOA_LUU_GIO)) || [];
    return gio.filter((m) => m.loaiMon && m.id); // bỏ món lưu từ bản web cũ
  } catch {
    return [];
  }
}

function luuGio() {
  try {
    localStorage.setItem(KHOA_LUU_GIO, JSON.stringify(gioHang));
  } catch {
    /* trình duyệt chặn lưu – bỏ qua, giỏ vẫn dùng được */
  }
}

// Đối chiếu giỏ (nhớ từ lần trước) với menu hiện tại: cập nhật tên/giá, bỏ món không còn bán.
// Trả về true nếu giỏ có thay đổi.
function dongBoGioVoiMenu() {
  let coThayDoi = false;
  gioHang = gioHang.filter((m) => {
    let ten, chiTiet, gia;
    if (m.loaiMon === "banh") {
      const banh = DANH_SACH_BANH.find((b) => b.id === m.id);
      const co = banh && banh.kichCo[m.viTriCo];
      if (!co) { coThayDoi = true; return false; } // bánh/cỡ không còn bán → bỏ khỏi giỏ
      const coPL = phanLoaiCuaCo(co).length > 0;
      if (coPL !== (m.viTriPL !== null && m.viTriPL !== undefined) || (coPL && !phanLoaiCuaCo(co)[m.viTriPL])) {
        coThayDoi = true; return false; // phân loại đã đổi → bỏ, khách chọn lại
      }
      const g = giaVaTenCo(co, m.viTriPL);
      [ten, chiTiet, gia] = [banh.ten, g.ten, g.gia];
    } else {
      const kem = HANG_BAN_KEM.find((k) => k.id === m.id);
      const co = kem && coCuaKem(kem)[m.viTriCo || 0];
      if (!co) { coThayDoi = true; return false; } // phụ kiện/cỡ không còn bán → bỏ khỏi giỏ
      [ten, chiTiet, gia] = [kem.ten, chiTietKem(co), co.gia];
    }
    if (m.ten !== ten || m.chiTiet !== chiTiet || m.gia !== gia) {
      Object.assign(m, { ten, chiTiet, gia });
      coThayDoi = true;
    }
    return true;
  });
  if (coThayDoi) luuGio();
  return coThayDoi;
}

function themVaoGio(mon, soLuong) {
  const daCo = gioHang.find((m) => m.ma === mon.ma);
  if (daCo) daCo.soLuong += soLuong;
  else gioHang.push({ ...mon, soLuong });
  luuGio();
  capNhatGio();
  thongBao(`Đã thêm “${mon.ten}” vào giỏ`);
}

function doiSoLuong(ma, doi) {
  const mon = gioHang.find((m) => m.ma === ma);
  if (!mon) return;
  mon.soLuong += doi;
  if (mon.soLuong <= 0) gioHang = gioHang.filter((m) => m.ma !== ma);
  luuGio();
  capNhatGio();
}

// Tính tạm trên trình duyệt để khách xem trước. Khi có backend, số cuối cùng do backend tính.
// Tiền cọc CHỈ tính trên tiền bánh. Phụ kiện (hoa, quà – bán kèm) và phí giao không tính vào cọc,
// vì hoa/quà cần tiệm kiểm tra còn hàng trước.
function tinhTien() {
  const tong = (loai) => gioHang.filter((m) => m.loaiMon === loai).reduce((t, m) => t + m.gia * m.soLuong, 0);
  const tienBanh = tong("banh");
  const tienKem = tong("kem");
  const tamTinh = tienBanh + tienKem;
  const phiGiao = $("hinhThuc").value === "Giao tận nơi" ? CAU_HINH.phiGiaoHang : 0;
  const tienCoc = Math.round((tienBanh * CAU_HINH.phanTramCoc) / 100 / 1000) * 1000; // làm tròn nghìn
  return { tamTinh, tienBanh, tienKem, phiGiao, tienCoc };
}

// Phụ kiện chỉ được đặt KÈM bánh: giỏ phải có ít nhất 1 chiếc bánh
function coBanhTrongGio() {
  return gioHang.some((m) => m.loaiMon === "banh");
}

function htmlSotBanh() {
  return `
    <div class="sot-banh">
      <p class="sot-banh__tieu-de">🙈 Úi, bạn sót bánh rồi!</p>
      <p>Vì ${anToan(TEN_GOI)} là tiệm bánh nên phụ kiện (hoa, hộp quà, nến, thiệp) chỉ đặt kèm khi có
      ít nhất <b>1 chiếc bánh</b> thôi nè. Bạn chọn thêm một em bánh xinh xinh nhé! 🍰</p>
      <button type="button" class="nut nut--chinh nut--nho-vien" data-chon-banh>🎂 Chọn bánh ngay</button>
    </div>`;
}

// Ô nhắc liên hệ Zalo khi khách có đặt hoa/quà
function htmlNhacHoaQua(tienKem) {
  if (!(tienKem > 0)) return "";
  return `
    <div class="nhac-hoa-qua">
      🌸 Bạn có đặt <b>phụ kiện (${dinhDangTien(tienKem)})</b>. Khoản này <b>chưa tính vào tiền cọc</b>.
      Vui lòng nhắn Zalo cho ${anToan(TEN_GOI)} để kiểm tra còn hàng nhé!
      ${CAU_HINH.zalo ? `<a class="nut nut--vien nut--nho-vien" href="https://zalo.me/${anToan(CAU_HINH.zalo)}" target="_blank" rel="noopener">💬 Nhắn Zalo kiểm tra hàng</a>` : ""}
    </div>`;
}

function capNhatGio() {
  $("soLuongGio").textContent = gioHang.reduce((tong, m) => tong + m.soLuong, 0);

  if (gioHang.length === 0) {
    $("dsGio").innerHTML = `<p class="trong">Giỏ hàng đang trống. Hãy chọn một chiếc bánh nhé!</p>`;
    $("tongTien").innerHTML = "";
    $("formDat").hidden = true;
    return;
  }

  // Giỏ chia 2 nhóm: Bánh / Phụ kiện
  const htmlNhom = (tieuDe, ds) => ds.length === 0 ? "" : `<h4 class="nhom-gio">${tieuDe}</h4>` + ds
    .map((m) => `
      <div class="dong-gio">
        <div>
          <b>${anToan(m.ten)}</b>
          <small>${anToan(m.chiTiet)} · ${dinhDangTien(m.gia)}</small>
        </div>
        <div class="so-luong">
          <button type="button" data-ma="${anToan(m.ma)}" data-doi="-1" aria-label="Bớt">−</button>
          <span>${m.soLuong}</span>
          <button type="button" data-ma="${anToan(m.ma)}" data-doi="1" aria-label="Thêm">+</button>
        </div>
      </div>`)
    .join("");
  $("dsGio").innerHTML =
    htmlNhom("🎂 Bánh", gioHang.filter((m) => m.loaiMon === "banh")) +
    htmlNhom("🌸 Phụ kiện", gioHang.filter((m) => m.loaiMon === "kem"));

  const { tamTinh, tienBanh, tienKem, phiGiao, tienCoc } = tinhTien();
  $("tongTien").innerHTML = `
    ${tienBanh > 0 ? `<div><span>Tiền bánh</span><b>${dinhDangTien(tienBanh)}</b></div>` : ""}
    ${tienKem > 0 ? `<div><span>Phụ kiện</span><b>${dinhDangTien(tienKem)}</b></div>` : ""}
    ${phiGiao > 0 ? `<div><span>Phí giao</span><b>${dinhDangTien(phiGiao)}</b></div>` : ""}
    <div><span>Tổng tạm tính</span><b>${dinhDangTien(tamTinh + phiGiao)}</b></div>
    ${CAU_HINH.phanTramCoc > 0 && tienBanh > 0 ? `<div class="tong__coc"><span>Cọc ${CAU_HINH.phanTramCoc}% tiền bánh</span><b>${dinhDangTien(tienCoc)}</b></div>` : ""}
    ${coBanhTrongGio() ? htmlNhacHoaQua(tienKem) : htmlSotBanh()}
    ${trangThaiTiem.ngungNhanDon ? `<p class="bang-tam-ngung bang-tam-ngung--gio">🌙 ${anToan(cauNgungNhanDon())}</p>` : ""}`;
  // Chưa có bánh thì chưa cần điền thông tin nhận bánh
  $("formDat").hidden = trangThaiTiem.ngungNhanDon || !coBanhTrongGio();
}

/* ---------- 7. FORM ĐẶT BÁNH + GỬI ĐƠN ---------- */

// Ngày nhận sớm nhất = hôm nay + số ngày đặt trước
function datNgayToiThieu() {
  const ngay = new Date();
  ngay.setDate(ngay.getDate() + CAU_HINH.soNgayDatTruoc);
  const chuoi = ngay.toLocaleDateString("en-CA"); // dạng YYYY-MM-DD
  const o = $("formDat").elements.ngayNhan;
  o.min = chuoi;
  if (!o.value) o.value = chuoi;
  const gio = $("formDat").elements.gioNhan;
  gio.min = GIO_NHAN.tu;
  gio.max = GIO_NHAN.den;
}

// Mã đơn khi chưa có backend (có backend thì mã do backend cấp).
// Dạng DB261201-143507 = ngày 01/12/26, 14:35 + 2 số ngẫu nhiên → gần như không thể trùng
function taoMaDonTam() {
  const n = new Date();
  const hai = (so) => String(so).padStart(2, "0");
  const ngay = String(n.getFullYear()).slice(2) + hai(n.getMonth() + 1) + hai(n.getDate());
  return `${LA_BAN_TEST ? "TEST-" : ""}DB${ngay}-${hai(n.getHours())}${hai(n.getMinutes())}${hai(Math.floor(Math.random() * 100))}`;
}

// Số di động Việt Nam: bỏ khoảng trắng/dấu chấm/gạch/ngoặc, đổi +84/84 → 0.
// Hợp lệ: 10 số, đầu 03x, 05x, 07x, 08x, 09x theo dải nhà mạng đang dùng (không nhận số bàn).
const SDT_HOP_LE = /^0(3[2-9]|5[25689]|7[06-9]|8[1-9]|9\d)\d{7}$/;
function chuanHoaSdt(so) {
  let s = String(so || "").replace(/[\s.\-()]/g, "");
  if (/^\+?84\d{9}$/.test(s)) s = "0" + s.replace(/^\+?84/, "");
  return s;
}

function kiemTraForm(du) {
  if (!du.hoTen.trim()) return "Vui lòng nhập họ tên.";
  if (!SDT_HOP_LE.test(chuanHoaSdt(du.soDienThoai))) return "Số điện thoại chưa đúng – cần số di động Việt Nam 10 số, VD: 0912345678.";
  if (!du.ngayNhan) return "Vui lòng chọn ngày nhận.";
  if (du.ngayNhan < $("formDat").elements.ngayNhan.min) return `Vui lòng đặt trước ít nhất ${CAU_HINH.soNgayDatTruoc} ngày.`;
  if (!du.gioNhan) return "Vui lòng chọn giờ nhận.";
  if (du.gioNhan < GIO_NHAN.tu || du.gioNhan > GIO_NHAN.den)
    return `${TEN_GOI} nhận và giao bánh từ ${GIO_NHAN.tu} đến ${GIO_NHAN.den} thôi nè, bạn chọn lại giờ giúp ${TEN_GOI} nhé 🕗`;
  if (du.hinhThuc === "Giao tận nơi" && !du.diaChiGiao.trim()) return "Vui lòng nhập địa chỉ giao.";
  return "";
}

function noiDungDonDangChu(don) {
  const dong = (don.dongHang || [])
    .map((m) => `  • ${m.ten} (${m.chiTiet}) x${m.soLuong} = ${dinhDangTien(m.gia * m.soLuong)}`);
  return [
    `🎂 ĐƠN ${don.maDon} – ${CAU_HINH.tenTiem}`,
    `Khách: ${don.hoTen} – ${don.soDienThoai}`,
    `Nhận: ${dinhDangNgayVN(don.ngayNhan)} ${don.gioNhan} – ${don.hinhThuc}${don.diaChiGiao ? " – " + don.diaChiGiao : ""}`,
    dong.length ? `Món:\n${dong.join("\n")}` : `Món: ${don.monHang}`,
    don.chuTrenBanh ? `Chữ trên bánh: ${don.chuTrenBanh}` : "",
    don.ghiChu ? `Ghi chú: ${don.ghiChu}` : "",
    `Tiền bánh: ${dinhDangTien(don.tienBanh || 0)}` + (don.tienKem > 0 ? ` – Phụ kiện: ${dinhDangTien(don.tienKem)} (nhờ ${TEN_GOI} kiểm tra còn hàng)` : ""),
    `Tổng tạm tính: ${dinhDangTien(don.tamTinh + (don.phiGiao || 0))}`,
    don.tienCoc > 0 ? `Cọc ${don.phanTramCoc}% tiền bánh: ${dinhDangTien(don.tienCoc)} – nội dung CK: ${don.maDon}` : "",
  ].filter(Boolean).join("\n");
}

// Luồng đặt bánh:
//   Khách bấm Đặt → kiểm tra thông tin + giá → gửi/lưu đơn
//     ├─ Thành công → cấp mã đơn → xác nhận + QR cọc → xóa giỏ
//     └─ Thất bại   → GIỮ giỏ + thông tin, không hiện QR → cho "Gửi lại" hoặc gửi qua Zalo
// Đơn gửi thất bại được nhớ lại để khi gửi lại vẫn dùng ĐÚNG mã đơn cũ (không sinh đơn trùng).
let donChoGuiLai = null; // { dauVet, maDon }
// Mã lần gửi: bấm gửi lại CÙNG đơn (mạng chập chờn) → backend nhận ra, không tạo đơn trùng
let maGuiDon = null, dauVetMaGui = null;
function taoMaGui() {
  return window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
}

async function xuLyDatBanh(e) {
  e.preventDefault();
  const form = $("formDat");
  const du = Object.fromEntries(new FormData(form));

  if (du.website) return; // ô bẫy bị điền → bot, bỏ qua

  // 0a. Đang tạm ngưng nhận đơn
  if (trangThaiTiem.ngungNhanDon) {
    $("loiForm").textContent = cauNgungNhanDon();
    return;
  }

  // 0. Phụ kiện phải đặt kèm ít nhất 1 chiếc bánh
  if (!coBanhTrongGio()) {
    $("loiForm").innerHTML = htmlSotBanh();
    return;
  }

  // 1. Kiểm tra thông tin
  const loi = kiemTraForm(du);
  $("loiForm").textContent = loi;
  if (loi) return;

  // 2. Kiểm tra giá: đối chiếu giỏ với menu hiện tại
  if (dongBoGioVoiMenu()) {
    capNhatGio();
    $("loiForm").textContent = "Giá hoặc món trong giỏ vừa thay đổi theo menu mới, vui lòng kiểm tra lại rồi bấm Đặt bánh.";
    return;
  }

  const cat = (chu, toiDa) => String(chu || "").trim().slice(0, toiDa); // chặn chữ quá dài
  const khach = {
    hoTen: cat(du.hoTen, 50),
    soDienThoai: chuanHoaSdt(du.soDienThoai),
    ngayNhan: du.ngayNhan,
    gioNhan: du.gioNhan,
    hinhThuc: du.hinhThuc,
    diaChiGiao: du.hinhThuc === "Giao tận nơi" ? cat(du.diaChiGiao, 200) : "",
    chuTrenBanh: cat(du.chuTrenBanh, 60),
    ghiChu: cat(du.ghiChu, 300),
  };
  const dauVet = JSON.stringify([khach, gioHang]); // để nhận ra khách đang "gửi lại" đúng đơn cũ

  datTrangThaiNut("dang-gui");

  // Chụp lại giỏ + thời điểm đặt để in hóa đơn cho khách
  const thongTinHoaDon = {
    dongHang: gioHang.map((m) => ({ ...m })),
    thoiGianDat: thoiDiemVN(),
  };

  // 3. Gửi và lưu đơn
  let don = null;
  let kq;
  if (coBackend()) {
    if (dauVetMaGui !== dauVet) { maGuiDon = taoMaGui(); dauVetMaGui = dauVet; }
    kq = await guiDonDatBanh({
      ...khach,
      website: du.website,
      maGui: maGuiDon,
      gioHang: gioHang.map((m) => ({ loai: m.loaiMon, id: m.id, viTriCo: m.viTriCo, viTriPL: m.viTriPL, soLuong: m.soLuong })),
    });
    if (kq.ok) don = { ...khach, ...thongTinHoaDon, ...kq, daLuu: true };
  } else {
    const { tamTinh, tienBanh, tienKem, phiGiao, tienCoc } = tinhTien();
    don = {
      ...khach,
      ...thongTinHoaDon,
      maDon: donChoGuiLai && donChoGuiLai.dauVet === dauVet ? donChoGuiLai.maDon : taoMaDonTam(),
      monHang: gioHang.map((m) => `${m.ten} (${m.chiTiet}) x${m.soLuong}`).join("; "),
      tamTinh, tienBanh, tienKem, phiGiao, tienCoc,
      phanTramCoc: CAU_HINH.phanTramCoc,
    };
    if (coNhanDonQuaEmail()) {
      kq = await guiDonQuaEmail(don);
      don.daLuu = kq.ok;
    } else {
      kq = { ok: true };   // chưa cài nơi nhận đơn: khách tự gửi đơn qua Zalo
      don.daLuu = false;
    }
  }

  // 4a. Thất bại
  if (!kq.ok) {
    if (coBackend() && !kq.loiMang) {
      // Lỗi do dữ liệu (hết món, sai ngày...): tải menu mới nếu có thay đổi, báo khách sửa
      let thongDiep = kq.loi;
      if (await capNhatMenuTuBackend()) {
        veLaiTatCa();
        thongDiep += " Giỏ hàng đã được cập nhật theo menu mới, vui lòng kiểm tra lại rồi đặt.";
      }
      $("loiForm").textContent = thongDiep;
      datTrangThaiNut("binh-thuong");
      return;
    }
    // Lỗi mạng / dịch vụ: giữ nguyên giỏ + thông tin, cho gửi lại
    if (don) donChoGuiLai = { dauVet, maDon: don.maDon };
    baoGuiThatBai(don || { ...khach, maDon: "(chưa có mã)", monHang: gioHang.map((m) => `${m.ten} (${m.chiTiet}) x${m.soLuong}`).join("; "), ...tinhTien(), phanTramCoc: CAU_HINH.phanTramCoc });
    datTrangThaiNut("gui-lai");
    return;
  }

  // 4b. Thành công: xác nhận + QR, xóa giỏ, nhớ đơn để khách xem lại
  donChoGuiLai = null;
  maGuiDon = null; dauVetMaGui = null;
  luuDonVuaDat(don);
  // Báo Telegram cho Ren (khi dùng Google Sheet thì backend tự báo, không gửi trùng)
  if (!coBackend() && don.daLuu) baoDonTelegram(don);
  datTrangThaiNut("binh-thuong");
  $("hopGio").close();
  hienXacNhan(don);

  gioHang = [];
  luuGio();
  form.reset();
  datNgayToiThieu();
  $("oDiaChi").hidden = true;
  capNhatGio();
}

// Đơn vừa đặt: chỉ lưu trên máy của khách, tự xóa sau 7 ngày
const KHOA_DON_VUA_DAT = "don-vua-dat";
const HAN_DON_VUA_DAT = 7 * 24 * 3600 * 1000;

function luuDonVuaDat(don) {
  try { localStorage.setItem(KHOA_DON_VUA_DAT, JSON.stringify({ luc: Date.now(), don })); } catch { /* bỏ qua */ }
  hienNutDonVuaDat();
}

function docDonVuaDat() {
  try {
    const luu = JSON.parse(localStorage.getItem(KHOA_DON_VUA_DAT));
    if (luu && Date.now() - luu.luc < HAN_DON_VUA_DAT) return luu.don;
    localStorage.removeItem(KHOA_DON_VUA_DAT);
  } catch { /* bỏ qua */ }
  return null;
}

function hienNutDonVuaDat() {
  $("nutDonVuaDat").hidden = !docDonVuaDat();
}

function datTrangThaiNut(trangThai) {
  const nut = $("nutDat");
  nut.disabled = trangThai === "dang-gui";
  nut.textContent = { "dang-gui": "Đang gửi...", "gui-lai": "Gửi lại đơn", "binh-thuong": "Đặt bánh" }[trangThai];
}

// Kênh nhắn tin để gửi đơn: Zalo + Messenger (nếu có). Khách đến từ Facebook → Messenger lên trước, nút chính.
function kenhNhan() {
  const ds = [];
  if (CAU_HINH.zalo) ds.push("Zalo");
  if (CAU_HINH.messenger) TU_FACEBOOK ? ds.unshift("Messenger") : ds.push("Messenger");
  return ds.join(" hoặc ");
}
function htmlNutGuiDon() {
  const zalo = CAU_HINH.zalo ? (lop) => `<button type="button" class="nut ${lop} nut--rong" id="nutSaoChepZalo">📋 Sao chép đơn &amp; mở Zalo ${anToan(TEN_GOI)}</button>` : null;
  const mess = CAU_HINH.messenger ? (lop) => `<button type="button" class="nut ${lop} nut--rong" id="nutSaoChepMess">📋 Sao chép đơn &amp; mở Messenger ${anToan(TEN_GOI)}</button>` : null;
  const thuTu = TU_FACEBOOK ? [mess, zalo] : [zalo, mess];
  return thuTu.filter(Boolean).map((f, i) => f(i === 0 ? "nut--chinh" : "nut--vien")).join("");
}

// Báo gửi thất bại ngay trong giỏ hàng: giữ giỏ, KHÔNG hiện QR, cho gửi lại hoặc gửi qua Zalo
function baoGuiThatBai(don) {
  $("loiForm").innerHTML = `
    ⚠️ Chưa gửi được đơn tới ${anToan(TEN_GOI)} (mạng chập chờn hoặc hệ thống bận).
    Giỏ hàng và thông tin của bạn vẫn được giữ nguyên – bấm <b>Gửi lại đơn</b> để thử lại.
    ${CAU_HINH.zalo ? `<br>Hoặc <button type="button" class="nut nut--vien nut--nho-vien" id="nutGuiZalo">📋 Sao chép đơn & mở Zalo</button>` : ""}
    ${CAU_HINH.messenger ? `<button type="button" class="nut nut--vien nut--nho-vien" id="nutGuiMess">📋 Sao chép đơn & mở Messenger</button>` : ""}`;
  const nutMess = $("nutGuiMess");
  if (nutMess) {
    nutMess.addEventListener("click", async () => {
      if (await saoChepChu(noiDungDonDangChu(don))) thongBao(`Đã sao chép đơn, dán vào Messenger để gửi ${TEN_GOI}`);
      else thongBao(`Không sao chép được – bạn chụp màn hình giỏ hàng gửi ${TEN_GOI} nhé`);
      window.open(linkMessenger(), "_blank", "noopener");
    });
  }
  const nutZalo = $("nutGuiZalo");
  if (nutZalo) {
    nutZalo.addEventListener("click", async () => {
      if (await saoChepChu(noiDungDonDangChu(don))) thongBao(`Đã sao chép đơn, dán vào Zalo để gửi ${TEN_GOI}`);
      else thongBao(`Không sao chép được – bạn chụp màn hình giỏ hàng gửi ${TEN_GOI} nhé`);
      window.open(`https://zalo.me/${CAU_HINH.zalo}`, "_blank", "noopener");
    });
  }
}

// Hóa đơn cho khách (xem trên máy, lưu PDF hoặc in)
function htmlHoaDon(don) {
  const tong = don.tamTinh + (don.phiGiao || 0);
  const conLai = Math.max(0, tong - (don.tienCoc || 0));
  const dongMon = (loai, tieuDe) => {
    const ds = (don.dongHang || []).filter((m) => m.loaiMon === loai);
    if (!ds.length) return "";
    return `<tr class="hoa-don__nhom"><td colspan="3">${tieuDe}</td></tr>` + ds.map((m) => `
      <tr>
        <td>${anToan(m.ten)}<small>${anToan(m.chiTiet)} · ${dinhDangTien(m.gia)}</small></td>
        <td class="giua">x${m.soLuong}</td>
        <td class="phai">${dinhDangTien(m.gia * m.soLuong)}</td>
      </tr>`).join("");
  };
  return `
    <div class="hoa-don" id="hoaDon">
      <div class="hoa-don__dau">
        <img src="anh/logo.png" alt="" class="hoa-don__logo">
        <div>
          <b class="hoa-don__tiem">${anToan(CAU_HINH.tenTiem)}</b>
          <small>${anToan(CAU_HINH.soDienThoai)}${CAU_HINH.diaChi ? " · " + anToan(CAU_HINH.diaChi) : ""}</small>
        </div>
      </div>
      <h3 class="hoa-don__tieu-de">HÓA ĐƠN ĐẶT BÁNH</h3>
      <div class="hoa-don__tt">
        <p><span>Mã đơn</span><b>${anToan(don.maDon)}</b></p>
        <p><span>Ngày đặt</span><b>${anToan(don.thoiGianDat || "")}</b></p>
        <p><span>Khách</span><b>${anToan(don.hoTen)} – ${anToan(don.soDienThoai)}</b></p>
        <p><span>Nhận bánh</span><b>${anToan(dinhDangNgayVN(don.ngayNhan))} ${anToan(don.gioNhan)} · ${anToan(don.hinhThuc)}</b></p>
        ${don.diaChiGiao ? `<p><span>Địa chỉ</span><b>${anToan(don.diaChiGiao)}</b></p>` : ""}
        ${don.chuTrenBanh ? `<p><span>Chữ trên bánh</span><b>${anToan(don.chuTrenBanh)}</b></p>` : ""}
        ${don.ghiChu ? `<p><span>Ghi chú</span><b>${anToan(don.ghiChu)}</b></p>` : ""}
      </div>
      <table class="hoa-don__bang">
        <thead><tr><th>Món</th><th class="giua">SL</th><th class="phai">Thành tiền</th></tr></thead>
        <tbody>${dongMon("banh", "🎂 Bánh")}${dongMon("kem", "🌸 Phụ kiện")}</tbody>
      </table>
      <div class="hoa-don__tong">
        <p><span>Tiền bánh</span><b>${dinhDangTien(don.tienBanh || 0)}</b></p>
        ${don.tienKem > 0 ? `<p><span>Phụ kiện <small>(chờ ${anToan(TEN_GOI)} kiểm tra còn hàng)</small></span><b>${dinhDangTien(don.tienKem)}</b></p>` : ""}
        ${don.phiGiao > 0 ? `<p><span>Phí giao</span><b>${dinhDangTien(don.phiGiao)}</b></p>` : ""}
        <p class="hoa-don__dam"><span>Tổng cộng</span><b>${dinhDangTien(tong)}</b></p>
        ${don.tienCoc > 0 ? `
          <p class="hoa-don__coc"><span>Cọc ${don.phanTramCoc}% tiền bánh</span><b>${dinhDangTien(don.tienCoc)}</b></p>
          <p><span>Còn lại khi nhận bánh</span><b>${dinhDangTien(conLai)}</b></p>` : ""}
      </div>
      <p class="hoa-don__chan">Cảm ơn bạn đã đặt bánh tại ${anToan(TEN_LON)} 💕</p>
    </div>`;
}

// Lời cảm ơn cuối màn hình đặt thành công.
// Muốn đổi lời: thêm vào cau-hinh.js dòng  loiCamOn: "…",  (không có thì dùng lời mặc định dưới đây)
function htmlLoiCamOn() {
  const loi = CAU_HINH.loiCamOn ||
    `${TEN_GOI} là tiệm bánh nhỏ tự mở tại nhà, mỗi chiếc bánh đều được làm thủ công với tất cả sự chăm chút. ` +
    `Nếu có điều gì chưa chu đáo, bạn vui lòng nhắn Zalo cho ${TEN_GOI} để ${TEN_GOI} kịp sửa và phục vụ bạn tốt hơn nhé!`;
  return `
    <div class="loi-cam-on">
      <p class="loi-cam-on__tieu-de">💕 Cảm ơn bạn đã tin tưởng đặt bánh tại ${anToan(TEN_LON)}!</p>
      <p>${anToan(loi)}</p>
      ${CAU_HINH.zalo ? `<a class="nut nut--vien nut--nho-vien" href="https://zalo.me/${anToan(CAU_HINH.zalo)}" target="_blank" rel="noopener">💬 Góp ý cho ${anToan(TEN_GOI)} qua Zalo</a>` : ""}
    </div>`;
}

function hienXacNhan(don) {
  const daLuu = don.daLuu;
  const nh = CAU_HINH.nganHang;
  const coQR = daLuu && don.tienCoc > 0 && nh.soTaiKhoan; // chỉ hiện QR khi tiệm ĐÃ nhận đơn
  const linkQR =
    `https://img.vietqr.io/image/${encodeURIComponent(nh.maNganHang)}-${encodeURIComponent(nh.soTaiKhoan)}-compact2.png` +
    `?amount=${don.tienCoc}&addInfo=${encodeURIComponent(don.maDon)}&accountName=${encodeURIComponent(nh.chuTaiKhoan)}`;

  $("noiDungXacNhan").innerHTML = `
    <div class="xac-nhan">
      <div class="xac-nhan__icon">${daLuu ? "🎉" : "📝"}</div>
      <h2>${daLuu ? "Đặt bánh thành công!" : "Còn một bước nữa!"}</h2>
      <p>Mã đơn của bạn: <b class="ma-don">${anToan(don.maDon)}</b></p>

      ${htmlLoiCamOn()}

      <button type="button" class="nut nut--vien nut--nho-vien" id="nutXemHoaDon">📄 Xem hóa đơn ⬇</button>

      ${don.tienCoc > 0 ? `
        <div class="coc">
          <p>Vui lòng thanh toán cọc <b>${don.phanTramCoc}% tiền bánh</b>:</p>
          <p class="coc__so-tien">${dinhDangTien(don.tienCoc)}</p>
          ${coQR ? `
            <img src="${linkQR}" alt="Mã QR chuyển khoản cọc" class="coc__qr">
            <p class="nho">${anToan(nh.maNganHang)} · ${anToan(nh.soTaiKhoan)} · ${anToan(nh.chuTaiKhoan)}<br>
            Nội dung chuyển khoản: <b>${anToan(don.maDon)}</b></p>`
            : `<p class="nho">${anToan(TEN_GOI)} sẽ gửi thông tin chuyển khoản cọc sau khi nhận và xác nhận đơn.</p>`}
        </div>` : ""}

      ${CAU_HINH.zalo || CAU_HINH.messenger ? `
        <div class="bao-zalo">
          <p>📣 <b>Bạn vui lòng sao chép đơn và nhắn ${kenhNhan()} thông báo cho ${anToan(TEN_GOI)} nhé!</b><br>
          <small>Bấm nút bên dưới: đơn được sao chép sẵn, khung chat với ${anToan(TEN_GOI)} sẽ mở ra – bạn chỉ cần dán (giữ ngón tay → Dán) và gửi.</small></p>
          ${htmlNutGuiDon()}
        </div>` : ""}

      ${htmlNhacHoaQua(don.tienKem)}

      ${htmlHoaDon(don)}

      <div class="chep-tay" id="oChepTay" hidden>
        <p>📋 Trình duyệt này không cho sao chép tự động. Bạn <b>giữ ngón tay vào ô dưới → Chọn tất cả → Sao chép</b>,
        rồi dán vào Zalo gửi ${anToan(TEN_GOI)} nhé (hoặc chụp màn hình hóa đơn gửi ${anToan(TEN_GOI)}).</p>
        <textarea readonly rows="8" id="noiDungChepTay"></textarea>
        ${CAU_HINH.zalo ? `<a class="nut nut--chinh nut--rong" href="https://zalo.me/${anToan(CAU_HINH.zalo)}" target="_blank" rel="noopener">💬 Mở Zalo ${anToan(TEN_GOI)}</a>` : ""}
        ${CAU_HINH.messenger ? `<a class="nut nut--vien nut--rong" href="${linkMessenger()}" target="_blank" rel="noopener">💬 Mở Messenger ${anToan(TEN_GOI)}</a>` : ""}
      </div>

      <div class="xac-nhan__nut">
        <button type="button" class="nut nut--vien" id="nutSaoChep">📋 Chỉ sao chép đơn</button>
        ${LA_DIEN_THOAI ? "" : `<button type="button" class="nut nut--vien" id="nutInHoaDon">🖨️ Lưu / in hóa đơn</button>`}
      </div>
      <p class="nho">${LA_DIEN_THOAI
        ? "📸 Bạn <b>chụp màn hình hóa đơn</b> để lưu lại nhé. Lỡ đóng màn hình này thì bấm nút 🧾 trên thanh đầu trang để xem lại."
        : "Mẹo: chụp màn hình hóa đơn để lưu lại. Lỡ đóng màn hình này thì bấm nút 🧾 trên thanh đầu trang để xem lại."}</p>
    </div>`;

  const noiDung = noiDungDonDangChu(don);
  // Sao chép được → báo; không được → hiện ô chứa sẵn nội dung đơn để khách tự chép
  const saoChep = async () => {
    if (await saoChepChu(noiDung)) {
      thongBao("Đã sao chép đơn");
      return true;
    }
    $("noiDungChepTay").value = noiDung;
    $("oChepTay").hidden = false;
    $("oChepTay").scrollIntoView({ behavior: "smooth", block: "center" });
    return false;
  };
  $("nutSaoChep").addEventListener("click", saoChep);
  if ($("nutSaoChepZalo")) {
    $("nutSaoChepZalo").addEventListener("click", async () => {
      // Chỉ mở Zalo khi đã có nội dung để dán; nếu không, khách chép tay trong ô rồi bấm "Mở Zalo shop"
      if (await saoChep()) window.open(`https://zalo.me/${CAU_HINH.zalo}`, "_blank", "noopener");
    });
  }
  if ($("nutSaoChepMess")) {
    $("nutSaoChepMess").addEventListener("click", async () => {
      if (await saoChep()) window.open(linkMessenger(), "_blank", "noopener");
    });
  }
  if ($("nutInHoaDon")) $("nutInHoaDon").addEventListener("click", () => window.print());
  $("nutXemHoaDon").addEventListener("click", () => $("hoaDon").scrollIntoView({ behavior: "smooth", block: "start" }));

  $("hopXacNhan").showModal();
  $("hopXacNhan").scrollTop = 0; // luôn mở từ đầu khung
}

/* ---------- 8. TRA CỨU ĐƠN ---------- */

async function xuLyTraCuu(e) {
  e.preventDefault();
  const du = Object.fromEntries(new FormData($("formTraCuu")));
  const o = $("ketQuaTraCuu");
  o.innerHTML = `<p class="nho">Đang tra cứu...</p>`;

  const kq = await traCuuDonHang(du.maDon.trim(), du.sdt4.trim());
  if (!kq.ok) {
    o.innerHTML = `<p class="loi">${anToan(kq.loi)}</p>`;
    return;
  }
  const d = kq.don;
  o.innerHTML = `
    <div class="the-tra-cuu">
      <p><span>Mã đơn</span><b>${anToan(d.maDon)}</b></p>
      <p><span>Trạng thái</span><b class="trang-thai">${anToan(d.trangThai)}</b></p>
      <p><span>Tiền cọc</span><b>${dinhDangTien(d.tienCoc)} · ${d.daNhanCoc ? "✅ đã nhận" : "⏳ chưa nhận"}</b></p>
      <p><span>Nhận bánh</span><b>${anToan(d.ngayNhan)} ${anToan(d.gioNhan)} · ${anToan(d.hinhThuc)}</b></p>
      <p><span>Món</span><b>${anToan(d.monHang)}</b></p>
    </div>`;
}

/* ---------- 8b. 2 TAB: BÁNH / PHỤ KIỆN ---------- */

function chonTab(tab) {
  document.querySelectorAll(".tab-chinh__nut").forEach((n) => {
    const dung = n.dataset.tab === tab;
    n.classList.toggle("dang-chon", dung);
    n.setAttribute("aria-selected", dung);
  });
  $("banh").hidden = tab !== "banh";
  $("ban-kem").hidden = tab !== "ban-kem";
}

function ganTab() {
  document.querySelectorAll(".tab-chinh__nut").forEach((n) => n.addEventListener("click", () => chonTab(n.dataset.tab)));
  // Bấm menu "Bánh" / "Phụ kiện" ở đầu trang → mở đúng tab rồi cuộn tới
  document.querySelectorAll('a[href="#banh"], a[href="#ban-kem"]').forEach((a) =>
    a.addEventListener("click", (e) => {
      e.preventDefault();
      chonTab(a.getAttribute("href").slice(1));
      document.querySelector(".tab-chinh").scrollIntoView({ behavior: "smooth" });
    }));
}

/* ---------- 9. HIỆU ỨNG ---------- */

// Thanh đầu trang có bóng khi cuộn xuống
function hieuUngCuon() {
  const dauTrang = document.querySelector(".dau-trang");
  window.addEventListener("scroll", () => dauTrang.classList.toggle("da-cuon", window.scrollY > 20), { passive: true });
}

// Thẻ bánh hiện dần khi cuộn tới; trên điện thoại (không có chuột) thẻ "nhấc lên" khi ở giữa màn hình
const quanSatHienDan = "IntersectionObserver" in window
  ? new IntersectionObserver((ds) => ds.forEach((m) => {
      if (!m.isIntersecting) return;
      m.target.classList.add("hien-ra");
      quanSatHienDan.unobserve(m.target);
      setTimeout(() => (m.target.style.transitionDelay = ""), 800); // bỏ trễ để hover phản hồi ngay
    }), { threshold: 0.12 })
  : null;
const quanSatCamUng = "IntersectionObserver" in window && window.matchMedia && matchMedia("(hover: none)").matches
  ? new IntersectionObserver((ds) => ds.forEach((m) => m.target.classList.toggle("dang-xem", m.isIntersecting)),
      { threshold: 0.6, rootMargin: "0px 0px -15% 0px" })
  : null;

function ganHieuUngThe(khung) {
  khung.querySelectorAll(".the").forEach((the, i) => {
    if (quanSatCamUng) quanSatCamUng.observe(the);
    if (!quanSatHienDan) return;
    the.classList.add("hien-dan");
    the.style.transitionDelay = Math.min(i % 4, 3) * 70 + "ms"; // hiện so le từng thẻ
    quanSatHienDan.observe(the);
  });
}

/* ---------- 10. KHỞI ĐỘNG ---------- */

// Tình trạng nhận đơn (backend có thể báo tạm ngưng)
const trangThaiTiem = { ngungNhanDon: false, thongBao: "" };

// Nhớ menu lần trước trên trình duyệt → lần sau mở web hiện ngay, không phải chờ backend
const KHOA_LUU_MENU = "menu-da-nho";
let menuHienTai = ""; // chuỗi JSON của menu đang hiển thị, để biết menu mới có khác không

function docMenuDaNho() {
  try {
    return JSON.parse(localStorage.getItem(KHOA_LUU_MENU));
  } catch {
    return null;
  }
}

// Lấy menu mới từ backend. Trả về true nếu menu khác với menu đang hiển thị.
async function capNhatMenuTuBackend() {
  const kq = await layMenuTuBackend();
  if (!kq.ok) {
    console.warn("Không tải được menu từ backend.", kq.loi);
    return false;
  }
  const { ok, ...menu } = kq;
  const chuoi = JSON.stringify(menu);
  if (chuoi === menuHienTai) return false;
  try { localStorage.setItem(KHOA_LUU_MENU, chuoi); } catch { /* bỏ qua */ }
  apDungMenuBackend(menu);
  return true;
}

// Thay menu dự phòng (du-lieu/banh.js) bằng menu lấy từ Google Sheet
function apDungMenuBackend(kq) {
  menuHienTai = JSON.stringify(kq);
  LOAI_BANH.splice(0, LOAI_BANH.length, ...kq.loaiBanh);
  DANH_SACH_BANH.splice(0, DANH_SACH_BANH.length, ...kq.banh);
  HANG_BAN_KEM.splice(0, HANG_BAN_KEM.length, ...kq.banKem);
  CAU_HINH.phanTramCoc = kq.caiDat.phanTramCoc;
  CAU_HINH.soNgayDatTruoc = kq.caiDat.soNgayDatTruoc;
  CAU_HINH.phiGiaoHang = kq.caiDat.phiGiaoHang;
  trangThaiTiem.ngungNhanDon = !kq.caiDat.nhanDon;
  trangThaiTiem.thongBao = kq.caiDat.thongBao;
  // Câu chào đầu web: đổi qua Telegram / theo ngày lễ (backend 14_khau-hieu.gs). Trống = câu trong cau-hinh.js
  CAU_HINH.khauHieu = kq.caiDat.khauHieu || KHAU_HIEU_GOC;
  if ($("khauHieu")) $("khauHieu").textContent = CAU_HINH.khauHieu;
  ganSuKienWeb_(kq.caiDat.suKien || null);
}

function ganSuKien() {
  // Chọn loại bánh
  $("theLoai").addEventListener("click", (e) => {
    const nut = e.target.closest("[data-loai]");
    if (!nut) return;
    loaiDangChon = nut.dataset.loai;
    soHienBanh = SO_MOI_LAN;
    veNutLoai();
    veDanhSachBanh();
  });

  // Tìm kiếm
  $("oTimKiem").addEventListener("input", () => {
    soHienBanh = SO_MOI_LAN;
    veDanhSachBanh();
  });

  // Xem thêm / Thu gọn
  document.addEventListener("click", (e) => {
    const them = e.target.closest("[data-xem-them]");
    const gon = e.target.closest("[data-thu-gon]");
    if (!them && !gon) return;
    const loai = (them || gon).dataset.xemThem || (them || gon).dataset.thuGon;
    if (them) {
      if (loai === "banh") soHienBanh += SO_MOI_LAN; else soHienKem += SO_MOI_LAN;
    } else {
      if (loai === "banh") soHienBanh = SO_MOI_LAN; else soHienKem = SO_MOI_LAN;
      document.querySelector(".tab-chinh").scrollIntoView({ behavior: "smooth" });
    }
    if (loai === "banh") veDanhSachBanh(); else veHangBanKem();
  });

  // Bấm (hoặc Enter) vào thẻ bánh → xem chi tiết
  $("luoiBanh").addEventListener("click", (e) => {
    const the = e.target.closest(".the");
    if (the) moChiTiet(the.dataset.id);
  });
  $("luoiBanh").addEventListener("keydown", (e) => {
    const the = e.target.closest(".the");
    if (the && e.key === "Enter") moChiTiet(the.dataset.id);
  });

  // Thêm hàng bán kèm
  // Bấm "+ Thêm" → thêm ngay; bấm vào chỗ khác của thẻ → xem chi tiết (nhiều ảnh)
  $("luoiBanKem").addEventListener("click", (e) => {
    const nut = e.target.closest("[data-them-kem]");
    if (nut) return themHangBanKem(nut.dataset.themKem);
    const the = e.target.closest("[data-id-kem]");
    if (the) moChiTietKem(the.dataset.idKem);
  });
  $("luoiBanKem").addEventListener("keydown", (e) => {
    const the = e.target.closest("[data-id-kem]");
    if (the && e.key === "Enter" && !e.target.closest("[data-them-kem]")) moChiTietKem(the.dataset.idKem);
  });

  // Giỏ hàng
  $("nutMoGio").addEventListener("click", () => $("hopGio").showModal());
  $("dsGio").addEventListener("click", (e) => {
    const nut = e.target.closest("[data-doi]");
    if (nut) doiSoLuong(nut.dataset.ma, Number(nut.dataset.doi));
  });

  // Hiện ô địa chỉ khi chọn giao tận nơi
  $("hinhThuc").addEventListener("change", (e) => {
    $("oDiaChi").hidden = e.target.value !== "Giao tận nơi";
  });

  $("formDat").addEventListener("submit", xuLyDatBanh);
  // Rời ô số điện thoại → tự gọn lại thành 0xxxxxxxxx nếu đúng (vd "+84 912 345 678" → "0912345678")
  $("formDat").elements.soDienThoai.addEventListener("blur", (e) => {
    const so = chuanHoaSdt(e.target.value);
    if (SDT_HOP_LE.test(so)) e.target.value = so;
  });
  $("nutDonVuaDat").addEventListener("click", () => {
    const don = docDonVuaDat();
    if (don) hienXacNhan(don);
  });
  $("hopGio").addEventListener("click", (e) => {
    if (!e.target.closest("[data-chon-banh]")) return;
    $("hopGio").close();
    chonTab("banh");
    document.querySelector(".tab-chinh").scrollIntoView({ behavior: "smooth" });
  });
  $("formTraCuu").addEventListener("submit", xuLyTraCuu);
  $("hinhThuc").addEventListener("change", capNhatGio); // đổi hình thức nhận → tính lại phí giao, cọc

  // Nút ✕ và bấm ra ngoài để đóng hộp
  document.querySelectorAll("dialog").forEach((hop) => {
    hop.addEventListener("click", (e) => {
      const r = hop.getBoundingClientRect();
      const bamRaNgoai = e.target === hop &&
        (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
      if (bamRaNgoai || e.target.closest("[data-dong]")) hop.close();
    });
  });
}

// Vẽ lại toàn bộ nội dung theo menu + cài đặt hiện tại
// Câu báo tạm ngưng nhận đơn
function cauNgungNhanDon() {
  return trangThaiTiem.thongBao ||
    `${TEN_GOI} đang tạm nghỉ nhận đơn online, hẹn gặp lại bạn sớm nhé! Cần gấp thì nhắn Zalo cho ${TEN_GOI} nha 💕`;
}

// Băng thông báo ngay dưới thanh đầu trang khi tạm ngưng
function veBangTamNgung() {
  let bang = $("bangTamNgung");
  if (!trangThaiTiem.ngungNhanDon) { if (bang) bang.remove(); return; }
  if (!bang) {
    bang = document.createElement("div");
    bang.id = "bangTamNgung";
    bang.className = "bang-tam-ngung";
    bang.setAttribute("role", "status");
    document.querySelector(".dau-trang").after(bang);
  }
  bang.innerHTML = `<div class="khung">🌙 ${anToan(cauNgungNhanDon())}
    ${CAU_HINH.zalo ? `<a href="https://zalo.me/${anToan(CAU_HINH.zalo)}" target="_blank" rel="noopener">💬 Zalo</a>` : ""}</div>`;
}

// Băng "BẢN THỬ NGHIỆM" trên cùng (chỉ ở bản test)
function veBangTest() {
  if (!LA_BAN_TEST || $("bangTest")) return;
  const bang = document.createElement("div");
  bang.id = "bangTest";
  bang.className = "bang-test";
  bang.textContent = "🧪 BẢN THỬ NGHIỆM – đơn đặt ở đây chỉ để kiểm tra web, Ren sẽ không làm bánh.";
  document.querySelector(".dau-trang").before(bang);
}

function veLaiTatCa() {
  veBangTest();
  veBangTamNgung();
  if (dongBoGioVoiMenu()) thongBao("Giỏ hàng đã cập nhật theo menu mới");
  dienThongTinTiem();
  veNutLoai();
  veDanhSachBanh();
  veHangBanKem();
  capNhatGio();
  datNgayToiThieu();
}

async function khoiDong() {
  hieuUngCuon();
  ganSuKien();
  ganTab();
  hienNutDonVuaDat();

  if (!coBackend()) {
    // Công tắc tạm ngưng trong cau-hinh.js (thiếu dòng nhanDon = vẫn nhận đơn)
    trangThaiTiem.ngungNhanDon = CAU_HINH.nhanDon === false;
    trangThaiTiem.thongBao = CAU_HINH.thongBaoNgung || "";
    veLaiTatCa(); // dùng menu dự phòng trong du-lieu/banh.js
    return;
  }

  $("tra-cuu").hidden = false;
  $("menuTraCuu").hidden = false;

  // 1. Có menu nhớ từ lần trước → hiện ngay
  const daNho = docMenuDaNho();
  if (daNho) {
    apDungMenuBackend(daNho);
    veLaiTatCa();
  } else {
    $("luoiBanh").innerHTML = `<p class="trong">Đang tải menu...</p>`;
  }

  // 2. Lấy menu mới nhất từ backend, chỉ vẽ lại khi có thay đổi
  const coMoi = await capNhatMenuTuBackend();
  if (coMoi || !daNho) veLaiTatCa();
}

khoiDong();
