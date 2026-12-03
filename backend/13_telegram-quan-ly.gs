/* =============================================================
   QUẢN LÝ TIỆM QUA TELEGRAM – XEM & NHẬP LIỆU THEO TỪNG VÙNG
   -------------------------------------------------------------
   Nhóm Telegram bật "Chủ đề" (Topics) → mỗi vùng 1 chủ đề, menu nút bấm ghim sẵn:
     🧾 Đơn hàng            – đơn hôm nay / ngày mai / chưa cọc / tìm theo mã hoặc SĐT; tin đơn mới + nhắc cọc vào đây
     🎂 Menu bánh & phụ kiện – xem, ẩn/hiện, sửa giá, sửa mô tả/nhãn, thêm cỡ, thêm bánh / phụ kiện mới
     📊 Báo cáo & chi phí    – lãi lỗ tháng này / trước, ghi chi phí, giá nguyên liệu, lãi từng món
     ⚙️ Cài đặt tiệm        – % cọc, số ngày đặt trước, phí giao, tạm ngưng / mở nhận đơn, câu thông báo, câu chào đầu web, /tudong

   Lệnh:
     /menu              – hiện menu của vùng (gõ trong chủ đề) hoặc menu tổng
     /taovung           – bot tự tạo 4 chủ đề + ghim menu (bot phải là quản trị viên, có quyền "Quản lý chủ đề")
     /ganvung <vùng>    – gán chủ đề đang đứng cho 1 vùng: don | menu | baocao | caidat
   Nhập liệu: bot hỏi → bạn TRẢ LỜI (reply) đúng tin bot hỏi. Gõ "huy" để bỏ.
   Chỉ người được duyệt (👤 Duyệt người được bấm nút) mới xem / sửa được.
   ============================================================= */

const VUNG = {
  don: "🧾 Đơn hàng",
  menu: "🎂 Menu bánh & phụ kiện",
  baocao: "📊 Báo cáo & chi phí",
  caidat: "⚙️ Cài đặt tiệm",
};
const KHOA_VUNG = "TG_VUNG"; // { don: threadId, ... }
const SO_MON_MOI_TRANG = 8;

/* ---------- Vùng (chủ đề) ---------- */
function dsVung() { return docDs(KHOA_VUNG); }
function threadCuaVung(vung) { const id = dsVung()[vung]; return id ? Number(id) : undefined; }
function vungCuaThread(threadId) {
  const ds = dsVung();
  return Object.keys(ds).find((v) => String(ds[v]) === String(threadId));
}

/* ---------- Tiện ích ---------- */
const tienVN = (so) => Number(so || 0).toLocaleString("vi-VN") + "đ";
const h = (chu) => maHoaHtml(chu);

// "350k", "350.000", "1,2tr", "350000" → số
function docSoTien(chu) {
  const s = String(chu || "").toLowerCase().replace(/\s/g, "");
  const m = s.match(/^([\d.,]+)(k|nghin|nghìn|tr|trieu|triệu)?$/);
  if (!m) return NaN;
  const donVi = m[2] || "";
  let so = donVi ? Number(m[1].replace(",", ".")) : Number(m[1].replace(/[.,]/g, ""));
  if (["k", "nghin", "nghìn"].includes(donVi)) so *= 1000;
  if (donVi.startsWith("tr")) so *= 1e6;
  return Math.round(so);
}

function taoMa(chu) {
  return String(chu).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "mon";
}

// Cột (số) của 1 trường theo tiêu đề thật trong sheet
function cotTruong(tenSheet, truong) {
  const sheet = laySheet(tenSheet);
  const tieuDe = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map((x) => String(x).trim());
  const td = (COT_BANG[tenSheet].find(([t]) => t === truong) || [])[1];
  const viTri = tieuDe.indexOf(td);
  if (viTri < 0) throw new Error(`Sheet ${tenSheet} thiếu cột "${td}" – mở Sheet để tự thêm cột`);
  return viTri + 1;
}
function ghiTruong(tenSheet, dong, truong, giaTri) {
  laySheet(tenSheet).getRange(dong, cotTruong(tenSheet, truong)).setValue(chongCongThuc(giaTri));
}
// Thêm 1 dòng theo đúng thứ tự cột thật của sheet
function themDong(tenSheet, doiTuong) {
  const sheet = laySheet(tenSheet);
  const tieuDe = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map((x) => String(x).trim());
  const tdSangTruong = {};
  COT_BANG[tenSheet].forEach(([t, td]) => (tdSangTruong[td] = t));
  sheet.appendRow(tieuDe.map((td) => (doiTuong[tdSangTruong[td]] === undefined ? "" : chongCongThuc(doiTuong[tdSangTruong[td]]))));
  return sheet.getLastRow();
}
// Danh sách dòng kèm số dòng trong sheet
function docBangCoDong(tenSheet) {
  return docBang(tenSheet).map((d, i) => ({ ...d, _dong: i + 2 })).filter((d) => d.id || d.ma || d.maDon);
}

// Nút: m|<mã sheet>|<việc>|<tham số...>
function nutM(chu, ...phan) { return { text: chu, callback_data: ["m", maSheetNgan(), ...phan].join("|").slice(0, 64) }; }
const nutVe = (vung) => nutM("⬅️ Quay lại", "v", vung);
const nutNha = () => nutM("🏠 Menu", "v", "");

