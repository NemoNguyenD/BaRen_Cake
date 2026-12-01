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

// Ảnh bánh: có ảnh thì dùng ảnh, chưa có thì hiện emoji minh họa
function htmlAnh(mon, lop) {
  if (mon.anh) {
    return `<img class="${lop}" src="${anToan(mon.anh)}" alt="${anToan(mon.ten)}" loading="lazy">`;
  }
  return `<div class="${lop} anh-tam" aria-hidden="true">${mon.bieuTuong || "🍰"}</div>`;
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

function dienThongTinTiem() {
  document.title = CAU_HINH.tenTiem;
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
      ? `Đơn được giữ khi tiệm nhận đủ ${CAU_HINH.phanTramCoc}% tiền cọc.`
      : "Không cần đặt cọc.");

  let lienHe = `<a class="nut nut--chinh" href="tel:${anToan(CAU_HINH.soDienThoai.replace(/\s/g, ""))}">📞 ${anToan(CAU_HINH.soDienThoai)}</a>`;
  if (CAU_HINH.zalo) lienHe += `<a class="nut nut--vien" href="https://zalo.me/${anToan(CAU_HINH.zalo)}" target="_blank" rel="noopener">💬 Zalo</a>`;
  if (CAU_HINH.facebook) lienHe += `<a class="nut nut--vien" href="${anToan(CAU_HINH.facebook)}" target="_blank" rel="noopener">Facebook</a>`;
  $("lienHe").innerHTML = lienHe;
}

/* ---------- 3. DANH SÁCH BÁNH ---------- */

let loaiDangChon = "tat-ca";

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
    luoi.innerHTML = ketQua.map(htmlTheBanh).join("");
  }

  $("khongCoKetQua").hidden = ketQua.length > 0;
  ganHieuUngThe(luoi);
}

// HTML của 1 thẻ bánh
function htmlTheBanh(banh) {
  const giaThapNhat = Math.min(...banh.kichCo.map((c) => c.gia));
  const nhieuCo = banh.kichCo.length > 1 ? "Từ " : "";
  return `
    <article class="the" data-id="${banh.id}" tabindex="0" role="button" aria-label="Xem ${anToan(banh.ten)}">
      ${banh.nhan ? `<span class="the__nhan">${anToan(banh.nhan)}</span>` : ""}
      ${htmlAnh(banh, "the__anh")}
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

function moChiTiet(id) {
  const banh = DANH_SACH_BANH.find((b) => b.id === id);
  if (!banh) return;
  const tenLoai = (LOAI_BANH.find((l) => l.id === banh.loai) || {}).ten || "";

  $("noiDungChiTiet").innerHTML = `
    <div class="chi-tiet">
      ${htmlAnh(banh, "chi-tiet__anh")}
      <div>
        <p class="chi-tiet__loai">${anToan(tenLoai)}</p>
        <h2>${anToan(banh.ten)}</h2>
        <p>${anToan(banh.moTa)}</p>

        <h4>Ý nghĩa</h4>
        <p class="y-nghia">${anToan(banh.yNghia)}</p>

        <h4>Thành phần</h4>
        <ul class="thanh-phan">${banh.thanhPhan.map((tp) => `<li>${anToan(tp)}</li>`).join("")}</ul>

        <h4>Chọn cỡ</h4>
        <div class="chon-co">
          ${banh.kichCo.map((co, i) => `
            <label class="chon-co__muc">
              <input type="radio" name="kichCo" value="${i}" ${i === 0 ? "checked" : ""}>
              <span>${anToan(co.ten)}<b>${dinhDangTien(co.gia)}</b></span>
            </label>`).join("")}
        </div>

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
    const viTri = Number(document.querySelector('input[name="kichCo"]:checked').value);
    const co = banh.kichCo[viTri];
    themVaoGio({ ma: banh.id + "|" + viTri, loaiMon: "banh", id: banh.id, viTriCo: viTri, ten: banh.ten, chiTiet: co.ten, gia: co.gia }, soLuong);
    $("hopChiTiet").close();
  });

  $("hopChiTiet").showModal();
}

