/* Bé Geno — linh vật trợ lý nội bộ (16/12/2026). Thiết kế: docs/TRO-LY-GENO.md */
(function (G) {
  "use strict";
  var POSES = { original: "01-original", explorer: "02-explorer", techbot: "03-techbot", stargazer: "04-stargazer", geodetic: "05-geodetic", speedy: "06-speedy", sleepy: "07-sleepy", chef: "08-chef", creative: "09-creative", plant: "10-plant", super: "11-super", celebration: "12-celebration", musician: "13-musician", detective: "14-detective", sports: "15-sports", scientist: "16-scientist", builder: "17-builder", photographer: "18-photographer", painter: "19-painter", gamer: "20-gamer", cozytea: "21-cozytea", rain: "22-rain", gardener: "23-gardener", pilot: "24-pilot", doctor: "25-doctor", firefighter: "26-firefighter", baking: "27-baking", magician: "28-magician", scuba: "29-scuba", officer: "30-officer", surfer: "31-surfer", camping: "32-camping", farmer: "33-farmer", astronomer: "34-astronomer", bookworm: "35-bookworm", drummer: "36-drummer", barista: "37-barista", athlete: "38-athlete", sherlock: "39-sherlock", ninja: "40-ninja", fisherman: "41-fisherman", safari: "42-safari", nurse: "43-nurse", rocker: "44-rocker", postman: "45-postman", soccer: "46-soccer", ballerina: "47-ballerina", inventor: "48-inventor" };
  /* 16/12/2026: mỗi lần đổi trang lấy 1 bé từ "túi" xáo ngẫu nhiên; hết túi mới xáo lại, bé đầu túi mới ≠ bé vừa hiện. Sleepy chỉ dùng khi ngủ. */
  var RAND = Object.keys(POSES).filter(function (k) { return k !== "sleepy"; });
  function nextPick(bag, last, rnd) {
    rnd = rnd || Math.random; bag = (bag || []).filter(function (p) { return RAND.indexOf(p) >= 0 && p !== last; });
    if (!bag.length) { bag = RAND.filter(function (p) { return p !== last; }); for (var i = bag.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), x = bag[i]; bag[i] = bag[j]; bag[j] = x; } }
    return { pose: bag[0], bag: bag.slice(1) };
  }
  var MOOD = { good: "celebration", bad: "original", done: "super", night: "sleepy" };
  /* 16/12/2026: bật/tắt trong Cài đặt, nhớ ở localStorage geno-on (mặc định bật) */
  function readOn() { try { return JSON.parse(localStorage.getItem("geno-on")) !== false; } catch (e) { return true; } }
  var ON = readOn();
  var IDLE = 180000;
  function pose(area, st, now) {
    st = st || {}; now = now || Date.now();
    if (st.busy) return "techbot";
    if (st.ev && st.ev.until > now && MOOD[st.ev.mood]) return MOOD[st.ev.mood];
    if (st.idleSince && now - st.idleSince >= IDLE) return "sleepy";
    return POSES[st.cur] ? st.cur : "original";
  }
  function touch(st, now, onGeno) { now = now || Date.now(); if (!onGeno && st.idleSince && now - st.idleSince >= IDLE) return false; st.idleSince = now; return true; }
  function greet(h) { return h < 11 ? "Chào buổi sáng!" : h < 14 ? "Chào buổi trưa!" : h < 18 ? "Chào buổi chiều!" : "Chào buổi tối!"; }
  function tips(f) {
    f = f || {}; var out = [];
    if (f.lostLinks > 0) out.push({ text: f.lostLinks + " backlink bị gỡ", go: "#cs_links", mood: "bad" });
    if (f.overdue > 0) out.push({ text: f.overdue + " bài viết quá hạn", go: "#cs_board", mood: "bad" });
    if (f.jobs > 0) out.push({ text: f.jobs + " việc cần làm", go: "#action", mood: "" });
    if (!out.length) out.push({ text: "Không có việc gấp. Nghỉ tay chút nhé!", go: "", mood: "calm" });
    return out.slice(0, 3);
  }
  function canNudge(n, last, now) { return (n || 0) < 3 && (!last || (now || Date.now()) - last >= 90000); }
  function src(p) { return "assets/geno/" + (POSES[p] || POSES.original) + ".webp?v=12"; }

  /* ---------- Khung chat: việc đang xử lý (docs/TRO-LY-GENO.md) ---------- */
  function jobsApply(list, a, now) {
    list = (list || []).slice(); now = now || Date.now();
    var i = -1; list.forEach(function (j, k) { if (j.id === a.id) i = k; });
    if (a.t === "start") { if (i >= 0) list.splice(i, 1); list.unshift({ id: a.id, name: a.name || "Đang xử lý", total: a.total || 0, done: 0, go: a.go || "", stop: !!a.stop, retry: !!a.retry, status: "running", start: now }); }
    else if (i >= 0 && a.t === "tick") { var j = Object.assign({}, list[i]); if (a.done != null) j.done = a.done; if (a.total) j.total = a.total; list[i] = j; }
    else if (i >= 0 && a.t === "end") { var e = Object.assign({}, list[i], { status: a.ok ? "done" : "error", ok: !!a.ok, text: a.text || "", end: now }); if (a.go) e.go = a.go; list.splice(i, 1); list.unshift(e); }
    var run = list.filter(function (j) { return j.status === "running"; }), old = list.filter(function (j) { return j.status !== "running"; }).slice(0, 10);
    return run.concat(old);
  }
  function eta(j, now) { if (!j || !j.total || (j.done || 0) < 3 || j.done >= j.total) return null; return Math.round(((now || Date.now()) - j.start) / j.done * (j.total - j.done)); }
  function fmtEta(ms) { if (ms == null) return ""; var s = Math.ceil(ms / 1000); return s < 60 ? "còn ~" + s + " giây" : "còn ~" + Math.ceil(s / 60) + " phút"; }

  /* ---------- Khung chat: hỏi Geno (nội bộ, theo từ khóa) ---------- */
  var GLOSS = {
    "anchor": "Anchor là chữ được gắn link. Nên trộn tên thương hiệu, URL và cụm chung; anchor đúng từ khóa không nên quá 30%.",
    "nofollow": "Nofollow là link báo Google không truyền uy tín. Vẫn có ích cho thương hiệu và lượt truy cập.",
    "backlink": "Backlink là link từ website khác trỏ về web của bạn. Link sống, dofollow, từ trang liên quan là tốt nhất.",
    "cannibalization": "Cannibalization là khi nhiều trang của bạn cùng nhắm một từ khóa và tranh nhau thứ hạng.",
    "entity": "Entity là thực thể (thương hiệu, người, sản phẩm) mà Google và AI nhận ra. Thông tin thống nhất giúp AI nhắc đúng về bạn.",
    "geo": "GEO (Generative Engine Optimization) là tối ưu để AI như ChatGPT, Gemini nhắc đến và trích dẫn website của bạn.",
    "schema": "Schema là đoạn dữ liệu có cấu trúc trong trang, giúp Google và AI hiểu trang nói về gì.",
    "topical map": "Topical map là sơ đồ chủ đề: chủ đề chính, các chủ đề con và bài viết cho từng nhánh.",
    "striking distance": "Striking distance là từ khóa đang ở hạng 4–20: đẩy thêm một chút là lên trang đầu.",
    "e-e-a-t": "E-E-A-T là Kinh nghiệm, Chuyên môn, Uy tín, Tin cậy — tiêu chí Google dùng để đánh giá chất lượng nội dung."
  };
  var NAV = [];
  function fold(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/\s+/g, " ").trim(); }
  function setNav(list) { NAV = (list || []).map(function (n) { return { id: n[0], name: n[1], keys: fold(n[0].replace(/^cs_/, "").replace(/_/g, " ") + " " + n[1] + " " + (n[2] || "")) }; }); }
  var STOP = { la: 1, gi: 1, cua: 1, the: 1, nao: 1, sao: 1, co: 1, khong: 1, nen: 1, lam: 1, cho: 1, va: 1, voi: 1, minh: 1, toi: 1, ban: 1, nhu: 1, de: 1, duoc: 1, mot: 1, cac: 1, nhung: 1, bao: 1, nhieu: 1, o: 1, dau: 1, thi: 1, ma: 1, a: 1, oi: 1, nhe: 1, vay: 1, hay: 1 };
  function norm(q) { return fold(q).replace(/[?!,;:()"'“”]/g, " ").replace(/\s+/g, " ").trim(); }
  function kbSearch(q, kb) {
    kb = kb || G.GenoKB || []; var s = " " + norm(q) + " ", all = norm(q).split(" "), words = all.filter(function (w) { return w.length > 1 && !STOP[w]; }), best = null;
    if (!words.length) return null;
    /* có từ t trong câu: trùng hẳn, hoặc từ trong câu bắt đầu bằng t (t ≥ 4 ký tự: backlinks → backlink) */
    var has = function (t) { return all.some(function (w) { return w === t || (t.length >= 4 && w.indexOf(t) === 0); }); };
    kb.forEach(function (e) {
      var sc = 0;
      e.k.forEach(function (p) {
        var pt = p.split(" ");
        if (s.indexOf(" " + p + " ") >= 0) sc += pt.length >= 2 ? 2 * pt.length : 3; /* cụm càng dài càng nặng ký */
        else if (pt.length >= 2 && pt.every(has)) sc += 2;
        else if (pt.length === 1 && p.length >= 4 && has(p)) sc += 2;
      });
      if (!sc) return; var qw = norm(e.q).split(" "); words.forEach(function (w) { if (qw.some(function (x) { return x === w || (w.length >= 4 && x.indexOf(w) === 0) || (x.length >= 4 && w.indexOf(x) === 0); })) sc += 1; });
      if (!best || sc > best.sc) best = { e: e, sc: sc };
    });
    return best && best.sc >= 3 ? best : null;
  }
  /* 23/12/2026: câu nối tiếp ghép với câu trước (docs/TRO-LY-GENO.md, "Hiểu câu hỏi tốt hơn") */
  function answer(q, c) {
    c = c || {}; var N = G.GenoNLU; if (!N || !N.follow(q)) return answer1(q, c);
    if (!c.prev) return { text: "Bạn đang hỏi về việc nào? Bạn viết rõ hơn một chút nhé, ví dụ \"Vì sao traffic giảm?\".", links: [], ask: [] };
    var a = answer1(c.prev, c), b = answer1(c.prev + " " + q, c);
    if (b.text !== a.text && !b.ask && !b.none) return b;
    var L = (a.rel || []).slice(0, 3); return L.length ? { text: "Về câu vừa rồi, bạn muốn xem tiếp phần nào?", links: [], ask: [], rel: L } : { text: "Geno chưa có thêm thông tin về câu vừa rồi. Bạn hỏi rõ hơn một chút nhé.", links: a.links || [], ask: [] };
  }
  function kbAns(e) { var KB = G.GenoKB || []; return { id: e.id, text: e.a, more: e.more, links: e.go ? [{ t: "Mở trang liên quan", go: e.go }] : [], rel: e.rel.map(function (id) { return KB.filter(function (x) { return x.id === id; })[0]; }).filter(Boolean).slice(0, 4).map(function (x) { return x.q; }) }; }
  function answer1(q, c) {
    c = c || {}; var s = fold(q), out = function (text, links, none) { var o = { text: text, links: links || [] }; if (none) o.none = true; return o; };
    if (!s) return out("Bạn muốn hỏi gì? Thử một câu gợi ý bên dưới nhé.");
    var numQ = (/diem|score/.test(s) && (/geo|web|score|cua minh|hien tai|du an/.test(s) || s.split(" ").length <= 5) && !/tinh|cach|the nao|tang|cai thien|nang|la gi|thap|keo|kieu gi|lam sao/.test(s)) || (/link/.test(s) && /\b(go|mat|lost|chet)\b|bien mat/.test(s) && !/kieu gi|mat hang|doi link|cach|the nao|lam sao|co sao|noi bo/.test(s)) || /bao nhieu (backlink|link)|qua han|tre han/.test(s);
    /* 16/12/2026: câu hỏi số liệu dự án (docs/GENO-SO-LIEU.md) — nhận ý định trước, câu kiến thức đi tiếp xuống kho */
    var GD = G.GenoData, it = !numQ && GD ? GD.detect(q, c.data) : null, N = G.GenoNLU, D = null;
    if (!numQ && N && !(it && it.ent)) { D = N.decide(q);
      if (D.go) { var gid = D.go.id; if (gid.charAt(0) === "#") it = it && it.id === "diagnose" && /^#(traffic|pages|decay|overview|kwchange)$/.test(gid) ? it : { id: gid.slice(1), name: D.go.q, sc: 9 }; else { return kbAns((G.GenoKB || []).filter(function (x) { return x.id === gid; })[0]); } }
      else if (it && !(D.list || []).some(function (x, i) { return x.id === "#" + it.id && (i === 0 || it.sc >= 4) && x.cov >= 0.3; })) it = null; }
    if (it) { var r = GD.analyze(it.id, c.data || {}, GD.period(q), c, it); if (GD.isWhy(q)) r.text += (r.text.indexOf("\n\n") >= 0 ? "\n" : "\n\n") + "Đây là số liệu quan sát được; nguyên nhân cần kiểm tra thêm (kỹ thuật, nội dung, đối thủ, mùa vụ), Geno không kết luận chắc chắn."; var tk = taskFrom(it.id, r); if (tk) r.task = tk; r.id = it.id; return r; }
    if (!numQ) {
      var hit = kbSearch(q); if (hit && N && (hit.sc < 6 || !D || !(D.list || []).some(function (x) { return x.id === hit.e.id && x.cov >= 0.5; }))) hit = null; /* khớp yếu → để bước hỏi lại quyết định */
      if (hit) return kbAns(hit.e);
    }
    if (/la gi|nghia|giai thich|the nao la|khai niem/.test(s)) {
      var g = Object.keys(GLOSS).filter(function (t) { return s.indexOf(fold(t)) >= 0 || (t === "e-e-a-t" && /eeat|e e a t/.test(s)) || (t === "cannibalization" && /an thit|canibal/.test(s)); })[0];
      if (g) return out(GLOSS[g]);
    }
    if (numQ && /diem|score/.test(s) && !/tinh|cach|the nao|tang|cai thien|nang|la gi/.test(s)) return c.score != null ? out("Điểm GEO hiện tại: " + c.score + "/100.", [{ t: "Tổng quan", go: "#overview" }, { t: "Audit website", go: "#audit" }]) : out("Chưa có điểm GEO. Hãy chạy audit trước nhé.", [{ t: "Audit website", go: "#audit" }]);
    if (numQ && /link/.test(s) && /go|mat|lost|chet|bien mat/.test(s)) return out(c.lostLinks ? "Có " + c.lostLinks + " backlink bị gỡ." : "Không có backlink nào bị gỡ.", [{ t: "Backlinks", go: "#cs_links" }]);
    if (/qua han|tre han/.test(s)) return out(c.overdue ? "Có " + c.overdue + " bài viết quá hạn." : "Không có bài nào quá hạn.", [{ t: "Bảng bài viết", go: "#cs_board" }]);
    if (/backlink|bao nhieu link/.test(s) && c.liveLinks != null) return out("Đang có " + c.liveLinks + " backlink sống" + (c.lostLinks ? ", " + c.lostLinks + " bị gỡ" : "") + ".", [{ t: "Backlinks", go: "#cs_links" }]);
    var navVerb = /\b(mo|di toi|den trang|trang|xem|o dau|vao|tim)\b/.test(s);
    var words = s.replace(/\b(mo|di toi|den|trang|xem|o dau|vao|cho|minh|toi|tim)\b/g, " ").split(" ").filter(function (w) { return w.length >= 3; });
    var hits = NAV.map(function (n) { return { n: n, sc: words.filter(function (w) { return n.keys.indexOf(w) >= 0; }).length }; }).filter(function (h) { return h.sc > 0 && (navVerb || s.indexOf(fold(h.n.name)) >= 0); }).sort(function (a, b) { return b.sc - a.sc; }).slice(0, 3);
    /* 23/12/2026: chỉ mở trang khi câu ngắn và gọi đúng tên trang; tránh "mở", "tin" trong câu lạc đề trùng tên trang */
    if (G.GenoNLU) { var fs = " " + s + " "; hits = hits.filter(function (h) { return fs.indexOf(" " + fold(h.n.name) + " ") >= 0 || (words.length <= 3 && words.every(function (w) { return (" " + h.n.keys + " ").indexOf(" " + w + " ") >= 0 || /^(giup|di|nhe|minh)$/.test(w); })); }); }
    if (D && D.ask && s.split(" ").length > 5) hits = [];
    if (hits.length) return out("Mình tìm thấy trang này:", hits.map(function (h) { return { t: "Đi tới " + h.n.name, go: "#" + h.n.id }; }));
    if (D && D.ask) return { text: D.ask.length > 1 ? "Ý bạn là câu nào dưới đây?" : "Ý bạn là câu này phải không?", links: [], ask: D.ask.map(function (x) { return x.id.replace("#", ""); }), rel: D.ask.map(function (x) { return x.q; }) };
    return out("Mình chưa hiểu câu này. Bạn thử hỏi ngắn hơn, hoặc chọn ở tab Câu hỏi có sẵn nhé.\n\n" + NOTE, [], true);
  }
  var SUG = { cs_links: ["Backlink nào bị gỡ?", "Có bao nhiêu backlink?", "Anchor là gì?"], audit: ["Điểm GEO bao nhiêu?", "Schema là gì?", "Hôm nay làm gì?"], cs_board: ["Bài nào quá hạn?", "Hôm nay làm gì?", "E-E-A-T là gì?"], cannibal: ["Cannibalization là gì?", "Hôm nay làm gì?", "Mở Keyword Research"], keywords: ["Striking distance là gì?", "Mở Topical Map", "Hôm nay làm gì?"], entity: ["Entity là gì?", "GEO là gì?", "Điểm GEO bao nhiêu?"] };
  var NOTE = "Geno chỉ có thể giúp bạn nội dung liên quan đến nội bộ tool, không thể thay thế tác vụ của 1 AI agent.";
  function catalog(kb) { kb = kb || G.GenoKB || []; var GR = kb.GROUPS || G.GenoKB && G.GenoKB.GROUPS || {}; return Object.keys(GR).map(function (g) { return { g: g, name: GR[g], items: kb.filter(function (e) { return e.g === g; }).map(function (e) { return e.q; }) }; }).filter(function (x) { return x.items.length; }); }
  /* khen khi dùng lâu: mốc 60/120/180 phút, mỗi mốc 1 lần/ngày */
  /* 16/12/2026 (docs/TRO-LY-GENO.md): bỏ khen theo mốc 60/120/180 phút — khen theo kết quả + nhắc nghỉ 90 phút */
  var WIN_T = { p1: "Hết việc P1 rồi. Những việc gấp nhất đã xong, giỏi quá!", three: "Xong 3 việc rồi, nhanh gọn ghê!", quick: "Tạo hôm nay, xong luôn hôm nay. Nhanh ghê!" };
  function wins(prev, now, seen, today) {
    var S = seen && seen.d === today ? { d: today, n: seen.n || 0, said: (seen.said || []).slice() } : { d: today, n: 0, said: [] };
    if (!prev || !now) return { list: [], seen: S };
    var P = {}; (prev.done || []).forEach(function (id) { P[id] = 1; });
    var nw = (now.done || []).filter(function (id) { return !P[id]; }), has = function (k) { return S.said.indexOf(k) >= 0; }, C = [];
    S.n += nw.length;
    if (nw.length && prev.p1Open > 0 && now.p1Open === 0 && !has("p1")) C.push({ key: "p1", text: WIN_T.p1 });
    if (S.n >= 3 && !has("three")) C.push({ key: "three", text: WIN_T.three });
    if (nw.some(function (id) { return (now.created || {})[id] === today; }) && !has("quick")) C.push({ key: "quick", text: WIN_T.quick });
    if (prev.score != null && now.score != null && now.score > prev.score) C.push({ key: "score", text: "Điểm GEO lên " + prev.score + " → " + now.score + "!" });
    var pick = C[0]; if (pick && pick.key !== "score") S.said.push(pick.key);
    C.forEach(function (x) { if (x !== pick && x.key !== "score" && !has(x.key)) S.said.push(x.key); }); /* gộp: không khen dồn lần sau */
    return { list: pick ? [pick] : [], seen: S };
  }
  function breakDue(m, seen, today) { if (seen && seen.d === today && seen.said) return null; return m >= 90 ? "Bạn mở app 90 phút rồi. Nghỉ mắt chút, nhìn xa 20 giây nhé." : null; }
  /* 18/12/2026 (docs/TRO-LY-GENO.md): nhắc lịch định kỳ, tóm tắt đầu ngày, thêm việc từ câu trả lời */
  function dayGap(a, today) { var t = Date.parse(String(a).slice(0, 10)), n = Date.parse(today); return isNaN(t) || isNaN(n) ? null : Math.round((n - t) / 864e5); }
  function dueList(s, today) {
    s = s || {}; today = today || new Date().toISOString().slice(0, 10); var L = [], g;
    if (s.crawlAt && (g = dayGap(s.crawlAt, today)) > 30) L.push({ key: "crawl", text: "Đã " + g + " ngày chưa quét lại website.", go: "#pages" });
    if (s.linksN > 0) { g = s.linksAt ? dayGap(s.linksAt, today) : null; if (!s.linksAt) L.push({ key: "links", text: "Chưa kiểm tra backlink lần nào.", go: "#cs_links" }); else if (g > 7) L.push({ key: "links", text: "Đã " + g + " ngày chưa kiểm tra lại backlink.", go: "#cs_links" }); }
    if (s.gscLast && (g = dayGap(s.gscLast, today)) > 7) { var d = String(s.gscLast).slice(0, 10); L.push({ key: "gsc", text: "Dữ liệu Search Console mới tới " + d.slice(8, 10) + "/" + d.slice(5, 7) + ", nên cập nhật.", go: "#webm" }); }
    return L;
  }
  function brief(al, c, due, seen, today) {
    today = today || new Date().toISOString().slice(0, 10); if (seen === today) return null;
    var d = (c || {}).data || {}, L = (al || []).slice(0, 2).map(function (x) { return { key: x.key, text: x.text, go: x.go }; });
    if (d.tasksN > 0) { var t0 = (d.tasks || [])[0]; L.push({ key: "tasks", text: "Hôm nay có " + d.tasksN + " việc cần làm" + (t0 && t0.title ? ", đầu tiên: " + t0.title + "." : "."), go: "#action" }); }
    L = L.concat(due || []).slice(0, 3); if (!L.length) return null;
    return { lines: L, mood: L.some(function (x) { return x.key === "drop" || x.key === "lost"; }) ? "bad" : "good", seen: today };
  }
  var ACT = { striking: "Đẩy từ khóa gần top", decay: "Xử lý trang đang tụt", cannibal: "Xử lý bài trùng từ khóa", gaps: "Viết bài cho chủ đề còn thiếu", ilinks: "Bổ sung liên kết nội bộ", anchor: "Cân lại tỉ lệ anchor", diagnose: "Kiểm tra nguyên nhân biến động", lowctr: "Cải thiện CTR trang nhiều hiển thị" };
  function taskFrom(id, r) { if (!ACT[id] || !r || !r.text || /^(Chưa|Không có|Dự án mẫu)/.test(r.text)) return null; return { title: "Geno: " + ACT[id], description: r.text }; }
  /* 18/12/2026 (docs/TRO-LY-GENO.md): hỏi thăm, an ủi, chúc — người dùng làm thứ Hai – thứ Bảy, nghỉ Chủ nhật */
  var CARE = {
    morning: ["Chào buổi sáng! Hôm nay bạn thấy sao? Uống ly nước rồi bắt đầu nhé!", "Sáng nay trời đẹp không bạn? Chúc một ngày làm việc nhẹ nhàng!", "Chào buổi sáng! Ăn sáng chưa đó? Có sức rồi mới làm tốt được nha.", "Ngày mới vui vẻ nhé! Mình ở đây nếu bạn cần gì."],
    late: ["Khuya rồi đó, đừng thức muộn quá nha.", "Muộn rồi bạn ơi, việc còn lại để mai làm cũng được mà.", "Làm khuya vất vả quá. Nhớ nghỉ sớm để mai còn tỉnh táo nhé!"],
    back: ["Lâu rồi không gặp, nhớ bạn ghê! Mọi thứ vẫn ổn chứ?", "Bạn quay lại rồi! Mấy hôm nay bận lắm hả? Mình cùng xem lại tình hình nhé.", "Chào mừng trở lại! Mong mấy ngày qua của bạn đều suôn sẻ."],
    rest: ["Hôm nay ngày nghỉ mà vẫn ghé à? Xem nhanh rồi nghỉ ngơi nhé.", "Chủ nhật rồi, đừng làm nhiều quá nha. Đi chơi chút cho khỏe!", "Ngày nghỉ mà chăm quá! Nhớ dành thời gian cho bản thân nữa nhé."],
    week: ["Tuần mới may mắn, nhiều click nhé!", "Chào tuần mới! Chúc bạn một tuần làm việc thuận lợi.", "Đầu tuần rồi, mình cùng cố gắng nha! Chúc mọi việc suôn sẻ."],
    eve: ["Mai nghỉ rồi! Làm nốt việc rồi thư giãn nha!", "Chiều thứ Bảy rồi, cố thêm chút nữa là được nghỉ!", "Sắp tới ngày nghỉ rồi, chúc bạn có một ngày nghỉ thật vui!"],
    comfort_drop: ["Số liệu lên xuống là chuyện thường. Mình cùng xem nguyên nhân từ từ nhé.", "Đừng lo quá, giảm một chút chưa chắc là vấn đề lớn đâu.", "Không sao, cứ kiểm tra từng bước là sẽ tìm ra thôi."],
    comfort_err: ["Không sao đâu, thử lại lần nữa là được thôi!", "Lỗi nhỏ thôi, bạn đừng nản nha.", "Chuyện thường mà, mình thử lại nhé!"],
    comfort_busy: ["Hơi nhiều việc dồn lại nhỉ. Làm từng bài một thôi, không vội.", "Việc nhiều thật, nhưng bạn làm được mà! Bắt đầu từ bài dễ nhất nhé.", "Đừng áp lực quá, xong từng bài là nhẹ dần thôi."],
    luck: ["Chúc lần này suôn sẻ!", "Chúc may mắn nha!", "Mong mọi thứ chạy trơn tru!"]
  };
  var HOLI_T = { newyear: "Chúc mừng năm mới! Chúc website của bạn bay cao.", tet: "Chúc mừng năm mới! Năm mới an khang, mọi việc như ý.", "30/4": "Lễ 30/4 vui vẻ! Nghỉ ngơi thật đã nhé!", "2/9": "Chúc mừng Quốc khánh 2/9! Nghỉ lễ vui vẻ nhé.", noel: "Giáng sinh an lành! Chúc bạn và gia đình thật vui." };
  var TET = ["2027-02-06", "2028-01-26", "2029-02-13", "2030-02-03"];
  function holiday(ds) {
    var md = String(ds).slice(5, 10), t = Date.parse(String(ds).slice(0, 10));
    if (md === "01-01") return "newyear"; if (md === "04-30") return "30/4"; if (md === "09-02") return "2/9"; if (md === "12-24" || md === "12-25") return "noel";
    return TET.some(function (d) { var g = (t - Date.parse(d)) / 864e5; return g >= 0 && g <= 2; }) ? "tet" : null;
  }
  function careLine(k, rnd) { var L = CARE[k] || []; return L.length ? L[Math.floor((rnd || Math.random)() * L.length) % L.length] : ""; }
  function careOf(now, last, said, rnd) {
    now = now || new Date(); said = said || [];
    var p2 = function (n) { return (n < 10 ? "0" : "") + n; }, ds = now.getFullYear() + "-" + p2(now.getMonth() + 1) + "-" + p2(now.getDate()), h = now.getHours(), w = now.getDay(), k = null, hd = holiday(ds);
    var gap = last ? Math.round((Date.parse(ds) - Date.parse(String(last).slice(0, 10))) / 864e5) : 0;
    if (hd) k = "holiday"; else if (w === 0) k = "rest"; else if (gap >= 3) k = "back"; else if (w === 1) k = "week"; else if (w === 6 && h >= 14) k = "eve"; else if (h >= 21 || h < 5) k = "late"; else if (h < 11) k = "morning";
    if (!k || said.indexOf(k) >= 0) return null;
    return { key: k, text: k === "holiday" ? HOLI_T[hd] : careLine(k, rnd), mood: k === "late" ? "night" : /^(holiday|back|week|eve)$/.test(k) ? "good" : "" };
  }
  function typeDelay(s) { return Math.min(1600, 500 + 12 * String(s || "").length); }
  function suggest(a) { return SUG[a] || ["Hôm nay làm gì?", "Điểm GEO bao nhiêu?", "Backlink nào bị gỡ?", "GEO là gì?"]; }

  /* ---------- Giao diện ---------- */
  var el, img, bub, st = { idleSince: Date.now() }, area = "overview", facts = {}, cur = "", nudges = 0, lastNudge = 0, bubT;
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem("geno-" + k)); localStorage.setItem("geno-" + k, JSON.stringify(v)); } catch (e) { return null; } }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function mount() {
    if (el || !document.body) return;
    el = document.createElement("div"); el.id = "geno"; el.className = "geno";
    el.innerHTML = '<div class="gbub" hidden></div><button type="button" class="gbody" aria-label="Bé Geno — trợ lý"><span class="gshadow"></span><img alt="" draggable="false"><span class="gz">z<i>z</i><b>z</b></span></button>';
    document.body.appendChild(el); img = el.querySelector("img"); bub = el.querySelector(".gbub");
    var pos = store("pos"); if (pos) place(pos.x, pos.y);
    if (store("min")) el.classList.add("min");
    drag(); setInterval(refresh, 15000); setInterval(useTick, 60000); setInterval(winTick, 15000);
    ["pointerdown", "keydown", "wheel"].forEach(function (t) { document.addEventListener(t, function () { touch(st, Date.now(), false); }, { passive: true }); });
    bub.addEventListener("click", function (e) {
      var b = e.target.closest("[data-ggo],[data-gmin],[data-gx],[data-gjobs]"); if (!b) return;
      if (b.hasAttribute("data-ggo")) { location.hash = b.dataset.ggo; hide(); }
      else if (b.hasAttribute("data-gmin")) { el.classList.add("min"); store("min", true); hide(); }
      else hide();
    });
  }
  function place(x, y) { var w = 120, h = 130; x = Math.max(8, Math.min(window.innerWidth - w - 8, x)); y = Math.max(8, Math.min(window.innerHeight - h - 8, y)); el.style.left = x + "px"; el.style.top = y + "px"; el.style.right = "auto"; el.style.bottom = "auto"; return { x: x, y: y }; }
  function drag() {
    var body = el.querySelector(".gbody"), sx, sy, ox, oy, moved = false, down = false;
    body.addEventListener("pointerdown", function (e) { down = true; moved = false; sx = e.clientX; sy = e.clientY; var r = el.getBoundingClientRect(); ox = r.left; oy = r.top; body.setPointerCapture(e.pointerId); });
    body.addEventListener("pointermove", function (e) { if (!down) return; if (!moved && Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) < 6) return; moved = true; el.classList.add("drag"); place(ox + e.clientX - sx, oy + e.clientY - sy); });
    body.addEventListener("pointerup", function () {
      if (!down) return; down = false;
      if (moved) { el.classList.remove("drag"); var r = el.getBoundingClientRect(); store("pos", { x: r.left, y: r.top }); anim("wobble"); if (chat && !chat.hidden) placeChat(); return; }
      if (el.classList.contains("min")) { el.classList.remove("min"); store("min", false); anim("pop"); return; }
      if (cur === "sleepy" && pose(area, st) === "sleepy" && !(st.ev && st.ev.until > Date.now())) { touch(st, Date.now(), true); refresh(); show("<p>Mình dậy rồi!</p>", 3000); return; }
      if (chat && !chat.hidden) closeChat(); else open();
    });
  }
  function anim(c) { if (!el) return; el.classList.remove("pop", "wobble", "joy", "sad"); void el.offsetWidth; el.classList.add(c); setTimeout(function () { el.classList.remove(c); }, 900); }
  function refresh() {
    if (!el) return; var p = pose(area, st);
    el.classList.toggle("sleep", p === "sleepy");
    if (p !== cur) { var first = !cur; cur = p; img.src = src(p); el.dataset.pose = p; if (!first) anim(p === "celebration" || p === "super" ? "joy" : st.ev && st.ev.mood === "bad" && st.ev.until > Date.now() ? "sad" : "pop"); }
  }
  function show(html, ms) { clearTimeout(bubT); bub.innerHTML = html; bub.hidden = false; if (ms) bubT = setTimeout(hide, ms); }
  function hide() { clearTimeout(bubT); if (bub) bub.hidden = true; }
  /* ---------- Khung chat ---------- */
  var ADD = null, chat, tab = "ask", JOBS = [], jobFx = {}, msgs = null, ctxFn = null, pid = "x", jobT;
  function ctx() { var c = {}; try { c = ctxFn ? ctxFn() || {} : {}; } catch (e) { c = {}; } c.jobs = c.jobs != null ? c.jobs : facts.jobs; c.lostLinks = c.lostLinks != null ? c.lostLinks : facts.lostLinks; c.overdue = c.overdue != null ? c.overdue : facts.overdue; return c; }
  function hist() { if (!msgs) { msgs = store("chat-" + pid) || []; if (!msgs.length) msgs = [{ me: 0, text: greet(new Date().getHours()) + " Mình là Geno. Bạn muốn hỏi gì?" }]; } return msgs; }
  function saveHist() { msgs = msgs.slice(-40); store("chat-" + pid, msgs); }
  function running() { return JOBS.filter(function (j) { return j.status === "running"; }); }
  function buildChat() {
    chat = document.createElement("div"); chat.className = "gchat"; chat.hidden = true; chat.setAttribute("role", "dialog"); chat.setAttribute("aria-label", "Trò chuyện với Geno");
    chat.innerHTML = '<div class="gch-head"><img alt=""><div class="gch-ttl"><b>Geno</b><span class="gch-sub"></span></div><button type="button" class="gch-ic" data-gclear title="Xóa lịch sử" aria-label="Xóa lịch sử"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg></button><button type="button" class="gch-x" data-gclose title="Kết thúc trò chuyện" aria-label="Kết thúc trò chuyện">×</button></div>' +
      '<div class="gch-tabs" role="tablist"><button type="button" role="tab" data-gtab="ask">Hỏi Geno</button><button type="button" role="tab" data-gtab="list">Câu hỏi có sẵn</button><button type="button" class="gch-info" data-ginfo title="Giới hạn của Geno" aria-label="Giới hạn của Geno">i</button></div><div class="gch-note"></div>' +
      '<div class="gch-body"></div><div class="gch-sug"></div><form class="gch-in"><input type="text" placeholder="Hỏi Geno…" aria-label="Câu hỏi cho Geno" maxlength="200"><button type="submit">Gửi</button></form>';
    document.body.appendChild(chat);
    chat.querySelector(".gch-sug").addEventListener("wheel", function (e) { var s = e.currentTarget; if (s.scrollWidth > s.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { s.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
    chat.addEventListener("click", function (e) {
      var b = e.target.closest("[data-gtab],[data-gclose],[data-ggo],[data-gq],[data-gstop],[data-gretry],[data-gclear],[data-gcat],[data-ginfo],[data-gsugt],[data-gadd]"); if (!b) return;
      if (b.hasAttribute("data-gadd")) { var mm = hist()[+b.dataset.gadd]; if (!mm || !mm.task || mm.task.added || !ADD) return; b.disabled = true; Promise.resolve(ADD(mm.task)).then(function (ok) { if (ok) { mm.task.added = true; saveHist(); } draw(); }, function () { draw(); }); return; }
      if (b.hasAttribute("data-ginfo")) { noteOpen = !noteOpen; draw(); return; }
      if (b.hasAttribute("data-gsugt")) { sugFold = !sugFold; store("sugfold", sugFold); draw(); return; }
      if (b.hasAttribute("data-gcat")) { var sec = b.parentNode, op = !sec.classList.contains("open"); [].forEach.call(chat.querySelectorAll(".gcat.open"), function (x) { x.classList.remove("open"); }); sec.classList.toggle("open", op); b.setAttribute("aria-expanded", String(op)); return; }
      if (b.hasAttribute("data-gtab")) { tab = b.dataset.gtab; draw(); }
      else if (b.hasAttribute("data-gclose")) closeChat();
      else if (b.hasAttribute("data-ggo")) { location.hash = b.dataset.ggo; closeChat(); }
      else if (b.hasAttribute("data-gq")) ask(b.dataset.gq);
      else if (b.hasAttribute("data-gstop")) { var f = jobFx[b.dataset.gstop]; if (f && f.stop) f.stop(); }
      else if (b.hasAttribute("data-gretry")) { var r = jobFx[b.dataset.gretry]; if (r && r.retry) r.retry(); }
      else if (b.hasAttribute("data-gclear")) { msgs = []; store("chat-" + pid, []); msgs = null; draw(); }
    });
    chat.querySelector("form").addEventListener("submit", function (e) { e.preventDefault(); var i = chat.querySelector("input"); ask(i.value); i.value = ""; });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && chat && !chat.hidden) closeChat(); });
    window.addEventListener("resize", function () { if (!chat || chat.hidden || !el) return; var r = el.getBoundingClientRect(); place(r.left, r.top); placeChat(); });
  }
  var typing = false;
  function ask(q) {
    q = String(q || "").trim(); if (!q || typing) return; hist(); var pv = "", NL = G.GenoNLU; msgs.forEach(function (m) { if (m.me && !(NL && NL.follow(m.text))) pv = m.text; }); msgs.push({ me: 1, text: q }); saveHist();
    var c0 = ctx(); c0.prev = pv; var a = answer(q, c0); typing = true; tab = "ask"; draw();
    setTimeout(function () { typing = false; hist(); var m = { me: 0, text: a.text, links: a.links, rel: a.rel }; if (a.more) m.more = a.more; if (a.ask && (a.rel || []).length) { m.opts = a.rel; m.rel = []; } if (a.task && c0.canAdd && ADD) m.task = a.task; msgs.push(m); saveHist(); draw(); }, typeDelay(a.text));
  }
  function jobCard(j) {
    var pct = j.total ? Math.min(100, Math.round(j.done / j.total * 100)) : 0, run = j.status === "running";
    return '<div class="gjob ' + j.status + '"><div class="gjob-top"><b>' + esc(j.name) + '</b><span>' + (run ? (j.total ? j.done + "/" + j.total : "Đang chạy…") : j.ok ? "Xong" : "Lỗi") + "</span></div>" +
      (run ? '<div class="gbar' + (j.total ? "" : " ind") + '"><i style="width:' + (j.total ? pct : 40) + '%"></i></div><div class="gjob-sub">' + esc(fmtEta(eta(j))) + (j.stop ? '<button type="button" data-gstop="' + esc(j.id) + '">Dừng</button>' : "") + "</div>"
        : (j.text ? '<p>' + esc(j.text) + "</p>" : "") + '<div class="gjob-sub">' + (j.go ? '<button type="button" data-ggo="' + esc(j.go) + '">Xem kết quả →</button>' : "") + (!j.ok && j.retry ? '<button type="button" data-gretry="' + esc(j.id) + '">Thử lại</button>' : "") + "</div>") + "</div>";
  }
  /* 23/12/2026: dòng đầu = kết luận (đậm), dòng "- " = ý ngắn, sau dòng trống hoặc more = phần "Xem thêm" */
  function fmtMsg(t, more) {
    var P = String(t || "").split("\n\n"), det = P.slice(1).concat(more ? [more] : []).join("\n");
    var li = function (s, first) { var L = s.split("\n"); return L.map(function (l, i) { return /^- /.test(l) ? '<span class="gli">' + esc(l.slice(2)) + "</span>" : '<span class="gln' + (first && i === 0 && L.length > 1 ? " gtop" : "") + '">' + esc(l) + "</span>"; }).join(""); };
    return "<div class=\"gtxt\">" + li(P[0], true) + (det ? '<details class="gmore"><summary>Xem thêm</summary>' + li(det, false) + "</details>" : "") + "</div>";
  }
  function draw() {
    if (!chat || chat.hidden) return;
    var R = running(), body = chat.querySelector(".gch-body"), sug = chat.querySelector(".gch-sug"), form = chat.querySelector("form");
    chat.querySelector(".gch-head img").src = src(cur || "original");
    chat.querySelector(".gch-sub").textContent = R.length ? "Đang xử lý, bạn đợi chút nhé" : "Trợ lý nội bộ";

    [].forEach.call(chat.querySelectorAll("[data-gtab]"), function (b) { var on = b.dataset.gtab === tab; b.classList.toggle("on", on); b.setAttribute("aria-selected", String(on)); });
    var note = chat.querySelector(".gch-note"); note.textContent = NOTE; note.hidden = !noteOpen; chat.querySelector("[data-ginfo]").classList.toggle("on", noteOpen);
    if (tab !== "list") body.removeAttribute("data-v");
    if (tab === "list") {
      if (body.dataset.v !== "list") {
        body.dataset.v = "list";
        body.innerHTML = '<input type="search" class="gcat-q" placeholder="Lọc câu hỏi…" aria-label="Lọc câu hỏi có sẵn">' + catalog().map(function (c, i) { return '<div class="gcat' + (i === 0 ? " open" : "") + '"><button type="button" class="gcat-h" data-gcat aria-expanded="' + (i === 0) + '"><b>' + esc(c.name) + "</b><span>" + c.items.length + "</span></button><div class=\"gcat-l\">" + c.items.map(function (q) { return '<button type="button" data-gq="' + esc(q) + '">' + esc(q) + "</button>"; }).join("") + "</div></div>"; }).join("");
        body.querySelector(".gcat-q").addEventListener("input", function () { var v = fold(this.value); [].forEach.call(body.querySelectorAll(".gcat"), function (sec) { var n = 0; [].forEach.call(sec.querySelectorAll(".gcat-l button"), function (b) { var ok = !v || fold(b.textContent).indexOf(v) >= 0; b.hidden = !ok; if (ok) n++; }); sec.hidden = !n; sec.classList.toggle("open", !!v && n > 0 || (!v && sec === body.querySelector(".gcat"))); }); });
        body.scrollTop = 0;
      }
      sug.hidden = true; form.hidden = true;
    } else if (tab === "jobs") {
      var done = JOBS.filter(function (j) { return j.status !== "running"; });
      body.innerHTML = (R.length ? '<div class="gmsg"><p>Geno đang ' + esc(R[0].name.charAt(0).toLowerCase() + R[0].name.slice(1)) + ", bạn đợi chút nhé!</p></div>" + R.map(jobCard).join("") : '<div class="gempty">Không có việc nào đang chạy.</div>') +
        (done.length ? '<div class="gsec">Gần đây</div>' + done.map(jobCard).join("") : "");
      sug.hidden = true; form.hidden = true;
    } else {
      body.innerHTML = hist().map(function (m, i) { var tk = m.task ? (m.task.added ? '<span class="gadded">✓ Đã thêm vào Action Plan</span>' : '<button type="button" data-gadd="' + i + '">+ Thêm vào Action Plan</button>') : ""; return '<div class="gmsg' + (m.me ? " me" : "") + '">' + (m.me ? "<p>" + esc(m.text) + "</p>" : fmtMsg(m.text, m.more)) + ((m.opts || []).length ? '<div class="glinks gopts">' + m.opts.map(function (q) { return '<button type="button" data-gq="' + esc(q) + '">' + esc(q) + "</button>"; }).join("") + "</div>" : "") + ((m.links || []).length || tk ? '<div class="glinks">' + (m.links || []).map(function (l) { return '<button type="button" data-ggo="' + esc(l.go) + '">' + esc(l.t) + " →</button>"; }).join("") + tk + "</div>" : "") + "</div>"; }).join("") + (typing ? '<div class="gmsg gtyping"><p><i></i><i></i><i></i></p></div>' : "");
      var lm = msgs[msgs.length - 1], rel = lm && !lm.me && (lm.rel || []).length ? lm.rel.slice(0, 4) : null;
      sug.classList.toggle("rel", !!rel);
      sug.classList.toggle("fold", sugFold); sug.innerHTML = '<button type="button" class="gsug-l" data-gsugt aria-expanded="' + !sugFold + '">' + (rel ? "Liên quan" : "Gợi ý") + (sugFold ? " ▸" : " ▾") + "</button>" + (sugFold ? "" : (rel || suggest(area)).map(function (q) { return '<button type="button" data-gq="' + esc(q) + '">' + esc(q) + "</button>"; }).join("")); sug.hidden = false; form.hidden = false;
      body.scrollTop = body.scrollHeight;
    }
    placeChat();
  }
  function placeChat() {
    var r = el.getBoundingClientRect(), W = 360, H = Math.min(600, window.innerHeight - 24), x = r.left + r.width / 2 > window.innerWidth / 2 ? r.left - W - 8 : r.right + 8;
    x = Math.max(12, Math.min(window.innerWidth - W - 12, x)); var y = Math.max(12, Math.min(window.innerHeight - H - 12, r.bottom - H));
    chat.style.left = x + "px"; chat.style.top = y + "px"; chat.style.height = H + "px";
  }
  var noteOpen = false, sugFold = !!store("sugfold");
  function open(t) { if (!chat) buildChat(); if (!store("noteseen")) { noteOpen = true; store("noteseen", 1); } else if (!chat || chat.hidden) noteOpen = false; hide(); if (t && t !== "jobs") tab = t; if (tab === "jobs") tab = "ask"; chat.hidden = false; el.classList.add("chat"); draw(); if (tab === "ask") chat.querySelector("input").focus(); }
  function closeChat() { if (chat) chat.hidden = true; if (el) el.classList.remove("chat"); }
  function jobsChanged() {
    st.busy = running().length > 0 || st.busyExt; refresh(); draw();
    clearTimeout(jobT); var R = running();

  }
  function nudge(text, go, mood) {
    if (!el || el.classList.contains("min") || !canNudge(nudges, lastNudge)) return;
    nudges++; lastNudge = Date.now();
    show("<p>" + esc(text) + "</p>" + (go ? '<button type="button" data-ggo="' + go + '">Xem ngay →</button>' : ""), 7000);
    if (mood === "bad" || mood === "good") react(mood);
  }
  function nudge2(text, go) { if (!el || el.hidden || el.classList.contains("min") || (chat && !chat.hidden)) return; show("<p>" + esc(text) + "</p>" + (go ? '<button type="button" data-ggo="' + go + '">Xem kết quả →</button>' : ""), 7000); }
  /* đếm phút tab đang mở (kể cả khi ẩn); tới 90 phút nhắc nghỉ khi người dùng đang xem */
  function useTick() {
    var d = new Date().toISOString().slice(0, 10), u = store("use") || {}; if (u.d !== d) u = { d: d, m: 0 };
    u.m++; var b = breakDue(u.m, u.said ? u : null, d);
    if (b && document.visibilityState === "visible" && el && !el.hidden && !el.classList.contains("min") && !(chat && !chat.hidden)) { u.said = true; nudge2(b, ""); }
    store("use", u);
  }
  var winSnap = {};
  function winTick() {
    if (!ON || !el || el.hidden || !pid) return;
    var c = ctx(), I = (c.data || {}).iss; if (!I) return;
    var now = { done: I.done, p1Open: I.p1Open, created: I.created, score: c.score != null ? c.score : null }, prev = winSnap[pid]; winSnap[pid] = now;
    var r = wins(prev, now, store("win-" + pid), new Date().toISOString().slice(0, 10)); store("win-" + pid, r.seen);
    if (r.list.length && !el.classList.contains("min") && !(chat && !chat.hidden)) { react("good", 5000); nudge2(r.list[0].text, ""); }
  }
  function react(mood, ms) { st.ev = { mood: mood, until: Date.now() + (ms || 6000) }; var p0 = cur; refresh(); if (el && cur === p0) anim(mood === "bad" ? "sad" : "joy"); setTimeout(refresh, (ms || 6000) + 50); }
  var greeted = false, area0 = null, facts0 = {};
  /* 16/12/2026 (docs/GENO-SO-LIEU.md đợt D): mở dự án → nhắc biến động, mỗi loại 1 lần/ngày/dự án */
  var alerted = {}, careTxt = "";
  function alertFor(p) {
    if (alerted[p] || !G.GenoData) return; alerted[p] = 1;
    setTimeout(function () {
      if (!ON || !el || el.hidden || el.classList.contains("min") || (chat && !chat.hidden) || p !== pid) return;
      var c = ctx(), r = G.GenoData.alerts(c.data || {}, c, store("alert-" + p)); store("alert-" + p, r.seen);
      var day = new Date().toISOString().slice(0, 10), bf = brief(r.list, c, dueList(c.due, day), store("brief-" + p), day);
      var cf = r.list.some(function (x) { return x.key === "drop" || x.key === "lost"; }) ? careLine("comfort_drop") : c.overdue >= 3 ? careLine("comfort_busy") : "", cfH = cf ? '<p class="gcare">' + esc(cf) + "</p>" : "";
      if (bf) { store("brief-" + p, bf.seen); react(bf.mood, 5000); show((careTxt ? "<p>" + esc(careTxt) + "</p>" : "") + '<p class="gbt">Tóm tắt hôm nay</p>' + bf.lines.map(function (x) { return '<div class="gbl"><p>' + esc(x.text) + "</p>" + (x.go ? '<button type="button" data-ggo="' + esc(x.go) + '">Xem →</button>' : "") + "</div>"; }).join("") + cfH, 12000); return; }
      if (!r.list.length) return; var bad = r.list.some(function (x) { return x.key === "drop" || x.key === "lost"; });
      react(bad ? "bad" : "good", 5000);
      show(r.list.slice(0, 2).map(function (x) { return "<p>" + esc(x.text) + "</p>"; }).join("") + '<button type="button" data-ggo="' + r.list[0].go + '">Xem →</button>' + cfH, 9000);
    }, 4500);
  }
  var API = {
    ON: function () { return ON; }, readOn: readOn,
    setOn: function (v) { ON = !!v; try { localStorage.setItem("geno-on", JSON.stringify(ON)); } catch (e) { /* bỏ qua */ } if (area0 !== null) API.update(area0, facts0); }, POSES: POSES, RAND: RAND, nextPick: nextPick, pose: pose, greet: greet, tips: tips, canNudge: canNudge, src: src, dueList: dueList, brief: brief, taskFrom: taskFrom, ACT: ACT, CARE: CARE, careLine: careLine, careOf: careOf, touch: touch, holiday: holiday, setAdd: function (fn) { ADD = fn; },
    /* app gọi sau mỗi lần vẽ trang */
    update: function (a, f) {
      area0 = a; facts0 = f; if (!ON) { if (el) { el.hidden = true; hide(); closeChat(); } return; } mount(); if (!el) return; el.hidden = false; if (!st.cur || (greeted && a !== area)) { if (greeted) hide(); var r = nextPick(store("bag"), store("last")); st.cur = r.pose; store("bag", r.bag); store("last", r.pose); } area = a || "overview"; facts = f || {}; if (f && f.pid && f.pid !== pid) { pid = f.pid; msgs = null; alertFor(pid); } draw(); var T = tips(facts); st.calm = T[0].mood === "calm"; refresh();
      if (!greeted) { greeted = true; setTimeout(function () {
        /* 18/12/2026: hỏi thăm trong ngày (docs/TRO-LY-GENO.md) — mỗi loại 1 lần/ngày */
        var nw = new Date(), day = nw.toISOString().slice(0, 10), cs = store("care") || {}, said = cs.d === day ? cs.said || [] : [], cr = careOf(nw, store("seen"), said); store("seen", day);
        var tail = st.calm ? "" : " Có " + T[0].text + ".";
        if (cr) { careTxt = cr.text; store("care", { d: day, said: said.concat([cr.key]) }); if (cr.mood) react(cr.mood, 6000); nudge(cr.text + tail, st.calm ? "" : T[0].go, ""); }
        else nudge(greet(nw.getHours()) + " " + (st.calm ? T[0].text : "Có " + T[0].text + "."), T[0].go, "");
      }, 1500); }
    },
    busy: function (on) { st.busyExt = !!on; st.busy = running().length > 0 || st.busyExt; refresh(); },
    jobsApply: jobsApply, eta: eta, wins: wins, breakDue: breakDue, typeDelay: typeDelay, answer: answer, kbSearch: kbSearch, fmtMsg: fmtMsg, catalog: catalog, NOTE: NOTE, suggest: suggest, setNav: setNav, GLOSS: GLOSS,
    setCtx: function (fn) { ctxFn = fn; }, open: function (t) { mount(); if (el && !el.hidden) open(t); }, close: closeChat,
    job: function (id, o) { o = o || {}; jobFx[id] = { stop: o.stop, retry: o.retry }; JOBS = jobsApply(JOBS, { t: "start", id: id, name: o.name, total: o.total, go: o.go, stop: !!o.stop, retry: !!o.retry }); jobsChanged(); nudge2("Geno đang " + String(o.name || "xử lý").charAt(0).toLowerCase() + String(o.name || "xử lý").slice(1) + ", bạn đợi chút nhé! " + careLine("luck"), ""); },
    jobTick: function (id, done, total) { JOBS = jobsApply(JOBS, { t: "tick", id: id, done: done, total: total }); jobsChanged(); },
    jobEnd: function (id, o) { o = o || {}; var had = JOBS.some(function (j) { return j.id === id && j.status === "running"; }); JOBS = jobsApply(JOBS, { t: "end", id: id, ok: o.ok !== false, text: o.text, go: o.go }); jobsChanged(); if (!had) return; if (o.ok !== false) { react("good", 4000); nudge2("Xong rồi! " + (o.text || ""), o.go); } else { react("bad", 5000); nudge2("Có lỗi: " + (o.text || "không rõ") + " " + careLine("comfort_err"), ""); } },
    jobs: function () { return JOBS.slice(); },
    react: react, nudge: nudge
  };
  G.Geno = API;
})(window.GEO = window.GEO || {});