/* ---------- Menu từng vùng ---------- */
function manHinhVung(vung) {
  if (vung === "don") {
    return {
      chu: `<b>${VUNG.don}</b>\nXem đơn theo ngày, đơn chưa cọc, tìm đơn.\nĐổi trạng thái: bấm nút dưới tin đơn hoặc /don &lt;mã&gt;.`,
      phim: [[nutM("📅 Hôm nay", "dh", "0"), nutM("📆 Ngày mai", "dh", "1")],
        [nutM("⏳ Chưa cọc", "dc"), nutM("🔎 Tìm đơn (mã / SĐT)", "dt")], [nutNha()]],
    };
  }
  if (vung === "menu") {
    const soBanh = docBangCoDong(SHEET.BANH).length, soKem = docBangCoDong(SHEET.BAN_KEM).length;
    return {
      chu: `<b>${VUNG.menu}</b>\n${soBanh} bánh · ${soKem} phụ kiện.\nSửa ở đây = web cập nhật ngay.\n<i>Ảnh, phân loại, thành phần: sửa trong Sheet.</i>`,
      phim: [[nutM("🎂 Danh sách bánh", "bl", "0"), nutM("🌸 Danh sách phụ kiện", "kl", "0")],
        [nutM("➕ Thêm bánh", "tb"), nutM("➕ Thêm phụ kiện", "tk")], [nutNha()]],
    };
  }
  if (vung === "baocao") {
    return {
      chu: `<b>${VUNG.baocao}</b>\nLãi lỗ tính trên đơn "Đã giao".`,
      phim: [[nutM("📈 Tháng này", "bc", "0"), nutM("📉 Tháng trước", "bc", "1")],
        [nutM("💸 Ghi chi phí", "cp"), nutM("📋 Chi phí tháng này", "cpl")],
        [nutM("🥚 Giá nguyên liệu", "nl", "0"), nutM("➕ Thêm nguyên liệu", "tnl")],
        [nutM("💹 Lãi từng món", "lai", "0")], [nutNha()]],
    };
  }
  if (vung === "caidat") {
    const cd = docCaiDat();
    return {
      chu: `<b>${VUNG.caidat}</b>\n` +
        `💳 Cọc: <b>${cd.phanTramCoc}%</b> tiền bánh\n📅 Đặt trước ít nhất: <b>${cd.soNgayDatTruoc} ngày</b>\n` +
        `🚚 Phí giao: <b>${cd.phiGiaoHang ? tienVN(cd.phiGiaoHang) : "báo khi gọi"}</b>\n` +
        `🛎 Nhận đơn online: <b>${cd.nhanDon ? "🟢 ĐANG NHẬN" : "⏸ TẠM NGƯNG"}</b>` +
        (cd.thongBao ? `\n📝 Thông báo: ${h(cd.thongBao)}` : "") +
        `\n✨ Câu chào web: ${cd.khauHieu ? h(cd.khauHieu) : "<i>(câu mặc định của web)</i>"}`,
      phim: [[nutM("💳 % cọc", "ci", "phanTramCoc"), nutM("📅 Số ngày đặt trước", "ci", "soNgayDatTruoc")],
        [nutM("🚚 Phí giao", "ci", "phiGiaoHang"), nutM("📝 Câu thông báo", "ci", "thongBao")],
        [nutM(cd.nhanDon ? "⏸ Tạm ngưng nhận đơn" : "▶️ Mở lại nhận đơn", "ct")],
        [nutM("✨ Câu chào đầu web", "cc")],
        [nutM("🤖 Nhắc cọc & tự hủy", "td")], [nutNha()]],
    };
  }
  return {
    chu: "<b>🎂 Quản lý BaRen</b>\nChọn vùng:",
    phim: Object.keys(VUNG).map((v) => [nutM(VUNG[v], "v", v)]),
  };
}

// Thêm dòng Gia von cho món/cỡ mới; lỗi ở đây không được làm hỏng việc nhập liệu
function dongBoGiaVonAnToan() {
  try { dongBoGiaVon(); } catch (err) { console.error("Đồng bộ giá vốn lỗi", err); }
}

/* ---------- Gửi / sửa tin ---------- */
function guiVao(chatId, thread, chu, phim) {
  return goiTelegram("sendMessage", Object.assign(
    { chat_id: chatId, text: chu, parse_mode: "HTML", disable_web_page_preview: true },
    thread ? { message_thread_id: thread } : {},
    phim ? { reply_markup: { inline_keyboard: phim } } : {}));
}
function suaTin(cq, chu, phim) {
  goiTelegram("editMessageText", {
    chat_id: cq.message.chat.id, message_id: cq.message.message_id, text: chu, parse_mode: "HTML",
    disable_web_page_preview: true, reply_markup: { inline_keyboard: phim || [] },
  });
}

/* ---------- Hỏi nhập liệu (bạn trả lời tin của bot) ---------- */
function khoaNhap(chatId, nguoiId) { return `nhap_${chatId}_${nguoiId}`; }
function hoiNhap(chatId, thread, nguoi, cauHoi, trangThai, goiY) {
  CacheService.getScriptCache().put(khoaNhap(chatId, nguoi.id), JSON.stringify(trangThai), 900);
  goiTelegram("sendMessage", Object.assign({
    chat_id: chatId, parse_mode: "HTML",
    text: `<a href="tg://user?id=${nguoi.id}">${h(tenNguoi(nguoi))}</a> ✍️ ${cauHoi}\n<i>↩️ Trả lời (reply) tin này. Gõ "huy" để bỏ.</i>`,
    reply_markup: { force_reply: true, selective: true, input_field_placeholder: goiY || "" },
  }, thread ? { message_thread_id: thread } : {}));
}

/* ---------- Lệnh /menu /taovung /ganvung ---------- */
function xuLyLenhQuanLy(tin, lenh, thamSo) {
  const thread = tin.is_topic_message ? tin.message_thread_id : undefined;
  if (lenh === "/menu") {
    const m = manHinhVung(vungCuaThread(thread) || "");
    return guiVao(tin.chat.id, thread, m.chu, m.phim);
  }
  if (lenh === "/ganvung") {
    const vung = String(thamSo[0] || "").toLowerCase();
    if (!VUNG[vung] || !thread) {
      return guiVao(tin.chat.id, thread, "Gõ lệnh này TRONG chủ đề muốn gán, kèm tên vùng:\n/ganvung don · /ganvung menu · /ganvung baocao · /ganvung caidat");
    }
    const ds = dsVung(); ds[vung] = thread; ghiDs(KHOA_VUNG, ds);
    PropertiesService.getScriptProperties().setProperty(KHOA_TELEGRAM.chatId, String(tin.chat.id));
    const m = manHinhVung(vung);
    return guiVao(tin.chat.id, thread, `✅ Chủ đề này là vùng ${VUNG[vung]}\n\n` + m.chu, m.phim);
  }
  if (lenh === "/taovung") {
    if (!tin.chat.is_forum) {
      return guiVao(tin.chat.id, thread,
        "Nhóm chưa bật Chủ đề (Topics).\nBấm tên nhóm → ✏️ Sửa → bật <b>Chủ đề</b> → Lưu. Rồi gõ lại /taovung.");
    }
    const ds = dsVung();
    const loi = [];
    Object.keys(VUNG).forEach((vung) => {
      if (ds[vung]) return;
      const kq = goiTelegram("createForumTopic", { chat_id: tin.chat.id, name: VUNG[vung] });
      if (!kq.ok) { loi.push(kq.description); return; }
      ds[vung] = kq.result.message_thread_id;
      const m = manHinhVung(vung);
      const tinMenu = guiVao(tin.chat.id, ds[vung], m.chu, m.phim);
      if (tinMenu.ok) goiTelegram("pinChatMessage", { chat_id: tin.chat.id, message_id: tinMenu.result.message_id, disable_notification: true });
    });
    ghiDs(KHOA_VUNG, ds);
    PropertiesService.getScriptProperties().setProperty(KHOA_TELEGRAM.chatId, String(tin.chat.id));
    return guiVao(tin.chat.id, thread, loi.length
      ? `⚠️ Chưa tạo được chủ đề: ${h(loi[0])}\nCho bot làm <b>Quản trị viên</b> có quyền <b>Quản lý chủ đề</b> + <b>Ghim tin</b>, rồi gõ lại /taovung.\n(Hoặc tự tạo chủ đề rồi gõ /ganvung trong từng chủ đề.)`
      : "✅ Đã có đủ 4 chủ đề, menu được ghim trong từng chủ đề. Đơn mới + nhắc cọc sẽ vào 🧾 Đơn hàng.");
  }
}

