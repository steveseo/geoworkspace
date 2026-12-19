/* 09/12/2026: Nhiều dự án. Mỗi dự án một kho IndexedDB riêng: kho gốc (slot "") giữ dự án có từ trước, dự án thêm sau là kho "-p<slot>".
   Danh sách dự án (tên, website) và dự án đang mở ghi trong localStorage của máy; dữ liệu dự án không nằm ở đây.
   Phải nạp trước db.js và save.js (hai file này lấy GEO.Projects.suffix để đặt tên kho, khóa ghi, kênh giữa các tab). */
window.GEO = window.GEO || {};
(function () {
  "use strict";
  var ED = window.GEO_EDITION === "trial" ? "-trial" : "";
  var KL = "geo-projects" + ED, KC = "geo-current" + ED;
  function rd() { try { var x = JSON.parse(localStorage.getItem(KL) || "[]"); return Array.isArray(x) ? x : []; } catch (e) { return []; } }
  function wr(l) { try { localStorage.setItem(KL, JSON.stringify(l)); } catch (e) { /* bỏ qua */ } }
  var slot = ""; try { slot = localStorage.getItem(KC) || ""; } catch (e) { /* bỏ qua */ }
  if (!/^[a-z0-9]{0,16}$/.test(slot)) slot = "";
  function go(s) { try { localStorage.setItem(KC, s); } catch (e) { /* bỏ qua */ } location.href = location.pathname + location.search; }
  GEO.Projects = {
    slot: slot,
    suffix: ED + (slot ? "-p" + slot : ""),
    /* [{slot, name, domain}] — dự án đang mở đứng đầu */
    list: function () { var l = rd(); return l.filter(function (x) { return x.slot === slot; }).concat(l.filter(function (x) { return x.slot !== slot; })); },
    others: function () { return rd().filter(function (x) { return x.slot !== slot; }); },
    /* Ghi tên/website của dự án đang mở vào danh sách */
    note: function (name, domain) {
      var l = rd(), r = l.filter(function (x) { return x.slot === slot; })[0];
      if (r && r.name === name && r.domain === domain) return;
      if (!r) { r = { slot: slot }; l.push(r); }
      r.name = name; r.domain = domain; wr(l);
    },
    /* Bỏ dự án đang mở khỏi danh sách (sau khi xóa dữ liệu) */
    forget: function () { wr(rd().filter(function (x) { return x.slot !== slot; })); },
    open: function (s) { if (s !== slot) go(s); },
    /* Kho mới, trống → màn hình chào để tạo dự án */
    create: function () { go(Date.now().toString(36)); }
  };
})();
