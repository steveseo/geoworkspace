/* Geno đọc và phân tích số liệu dự án — nhận diện ý định + kiểm tra dữ liệu (16/12/2026).
   Thiết kế: docs/GENO-SO-LIEU.md. Hàm thuần, không đụng DOM; dữ liệu do app.js đưa qua GEO.Geno.setCtx (trường data). */
(function (G) {
  "use strict";
  function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/[?!.,;:()"'“”–-]/g, " ").replace(/\s+/g, " ").trim(); }

  /* Thứ tự = ưu tiên khi bằng điểm. Cụm viết không dấu. */
  var INTENTS = [
    { id: "priority", name: "Việc ưu tiên", k: ["nen lam gi truoc", "lam gi truoc", "hom nay lam gi", "hom nay nen lam gi", "lam gi hom nay", "uu tien gi", "uu tien viec gi", "viec gap", "viec gi gap", "tuan nay lam gi", "bat dau tu dau", "todo", "to do", "task nao", "task nao can xu ly", "next action", "viec nao quan trong nhat", "viec quan trong", "cai nao dang co van de", "can xu ly ngay", "co gi can xu ly", "viec can lam", "can lam gi", "viec hom nay", "nen lam gi"] },
    { id: "overview", name: "Tổng quan dự án", k: ["du an sao roi", "du an the nao", "tinh hinh web", "tinh hinh du an", "web on khong", "web on ko", "web on k", "tong quan", "bao cao nhanh", "tom tat giup", "tom tat du an", "check web", "check giup web", "overview", "project status", "audit overview", "tinh hinh seo", "geo sao roi", "seo sao roi", "dao nay web", "web the nao", "suc khoe web"] },
    { id: "traffic", name: "Traffic tăng/giảm", k: ["traffic sao roi", "traffic the nao", "traffic", "luot truy cap", "click tang hay giam", "click tang", "click giam", "web co tut khong", "web co tut", "co tut khong", "thang nay so thang truoc", "so voi thang truoc", "so voi tuan truoc", "so voi ky truoc", "traffic giam", "traffic tang", "luu luong", "organic traffic", "organic clicks", "performance the nao", "hieu suat web", "thang nay co gi thay doi", "co gi thay doi", "luot click", "luot hien thi"] },
    { id: "pages", name: "Trang tăng/giảm", k: ["trang nao tut", "trang nao dang tut", "trang nao giam", "trang nao giam manh", "trang nao len", "trang nao tang", "trang nao dang tot", "trang nao tot", "url nao mat click", "url nao tang", "url nao giam", "url nao tang traffic", "top pages", "top page", "page performance", "landing page nao tang", "landing page nao giam", "landing page", "trang dang chu y", "trang dang chu y", "nhung trang dang chu y", "trang nao mat click"] },
    { id: "striking", name: "Từ khóa gần top", k: ["tu khoa nao sap len top", "sap len top", "keyword gan top", "tu khoa gan top", "gan top", "tu nao de day", "de day", "striking distance", "striking", "trang 2", "tu khoa tiem nang", "keyword tiem nang", "keyword co hoi", "tu khoa co hoi", "tu khoa hang 4", "hang 4 20", "keyword nao nen toi uu", "tu khoa nao nen toi uu", "co hoi seo", "co co hoi"] },
    { id: "decay", name: "Bài đang tụt", k: ["bai nao dang tut", "bai nao tut", "bai dang tut", "bai cu mat hang", "bai nao can cap nhat", "bai can cap nhat", "content decay", "decay", "bai rot top", "bai nao rot top", "content nao giam hieu suat", "content nao giam", "bai nao can refresh", "can refresh", "noi dung nao dang xuong", "noi dung dang xuong", "bai nao nen sua truoc", "nen sua truoc", "bai nao giam manh", "bai nao giam", "bai nao mat click"] },
    { id: "kwchange", name: "Từ khóa tăng/giảm hạng", k: ["tu khoa nao tut hang", "tut hang", "keyword nao len", "keyword nao giam", "tu khoa nao len", "thu hang thay doi", "rank sao roi", "rank the nao", "keyword ranking", "tu nao tang hang", "tang hang", "tu nao mat vi tri", "mat vi tri", "ranking changes", "ranking", "keyword chinh dang the nao", "keyword chinh", "tu khoa chinh", "giam rank", "tang rank", "len hang", "xuong hang", "tu khoa nao giam"] },
    /* đợt C: nội dung và liên kết */
    { id: "cannibal", name: "Bài trùng từ khóa", k: ["trung tu khoa", "bai nao trung", "trung nhau", "an thit nhau", "an thit", "cannibalization", "cannibal", "canibal", "cung tu khoa", "nhom trung", "bai trung"] },
    { id: "gaps", name: "Chủ đề còn thiếu bài", k: ["thieu bai", "chu de nao", "chua co bai", "nen viet bai gi", "viet bai gi", "viet gi tiep", "y tuong bai viet", "y tuong bai", "content gap", "chu de con thieu", "chu de thieu", "nen viet gi"] },
    { id: "ilinks", name: "Liên kết nội bộ", k: ["it link noi bo", "link noi bo", "lien ket noi bo", "trang mo coi", "mo coi", "orphan pages", "orphan page", "orphan", "link hong noi bo", "link hong", "chua co link tro toi", "link tro toi", "internal link"] },
    { id: "anchor", name: "Tỉ lệ anchor", k: ["ti le anchor", "ty le anchor", "anchor sao roi", "anchor backlink", "phan bo anchor", "anchor co on", "anchor exact", "anchor text", "anchor"] },
    /* đợt E: dữ liệu, tra cứu, chẩn đoán, CTR thấp */
    { id: "fresh", name: "Dữ liệu và độ tin cậy", k: ["du lieu cap nhat", "cap nhat den ngay", "du lieu moi nhat", "thieu du lieu", "du lieu nao thieu", "lay o dau", "lay tu dau", "nguon du lieu", "du lieu co du", "du du lieu", "tin duoc khong", "tin duoc den dau", "dong bo lan cuoi", "du lieu co cu", "du lieu cu", "du lieu den ngay nao"] },
    { id: "lookup", name: "Tra từ khóa / URL", k: ["dang hang may", "hang may", "o url nao", "url nao xep hang", "xep hang o url"] },
    { id: "diagnose", name: "Chẩn đoán biến động", k: ["co gi bat thuong", "bat thuong", "phan tich bien dong", "giai thich bien dong", "bien dong", "chan doan", "gio lam gi", "kiem tra giup", "hien thi tang nhung click", "nhung click khong tang", "impression tang nhung click"] },
    { id: "lowctr", name: "Nhiều hiển thị ít click", k: ["nhieu hien thi ma it click", "nhieu hien thi it click", "hien thi cao click thap", "ctr thap", "ctr kem", "nhieu impression it click", "impression cao", "sua title trang nao", "sua meta trang nao", "nen sua title", "nen sua meta", "toi uu title"] }
  ];
  /* câu gắn với biến động traffic + từ chẩn đoán → chẩn đoán */
  var DIAG = /\b(kiem tra giup|gio lam gi|do dau|vi sao|tai sao|nguyen nhan|bat thuong|bien dong|giai thich|chan doan|nhung click khong)\b/;
  var KNOW_OK = { priority: 1, fresh: 1, lookup: 1 };
  var LOOK = /\b(hang|click|url|xep hang|hien thi|ctr|sao roi|xem giup|tra)\b/; /* chữ trong ngoặc kép chỉ là từ khóa cần tra khi câu hỏi về số liệu */
  /* đối tượng trong câu: chữ trong ngoặc kép, đường dẫn, hoặc tên truy vấn có trong dữ liệu (≥ 2 từ, khớp dài nhất) */
  function entity(q, d) {
    var raw = String(q || ""), m = /[“"]([^”"]{2,80})[”"]/.exec(raw), u = /(https?:\/\/[^\s]+|(?:^|\s)(\/[A-Za-z0-9\-_.%\/]*))/.exec(raw);
    var isU = function (x) { return /^(https?:\/\/|\/)/.test(x); };
    if (m && (isU(m[1].trim()) || LOOK.test(norm(q)))) return { type: isU(m[1].trim()) ? "url" : "kw", k: m[1].trim() };
    if (u) return { type: "url", k: (u[2] || u[1]).trim() };
    var S = " " + norm(q) + " ", best = null;
    ((d && d.queries) || []).concat((d && d.queriesPrev) || []).forEach(function (r) { var n = norm(r.k); if (n.split(" ").length >= 2 && S.indexOf(" " + n + " ") >= 0 && (!best || n.length > best.n.length)) best = { n: n, k: r.k }; });
    return best ? { type: "kw", k: best.k } : null;
  }
  var KNOW = /\b(la gi|cach|lam sao|lam the nao|the nao de|tai sao|vi sao|bao lau|kiem tra gi|nguyen nhan|huong dan|co nen|tai lieu|o dau|bao nhieu la|quan trong the nao|viet the nao|dat the nao|dung the nao|dung khi nao|khi nao nen|co lam|anh huong|phat hien the nao|hoat dong the nao|tinh the nao|do dau|thuong do)\b/;
  var PROJ = /\b(minh|cua toi|du an|web toi|website toi|dang|hien tai|thang nay|tuan nay|hom nay|so voi|ky truoc|thang truoc|tuan truoc|dao nay|gan day|vua roi|qua)\b/;
  var WHY = /\b(tai sao|vi sao|nguyen nhan|do dau)\b/;

  function detect(q, d) {
    var s = norm(q); if (!s) return null;
    var know = KNOW.test(s) && !PROJ.test(s); /* câu kiến thức; riêng Việc ưu tiên ("next action là gì") vẫn là câu dự án */
    var ent = know ? null : entity(q, d); if (ent) return { id: "lookup", name: "Tra từ khóa / URL", sc: 9, ent: ent };
    var S = " " + s + " ", W = s.split(" "), best = null;
    var has = function (t) { return W.some(function (w) { return w === t || (t.length >= 4 && w.indexOf(t) === 0); }); };
    INTENTS.forEach(function (it) {
      var sc = 0;
      it.k.forEach(function (p) { var pt = p.split(" "); if (S.indexOf(" " + p + " ") >= 0) sc = Math.max(sc, pt.length >= 2 ? 2 * pt.length : 3); else if (pt.length >= 2 && pt.every(has)) sc = Math.max(sc, 2); });
      if (sc && (!best || sc > best.sc)) best = { id: it.id, name: it.name, sc: sc };
    });
    if (!best || best.sc < 3 || (know && !KNOW_OK[best.id])) return null;
    if (/^(traffic|pages|decay|overview|kwchange)$/.test(best.id) && DIAG.test(s)) return { id: "diagnose", name: "Chẩn đoán biến động", sc: best.sc };
    return best;
  }
  function isWhy(q) { return WHY.test(norm(q)); }

  function period(q) {
    var s = norm(q), m = /\b(\d{1,3}) ngay\b/.exec(s), d = 28;
    if (m) d = Math.max(2, Math.min(365, +m[1]));
    else if (/\b(quy|3 thang|ba thang|90 ngay)\b/.test(s)) d = 90;
    else if (/\b(tuan|7 ngay)\b/.test(s)) d = 7;
    return { days: d };
  }

  var fmt = function (n) { return Math.round(n).toLocaleString("vi-VN"); };
  var pct = function (a, b) { if (!b) return a ? "mới có" : "không đổi"; var v = Math.round((a - b) / b * 100); return (v > 0 ? "+" : "") + v + "%"; };
  var dm = function (k) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(k || ""); return m ? m[3] + "/" + m[2] : k; };
  var out = function (text, links) { return { text: text, links: links || [] }; };
  var WEBM = { t: "Mở Web Analytics", go: "#webm" };
  var MISS_GSC = "Chưa có số liệu Search Console nên Geno chưa xem được.\n- Bạn kết nối hoặc nhập file ở trang Web Analytics nhé.";

  function sum(D) { return D.reduce(function (a, r) { a.c += +r.c || 0; a.i += +r.i || 0; a.pw += (+r.p || 0) * (+r.i || 0); return a; }, { c: 0, i: 0, pw: 0 }); }
  function traffic(d, per) {
    var D = (d.dates || []).slice().sort(function (a, b) { return a.k < b.k ? -1 : 1; });
    if (!D.length) return out(MISS_GSC, [WEBM]);
    var n = per.days, note = "";
    if (D.length < 2 * n) { if (D.length < 14) return out("Số liệu Search Console mới có " + D.length + " ngày, chưa đủ để so hai kỳ (cần tối thiểu 14 ngày).", [WEBM]); n = Math.floor(D.length / 2); note = " (dữ liệu chỉ đủ cho " + n + " ngày mỗi kỳ)"; }
    var A = D.slice(-n), B = D.slice(-2 * n, -n), a = sum(A), b = sum(B);
    var ctr = function (x) { return x.i ? (x.c / x.i * 100).toFixed(1).replace(".", ",") + "%" : "—"; }, pos = function (x) { return x.i ? (x.pw / x.i).toFixed(1).replace(".", ",") : "—"; };
    var dc = b.c ? (a.c - b.c) / b.c : a.c ? 1 : 0;
    return out((Math.abs(dc) < 0.05 ? "Traffic đi ngang" : "Traffic đang " + (dc < 0 ? "giảm" : "tăng")) + " so với " + n + " ngày trước.\n" +
      "- Click: " + fmt(a.c) + " click (" + pct(a.c, b.c) + ", kỳ trước " + fmt(b.c) + ")\n" +
      "- Lượt hiển thị: " + fmt(a.i) + " (" + pct(a.i, b.i) + ")\n" +
      "- CTR: " + ctr(a) + " (kỳ trước " + ctr(b) + ")\n" +
      "- Vị trí trung bình: " + pos(a) + " (kỳ trước " + pos(b) + ")\n\n" +
      "So " + n + " ngày gần nhất (" + dm(A[0].k) + "–" + dm(A[A.length - 1].k) + ") với " + n + " ngày trước đó" + note + ". Nguồn: Search Console, lần nhập gần nhất.", [WEBM]);
  }
  function pairPages(d) {
    var P = {}; (d.pagesPrev || []).forEach(function (r) { P[r.k] = r; });
    return (d.pagesNow || []).map(function (r) { var o = P[r.k] || { c: 0, i: 0 }; return { k: r.k, c: +r.c || 0, c0: +o.c || 0, dc: (+r.c || 0) - (+o.c || 0) }; });
  }
  var MISS_PG = "Chưa đủ số liệu để so từng trang.\n- Bạn kết nối Search Console ở trang Web Analytics nhé.\n\nGeno so 90 ngày gần nhất với 90 ngày trước đó.";
  function short(u) { return String(u).replace(/^https?:\/\/(www\.)?[^/]+/, "") || "/"; }
  function pages(d, rng) {
    if (!(d.pagesNow || []).length || !(d.pagesPrev || []).length) return out(MISS_PG, [WEBM]);
    var R = pairPages(d), up = R.filter(function (r) { return r.dc > 0; }).sort(function (a, b) { return b.dc - a.dc; }).slice(0, 3), dn = R.filter(function (r) { return r.dc < 0; }).sort(function (a, b) { return a.dc - b.dc; }).slice(0, 3);
    var line = function (r) { return "- " + short(r.k) + ": " + fmt(r.c0) + " → " + fmt(r.c) + " click (" + (r.dc > 0 ? "+" : "") + fmt(r.dc) + ")"; };
    return out((dn.length ? "Trang giảm nhiều nhất là " + short(dn[0].k) + "." : "Không có trang nào giảm click.") + "\nTăng nhiều nhất:\n" + (up.length ? up.map(line).join("\n") : "- Không có trang nào tăng") + "\nGiảm nhiều nhất:\n" + (dn.length ? dn.map(line).join("\n") : "- Không có trang nào giảm") + "\n\nSo click theo trang " + (rng || "kỳ này với kỳ trước") + ". Nguồn: Search Console theo trang.", [WEBM]);
  }
  function decay(d, rng) {
    if (!(d.pagesNow || []).length || !(d.pagesPrev || []).length) return out(MISS_PG, [WEBM]);
    var R = pairPages(d).filter(function (r) { return r.c0 >= 10 && r.c <= r.c0 * 0.8; }).sort(function (a, b) { return a.dc - b.dc; });
    if (!R.length) return out("Chưa thấy bài nào đang tụt rõ.\n\nGeno chỉ báo bài kỳ trước có từ 10 click và giảm từ 20% trở lên" + (rng ? " (" + rng + ")" : "") + ".", [WEBM]);
    return out(R.length + " bài đang tụt. Nên xem trước:\n" + R.slice(0, 5).map(function (r) { return "- " + short(r.k) + ": " + fmt(r.c0) + " → " + fmt(r.c) + " click (" + pct(r.c, r.c0) + ")"; }).join("\n") + "\n\nTính bài kỳ trước có từ 10 click và giảm từ 20%. Trước khi sửa, xem lại nội dung, ý định tìm kiếm và đối thủ của bài.", [WEBM]);
  }
  function striking(d) {
    var Q = d.queries || []; if (!Q.length) return out("Chưa có danh sách truy vấn Search Console nên chưa tìm được từ khóa gần top. Bạn nhập số liệu truy vấn ở trang Web Analytics nhé.", [WEBM]);
    var R = Q.filter(function (r) { return +r.p >= 4 && +r.p <= 20; }).sort(function (a, b) { return b.i - a.i; });
    if (!R.length) return out("Không có từ khóa nào ở hạng trung bình 4–20 trong lần nhập gần nhất.", [WEBM]);
    return out(R.length + " từ khóa đang gần lên top (hạng 4–20). Nên làm trước:\n" + R.slice(0, 5).map(function (r) { return "- " + r.k + ": hạng " + (+r.p).toFixed(1).replace(".", ",") + ", " + fmt(r.i) + " lượt hiển thị, " + fmt(r.c) + " click"; }).join("\n") + "\n\nXếp theo lượt hiển thị. Đây là nhóm đáng làm trước, không bảo đảm sẽ lên top.", [WEBM, { t: "Keyword Research", go: "#keywords" }]);
  }
  function kwchange(d) {
    var Q = d.queries || [], P = {}; (d.queriesPrev || []).forEach(function (r) { P[r.k] = r; });
    if (!Q.length || !(d.queriesPrev || []).length) return out("Cần ít nhất 2 lần nhập số liệu truy vấn Search Console để so thứ hạng. Hiện mới có " + (Q.length ? "1" : "0") + " lần.", [WEBM]);
    var R = Q.filter(function (r) { return P[r.k]; }).map(function (r) { return { k: r.k, p: +r.p, p0: +P[r.k].p, d: +P[r.k].p - +r.p }; });
    var up = R.filter(function (r) { return r.d >= 0.5; }).sort(function (a, b) { return b.d - a.d; }).slice(0, 3), dn = R.filter(function (r) { return r.d <= -0.5; }).sort(function (a, b) { return a.d - b.d; }).slice(0, 3);
    var f = function (x) { return String(Math.round(x * 10) / 10).replace(".", ","); }, line = function (r) { return "- " + r.k + ": hạng " + f(r.p0) + " → " + f(r.p); };
    return out((dn.length ? "Tụt hạng nhiều nhất: " + dn[0].k + "." : "Không có từ khóa nào tụt hạng rõ.") + "\nLên hạng:\n" + (up.length ? up.map(line).join("\n") : "- Không có") + "\nXuống hạng:\n" + (dn.length ? dn.map(line).join("\n") : "- Không có") + "\n\nSo hạng trung bình giữa 2 lần nhập gần nhất. Con số này có thể khác khi bạn tự tìm.", [WEBM]);
  }
  function priority(d, c) {
    var T = d.tasks;
    if (T && T.length) {
      var L = T.slice(0, 3).map(function (x, i) { return (i + 1) + ". " + x.title + (x.due ? " (hạn " + dm(x.due) + ")" : ""); }), extra = [];
      if (c.overdue) extra.push(c.overdue + " bài viết quá hạn"); if (c.lostLinks) extra.push(c.lostLinks + " backlink bị gỡ");
      return out("Nên làm trước (theo Action Plan, " + (d.tasksN || T.length) + " việc đang mở):\n" + L.join("\n") + (extra.length ? "\nNgoài ra có " + extra.join(", ") + "." : ""), [{ t: "Action Plan", go: "#action" }]);
    }
    var L2 = [], k = [];
    if (c.jobs) { L2.push(c.jobs + " việc cần làm"); k.push({ t: "Action Plan", go: "#action" }); }
    if (c.overdue) { L2.push(c.overdue + " bài viết quá hạn"); k.push({ t: "Bảng bài viết", go: "#cs_board" }); }
    if (c.lostLinks) { L2.push(c.lostLinks + " backlink bị gỡ"); k.push({ t: "Backlinks", go: "#cs_links" }); }
    return L2.length ? out("Hôm nay có " + L2.join(", ") + ".", k) : out("Action Plan chưa có việc mở và không có việc gấp. Bạn có thể chạy audit hoặc viết bài mới.", [{ t: "Audit website", go: "#audit" }]);
  }
  function overview(d, c, per) {
    var L = [];
    if (c.score != null) { var w = d.groups ? Object.keys(d.groups).filter(function (g) { return d.groups[g] != null; }).sort(function (a, b) { return d.groups[a] - d.groups[b]; })[0] : null; L.push("- Điểm GEO: " + c.score + "/100" + (w ? ", nhóm thấp nhất: " + w + " (" + d.groups[w] + ")" : "")); }
    else L.push("- Chưa có điểm GEO (chưa chạy audit).");
    var nj = d.tasksN != null ? d.tasksN : c.jobs; if (nj != null) L.push("- Action Plan: " + nj + " việc đang mở");
    if (c.overdue != null) L.push("- Bài viết quá hạn: " + c.overdue);
    if (c.lostLinks != null) L.push("- Backlink bị gỡ: " + c.lostLinks);
    var D = (d.dates || []).slice().sort(function (a, b) { return a.k < b.k ? -1 : 1; });
    if (D.length >= 14) { var n = Math.min(28, Math.floor(D.length / 2)), a = sum(D.slice(-n)), b = sum(D.slice(-2 * n, -n)); L.push("- Click " + n + " ngày gần nhất: " + fmt(a.c) + " (" + pct(a.c, b.c) + " so kỳ trước)"); }
    else L.push("- Chưa có số liệu Search Console để xem traffic.");
    var H0 = []; if (c.score != null) H0.push("điểm GEO " + c.score + "/100"); if (D.length >= 14) H0.push("click " + pct(a.c, b.c) + " so với kỳ trước");
    return out((H0.length ? "Tình hình dự án: " + H0.join(", ") + "." : "Dự án chưa có đủ dữ liệu để đánh giá.") + "\n" + L.join("\n"), [{ t: "Tổng quan", go: "#overview" }, { t: "Action Plan", go: "#action" }]);
  }

  /* ---------- đợt C ---------- */
  var SAMPLE_X = "Dự án mẫu không có dữ liệu quét website nên chưa phân tích được phần này. Trên dự án thật, hãy quét website ở trang Crawled Pages trước.";
  function cannibal(d) {
    if (d.canState === "sample") return out(SAMPLE_X, [{ t: "Cannibalization", go: "#cannibal" }]);
    if (d.canState !== "ok") return out("App chưa phân tích Cannibalization cho dự án này. Mở trang Cannibalization (sau khi đã quét website) để app tính, rồi hỏi lại Geno nhé.", [{ t: "Mở Cannibalization", go: "#cannibal" }]);
    var C = d.canClusters || []; if (!C.length) return out("Chưa thấy nhóm trang nào trùng ý định trong lần phân tích gần nhất.", [{ t: "Cannibalization", go: "#cannibal" }]);
    var real = C.filter(function (c) { return c.level === "real"; }), top = real.concat(C.filter(function (c) { return c.level !== "real"; })).slice(0, 3);
    return out(C.length + " nhóm trang có dấu hiệu trùng nhau, " + real.length + " nhóm đang tranh từ khóa thật.\n" + top.map(function (c) { return "- " + c.main + ": " + c.n + " trang" + (c.level === "real" ? " (đang tranh từ khóa)" : " (mới là dấu hiệu)"); }).join("\n") + "\n\nĐây là dấu hiệu cần xem, chưa phải kết luận. So nội dung và vai trò từng trang trước khi gộp hay chuyển hướng.", [{ t: "Mở Cannibalization", go: "#cannibal" }]);
  }
  function gaps(d) {
    if (d.canState === "sample") return out(SAMPLE_X, [{ t: "Topical Map", go: "#topicmap" }]);
    var G0 = d.gaps; if (!G0) return out("Chưa có Topical Map cho dự án này. Mở trang Topical Map (sau khi quét website) để app tìm chủ đề còn thiếu.", [{ t: "Mở Topical Map", go: "#topicmap" }]);
    if (!G0.length) return out("Topical Map chưa thấy chủ đề nào còn thiếu bài.", [{ t: "Topical Map", go: "#topicmap" }]);
    var R = G0.slice().sort(function (a, b) { return (b.imp || 0) - (a.imp || 0); });
    return out(R.length + " chủ đề còn thiếu hoặc chưa đủ bài. Nên xem trước:\n" + R.slice(0, 5).map(function (g) { return "- " + g.q + (g.imp ? " (" + fmt(g.imp) + " lượt hiển thị)" : ""); }).join("\n") + "\n\nXếp theo lượt hiển thị. Chỉ viết chủ đề khách thật sự cần, không cần lấp mọi nhánh.", [{ t: "Mở Topical Map", go: "#topicmap" }, { t: "Bảng bài viết", go: "#cs_board" }]);
  }
  function ilinks(d) {
    if (d.canState === "sample") return out(SAMPLE_X, [{ t: "Internal Links", go: "#links" }]);
    var L = d.il; if (!L || !L.pages) return out("Chưa có dữ liệu quét website nên chưa phân tích được liên kết nội bộ. Quét ở trang Crawled Pages trước nhé.", [{ t: "Crawled Pages", go: "#pages" }]);
    var low = (L.low || []).slice(0, 3);
    return out((L.orphans.length ? "Có " + L.orphans.length + " trang chưa được trang nào trỏ link tới." : "Không có trang nào bị bỏ sót link.") + "\n- " + L.orphans.length + " trang mồ côi" + (L.orphans.length ? " (ví dụ " + L.orphans.slice(0, 2).map(short).join(", ") + ")" : "") + "\n- " + (L.lowN != null ? L.lowN : (L.low || []).length) + " trang chỉ có 1–2 link vào" + (low.length ? ": " + low.map(function (p) { return short(p.url) + " (" + p.inN + ")"; }).join(", ") : "") + "\n- " + fmt(L.broken || 0) + " URL link hỏng\n\nTính trên " + fmt(L.pages) + " trang đã quét. Quét mẫu thì số mồ côi có thể cao hơn thực tế.", [{ t: "Mở Internal Links", go: "#links" }]);
  }
  var ANL = { brand: "Thương hiệu", url: "URL", partial: "Một phần từ khóa", exact: "Đúng từ khóa", generic: "Chung chung", other: "Khác" };
  function anchor(d) {
    var A = d.anchor; if (!A || !A.n) return out("Chưa có backlink nào (không tính link bị gỡ) để tính tỉ lệ anchor. Nhập backlink ở trang Backlinks nhé.", [{ t: "Backlinks", go: "#cs_links" }]);
    var P = A.pct || {}, L = Object.keys(ANL).filter(function (k) { return P[k]; }).map(function (k) { return "- " + ANL[k] + ": " + P[k] + "%"; });
    return out("Tỉ lệ anchor của " + A.n + " backlink đang có:\n" + L.join("\n") + (A.warn && A.warn.length ? "\nCảnh báo của app: " + A.warn.join(" ") : "") + "\n\nMốc cảnh báo trong app là quy tắc nội bộ để rà soát, không phải tiêu chuẩn của Google.", [{ t: "Backlinks", go: "#cs_links" }]);
  }

  /* ---------- đợt D: tự nhắc khi có biến động ---------- */
  function alerts(d, c, seen, day) {
    d = d || {}; c = c || {}; day = day || new Date().toISOString().slice(0, 10);
    var S = seen && seen.d === day ? seen : { d: day, keys: [], lost: seen ? seen.lost : 0 }, L = [];
    var D = (d.dates || []).slice().sort(function (a, b) { return a.k < b.k ? -1 : 1; });
    if (D.length >= 14) { var a = sum(D.slice(-7)), b = sum(D.slice(-14, -7)); if (b.c >= 50) { var r = (a.c - b.c) / b.c; if (r <= -0.3) L.push({ key: "drop", text: "Click 7 ngày gần nhất giảm " + Math.round(-r * 100) + "% so với 7 ngày trước (" + fmt(b.c) + " → " + fmt(a.c) + ").", go: "#webm" }); else if (r >= 0.3) L.push({ key: "rise", text: "Click 7 ngày gần nhất tăng " + Math.round(r * 100) + "% so với 7 ngày trước 🎉", go: "#webm" }); } }
    if (c.lostLinks && c.lostLinks > (S.lost || 0)) L.push({ key: "lost", text: (c.lostLinks - (S.lost || 0)) + " backlink vừa bị gỡ.", go: "#cs_links" });
    if (c.overdue) L.push({ key: "overdue", text: c.overdue + " bài viết đã quá hạn.", go: "#cs_board" });
    L = L.filter(function (x) { return S.keys.indexOf(x.key) < 0; });
    return { list: L, seen: { d: day, keys: S.keys.concat(L.map(function (x) { return x.key; })), lost: c.lostLinks != null ? c.lostLinks : S.lost } };
  }

  /* ---------- đợt E ---------- */
  var f1 = function (x) { return String(Math.round(x * 10) / 10).replace(".", ","); };
  var pc = function (c, i) { return i ? (c / i * 100).toFixed(1).replace(".", ",") + "%" : "—"; };
  var daysBetween = function (a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 864e5); };
  var pth = function (u) { var p = short(String(u || "")).split(/[?#]/)[0].toLowerCase(); return p.length > 1 ? p.replace(/\/+$/, "") : p; };
  function gaOf(d) { var M = {}; (d.gaPages || []).forEach(function (r) { var k = pth(r.k), x = M[k] = M[k] || { s: 0, e: 0 }; x.s += +r.s || 0; x.e += +r.e || 0; }); return (d.gaPages || []).length ? M : null; }
  var gaTxt = function (x) { return x ? fmt(x.s) + " phiên, " + fmt(x.e) + " chuyển đổi (GA4)" : ""; };

  function fresh(d, today) {
    var S = d.src || {}, L = [], miss = [], T = today || new Date().toISOString().slice(0, 10);
    var src = function (name, x, where) {
      if (!x || !x.last) { L.push("- " + name + ": Chưa có"); miss.push(name + " (" + where + ")"); return; }
      var age = daysBetween(x.last, T), w = [];
      if (age > 7) w.push("dữ liệu cũ, cách hôm nay " + age + " ngày");
      if (x.days && x.days < 28) w.push("mới có " + x.days + " ngày, chưa đủ để so kỳ 28 ngày");
      L.push("- " + name + ": số liệu đến " + dm(x.last) + (x.days ? " (" + x.days + " ngày" + (x.n ? ", " + x.n + " lần nhập" : "") + ")" : "") + (w.length ? " — " + w.join("; ") : ""));
    };
    src("Search Console", S.gsc, "Web Analytics"); src("GA4", S.ga, "Web Analytics");
    if (S.crawl && S.crawl.pages) L.push("- Quét website: " + fmt(S.crawl.pages) + " trang"); else { L.push("- Quét website: Chưa có"); miss.push("dữ liệu quét (Crawled Pages)"); }
    if (S.links) L.push("- Backlinks: " + fmt(S.links) + " link đã nhập"); else { L.push("- Backlinks: Chưa có"); miss.push("backlink (Backlinks)"); }
    return out("Dữ liệu Geno đang dùng:\n" + L.join("\n") + (miss.length ? "\nCòn thiếu: " + miss.join(", ") + "." : "") + "\n\nGeno chỉ đọc số liệu bạn đã nhập, không tự lấy mới. Con số là quan sát; nguyên nhân Geno nêu luôn là giả thuyết cần kiểm tra.", [WEBM]);
  }

  function lookup(d, it) {
    var e = it && it.ent;
    if (!e) return out("Bạn muốn xem từ khóa hay trang nào? Gõ kèm tên, ví dụ: từ khóa “máy xúc mini” đang hạng mấy, hoặc trang /bang-gia sao rồi.", [WEBM]);
    var P = d.pairs || null;
    if (e.type === "kw") {
      var n = norm(e.k), find = function (A) { return (A || []).filter(function (r) { return norm(r.k) === n; })[0]; }, r = find(d.queries), r0 = find(d.queriesPrev);
      if (!r) return out("Không thấy từ khóa “" + e.k + "” trong dữ liệu Search Console" + ((d.queries || []).length ? " (lần nhập gần nhất có " + fmt(d.queries.length) + " truy vấn)" : "") + ". Có thể từ khóa chưa có lượt hiển thị, hoặc file nhập chỉ có các truy vấn hàng đầu.", [WEBM, { t: "Keyword Research", go: "#keywords" }]);
      var L = ["Từ khóa “" + r.k + "”: hạng " + f1(+r.p) + ", " + fmt(r.c) + " click, " + fmt(r.i) + " lượt hiển thị, CTR " + pc(r.c, r.i) + "."];
      if (r0) L.push("So lần nhập trước: hạng " + f1(+r0.p) + " → " + f1(+r.p) + ", click " + fmt(r0.c) + " → " + fmt(r.c) + ".");
      if (P) { var U = P.filter(function (x) { return norm(x.query) === n; }).sort(function (a, b) { return (b.impressions || 0) - (a.impressions || 0); });
        if (U.length) { L.push("URL đang xếp hạng:"); U.slice(0, 3).forEach(function (x) { L.push("- " + short(x.page) + ": " + fmt(x.impressions || 0) + " lượt hiển thị, hạng " + f1(+x.position || 0)); }); if (U.length >= 2) L.push("Có " + U.length + " URL cùng xếp hạng cho từ khóa này: nên xem trang Cannibalization."); }
        else L.push("File truy vấn × trang không có từ khóa này nên chưa biết URL nào xếp hạng."); }
      else L.push("Chưa có file truy vấn × trang nên chưa biết URL nào xếp hạng (nhập ở trang Cannibalization).");
      return out(L.join("\n"), [WEBM]);
    }
    var p = pth(e.k), fp = function (A) { return (A || []).filter(function (x) { return pth(x.k) === p; })[0]; }, g = fp(d.gscPages) || fp(d.pagesNow), g0 = fp(d.pagesPrev), ga = gaOf(d), gx = ga && ga[p];
    if (!g && !gx) return out("Không thấy trang " + p + " trong dữ liệu Search Console" + (ga ? " và GA4" : "") + ". Kiểm tra lại đường dẫn, hoặc trang chưa có lượt hiển thị.", [WEBM]);
    var L2 = [];
    if (g) { L2.push("Trang " + p + ": " + fmt(g.c) + " click, " + fmt(g.i) + " lượt hiển thị, CTR " + pc(g.c, g.i) + (g.p ? ", hạng trung bình " + f1(+g.p) : "") + "."); if (g0) L2.push("So kỳ trước" + (d.rng ? " " + d.rng : "") + ": click " + fmt(g0.c) + " → " + fmt(g.c) + " (" + pct(+g.c, +g0.c) + ")."); }
    else L2.push("Trang " + p + ": chưa có trong số liệu Search Console theo trang.");
    if (P) { var Qs = P.filter(function (x) { return pth(x.page) === p; }).sort(function (a, b) { return (b.impressions || 0) - (a.impressions || 0); }).slice(0, 3); if (Qs.length) L2.push("Truy vấn chính: " + Qs.map(function (x) { return x.query + " (hạng " + f1(+x.position || 0) + ")"; }).join(", ") + "."); }
    L2.push(gx ? "GA4: " + gaTxt(gx) + "." : ga ? "GA4: không thấy trang này." : "Chưa có GA4 theo trang nên chưa biết phiên và chuyển đổi.");
    return out(L2.join("\n"), [WEBM]);
  }

  function diagnose(d, per) {
    var D = (d.dates || []).slice().sort(function (a, b) { return a.k < b.k ? -1 : 1; });
    if (!D.length) return out(MISS_GSC, [WEBM]);
    var n = per.days; if (D.length < 2 * n) { if (D.length < 14) return out("Số liệu Search Console mới có " + D.length + " ngày, chưa đủ để chẩn đoán (cần tối thiểu 14 ngày).", [WEBM]); n = Math.floor(D.length / 2); }
    var A = D.slice(-n), B = D.slice(-2 * n, -n), a = sum(A), b = sum(B), L = [], H = [], miss = [];
    var ctrA = a.i ? a.c / a.i : 0, ctrB = b.i ? b.c / b.i : 0, posA = a.i ? a.pw / a.i : 0, posB = b.i ? b.pw / b.i : 0, di = b.i ? (a.i - b.i) / b.i : 0, dct = ctrB ? (ctrA - ctrB) / ctrB : 0, dp = posA - posB, down = a.c < b.c;
    L.push("Quan sát " + n + " ngày gần nhất (" + dm(A[0].k) + "–" + dm(A[A.length - 1].k) + ") so với " + n + " ngày trước:");
    L.push("- Click " + fmt(b.c) + " → " + fmt(a.c) + " (" + pct(a.c, b.c) + "), lượt hiển thị " + pct(a.i, b.i) + ", CTR " + pc(b.c, b.i) + " → " + pc(a.c, a.i) + ", hạng " + f1(posB) + " → " + f1(posA));
    var W = [];
    if (Math.abs(di) >= 0.15) W.push("lượt hiển thị " + (di < 0 ? "giảm " : "tăng ") + Math.round(Math.abs(di) * 100) + "%" + (di < 0 ? ": web ít xuất hiện hơn trên Google" : ""));
    if (Math.abs(dct) >= 0.15) W.push("CTR " + (dct < 0 ? "giảm " : "tăng ") + Math.round(Math.abs(dct) * 100) + "%" + (dct < 0 ? ": người tìm vẫn thấy web nhưng ít bấm hơn" : ""));
    if (Math.abs(dp) >= 1) W.push("hạng trung bình " + (dp > 0 ? "tụt " : "lên ") + f1(Math.abs(dp)) + " bậc");
    L.push("Biến động nằm ở: " + (W.length ? W.join("; ") : "không có thay đổi lớn ở hiển thị, CTR hay hạng") + ".");
    /* từ khóa góp phần */
    var Q = d.queries || [], Q0 = {}; (d.queriesPrev || []).forEach(function (r) { Q0[norm(r.k)] = r; });
    if (Q.length && (d.queriesPrev || []).length) {
      var R = Q.map(function (r) { var o = Q0[norm(r.k)]; return o ? { k: r.k, c: +r.c, c0: +o.c, dc: +r.c - +o.c } : null; }).filter(Boolean).filter(function (r) { return down ? r.dc < 0 : r.dc > 0; }).sort(function (x, y) { return down ? x.dc - y.dc : y.dc - x.dc; }).slice(0, 3);
      if (R.length) L.push("Từ khóa " + (down ? "mất" : "thêm") + " click nhiều nhất (so 2 lần nhập):\n" + R.map(function (r) { return "- " + r.k + ": " + fmt(r.c0) + " → " + fmt(r.c); }).join("\n"));
    } else miss.push("2 lần nhập truy vấn");
    /* trang góp phần + GA4 */
    var ga = gaOf(d);
    if ((d.pagesNow || []).length && (d.pagesPrev || []).length) {
      var PR = pairPages(d).filter(function (r) { return down ? r.dc < 0 : r.dc > 0; }).sort(function (x, y) { return down ? x.dc - y.dc : y.dc - x.dc; }).slice(0, 3);
      if (PR.length) L.push("Trang " + (down ? "mất" : "thêm") + " click nhiều nhất:\n" + PR.map(function (r) { var g = ga && ga[pth(r.k)]; return "- " + short(r.k) + ": " + fmt(r.c0) + " → " + fmt(r.c) + (g ? " · " + gaTxt(g) : ""); }).join("\n") + (ga ? "\nTrang nhiều phiên và chuyển đổi GA4 hơn nên xử lý trước." : "\nChưa có GA4 theo trang nên chưa xếp được theo giá trị kinh doanh."));
    } else miss.push("số liệu theo trang 2 kỳ");
    /* ngày bất thường */
    var odd = [];
    for (var x = D.length - n; x < D.length; x++) { if (x < 28) continue; var prev = D.slice(x - 28, x).map(function (r) { return +r.c || 0; }).sort(function (p, q) { return p - q; }), med = prev[14]; if (med >= 5 && (+D[x].c || 0) < 0.6 * med) odd.push(D[x]); }
    if (odd.length) L.push("Ngày bất thường (click dưới 60% mức thường): " + odd.slice(0, 3).map(function (r) { return dm(r.k) + " (" + fmt(r.c) + " click)"; }).join(", ") + (odd.length > 3 ? " và " + (odd.length - 3) + " ngày khác" : "") + ".");
    /* GA4 cùng chiều? */
    var G0 = d.gaDates || [];
    if (G0.length) {
      var inR = function (k, R0) { return k >= R0[0].k && k <= R0[R0.length - 1].k; }, sA = 0, sB = 0;
      G0.forEach(function (r) { if (inR(r.k, A)) sA += +r.s || 0; else if (inR(r.k, B)) sB += +r.s || 0; });
      if (sB) { var gr = (sA - sB) / sB; L.push("GA4: phiên " + (Math.abs(gr) < 0.1 ? "không giảm đáng kể (" + pct(sA, sB) + ")" + (down ? "; Search Console giảm mà GA4 không giảm thì kiểm tra cách đo hoặc kênh khác đang bù" : "") : (gr < 0 ? "cũng giảm " : "tăng ") + pct(sA, sB)) + "."); }
    } else miss.push("GA4 (để biết phiên và chuyển đổi)");
    /* giả thuyết */
    if (down) {
      if (di <= -0.15 || dp >= 1) { H.push("Mất hạng ở một số từ khóa: hỏi “từ khóa nào tụt hạng”."); H.push("Trang bị lỗi index hoặc kỹ thuật: xem Search Console › Trang và lần quét gần nhất."); H.push("Nhu cầu tìm kiếm theo mùa: so cùng kỳ năm trước nếu có số liệu."); }
      if (dct <= -0.15) { H.push("Tiêu đề, mô tả kém hấp dẫn hoặc bị Google viết lại: xem lại title, meta của trang mất click."); H.push("Kết quả tìm kiếm có thêm AI Overview, quảng cáo, đoạn trích: tự tìm vài từ khóa chính để xem."); }
      if (odd.length) H.push("Giảm đột ngột theo ngày: kiểm tra website có lỗi, đổi giao diện, robots.txt hay máy chủ vào ngày đó; đối chiếu lịch cập nhật thuật toán của Google.");
      if (!H.length) H.push("Mức giảm nhỏ, có thể là dao động bình thường: theo dõi thêm 1–2 tuần.");
    } else H.push("Nên ghi lại việc đã làm gần đây để biết điều gì đang hiệu quả.");
    if (miss.length) L.push("Còn thiếu để chẩn đoán kỹ hơn: " + miss.join(", ") + ".");
    L.push("Hỏi tiếp: “trang nào giảm”, “từ khóa nào tụt hạng”, hoặc tra một từ khóa / URL cụ thể.");
    var pcA = b.c ? Math.round(Math.abs(a.c - b.c) / b.c * 100) : 0, flat = pcA < 5;
    var why = di <= -0.15 || dp >= 1 ? "web ít hiện hơn trên Google" : dct <= -0.15 ? "web vẫn hiện nhưng ít người bấm hơn" : "";
    var top = (flat ? "Traffic gần như không đổi." : "Click " + (down ? "giảm " : "đang tăng ") + pcA + "% so với " + n + " ngày trước" + (down && why ? ", chủ yếu vì " + why : "") + ".") +
      (down ? "\nGiả thuyết cần kiểm tra (chưa phải kết luận):\n" : "\n") + H.slice(0, 3).map(function (h) { return "- " + h; }).join("\n");
    if (H.length > 3) L.push("Kiểm tra thêm:\n" + H.slice(3).map(function (h) { return "- " + h; }).join("\n"));
    return out(top + "\n\n" + L.join("\n"), [WEBM]);
  }

  function lowctr(d) {
    var Q = d.queries || [], Pg = (d.gscPages || []).length ? d.gscPages : d.pagesNow || [];
    if (!Q.length && !Pg.length) return out("Chưa có số liệu Search Console theo truy vấn hoặc theo trang. Bạn nhập ở trang Web Analytics nhé.", [WEBM]);
    var t = sum((d.dates || []).length ? d.dates : Q.length ? Q : Pg), site = t.i ? t.c / t.i : 0, ga = gaOf(d);
    var pick = function (A) { return A.filter(function (r) { return +r.i >= 100 && +r.p > 0 && +r.p <= 15 && +r.c / +r.i < site / 2; }).map(function (r) { return { r: r, lost: +r.i * (site - +r.c / +r.i) }; }).sort(function (a, b) { return b.lost - a.lost; }); };
    var line = function (x, isP) { var r = x.r, g = isP && ga && ga[pth(r.k)]; return "- " + (isP ? short(r.k) : r.k) + ": " + fmt(r.i) + " lượt hiển thị, CTR " + pc(r.c, r.i) + ", hạng " + f1(+r.p) + ", bỏ lỡ khoảng " + fmt(x.lost) + " click" + (g ? " · " + gaTxt(g) : ""); };
    var A = pick(Q), B = pick(Pg), nl = A.length + B.length, L = [nl ? "Có " + nl + " mục nhiều người thấy nhưng ít người bấm." : "Không có mục nào nhiều hiển thị mà ít click."];
    if (nl && Q.length) L.push(A.length ? "Từ khóa:\n" + A.slice(0, 3).map(function (x) { return line(x, false); }).join("\n") : "Từ khóa: không có mục nào.");
    if (nl && Pg.length) L.push(B.length ? "Trang:\n" + B.slice(0, 3).map(function (x) { return line(x, true); }).join("\n") : "Trang: không có mục nào.");
    L.push((nl ? "Nên sửa tiêu đề và mô tả của các mục này trước." : "- Tiêu đề và mô tả hiện chưa có gì đáng lo.") + "\n\nCTR trung bình của web: " + pc(t.c, t.i) + ". Lọc mục từ 100 lượt hiển thị, hạng ≤ 15, CTR dưới một nửa mức trung bình. Số click bỏ lỡ là ước tính, chỉ để xếp thứ tự.");
    return out(L.join("\n"), [WEBM]);
  }

  function analyze(id, d, per, c, it, today) {
    if (id === "fresh") return fresh(d || {}, today);
    if (id === "lookup") return lookup(d || {}, it);
    if (id === "diagnose") return diagnose(d || {}, per || { days: 28 });
    if (id === "lowctr") return lowctr(d || {});
    if (id === "cannibal") return cannibal(d || {});
    if (id === "gaps") return gaps(d || {});
    if (id === "ilinks") return ilinks(d || {});
    if (id === "anchor") return anchor(d || {});
    d = d || {}; c = c || {}; per = per || { days: 28 };
    if (id === "traffic") return traffic(d, per);
    if (id === "pages") return pages(d, d.rng);
    if (id === "decay") return decay(d, d.rng);
    if (id === "striking") return striking(d);
    if (id === "kwchange") return kwchange(d);
    if (id === "priority") return priority(d, c);
    if (id === "overview") return overview(d, c, per);
    return null;
  }

  G.GenoData = { INTENTS: INTENTS, norm: norm, detect: detect, isWhy: isWhy, period: period, analyze: analyze, alerts: alerts };
})(window.GEO = window.GEO || {});