/* ---------- Bấm nút m|... ---------- */
function xuLyMenuBam(cq, phan) {
  const traLoi = (chu, canhBao) => goiTelegram("answerCallbackQuery", { callback_query_id: cq.id, text: chu || "", show_alert: Boolean(canhBao) });
  const [viec, a, b] = phan;
  const chatId = cq.message.chat.id;
  const thread = cq.message.is_topic_message ? cq.message.message_thread_id : undefined;
  const nguoi = cq.from;

  // Điều hướng
  if (viec === "v") { const m = manHinhVung(a); suaTin(cq, m.chu, m.phim); return traLoi(); }

  // ----- Đơn hàng -----
  if (viec === "dh") {
    const ngay = Utilities.formatDate(new Date(Date.now() + Number(a) * 864e5), "Asia/Ho_Chi_Minh", "yyyy-MM-dd");
    const ds = docBang(SHEET.DON_HANG).filter((d) => d.maDon).map(chuanHoaDon)
      .filter((d) => d.ngayNhan === ngay && d.trangThai !== "Đã hủy").sort((x, y) => String(x.gioNhan).localeCompare(String(y.gioNhan)));
    suaTin(cq, `<b>${a === "0" ? "📅 Hôm nay" : "📆 Ngày mai"} (${ngay}) – ${ds.length} đơn</b>\n` +
      (ds.length ? ds.slice(0, 30).map(dongDonNgan).join("\n") + "\n\nXem + đổi trạng thái: /don &lt;mã&gt;" : "Không có đơn."), [[nutVe("don")]]);
    return traLoi();
  }
  if (viec === "dc") {
    const ds = docBang(SHEET.DON_HANG).filter((d) => d.maDon).map(chuanHoaDon)
      .filter((d) => !d.daNhanCoc && ["Mới", "Đã xác nhận"].includes(d.trangThai) && d.tienCoc > 0);
    suaTin(cq, `<b>⏳ ${ds.length} đơn chưa cọc</b>\n` + (ds.length ? ds.slice(0, 30).map((d) => `${dongDonNgan(d)} · cọc ${tienVN(d.tienCoc)}`).join("\n") : "Không có."), [[nutVe("don")]]);
    return traLoi();
  }
  if (viec === "dt") { hoiNhap(chatId, thread, nguoi, "Nhập <b>mã đơn</b> hoặc <b>số điện thoại</b> (đủ số hoặc vài số cuối):", { viec: "timDon" }, "DB261205-003 hoặc 0901234567"); return traLoi(); }

  // ----- Bánh -----
  if (viec === "bl") { suaTin(cq, ...dsNutMon(SHEET.BANH, Number(a) || 0)); return traLoi(); }
  if (viec === "bd") { suaTin(cq, ...theBanh(Number(a))); return traLoi(); }
  if (viec === "bh") {
    const d = docDong(SHEET.BANH, Number(a));
    ghiTruong(SHEET.BANH, Number(a), "hien", laCo(d.hien) ? "Không" : "Có");
    xoaCacheMenu();
    suaTin(cq, ...theBanh(Number(a)));
    return traLoi(laCo(d.hien) ? "Đã ẩn khỏi web" : "Đã hiện lên web");
  }
  if (viec === "bg") {
    const d = docDong(SHEET.BANH, Number(a));
    const hang = dsSoCo().filter((i) => d["co" + i]).map((i) => [nutM(`${d["co" + i]} – ${tienVN(d["gia" + i])}`, "bgc", a, String(i))]);
    if (hang.length < SO_CO_TOI_DA) hang.push([nutM("➕ Thêm cỡ mới", "bgc", a, "moi")]);
    hang.push([nutM("⬅️ Quay lại", "bd", a)]);
    suaTin(cq, `<b>💰 Sửa giá: ${h(d.ten)}</b>\nChọn cỡ:`, hang);
    return traLoi();
  }
  if (viec === "bgc") {
    const d = docDong(SHEET.BANH, Number(a));
    if (b === "moi") hoiNhap(chatId, thread, nguoi, `Thêm cỡ cho <b>${h(d.ten)}</b>, dạng <code>Tên cỡ = Giá</code>`, { viec: "themCoBanh", dong: Number(a) }, "24 cm = 650000");
    else hoiNhap(chatId, thread, nguoi, `Giá mới cho <b>${h(d.ten)}</b> – ${h(d["co" + b])} (đang ${tienVN(d["gia" + b])}):`, { viec: "giaBanh", dong: Number(a), co: Number(b) }, "380000 hoặc 380k");
    return traLoi();
  }
  if (viec === "bm") { const d = docDong(SHEET.BANH, Number(a)); hoiNhap(chatId, thread, nguoi, `Mô tả ngắn mới cho <b>${h(d.ten)}</b>:`, { viec: "truongBanh", dong: Number(a), truong: "moTa" }); return traLoi(); }
  if (viec === "bn") { const d = docDong(SHEET.BANH, Number(a)); hoiNhap(chatId, thread, nguoi, `Nhãn cho <b>${h(d.ten)}</b> (vd Bán chạy, Mới). Gõ <code>-</code> để bỏ nhãn:`, { viec: "truongBanh", dong: Number(a), truong: "nhan" }); return traLoi(); }
  if (viec === "tb") { hoiNhap(chatId, thread, nguoi, "➕ <b>Thêm bánh</b> (1/4) – Tên bánh:", { viec: "tb_ten" }, "Bánh kem Xoài cát"); return traLoi(); }
  if (viec === "tbl") {
    const tt = docTrangThaiNhap(chatId, nguoi);
    if (!tt || tt.viec !== "tb_loai") return traLoi("Phiên thêm bánh đã hết, bấm ➕ Thêm bánh lại.", true);
    const loai = docBang(SHEET.LOAI_BANH).filter((l) => l.id)[Number(a)];
    hoiNhap(chatId, thread, nguoi, `➕ <b>${h(tt.ten)}</b> (3/4) – Cỡ và giá, cách nhau dấu <code>;</code> (tối đa 5 cỡ):`,
      { viec: "tb_co", ten: tt.ten, loai: loai.id, bieuTuong: loai.bieuTuong }, "16 cm = 350000; 20 cm = 480000");
    suaTin(cq, `Loại: <b>${h(loai.ten)}</b> ✓`, []);
    return traLoi();
  }

  // ----- Phụ kiện -----
  if (viec === "kl") { suaTin(cq, ...dsNutMon(SHEET.BAN_KEM, Number(a) || 0)); return traLoi(); }
  if (viec === "kd") { suaTin(cq, ...thePhuKien(Number(a))); return traLoi(); }
  if (viec === "kh") {
    const d = docDong(SHEET.BAN_KEM, Number(a));
    ghiTruong(SHEET.BAN_KEM, Number(a), "hien", laCo(d.hien) ? "Không" : "Có");
    xoaCacheMenu();
    suaTin(cq, ...thePhuKien(Number(a)));
    return traLoi(laCo(d.hien) ? "Đã ẩn khỏi web" : "Đã hiện lên web");
  }
  if (viec === "kg") {
    const d = docDong(SHEET.BAN_KEM, Number(a));
    const hang = dsSoCo().filter((i) => i === 1 || d["co" + i]).map((i) => {
      const gia = i === 1 ? d.gia : d["gia" + i];
      return [nutM(`${d["co" + i] || "Giá"} – ${tienVN(gia)}`, "kgc", a, String(i))];
    });
    hang.push([nutM("⬅️ Quay lại", "kd", a)]);
    suaTin(cq, `<b>💰 Sửa giá: ${h(d.ten)}</b>`, hang);
    return traLoi();
  }
  if (viec === "kgc") { const d = docDong(SHEET.BAN_KEM, Number(a)); hoiNhap(chatId, thread, nguoi, `Giá mới cho <b>${h(d.ten)}</b>${d["co" + b] ? " – " + h(d["co" + b]) : ""}:`, { viec: "giaKem", dong: Number(a), co: Number(b) }, "150000 hoặc 150k"); return traLoi(); }
  if (viec === "tk") { hoiNhap(chatId, thread, nguoi, "➕ <b>Thêm phụ kiện</b> (1/3) – Tên:", { viec: "tk_ten" }, "Bó hoa hồng 10 bông"); return traLoi(); }

  // ----- Cài đặt -----
  if (viec === "ci") {
    const ten = { phanTramCoc: "% cọc trên tiền bánh (0 = không cọc)", soNgayDatTruoc: "số ngày phải đặt trước", phiGiaoHang: "phí giao (0 = báo khi gọi)", thongBao: "câu thông báo cho khách khi tạm ngưng (gõ - để xóa)" }[a];
    hoiNhap(chatId, thread, nguoi, `Nhập ${ten}:`, { viec: "caiDat", ma: a });
    return traLoi();
  }
  if (viec === "ct") {
    const dangNhan = docCaiDat().nhanDon;
    ghiCaiDat("nhanDon", dangNhan ? "Không" : "Có");
    xoaCacheMenu();
    const m = manHinhVung("caidat");
    suaTin(cq, m.chu + `\n\n👤 ${h(tenNguoi(nguoi))} ${dangNhan ? "TẠM NGƯNG" : "MỞ LẠI"} nhận đơn`, m.phim);
    return traLoi(dangNhan ? "Đã tạm ngưng nhận đơn" : "Đã mở lại nhận đơn");
  }
  if (viec === "td") { guiVao(chatId, thread, noiDungTuDong(), banPhimTuDong().inline_keyboard); return traLoi(); }
  // ----- Câu chào đầu web (14_khau-hieu.gs) -----
  if (viec === "cc") { const m = manHinhKhauHieu(); suaTin(cq, m.chu, m.phim); return traLoi(); }
  if (viec === "ccm") {
    const mau = CAU_CHAO_MAU[Number(a)];
    if (!mau) return traLoi("Không tìm thấy câu mẫu");
    ghiCaiDat("khauHieu", mau.cau); xoaCacheMenu();
    const m = manHinhKhauHieu();
    suaTin(cq, m.chu + `\n\n👤 ${h(tenNguoi(nguoi))} chọn: ${h(mau.ten)}`, m.phim);
    return traLoi("Đã đổi câu chào");
  }
  if (viec === "ccn") { hoiNhap(chatId, thread, nguoi, "✍️ Nhập câu chào đầu web (tối đa 120 ký tự, gõ - để về câu mặc định):", { viec: "caiDat", ma: "khauHieu" }, "Bánh làm tay mỗi ngày – ngọt vừa, thơm lâu"); return traLoi(); }
  if (viec === "ccd") {
    ghiCaiDat("khauHieu", ""); xoaCacheMenu();
    const m = manHinhKhauHieu(); suaTin(cq, m.chu, m.phim); return traLoi("Đã về câu mặc định");
  }
  if (viec === "cct") {
    const bat = !docCaiDat().khauHieuTuDong;
    ghiCaiDat("khauHieuTuDong", bat ? "Có" : "Không"); xoaCacheMenu();
    const m = manHinhKhauHieu(); suaTin(cq, m.chu, m.phim);
    return traLoi(bat ? "Đã bật tự đổi theo lễ" : "Đã tắt tự đổi theo lễ");
  }

  // ----- Báo cáo & chi phí -----
  if (viec === "bc") { suaTin(cq, baoCaoThang(Number(a)), [[nutM("📈 Tháng này", "bc", "0"), nutM("📉 Tháng trước", "bc", "1")], [nutVe("baocao")]]); return traLoi(); }
  if (viec === "cp") { hoiNhap(chatId, thread, nguoi, "💸 Ghi chi phí tháng này, dạng <code>Khoản; Số tiền</code>:", { viec: "chiPhi" }, "Tiền điện; 850000"); return traLoi(); }
  if (viec === "cpl") {
    const thang = Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "yyyy-MM");
    const ds = docBang(SHEET.CHI_PHI_CO_DINH).filter((c) => String(c.thang) === thang);
    const tong = ds.reduce((t, c) => t + (Number(c.soTien) || 0), 0);
    suaTin(cq, `<b>📋 Chi phí ${thang}: ${tienVN(tong)}</b>\n` + (ds.length ? ds.map((c) => `• ${h(c.khoan)}: ${tienVN(c.soTien)}`).join("\n") : "Chưa có."),
      [[nutM("💸 Ghi chi phí", "cp")], [nutVe("baocao")]]);
    return traLoi();
  }
  if (viec === "nl") { suaTin(cq, ...dsNguyenLieu(Number(a) || 0)); return traLoi(); }
  if (viec === "nld") {
    const d = docDong(SHEET.NGUYEN_LIEU, Number(a));
    hoiNhap(chatId, thread, nguoi, `Giá mua mới cho <b>${h(d.ten)}</b> (${h(d.donViMua)}, đang ${tienVN(d.giaMua)}):`, { viec: "giaNL", dong: Number(a) }, "95000");
    return traLoi();
  }
  if (viec === "tnl") {
    hoiNhap(chatId, thread, nguoi, "➕ Nguyên liệu mới, dạng:\n<code>Mã; Tên; Đơn vị mua; Giá mua; Quy đổi; Đơn vị dùng</code>\nvd <code>BO; Bơ lạt; Khối 500 g; 85000; 500; g</code>", { viec: "themNL" }, "BO; Bơ lạt; Khối 500 g; 85000; 500; g");
    return traLoi();
  }
  if (viec === "lai") { suaTin(cq, ...laiTungMon(Number(a) || 0)); return traLoi(); }

  return traLoi();
}