/* ---------- 5. HÀNG BÁN KÈM ---------- */

function veHangBanKem() {
  $("luoiBanKem").innerHTML = HANG_BAN_KEM
    .map((mon) => `
      <article class="the the--nho">
        ${htmlAnh(mon, "the__anh")}
        <div class="the__than">
          <h3>${anToan(mon.ten)}</h3>
          <p>${anToan(mon.moTa)}</p>
          <div class="the__chan">
            <span class="gia">${dinhDangTien(mon.gia)}</span>
            <button class="nut nut--nho" data-them-kem="${mon.id}">+ Thêm</button>
          </div>
        </div>
      </article>`)
    .join("");
  ganHieuUngThe($("luoiBanKem"));
}

function themHangBanKem(id) {
  const mon = HANG_BAN_KEM.find((m) => m.id === id);
  if (mon) themVaoGio({ ma: "kem|" + mon.id, loaiMon: "kem", id: mon.id, ten: mon.ten, chiTiet: "Bán kèm", gia: mon.gia }, 1);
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
      [ten, chiTiet, gia] = [banh.ten, co.ten, co.gia];
    } else {
      const kem = HANG_BAN_KEM.find((k) => k.id === m.id);
      if (!kem) { coThayDoi = true; return false; }
      [ten, chiTiet, gia] = [kem.ten, "Bán kèm", kem.gia];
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
function tinhTien() {
  const tamTinh = gioHang.reduce((tong, m) => tong + m.gia * m.soLuong, 0);
  const phiGiao = $("hinhThuc").value === "Giao tận nơi" ? CAU_HINH.phiGiaoHang : 0;
  const tienCoc = Math.round(((tamTinh + phiGiao) * CAU_HINH.phanTramCoc) / 100 / 1000) * 1000; // làm tròn nghìn
  return { tamTinh, phiGiao, tienCoc };
}

function capNhatGio() {
  $("soLuongGio").textContent = gioHang.reduce((tong, m) => tong + m.soLuong, 0);

  if (gioHang.length === 0) {
    $("dsGio").innerHTML = `<p class="trong">Giỏ hàng đang trống. Hãy chọn một chiếc bánh nhé!</p>`;
    $("tongTien").innerHTML = "";
    $("formDat").hidden = true;
    return;
  }

  $("dsGio").innerHTML = gioHang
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

  const { tamTinh, phiGiao, tienCoc } = tinhTien();
  $("tongTien").innerHTML = `
    <div><span>Tạm tính</span><b>${dinhDangTien(tamTinh)}</b></div>
    ${phiGiao > 0 ? `<div><span>Phí giao</span><b>${dinhDangTien(phiGiao)}</b></div>` : ""}
    ${CAU_HINH.phanTramCoc > 0 ? `<div class="tong__coc"><span>Cần cọc ${CAU_HINH.phanTramCoc}%</span><b>${dinhDangTien(tienCoc)}</b></div>` : ""}
    ${trangThaiTiem.ngungNhanDon ? `<p class="loi">${anToan(trangThaiTiem.thongBao || "Tiệm đang tạm ngưng nhận đơn online, vui lòng gọi điện.")}</p>` : ""}`;
  $("formDat").hidden = trangThaiTiem.ngungNhanDon;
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
}

// Mã đơn khi chưa có backend (có backend thì mã do backend cấp). Dạng DB261201-4821
function taoMaDonTam() {
  const n = new Date();
  const yyMMdd = String(n.getFullYear()).slice(2) + String(n.getMonth() + 1).padStart(2, "0") + String(n.getDate()).padStart(2, "0");
  return "DB" + yyMMdd + "-" + Math.floor(1000 + Math.random() * 9000);
}

function kiemTraForm(du) {
  if (!du.hoTen.trim()) return "Vui lòng nhập họ tên.";
  if (!/^(0|\+84)\d{9,10}$/.test(du.soDienThoai.replace(/[\s.]/g, ""))) return "Số điện thoại chưa đúng.";
  if (!du.ngayNhan) return "Vui lòng chọn ngày nhận.";
  if (du.ngayNhan < $("formDat").elements.ngayNhan.min) return `Vui lòng đặt trước ít nhất ${CAU_HINH.soNgayDatTruoc} ngày.`;
  if (!du.gioNhan) return "Vui lòng chọn giờ nhận.";
  if (du.hinhThuc === "Giao tận nơi" && !du.diaChiGiao.trim()) return "Vui lòng nhập địa chỉ giao.";
  return "";
}

function noiDungDonDangChu(don) {
  return [
    `Đơn ${don.maDon} – ${CAU_HINH.tenTiem}`,
    `Khách: ${don.hoTen} – ${don.soDienThoai}`,
    `Nhận: ${don.ngayNhan} ${don.gioNhan} – ${don.hinhThuc}${don.diaChiGiao ? " – " + don.diaChiGiao : ""}`,
    `Món: ${don.monHang}`,
    don.chuTrenBanh ? `Chữ trên bánh: ${don.chuTrenBanh}` : "",
    don.ghiChu ? `Ghi chú: ${don.ghiChu}` : "",
    `Tạm tính: ${dinhDangTien(don.tamTinh + (don.phiGiao || 0))} – Cọc: ${dinhDangTien(don.tienCoc)}`,
  ].filter(Boolean).join("\n");
}

async function xuLyDatBanh(e) {
  e.preventDefault();
  const form = $("formDat");
  const du = Object.fromEntries(new FormData(form));

  if (du.website) return; // ô bẫy bị điền → bot, bỏ qua

  const loi = kiemTraForm(du);
  $("loiForm").textContent = loi;
  if (loi) return;

  const khach = {
    hoTen: du.hoTen.trim(),
    soDienThoai: du.soDienThoai.trim(),
    ngayNhan: du.ngayNhan,
    gioNhan: du.gioNhan,
    hinhThuc: du.hinhThuc,
    diaChiGiao: du.hinhThuc === "Giao tận nơi" ? du.diaChiGiao.trim() : "",
    chuTrenBanh: du.chuTrenBanh.trim(),
    ghiChu: du.ghiChu.trim(),
  };

  const nut = $("nutDat");
  nut.disabled = true;
  nut.textContent = "Đang gửi...";

  let don = null;
  if (coBackend()) {
    const kq = await guiDonDatBanh({
      ...khach,
      website: du.website,
      gioHang: gioHang.map((m) => ({ loai: m.loaiMon, id: m.id, viTriCo: m.viTriCo, soLuong: m.soLuong })),
    });
    if (kq.ok) {
      don = { ...khach, ...kq, daLuu: true };
    } else if (!kq.loiMang) {
      // Lỗi do dữ liệu (hết món, sai ngày...): báo khách sửa, giữ nguyên giỏ.
      // Nếu menu vừa đổi → tải menu mới và cập nhật giỏ ngay.
      let thongDiep = kq.loi;
      if (await capNhatMenuTuBackend()) {
        veLaiTatCa();
        thongDiep += " Giỏ hàng đã được cập nhật theo menu mới, vui lòng kiểm tra lại rồi đặt.";
      }
      $("loiForm").textContent = thongDiep;
      nut.disabled = false;
      nut.textContent = "Đặt bánh";
      return;
    }
  }
  if (!don) {
    // Chưa có backend (hoặc mất mạng): tạo đơn trên trình duyệt
    const { tamTinh, phiGiao, tienCoc } = tinhTien();
    don = {
      ...khach,
      maDon: taoMaDonTam(),
      monHang: gioHang.map((m) => `${m.ten} (${m.chiTiet}) x${m.soLuong}`).join("; "),
      tamTinh, phiGiao, tienCoc,
      phanTramCoc: CAU_HINH.phanTramCoc,
      daLuu: false,
    };
    // Có mã Web3Forms → gửi đơn về email tiệm; không được thì khách gửi qua Zalo
    if (coNhanDonQuaEmail()) {
      const kq = await guiDonQuaEmail(don);
      don.daLuu = kq.ok;
      if (!kq.ok) console.warn("Gửi email thất bại:", kq.loi);
    }
  }

  nut.disabled = false;
  nut.textContent = "Đặt bánh";
  $("hopGio").close();
  hienXacNhan(don);

  gioHang = [];
  luuGio();
  form.reset();
  datNgayToiThieu();
  $("oDiaChi").hidden = true;
  capNhatGio();
}

function hienXacNhan(don) {
  const daLuu = don.daLuu;
  const nh = CAU_HINH.nganHang;
  const coQR = don.tienCoc > 0 && nh.soTaiKhoan;
  const linkQR =
    `https://img.vietqr.io/image/${encodeURIComponent(nh.maNganHang)}-${encodeURIComponent(nh.soTaiKhoan)}-compact2.png` +
    `?amount=${don.tienCoc}&addInfo=${encodeURIComponent(don.maDon)}&accountName=${encodeURIComponent(nh.chuTaiKhoan)}`;

  $("noiDungXacNhan").innerHTML = `
    <div class="xac-nhan">
      <div class="xac-nhan__icon">${daLuu ? "🎉" : "📝"}</div>
      <h2>${daLuu ? "Đặt bánh thành công!" : "Còn một bước nữa!"}</h2>
      <p>Mã đơn của bạn: <b class="ma-don">${anToan(don.maDon)}</b></p>
      ${daLuu
        ? `<p>Tiệm sẽ gọi lại số <b>${anToan(don.soDienThoai)}</b> để xác nhận.${coBackend() ? " Bạn có thể xem trạng thái ở mục “Tra cứu đơn”." : ""}</p>`
        : `<p>Vui lòng gửi nội dung đơn qua Zalo cho tiệm để hoàn tất.</p>`}

      <p class="nho">Tổng tạm tính: ${dinhDangTien(don.tamTinh + (don.phiGiao || 0))}</p>
      ${don.tienCoc > 0 ? `
        <div class="coc">
          <p>Tiền cọc ${don.phanTramCoc}%: <b>${dinhDangTien(don.tienCoc)}</b></p>
          ${coQR ? `
            <img src="${linkQR}" alt="Mã QR chuyển khoản cọc" class="coc__qr">
            <p class="nho">${anToan(nh.maNganHang)} · ${anToan(nh.soTaiKhoan)} · ${anToan(nh.chuTaiKhoan)}<br>
            Nội dung chuyển khoản: <b>${anToan(don.maDon)}</b></p>`
            : `<p class="nho">Tiệm sẽ gửi thông tin chuyển khoản khi gọi xác nhận.</p>`}
        </div>` : ""}

      <div class="xac-nhan__nut">
        <button class="nut nut--vien" id="nutSaoChep">📋 Sao chép đơn</button>
        ${CAU_HINH.zalo ? `<a class="nut nut--chinh" href="https://zalo.me/${anToan(CAU_HINH.zalo)}" target="_blank" rel="noopener">💬 Gửi qua Zalo</a>` : ""}
      </div>
    </div>`;

  $("nutSaoChep").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(noiDungDonDangChu(don));
      thongBao("Đã sao chép nội dung đơn");
    } catch {
      thongBao("Không sao chép được, vui lòng chụp màn hình");
    }
  });

  $("hopXacNhan").showModal();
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
const quanSatCamUng = "IntersectionObserver" in window && matchMedia("(hover: none)").matches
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
}

function ganSuKien() {
  // Chọn loại bánh
  $("theLoai").addEventListener("click", (e) => {
    const nut = e.target.closest("[data-loai]");
    if (!nut) return;
    loaiDangChon = nut.dataset.loai;
    veNutLoai();
    veDanhSachBanh();
  });

  // Tìm kiếm
  $("oTimKiem").addEventListener("input", veDanhSachBanh);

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
  $("luoiBanKem").addEventListener("click", (e) => {
    const nut = e.target.closest("[data-them-kem]");
    if (nut) themHangBanKem(nut.dataset.themKem);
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
function veLaiTatCa() {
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

  if (!coBackend()) {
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
