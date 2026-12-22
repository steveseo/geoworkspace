/* 09/12/2026: Nhiều dự án. Mỗi dự án một kho IndexedDB riêng: kho gốc (slot "") giữ dự án có từ trước, dự án thêm sau là kho "-p<slot>".
   Danh sách dự án (tên, website) và dự án đang mở ghi trong localStorage của máy; dữ liệu dự án không nằm ở đây.
   Phải nạp trước db.js và save.js (hai file này lấy GEO.Projects.suffix để đặt tên kho, khóa ghi, kênh giữa các tab). */
window.GEO = window.GEO || {};
(function () {
  "use strict";
  var ED = window.GEO_EDITION === "trial" ? "-trial" : "";
  /* 21/12/2026 Đợt 2: tách kho theo tài khoản đăng nhập (docs/APP-DANG-NHAP-DONG-BO.md mục 3b).
     "geo-acct" = mã ngắn của tài khoản đang dùng (auth.js ghi rồi tải lại trang); rỗng = dùng không đăng nhập (kho cũ).
     "geo-mig" = đang chuyển dự án cũ lên tài khoản: tạm dùng kho không đăng nhập cho tới khi xong. */
  var ACCT = ""; try { ACCT = localStorage.getItem("geo-acct") || ""; if (localStorage.getItem("geo-mig")) ACCT = ""; } catch (e) { /* bỏ qua */ }
  if (!/^[a-z0-9]{0,16}$/.test(ACCT)) ACCT = "";
  ED += ACCT ? "-u" + ACCT : "";
  var KL = "geo-projects" + ED, KC = "geo-current" + ED;
  function rd() { try { var x = JSON.parse(localStorage.getItem(KL) || "[]"); return Array.isArray(x) ? x : []; } catch (e) { return []; } }
  function wr(l) { try { localStorage.setItem(KL, JSON.stringify(l)); } catch (e) { /* bỏ qua */ } }
  var slot = ""; try { slot = localStorage.getItem(KC) || ""; } catch (e) { /* bỏ qua */ }
  if (!/^[a-z0-9]{0,16}$/.test(slot)) slot = "";
  var fresh = false; try { fresh = localStorage.getItem(KC) === null; } catch (e) { /* bỏ qua */ } /* máy chưa từng chọn dự án */
  function go(s) { try { localStorage.setItem(KC, s); } catch (e) { /* bỏ qua */ } location.href = location.pathname + location.search; }
  GEO.Projects = {
    slot: slot, acct: ACCT, ed: ED, fresh: fresh,
    suffix: ED + (slot ? "-p" + slot : ""),
    /* [{slot, name, domain}] — dự án đang mở đứng đầu */
    list: function () { var l = rd(); return l.filter(function (x) { return x.slot === slot; }).concat(l.filter(function (x) { return x.slot !== slot; })); },
    others: function () { return rd().filter(function (x) { return x.slot !== slot; }); },
    /* Ghi tên/website của dự án đang mở vào danh sách */
    note: function (name, domain, av) {
      var l = rd(), r = l.filter(function (x) { return x.slot === slot; })[0], now = Date.now(); av = av || "";
      if (r && r.name === name && r.domain === domain && (r.av || "") === av && now - (r.at || 0) < 60000) return; /* at = lần mở gần nhất */
      if (!r) { r = { slot: slot }; l.push(r); }
      r.name = name; r.domain = domain; r.at = now; if (av) r.av = av; else delete r.av; wr(l);
    },
    /* Bỏ dự án đang mở khỏi danh sách (sau khi xóa dữ liệu) */
    forget: function () { wr(rd().filter(function (x) { return x.slot !== slot; })); try { localStorage.setItem(KC, slot); } catch (e) { /* bỏ qua */ } },
    drop: function (s) { if (s !== slot) wr(rd().filter(function (x) { return x.slot !== s; })); },
    open: function (s) { if (s !== slot) go(s); },
    /* Đồng bộ: thêm dự án có trên mây vào danh sách (chưa tải dữ liệu) */
    add: function (s, name, domain) { var l = rd(); if (l.some(function (x) { return x.slot === s; })) return; l.push({ slot: s, name: name, domain: domain }); wr(l); },
    all: function () { return rd(); },
    /* Màn chọn dự án: mở gần nhất đứng đầu, chưa mở lần nào xếp cuối, theo tên */
    sort: function (l) { return l.slice().sort(function (a, b) { return (b.at || 0) - (a.at || 0) || String(a.name || "").localeCompare(String(b.name || ""), "vi"); }); },
    /* Kho mới, trống → màn hình chào để tạo dự án */
    create: function () { try { sessionStorage.setItem("geo-newproj", "1"); } catch (e) { /* bỏ qua */ } go(Date.now().toString(36)); }
  };
})();