/* ---------- Màn hình chi tiết ---------- */
function dongDonNgan(d) {
  return `• <b>${h(d.gioNhan)}</b> ${h(d.maDon)} – ${h(d.hoTen)} – ${h(d.trangThai)}${d.daNhanCoc ? "" : " · ⏳ chưa cọc"}`;
}

// Danh sách nút món (bánh hoặc phụ kiện), có trang
function dsNutMon(tenSheet, trang) {
  const laBanh = tenSheet === SHEET.BANH;
  const ds = docBangCoDong(tenSheet).filter((d) => d.id);
  const soTrang = Math.max(1, Math.ceil(ds.length / SO_MON_MOI_TRANG));
  trang = Math.min(Math.max(0, trang), soTrang - 1);
  const phim = ds.slice(trang * SO_MON_MOI_TRANG, (trang + 1) * SO_MON_MOI_TRANG)
    .map((d) => [nutM(`${laCo(d.hien) ? "" : "🙈 "}${d.ten}`.slice(0, 60), laBanh ? "bd" : "kd", String(d._dong))]);
  const chuyen = [];
  if (trang > 0) chuyen.push(nutM("◀️ Trước", laBanh ? "bl" : "kl", String(trang - 1)));
  if (trang < soTrang - 1) chuyen.push(nutM("Sau ▶️", laBanh ? "bl" : "kl", String(trang + 1)));
  if (chuyen.length) phim.push(chuyen);
  phim.push([nutVe("menu")]);
  return [`<b>${laBanh ? "🎂 Bánh" : "🌸 Phụ kiện"}</b> (${ds.length} món, trang ${trang + 1}/${soTrang})\n🙈 = đang ẩn khỏi web. Chọn món:`, phim];
}

function theBanh(dong) {
  const d = docDong(SHEET.BANH, dong);
  const co = dsSoCo().filter((i) => d["co" + i]).map((i) =>
    `• ${h(d["co" + i])}: <b>${tienVN(d["gia" + i])}</b>${d["pl" + i] ? `\n   ↳ phân loại: ${h(d["pl" + i])}` : ""}`).join("\n");
  const chu = `<b>${h(d.bieuTuong || "🎂")} ${h(d.ten)}</b>  <code>${h(d.id)}</code>\n` +
    `${laCo(d.hien) ? "👁 Đang hiện trên web" : "🙈 Đang ẩn khỏi web"}${d.nhan ? ` · 🏷 ${h(d.nhan)}` : ""}\n` +
    `${h(d.moTa || "")}\n\n${co || "Chưa có cỡ/giá"}`;
  const s = String(dong);
  return [chu, [
    [nutM(laCo(d.hien) ? "🙈 Ẩn khỏi web" : "👁 Hiện lên web", "bh", s), nutM("💰 Sửa giá / thêm cỡ", "bg", s)],
    [nutM("✏️ Mô tả", "bm", s), nutM("🏷 Nhãn", "bn", s)],
    [nutM("⬅️ Danh sách", "bl", "0")],
  ]];
}

function thePhuKien(dong) {
  const d = docDong(SHEET.BAN_KEM, dong);
  const co = dsSoCo().filter((i) => i === 1 || d["co" + i])
    .map((i) => `• ${h(d["co" + i] || "Giá")}: <b>${tienVN(i === 1 ? d.gia : d["gia" + i])}</b>`).join("\n");
  const chu = `<b>${h(d.bieuTuong || "🌸")} ${h(d.ten)}</b>  <code>${h(d.id)}</code>\n` +
    `${laCo(d.hien) ? "👁 Đang hiện trên web" : "🙈 Đang ẩn khỏi web"}\n${h(d.moTa || "")}\n\n${co}`;
  const s = String(dong);
  return [chu, [
    [nutM(laCo(d.hien) ? "🙈 Ẩn khỏi web" : "👁 Hiện lên web", "kh", s), nutM("💰 Sửa giá", "kg", s)],
    [nutM("⬅️ Danh sách", "kl", "0")],
  ]];
}

function dsNguyenLieu(trang) {
  const ds = docBang(SHEET.NGUYEN_LIEU).map((d, i) => ({ ...d, _dong: i + 2 })).filter((d) => d.ma);
  const soTrang = Math.max(1, Math.ceil(ds.length / SO_MON_MOI_TRANG));
  trang = Math.min(Math.max(0, trang), soTrang - 1);
  const phim = ds.slice(trang * SO_MON_MOI_TRANG, (trang + 1) * SO_MON_MOI_TRANG)
    .map((d) => [nutM(`${d.ten} – ${tienVN(d.giaMua)}/${d.donViMua}`.slice(0, 60), "nld", String(d._dong))]);
  const chuyen = [];
  if (trang > 0) chuyen.push(nutM("◀️ Trước", "nl", String(trang - 1)));
  if (trang < soTrang - 1) chuyen.push(nutM("Sau ▶️", "nl", String(trang + 1)));
  if (chuyen.length) phim.push(chuyen);
  phim.push([nutM("➕ Thêm nguyên liệu", "tnl")], [nutVe("baocao")]);
  return [`<b>🥚 Nguyên liệu</b> (${ds.length}, trang ${trang + 1}/${soTrang})\nBấm để sửa giá mua:`, phim];
}

function laiTungMon(trang) {
  const ds = docBang(SHEET.GIA_VON).filter((d) => d.ma && Number(d.giaBan) > 0 && d.conBan !== "Không");
  const moiTrang = 20;
  const soTrang = Math.max(1, Math.ceil(ds.length / moiTrang));
  trang = Math.min(Math.max(0, trang), soTrang - 1);
  const dong = ds.slice(trang * moiTrang, (trang + 1) * moiTrang).map((d) => {
    const von = Number(d.giaVon) || 0;
    const pt = von ? Math.round((1 - von / Number(d.giaBan)) * 100) : null;
    return `• ${h(d.ten)}${d.tenCo && d.tenCo !== "—" ? " · " + h(d.tenCo) : ""}: bán ${tienVN(d.giaBan)}, ` +
      (von ? `vốn ${tienVN(von)}, lãi <b>${pt}%</b>${pt < 0 ? " 🔴" : ""}` : "⚠️ chưa nhập vốn");
  });
  const phim = [];
  const chuyen = [];
  if (trang > 0) chuyen.push(nutM("◀️ Trước", "lai", String(trang - 1)));
  if (trang < soTrang - 1) chuyen.push(nutM("Sau ▶️", "lai", String(trang + 1)));
  if (chuyen.length) phim.push(chuyen);
  phim.push([nutVe("baocao")]);
  return [`<b>💹 Lãi từng món</b> (trang ${trang + 1}/${soTrang})\n<i>Nhập giá vốn trong Sheet tab Gia von.</i>\n` + (dong.join("\n") || "Chưa có dữ liệu."), phim];
}

function baoCaoThang(luiThang) {
  const bayGio = new Date();
  const ngay = new Date(Date.UTC(bayGio.getUTCFullYear(), bayGio.getUTCMonth() - luiThang, 15));
  const thang = Utilities.formatDate(ngay, "Asia/Ho_Chi_Minh", "yyyy-MM");
  const dsDon = docBang(SHEET.DON_HANG).filter((d) => d.maDon && String(d.thang) === thang);
  const daGiao = dsDon.filter((d) => d.trangThai === TRANG_THAI_TINH_DOANH_THU);
  const dangCho = dsDon.filter((d) => !["Đã giao", "Đã hủy"].includes(d.trangThai));
  const doanhThu = daGiao.reduce((t, d) => t + (Number(d.tamTinh) || 0), 0);
  const giaVon = daGiao.reduce((t, d) => t + (Number(d.giaVon) || 0), 0);
  const chiPhi = docBang(SHEET.CHI_PHI_CO_DINH).filter((c) => String(c.thang) === thang).reduce((t, c) => t + (Number(c.soTien) || 0), 0);
  const laiGop = doanhThu - giaVon, loiNhuan = laiGop - chiPhi;
  return `<b>📊 Tháng ${thang}</b>\n` +
    `📦 Đã giao: <b>${daGiao.length} đơn</b> · ⏳ chưa giao: ${dangCho.length} đơn (${tienVN(dangCho.reduce((t, d) => t + (Number(d.tamTinh) || 0), 0))})\n` +
    `💰 Doanh thu: <b>${tienVN(doanhThu)}</b>\n🥚 Giá vốn: ${tienVN(giaVon)}\n📈 Lãi gộp: ${tienVN(laiGop)}\n` +
    `🏠 Chi phí cố định: ${tienVN(chiPhi)}\n${loiNhuan >= 0 ? "✅" : "🔴"} <b>Lợi nhuận ròng: ${tienVN(loiNhuan)}</b>` +
    (doanhThu ? ` (${Math.round((loiNhuan / doanhThu) * 100)}%)` : "");
}

// Màn hình chọn câu chào đầu web
function manHinhKhauHieu() {
  const cd = docCaiDat();
  const le = dipLeHomNay();
  const chu = `<b>✨ Câu chào đầu web</b>\n` +
    `Đang hiện: ${cd.khauHieu ? "<i>" + h(cd.khauHieu) + "</i>" : "<i>(câu mặc định trong cau-hinh.js)</i>"}\n` +
    `🤖 Tự đổi theo ngày lễ: <b>${cd.khauHieuTuDong ? "BẬT" : "TẮT"}</b>` +
    (cd.khauHieuTuDong && le ? ` – đang dịp ${h(le.ten)}` : "") +
    (cd.khauHieuTuDong && le && cd.khauHieuGoc ? `\n(hết dịp sẽ về: <i>${h(cd.khauHieuGoc)}</i>)` : "") +
    `\n\nChọn câu mẫu (đặt làm câu cố định), hoặc tự nhập:`;
  const mau = CAU_CHAO_MAU.map((m, i) => nutM(m.ten, "ccm", String(i)));
  const hang = [];
  for (let i = 0; i < mau.length; i += 2) hang.push(mau.slice(i, i + 2));
  hang.push([nutM("✍️ Tự nhập câu", "ccn"), nutM("↩️ Câu mặc định", "ccd")]);
  hang.push([nutM(cd.khauHieuTuDong ? "🤖 Tắt tự đổi theo lễ" : "🤖 Bật tự đổi theo lễ", "cct")]);
  hang.push([nutVe("caidat")]);
  return { chu, phim: hang };
}

function ghiCaiDat(ma, giaTri) {
  const sheet = laySheet(SHEET.CAI_DAT);
  const ds = sheet.getRange(1, 1, Math.max(1, sheet.getLastRow()), 1).getValues().map((r) => String(r[0]).trim());
  const viTri = ds.indexOf(ma);
  if (viTri >= 0) sheet.getRange(viTri + 1, 2).setValue(chongCongThuc(giaTri));
  else sheet.appendRow([ma, chongCongThuc(giaTri), ""]);
}

/* ---------- Nhận câu trả lời nhập liệu ---------- */
function docTrangThaiNhap(chatId, nguoi) {
  const s = CacheService.getScriptCache().get(khoaNhap(chatId, nguoi.id));
  return s ? JSON.parse(s) : null;
}

// Trả true nếu tin này là câu trả lời nhập liệu (đã xử lý)
function xuLyNhapLieu(tin) {
  const tt = docTrangThaiNhap(tin.chat.id, tin.from);
  if (!tt) return false;
  if (!duocPhep(tin.from)) return true;
  const cache = CacheService.getScriptCache();
  const khoa = khoaNhap(tin.chat.id, tin.from.id);
  const thread = tin.is_topic_message ? tin.message_thread_id : undefined;
  const gui = (chu, phim) => guiVao(tin.chat.id, thread, chu, phim);
  const hoi = (cauHoi, trangThai, goiY) => hoiNhap(tin.chat.id, thread, tin.from, cauHoi, trangThai, goiY);
  const chu = String(tin.text || "").trim();
  const ai = h(tenNguoi(tin.from));

  if (/^(huy|hủy|\/huy)$/i.test(chu)) { cache.remove(khoa); gui("Đã bỏ."); return true; }
  cache.remove(khoa); // mặc định xong 1 bước; bước sau sẽ đặt lại

  const soLoi = (s) => isNaN(s) || s < 0;
  const khoaLai = () => { cache.put(khoa, JSON.stringify(tt), 900); };

  switch (tt.viec) {
    case "timDon": {
      const ds = docBang(SHEET.DON_HANG).filter((d) => d.maDon).map(chuanHoaDon);
      const ma = chu.toUpperCase();
      const mot = ds.find((d) => d.maDon === ma);
      if (mot) { gui(noiDungTinDon(mot), banPhimDon(mot.maDon, ["Đã giao", "Đã hủy"].includes(mot.trangThai) ? "da-xong" : "day-du").inline_keyboard); return true; }
      const so = chu.replace(/\D/g, "");
      const kq = so.length >= 3 ? ds.filter((d) => String(d.soDienThoai).endsWith(so)).slice(-10).reverse() : [];
      gui(kq.length ? `🔎 ${kq.length} đơn:\n` + kq.map((d) => `${dongDonNgan(d)} · nhận ${h(d.ngayNhan)}`).join("\n") + "\n\nXem chi tiết: /don &lt;mã&gt;" : "Không tìm thấy đơn.");
      return true;
    }
    case "giaBanh": {
      const gia = docSoTien(chu);
      if (soLoi(gia)) { khoaLai(); gui("Giá chưa đúng, nhập lại (vd 380000 hoặc 380k)."); return true; }
      const d = docDong(SHEET.BANH, tt.dong);
      ghiTruong(SHEET.BANH, tt.dong, "gia" + tt.co, gia);
      xoaCacheMenu();
      gui(`✅ ${ai}: <b>${h(d.ten)}</b> – ${h(d["co" + tt.co])}: ${tienVN(d["gia" + tt.co])} → <b>${tienVN(gia)}</b>`, theBanh(tt.dong)[1]);
      return true;
    }
    case "themCoBanh": {
      const [tenCo, giaChu] = chu.split("=").map((s) => s.trim());
      const gia = docSoTien(giaChu);
      if (!tenCo || soLoi(gia)) { khoaLai(); gui("Nhập dạng <code>Tên cỡ = Giá</code>, vd <code>24 cm = 650000</code>."); return true; }
      const d = docDong(SHEET.BANH, tt.dong);
      const trong = dsSoCo().find((i) => !d["co" + i]);
      if (!trong) { gui("Bánh đã đủ 5 cỡ."); return true; }
      ghiTruong(SHEET.BANH, tt.dong, "co" + trong, tenCo);
      ghiTruong(SHEET.BANH, tt.dong, "gia" + trong, gia);
      xoaCacheMenu(); dongBoGiaVonAnToan();
      gui(`✅ ${ai}: thêm cỡ <b>${h(tenCo)}</b> ${tienVN(gia)} cho ${h(d.ten)}`, theBanh(tt.dong)[1]);
      return true;
    }
    case "truongBanh": {
      const gt = chu === "-" ? "" : chu.slice(0, tt.truong === "nhan" ? 20 : 200);
      ghiTruong(SHEET.BANH, tt.dong, tt.truong, gt);
      xoaCacheMenu();
      const [the, phim] = theBanh(tt.dong);
      gui(`✅ ${ai} đã sửa ${tt.truong === "nhan" ? "nhãn" : "mô tả"}\n\n` + the, phim);
      return true;
    }
    case "tb_ten": {
      if (!chu) { khoaLai(); return true; }
      const dsLoai = docBang(SHEET.LOAI_BANH).filter((l) => l.id);
      cache.put(khoa, JSON.stringify({ viec: "tb_loai", ten: chu.slice(0, 80) }), 900);
      gui(`➕ <b>${h(chu)}</b> (2/4) – Chọn loại:`, dsLoai.map((l, i) => [nutM(`${l.bieuTuong || ""} ${l.ten}`, "tbl", String(i))]));
      return true;
    }
    case "tb_co": {
      const dsCo = chu.split(";").map((s) => s.split("=").map((x) => x.trim())).filter(([t]) => t)
        .map(([t, g]) => [t, docSoTien(g)]).slice(0, SO_CO_TOI_DA);
      if (!dsCo.length || dsCo.some(([, g]) => soLoi(g) || !g)) { khoaLai(); gui("Nhập dạng <code>16 cm = 350000; 20 cm = 480000</code>"); return true; }
      hoi(`➕ <b>${h(tt.ten)}</b> (4/4) – Mô tả ngắn (gõ <code>-</code> để bỏ qua):`, { ...tt, viec: "tb_moTa", dsCo }, "Cốt vani mềm, kem tươi, xoài cát Hòa Lộc");
      return true;
    }
    case "tb_moTa": {
      const daCo = new Set(docBang(SHEET.BANH).map((b) => b.id));
      let id = taoMa(tt.ten), n = 2;
      while (daCo.has(id)) id = `${taoMa(tt.ten)}-${n++}`;
      const mon = { id, ten: tt.ten, loai: tt.loai, moTa: chu === "-" ? "" : chu.slice(0, 200), bieuTuong: tt.bieuTuong || "🎂", hien: "Có" };
      tt.dsCo.forEach(([t, g], i) => { mon["co" + (i + 1)] = t; mon["gia" + (i + 1)] = g; });
      const dong = themDong(SHEET.BANH, mon);
      xoaCacheMenu(); dongBoGiaVonAnToan();
      const [the, phim] = theBanh(dong);
      gui(`✅ ${ai} đã thêm bánh mới – đang hiện trên web.\n<i>Thêm ảnh, thành phần, ý nghĩa trong Sheet.</i>\n\n` + the, phim);
      return true;
    }
    case "giaKem": {
      const gia = docSoTien(chu);
      if (soLoi(gia)) { khoaLai(); gui("Giá chưa đúng, nhập lại (vd 150000 hoặc 150k)."); return true; }
      const d = docDong(SHEET.BAN_KEM, tt.dong);
      const truong = tt.co === 1 ? "gia" : "gia" + tt.co;
      ghiTruong(SHEET.BAN_KEM, tt.dong, truong, gia);
      xoaCacheMenu();
      gui(`✅ ${ai}: <b>${h(d.ten)}</b>${d["co" + tt.co] ? " – " + h(d["co" + tt.co]) : ""}: ${tienVN(d[truong])} → <b>${tienVN(gia)}</b>`, thePhuKien(tt.dong)[1]);
      return true;
    }
    case "tk_ten": {
      if (!chu) { khoaLai(); return true; }
      hoi(`➕ <b>${h(chu)}</b> (2/3) – Giá:`, { viec: "tk_gia", ten: chu.slice(0, 80) }, "150000");
      return true;
    }
    case "tk_gia": {
      const gia = docSoTien(chu);
      if (soLoi(gia) || !gia) { khoaLai(); gui("Giá chưa đúng, nhập lại."); return true; }
      hoi(`➕ <b>${h(tt.ten)}</b> (3/3) – Mô tả ngắn (gõ <code>-</code> để bỏ qua):`, { ...tt, viec: "tk_moTa", gia }, "Hoa tươi gói giấy Hàn Quốc");
      return true;
    }
    case "tk_moTa": {
      const daCo = new Set(docBang(SHEET.BAN_KEM).map((k) => k.id));
      let id = taoMa(tt.ten), n = 2;
      while (daCo.has(id)) id = `${taoMa(tt.ten)}-${n++}`;
      const dong = themDong(SHEET.BAN_KEM, { id, ten: tt.ten, gia: tt.gia, moTa: chu === "-" ? "" : chu.slice(0, 200), bieuTuong: "🌸", hien: "Có" });
      xoaCacheMenu(); dongBoGiaVonAnToan();
      const [the, phim] = thePhuKien(dong);
      gui(`✅ ${ai} đã thêm phụ kiện mới – đang hiện trên web.\n\n` + the, phim);
      return true;
    }
    case "caiDat": {
      let gt = chu;
      if (tt.ma === "khauHieu") {
        gt = chu === "-" ? "" : chu.slice(0, 120);
      } else if (tt.ma !== "thongBao") {
        gt = tt.ma === "phiGiaoHang" ? docSoTien(chu) : Number(chu.replace(",", "."));
        if (soLoi(gt) || (tt.ma === "phanTramCoc" && gt > 100)) { khoaLai(); gui("Số chưa đúng, nhập lại."); return true; }
      } else if (chu === "-") gt = "";
      ghiCaiDat(tt.ma, gt);
      xoaCacheMenu();
      const m = manHinhVung("caidat");
      gui(`✅ ${ai} đã cập nhật.\n\n` + m.chu, m.phim);
      return true;
    }
    case "chiPhi": {
      const [khoan, tienChu] = chu.split(";").map((s) => s.trim());
      const soTien = docSoTien(tienChu);
      if (!khoan || soLoi(soTien) || !soTien) { khoaLai(); gui("Nhập dạng <code>Tiền điện; 850000</code>"); return true; }
      const thang = Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "yyyy-MM");
      themDong(SHEET.CHI_PHI_CO_DINH, { thang, khoan: khoan.slice(0, 100), soTien, ghiChu: `Ghi từ Telegram – ${tenNguoi(tin.from)}` });
      gui(`✅ ${ai}: ghi chi phí <b>${h(khoan)}</b> ${tienVN(soTien)} vào tháng ${thang}`, [[nutM("💸 Ghi thêm", "cp"), nutM("📋 Chi phí tháng này", "cpl")]]);
      return true;
    }
    case "giaNL": {
      const gia = docSoTien(chu);
      if (soLoi(gia) || !gia) { khoaLai(); gui("Giá chưa đúng, nhập lại."); return true; }
      const d = docDong(SHEET.NGUYEN_LIEU, tt.dong);
      ghiTruong(SHEET.NGUYEN_LIEU, tt.dong, "giaMua", gia);
      ghiTruong(SHEET.NGUYEN_LIEU, tt.dong, "ngayCapNhat", Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "dd/MM/yyyy"));
      gui(`✅ ${ai}: <b>${h(d.ten)}</b> ${tienVN(d.giaMua)} → <b>${tienVN(gia)}</b> / ${h(d.donViMua)}\nGiá vốn các bánh dùng nguyên liệu này tự tính lại.`,
        [[nutM("🥚 Nguyên liệu khác", "nl", "0")]]);
      return true;
    }
    case "themNL": {
      const p = chu.split(";").map((s) => s.trim());
      const gia = docSoTien(p[3]), quyDoi = Number(String(p[4] || "").replace(",", "."));
      if (p.length < 6 || !p[0] || !p[1] || soLoi(gia) || !(quyDoi > 0)) { khoaLai(); gui("Cần đủ 6 phần: <code>Mã; Tên; Đơn vị mua; Giá mua; Quy đổi; Đơn vị dùng</code>"); return true; }
      const ma = p[0].toUpperCase().replace(/\s+/g, "-").slice(0, 20);
      if (docBang(SHEET.NGUYEN_LIEU).some((d) => String(d.ma).toUpperCase() === ma)) { khoaLai(); gui(`Mã ${h(ma)} đã có, chọn mã khác.`); return true; }
      // Không dùng appendRow (cột giá đơn vị là công thức mảng) → ghi vào dòng trống đầu tiên
      const nl = laySheet(SHEET.NGUYEN_LIEU);
      const cotA = nl.getRange(1, 1, Math.max(1, nl.getLastRow()), 1).getValues();
      let dong = cotA.length + 1;
      for (let i = 1; i < cotA.length; i++) if (cotA[i][0] === "") { dong = i + 1; break; }
      nl.getRange(dong, 1, 1, 6).setValues([[ma, p[1], p[2], gia, quyDoi, p[5]].map(chongCongThuc)]);
      ghiTruong(SHEET.NGUYEN_LIEU, dong, "ngayCapNhat", Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "dd/MM/yyyy"));
      gui(`✅ ${ai}: thêm nguyên liệu <b>${h(p[1])}</b> (${h(ma)}) – ${tienVN(gia)}/${h(p[2])} = ${Math.round((gia / quyDoi) * 100) / 100}đ/${h(p[5])}`,
        [[nutM("🥚 Danh sách nguyên liệu", "nl", "0")]]);
      return true;
    }
  }
  return true;
}
