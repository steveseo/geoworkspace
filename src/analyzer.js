/* Bộ phân tích chạy trong trình duyệt (không giới hạn CPU như Worker).
   Nhận một "nguồn tải" (tiện ích mở rộng hoặc máy quét Cloudflare /fetch) và tự đọc robots.txt, sitemap, HTML.
   Các hàm phân tích giống hệt scanner/worker.js để kết quả nhất quán. */
window.GEO = window.GEO || {};
(function () {
  "use strict";
const UA_TOKEN = "geoworkspacescanner";
const SEARCH_BOTS = ["Googlebot", "Bingbot", "OAI-SearchBot", "PerplexityBot"];
const TRAIN_BOTS = ["GPTBot", "Google-Extended", "CCBot", "ClaudeBot", "anthropic-ai", "Applebot-Extended"];
const ORG_RE = /^(Organization|Corporation|LocalBusiness|OnlineBusiness|OnlineStore|Store|NGO|EducationalOrganization|MedicalOrganization|NewsMediaOrganization|ProfessionalService|.*Business|.*Store|Restaurant|Hotel|Dentist|Physician|LegalService|AutoDealer|HomeAndConstructionBusiness|GeneralContractor)$/;

/* ---------- robots.txt ---------- */
function parseRobots(txt) {
  const groups = []; let cur = null; let lastWasAgent = false; const sitemaps = [];
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim(); if (!line) continue;
    const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === "sitemap") { sitemaps.push(v); continue; }
    if (k === "user-agent") { if (!cur || !lastWasAgent) { cur = { agents: [], rules: [] }; groups.push(cur); } cur.agents.push(v.toLowerCase()); lastWasAgent = true; continue; }
    lastWasAgent = false;
    if (!cur) continue;
    if (k === "allow" || k === "disallow") cur.rules.push({ allow: k === "allow", path: v });
    if (k === "crawl-delay") { const d = parseFloat(v); if (!isNaN(d)) cur.delay = d; }
  }
  return { groups, sitemaps };
}
function groupFor(rb, agent) {
  const a = agent.toLowerCase();
  const exact = rb.groups.filter(g => g.agents.some(x => x !== "*" && a.includes(x)));
  if (exact.length) return { rules: exact.flatMap(g => g.rules), matched: exact[0].agents.find(x => a.includes(x)), delay: exact.map(g => g.delay).find(d => d != null) ?? null };
  const star = rb.groups.filter(g => g.agents.includes("*"));
  return { rules: star.flatMap(g => g.rules), matched: star.length ? "*" : null, delay: star.map(g => g.delay).find(d => d != null) ?? null };
}
function pathAllowed(rules, path) {
  let best = null;
  for (const r of rules) {
    if (r.path === "") { if (!r.allow) continue; }
    const re = new RegExp("^" + r.path.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$"));
    if (r.path === "" || re.test(path)) { const len = r.path.length; if (!best || len > best.len || (len === best.len && r.allow)) best = { len, allow: r.allow }; }
  }
  return best ? best.allow : true;
}

/* ---------- HTML ---------- */
/* 18/11/2026: giải mã cả mã số (&#234; &#x1EA1;) và tên thường gặp (&agrave;…), trước đây title tiếng Việt hiện dạng N&#234;n */
const NAMED = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " ", agrave: "à", aacute: "á", acirc: "â", atilde: "ã", egrave: "è", eacute: "é", ecirc: "ê", igrave: "ì", iacute: "í", ograve: "ò", oacute: "ó", ocirc: "ô", otilde: "õ", ugrave: "ù", uacute: "ú", yacute: "ý", Agrave: "À", Aacute: "Á", Acirc: "Â", Atilde: "Ã", Egrave: "È", Eacute: "É", Ecirc: "Ê", Igrave: "Ì", Iacute: "Í", Ograve: "Ò", Oacute: "Ó", Ocirc: "Ô", Otilde: "Õ", Ugrave: "Ù", Uacute: "Ú", Yacute: "Ý", ndash: "–", mdash: "—", hellip: "…", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", laquo: "«", raquo: "»", copy: "©", reg: "®", trade: "™" };
function decode(s) { return String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, function (m, e) { if (e[0] === "#") { const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m; } return NAMED[e] !== undefined ? NAMED[e] : m; }); }
function attr(tag, name) { const m = new RegExp("\\b" + name + "\\s*=\\s*(\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i").exec(tag); return m ? decode(m[2] ?? m[3] ?? m[4] ?? "") : null; }
function visibleText(html) { return decode(html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<noscript[\s\S]*?<\/noscript>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim(); }
function metas(html) { return [...html.matchAll(/<meta\b[^>]*>/gi)].map(m => m[0]); }
function flatten(node, out) {
  if (Array.isArray(node)) { node.forEach(n => flatten(n, out)); return; }
  if (!node || typeof node !== "object") return;
  if (node["@graph"]) flatten(node["@graph"], out);
  if (node["@type"]) out.push(node);
  for (const k of Object.keys(node)) if (k !== "@graph" && node[k] && typeof node[k] === "object") flatten(node[k], out);
}
function analyzeHtml(html, base) {
  const ms = metas(html);
  /* Bỏ phần script, style, template khi đếm thẻ hiển thị (tránh đếm nhầm chuỗi "<h1" trong JavaScript) */
  const body = html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<template[\s\S]*?<\/template>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ");
  const robotsMeta = ms.filter(t => /name\s*=\s*["']?(robots|googlebot)["']?/i.test(t)).map(t => attr(t, "content") || "").join(", ");
  const desc = ms.find(t => /name\s*=\s*["']?description["']?/i.test(t));
  const title = (/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html) || [])[1];
  const canonTag = [...html.matchAll(/<link\b[^>]*>/gi)].map(m => m[0]).find(t => /rel\s*=\s*["']?canonical/i.test(t));
  const blocks = [...html.matchAll(/<script[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1].trim());
  const nodes = [], ldErrors = [];
  blocks.forEach((b, i) => { try { flatten(JSON.parse(b), nodes); } catch (er) { ldErrors.push("Khối JSON-LD #" + (i + 1) + " lỗi cú pháp: " + String(er && er.message || "").slice(0, 90) + " · đoạn đầu: " + b.replace(/\s+/g, " ").trim().slice(0, 60)); } });
  const anchors = [...body.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)];
  const links = [], jsLinks = [];
  anchors.forEach(m => {
    const href = attr("<a " + m[1] + ">", "href");
    if (!href || /^javascript:/i.test(href)) {
      /* 17/11/2026: bỏ qua nút giao diện (mở menu, giỏ hàng, đóng/mở): role=button, aria-expanded/controls, data-toggle, class btn/toggle, hoặc không có chữ */
      const t = visibleText(m[2]).trim(), isUi = /\brole\s*=\s*["']?button|aria-(expanded|controls|haspopup)|data-(bs-)?toggle|class\s*=\s*["'][^"']*\b(btn|button|toggle|close|hamburger|menu-toggle|cart)\b/i.test(m[1]);
      if (!isUi && t.length >= 2 && (/onclick/i.test(m[1]) || /^javascript:/i.test(href || ""))) jsLinks.push(t.slice(0, 60));
      return;
    }
    if (/^(mailto|tel|#)/i.test(href)) return;
    try { links.push({ href: new URL(href, base).href, text: visibleText(m[2]).slice(0, 80) }); } catch {}
  });
  /* 09/12/2026: link trong nội dung chính — lấy <main> (không có thì các <article>, không có nữa thì cả body), bỏ <nav>, <header>, <footer>, <aside>
     và khối có class/id menu, sidebar, footer, breadcrumb, related (khối không lồng thẻ cùng loại). Dùng cho điểm Pillar. */
  let main = (/<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(body) || [])[1];
  if (!main) { const arts = [...body.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/gi)].map(m => m[1]); main = arts.length ? arts.join(" ") : body; }
  main = main.replace(/<(nav|header|footer|aside)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<(div|section|ul)\b[^>]*\b(class|id)\s*=\s*["'][^"']*\b(menu|sidebar|side-bar|widget|footer|breadcrumbs?|related|navbar|mega-menu)\b[^"']*["'][^>]*>[\s\S]*?<\/\1>/gi, " ");
  const bodyLinks = [];
  [...main.matchAll(/<a\b([^>]*)>/gi)].forEach(m => { const h = attr("<a " + m[1] + ">", "href"); if (!h || /^(javascript|mailto|tel|#)/i.test(h)) return; try { bodyLinks.push(new URL(h, base).href); } catch {} });
  const tels = [...body.matchAll(/href\s*=\s*["']tel:([^"']+)["']/gi)].map(m => m[1].replace(/[^\d+]/g, ""));
  const imgs = [...body.matchAll(/<img\b[^>]*>/gi)].map(m => m[0]);
  const imgNoAlt = imgs.filter(t => { const v = attr(t, "alt"); return v === null; }).length;
  const mixed = (html.match(/\b(src|href)\s*=\s*["']http:\/\/[^"']+\.(js|css|png|jpe?g|gif|webp|svg|woff2?)/gi) || []).length;
  const text = visibleText(html);
  return {
    title: title ? decode(title).trim() : null, description: desc ? attr(desc, "content") : null, robotsMeta,
    canonical: canonTag ? attr(canonTag, "href") : null, h1: (body.match(/<h1\b/gi) || []).length, lang: (/<html\b[^>]*\blang\s*=\s*["']?([\w-]+)/i.exec(html) || [])[1] || null,
    words: text ? text.split(" ").length : 0, ldCount: blocks.length, ldErrors, nodes, links, bodyLinks, jsLinks, tels, imgs: imgs.length, imgNoAlt, mixed
  };
}
const types = n => [].concat(n["@type"] || []).map(String);


  function sameSite(a, b) { return a.replace(/^www\./, "") === b.replace(/^www\./, ""); }
  function safe(u) { try { var x = new URL(/^https?:\/\//i.test(u) ? u : "https://" + u); return /^https?:$/.test(x.protocol) ? x : null; } catch (e) { return null; } }

  /* Liên kết trong menu điều hướng chính và chân trang (dùng DOMParser của trình duyệt) */
  function navFooterLinks(html, base) {
    var res = { nav: [], footer: [] };
    if (typeof DOMParser === "undefined") return res;
    var doc; try { doc = new DOMParser().parseFromString(html, "text/html"); } catch (e) { return res; }
    function collect(sel, exclude) {
      var out = [], seen = {};
      Array.prototype.forEach.call(doc.querySelectorAll(sel), function (box) {
        /* 04/12/2026: bỏ html/body (theme như Avada gắn class chứa "menu", "footer" lên body → cả trang bị coi là footer) */
        if (box === doc.body || box === doc.documentElement) return;
        if (exclude) { for (var p = box; p && p !== doc.body; p = p.parentElement) if (p.matches(exclude)) return; }
        Array.prototype.forEach.call(box.querySelectorAll("a[href]"), function (a) {
          var h = a.getAttribute("href"); if (!h || /^(#|mailto:|tel:|javascript:)/i.test(h)) return;
          try { var u = new URL(h, base); u.hash = ""; if (!seen[u.href]) { seen[u.href] = 1; out.push({ url: u.href, text: (a.textContent || "").replace(/\s+/g, " ").trim().slice(0, 80) }); } } catch (e) { /* bỏ qua */ }
        });
      });
      return out;
    }
    var footSel = 'footer, [role="contentinfo"], [class*="footer" i], [id*="footer" i]';
    res.nav = collect('nav, header, [role="navigation"], [class*="menu" i], [id*="menu" i], [class*="nav" i], [id*="nav" i]', footSel).slice(0, 300);
    res.footer = collect(footSel).slice(0, 300);
    return res;
  }
  function xmlOk(text) {
    if (!text || !/<(urlset|sitemapindex)\b/i.test(text)) return false;
    if (typeof DOMParser === "undefined") return true;
    try { var d = new DOMParser().parseFromString(text, "application/xml"); return !d.getElementsByTagName("parsererror").length; } catch (e) { return false; }
  }
  function ms0(html, prop) { var m = new RegExp("<meta[^>]+property=[\"']" + prop.replace(".", "\\.") + "[\"'][^>]*>", "i").exec(html); return m ? (attr(m[0], "content") || "").toLowerCase() : ""; }
  function make(load) {
    var RC = {};
    function robotsFor(origin) {
      if (RC[origin]) return RC[origin];
      RC[origin] = load(origin + "/robots.txt", { robots: true }).then(function (rb) {
        var ok = rb.status === 200 && rb.text && !/<html/i.test(rb.text.slice(0, 500));
        var robots = ok ? parseRobots(rb.text) : { groups: [], sitemaps: [] };
        var mine = groupFor(robots, UA_TOKEN);
        return { found: rb.status === 200, status: rb.status, chain: rb.chain || [rb.status], urls: rb.urls || [], finalUrl: rb.finalUrl || null, error: rb.error || null, text: ok ? rb.text.slice(0, 20000) : null, robots: robots, mine: mine, crawlDelay: mine.delay };
      });
      return RC[origin];
    }
    function allowed(u) { return robotsFor(u.origin).then(function (R) { return pathAllowed(R.mine.rules, u.pathname + u.search); }); }

    /* Trang có cần chạy JavaScript mới thấy nội dung không (Deep Crawl thông minh) */
    function needsRender(raw, opt) {
      if (opt && opt.force) return true;
      if (!raw || raw.status !== 200 || !raw.text || !/html/i.test(raw.contentType || "html")) return false;
      var a = analyzeHtml(raw.text, raw.finalUrl || "");
      if (!a.h1 || a.words < 150) return true;
      if (/<div[^>]+id\s*=\s*["']?(root|app|__next|__nuxt|svelte)["']?[^>]*>\s*<\/div>/i.test(raw.text)) return true;
      if (/<noscript[^>]*>[^<]*(enable javascript|bật javascript|you need to enable)/i.test(raw.text)) return true;
      return false;
    }
    /* Tóm tắt một trang (giống /page của Worker) */
    function page(input, opt) {
      var u = safe(input); if (!u) return Promise.resolve({ url: input, error: "URL không hợp lệ" });
      return allowed(u).then(function (ok) {
        if (!ok) return { url: u.href, blocked: true };
        /* 02/12/2026 — Deep Crawl thông minh (opt.smart): tải HTML gốc trước; chỉ mở tab chạy JavaScript khi trang thật sự cần
           (không có H1, ít chữ, khung SPA rỗng) hoặc bị yêu cầu (opt.force: trang chủ, trang Cốt lõi). Dùng lại HTML gốc để so H1,
           không tải thêm lần thứ ba. Trang không cần render nhanh hơn 5–10 lần. */
        var wantRender = !!(opt && opt.render), smart = wantRender && opt.smart;
        var tRaw = Date.now(), rawMs = null; /* bản sửa: thời gian phản hồi chỉ tính lượt tải HTML gốc, không tính chờ render */
        var first = !smart ? load(u.href, { render: wantRender }) : load(u.href, {}).then(function (raw) {
          rawMs = Date.now() - tRaw;
          /* 12/12/2026: opt.skipGroup — nhóm trang đã học là HTML gốc đủ nội dung (docs/QUET-NHANH.md); trang bị buộc render vẫn render */
          /* bản sửa: nhóm bỏ render vẫn render khi có dấu hiệu mạnh (không có H1, khung JavaScript rỗng) */
          var strong = false; if (opt.skipGroup && raw && raw.status === 200 && raw.text) { var ah = analyzeHtml(raw.text, raw.finalUrl || ""); strong = !ah.h1 || /<div[^>]+id\s*=\s*["']?(root|app|__next|__nuxt|svelte)["']?[^>]*>\s*<\/div>/i.test(raw.text); }
          if (!needsRender(raw, opt) || (opt.skipGroup && !opt.force && raw && raw.status === 200 && !strong)) { raw._skipRender = true; return raw; }
          return load(u.href, { render: true }).then(function (r) { r._raw = raw; return r; }, function () { raw._renderFailed = true; return raw; });
        });
        return first.then(function (r) {
          var urls = r.urls || [u.href], seen = {}, loop = false;
          urls.forEach(function (x) { if (seen[x]) loop = true; seen[x] = 1; });
          if (r.loop || (r.error && /redirect|vòng lặp/i.test(r.error))) loop = true;
          var out = { url: u.href, finalUrl: r.finalUrl || u.href, status: (r.chain || [r.status])[0], finalStatus: r.status, hops: Math.max(0, (r.chain || [1]).length - 1), chain: r.chain || [r.status], urls: urls, loop: loop, xRobots: r.xRobots || "", contentType: r.contentType, rendered: !!r.rendered, rawMs: rawMs };
          if (r.blocked) return { url: u.href, blocked: true };
          if (r.error && !r.status) { out.error = r.error; return out; }
          if (r.status !== 200 || !r.text || !/html/i.test(r.contentType || "html")) return out;
          var a = analyzeHtml(r.text, out.finalUrl), host = new URL(out.finalUrl).hostname;
          if (r._skipRender) { out.renderSkipped = true; out.h1JsOnly = false; }
          else if (r._raw && r._raw.status === 200 && r._raw.text) { var ra = analyzeHtml(r._raw.text, out.finalUrl); if (a.h1) out.h1JsOnly = ra.h1 === 0; if (r.rendered) { var schN = function (t) { return (String(t).match(/application\/ld\+json|itemtype\s*=\s*["']?https?:\/\/schema\.org\//gi) || []).length; }; out.rdRaw = { h1: ra.h1, words: ra.words, sch: schN(r._raw.text) }; out.rdRen = { h1: a.h1, words: a.words, sch: schN(r.text) }; } }
          if (r._renderFailed) out.renderFailed = true;
          var rawCheck = opt && opt.render && !smart && a.h1 ? load(u.href, {}).then(function (raw) { if (raw && raw.status === 200 && raw.text) out.h1JsOnly = analyzeHtml(raw.text, out.finalUrl).h1 === 0; }).catch(function () {}) : null;
          var internal = Array.from(new Set(a.links.map(function (l) { return l.href.split("#")[0]; }).filter(function (h) { try { return sameSite(new URL(h).hostname, host); } catch (e) { return false; } }))).slice(0, 500);
          var VG = /^(xem thêm|tại đây|click here|here|read more|chi tiết|xem chi tiết)$/i;
          var vague = a.links.filter(function (l) { return VG.test(l.text.trim()); }).length;
          /* 02/12/2026: số URL nội bộ KHÔNG trùng mà mọi chữ liên kết trỏ tới đều chung chung — cùng tập với `links` (mẫu số của LNK-02) */
          var vgM = {}; a.links.forEach(function (l) { var h = l.href.split("#")[0]; if (internal.indexOf(h) < 0) return; var v = VG.test(l.text.trim()); vgM[h] = vgM[h] === false ? false : v; });
          var vagueU = Object.keys(vgM).filter(function (h) { return vgM[h]; }).length;
          /* phần nội dung chính: bỏ menu, header, footer, aside, script, style (dùng cho bảng/danh sách và SimHash) */
          var mainHtml = r.text.replace(/<(script|style|noscript|nav|header|footer|aside)\b[\s\S]*?<\/\1>/gi, " ");
          var orgIds = Array.from(new Set(a.nodes.filter(function (n) { return types(n).some(function (t) { return ORG_RE.test(t); }); }).map(function (n) { return n["@id"]; }).filter(Boolean)));
          Object.assign(out, { https: out.finalUrl.indexOf("https:") === 0, noindex: /noindex/i.test(a.robotsMeta + " " + (r.xRobots || "")), title: a.title, description: a.description, canonical: a.canonical,
            h1: a.h1, words: a.words, lang: a.lang, ldCount: a.ldCount, ldErrors: a.ldErrors.length, ldTypes: Array.from(new Set(a.nodes.reduce(function (x, n) { return x.concat(types(n)); }, []))).slice(0, 12), orgIds: orgIds,
            /* 08/12/2026: dấu nội dung từng khối schema (loại → mã băm JSON) — nhận ra schema do khung giao diện chèn giống hệt trên nhiều trang */
            /* mọi loại của mọi khối (khối nhiều loại như ["LocalBusiness","Service"] → mỗi loại cùng mã băm của khối) */
            ldSig: a.nodes.slice(0, 40).reduce(function (m, n) { var tt = types(n); if (!tt.length) return m; var s = JSON.stringify(n), h = 5381; for (var i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) | 0; var hv = (h >>> 0).toString(36); tt.forEach(function (t) { if (!m[t]) m[t] = hv; }); return m; }, {}),
            dates: a.nodes.some(function (n) { return n.dateModified || n.datePublished; }), imgs: a.imgs, imgNoAlt: a.imgNoAlt, mixed: a.mixed, jsLinks: a.jsLinks.length, vague: vague, vagueU: vagueU, tels: Array.from(new Set(a.tels)).slice(0, 5), links: internal, truncated: !!r.truncated,
            /* 02/12/2026: SimHash trên phần nội dung chính — khung giao diện chung từng làm nhiều trang sản phẩm bị coi là gần trùng */
            textHash: simhash(visibleText(mainHtml)) });
          /* Dữ liệu cho thuật toán: tên, điện thoại, địa chỉ trong schema; chữ H1; từ khóa nổi bật */
          var orgs = a.nodes.filter(function (n) { return types(n).some(function (t) { return ORG_RE.test(t); }); });
          out.orgNames = Array.from(new Set(orgs.map(function (n) { return typeof n.name === "string" ? n.name.trim() : null; }).filter(Boolean))).slice(0, 5);
          out.schemaPhones = Array.from(new Set(orgs.map(function (n) { return typeof n.telephone === "string" ? n.telephone : null; }).filter(Boolean))).slice(0, 5);
          var addrs = [];
          a.nodes.forEach(function (n) {
            var ad = types(n).indexOf("PostalAddress") >= 0 ? n : (n.address && typeof n.address === "object" ? n.address : null);
            if (typeof n.address === "string") addrs.push(n.address.trim());
            if (ad) { var t = [ad.streetAddress, ad.addressLocality, ad.addressRegion].filter(function (x) { return typeof x === "string" && x.trim(); }).join(", "); if (t) addrs.push(t); }
          });
          out.addresses = Array.from(new Set(addrs)).slice(0, 5);
          var body = r.text.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
          /* crawl-1.2 (17/11/2026): dữ liệu cho tự chấm STR, SD, QLT, EEA, INT */
          out.h2 = (body.match(/<h2\b/gi) || []).length; out.h3 = (body.match(/<h3\b/gi) || []).length;
          out.lists = (body.match(/<(ul|ol)\b/gi) || []).length; out.tables = (body.match(/<table\b/gi) || []).length;
          out.mainLists = (mainHtml.match(/<(ul|ol)\b/gi) || []).length; out.mainTables = (mainHtml.match(/<table\b/gi) || []).length;
          var allT = a.nodes.reduce(function (x, n) { return x.concat(types(n)); }, []);
          out.hasBreadcrumbLd = allT.indexOf("BreadcrumbList") >= 0;
          /* 04/12/2026: link trong breadcrumb (schema BreadcrumbList, hoặc khối HTML có class/aria "breadcrumb") — để biết sản phẩm thuộc danh mục nào */
          var crumbs = [];
          a.nodes.filter(function (n) { return types(n).indexOf("BreadcrumbList") >= 0; }).forEach(function (n) {
            [].concat(n.itemListElement || []).forEach(function (li) { var it = li && (li.item || li.url); var u = typeof it === "string" ? it : it && (it["@id"] || it.url); if (typeof u === "string") crumbs.push(u); });
          });
          (body.match(/<(nav|ol|ul|div|p)\b[^>]*(breadcrumb)[^>]*>[\s\S]*?<\/\1>/gi) || []).slice(0, 2).forEach(function (blk) { (blk.match(/href\s*=\s*["']([^"'#]+)["']/gi) || []).forEach(function (h) { crumbs.push(h.replace(/^href\s*=\s*["']/i, "").replace(/["']$/, "")); }); });
          out.crumbs = Array.from(new Set(crumbs.map(function (u) { try { return new URL(u, out.finalUrl).href; } catch (e) { return null; } }).filter(Boolean))).slice(0, 8);
          out.faqLd = allT.indexOf("FAQPage") >= 0;
          var arts = a.nodes.filter(function (n) { return types(n).some(function (t) { return /^(Article|NewsArticle|BlogPosting|TechArticle|Report)$/.test(t); }); });
          out.artLd = arts.length > 0; out.artNoDate = arts.length > 0 && !arts.some(function (n) { return n.datePublished || n.dateModified; });
          var inSet = {}; out.links.forEach(function (h) { inSet[h] = 1; });
          out.bodyLinks = Array.from(new Set((a.bodyLinks || []).map(function (h) { return h.split("#")[0]; }).filter(function (h) { return inSet[h]; }))).slice(0, 300);
          out.linkTexts = a.links.map(function (l) { return [l.href.split("#")[0], String(l.text || "").trim().slice(0, 80)]; }).filter(function (x) { return x[1]; }).slice(0, 400);
          out.h1text = Array.from(body.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)).map(function (m) { return visibleText(m[1]).slice(0, 150); }).filter(Boolean).slice(0, 3);
          /* 01/12/2026: dàn ý tiêu đề H1–H4 theo thứ tự trên trang (màn Crawled Pages) — [cấp, chữ] */
          out.heads = Array.from(body.matchAll(/<h([1-4])\b[^>]*>([\s\S]*?)<\/h\1>/gi)).slice(0, 80).map(function (m) { return [+m[1], visibleText(m[2]).slice(0, 150)]; });
          out.terms = GEO.Algo ? GEO.Algo.topTerms(visibleText(r.text), 60) : [];
          /* 08/12/2026: ~60 chữ đầu của nội dung chính sau H1 — Striking distance kiểm tra đoạn mở đầu có trả lời truy vấn không */
          out.lead = visibleText((r.text.replace(/<(script|style|noscript|nav|header|footer|aside)\b[\s\S]*?<\/\1>/gi, " ").split(/<\/h1>/i)[1]) || "").split(/\s+/).filter(Boolean).slice(0, 60).join(" ");
          out.metaRobots = a.robotsMeta || "";
          out.ldErrMsgs = a.ldErrors.slice(0, 3);
          /* 18/11/2026: kiểm tra bổ sung (snippet, hreflang, OG, câu hỏi, trả lời trước, tác giả) */
          var rob = (a.robotsMeta + " " + (r.xRobots || "")).toLowerCase(), ms = /max-snippet\s*:\s*(-?\d+)/.exec(rob);
          out.snip = { nosnippet: /nosnippet/.test(rob), maxSnippet: ms ? +ms[1] : null, dataNo: (r.text.match(/\sdata-nosnippet\b/gi) || []).length };
          var hl = Array.from(r.text.matchAll(/<link\b[^>]*hreflang\s*=\s*["']?([^"'\s>]+)/gi)).map(function (x) { return x[1].toLowerCase(); });
          out.hreflang = hl.length ? { n: hl.length, xdef: hl.indexOf("x-default") >= 0 } : null;
          out.og = ["og:title", "og:description", "og:image", "twitter:card"].filter(function (k) { return !new RegExp("<meta[^>]+(property|name)=[\"']" + k + "[\"']", "i").test(r.text); });
          var heads = Array.from(body.matchAll(/<h([23])\b[^>]*>([\s\S]*?)<\/h\1>([\s\S]{0,1500})/gi));
          var QRE = /\?\s*$|^(what|how|why|when|which|who|is|are|can|does)\b|(là gì|như thế nào|thế nào|tại sao|vì sao|bao nhiêu|bao lâu|có nên|có tốt không|ở đâu|khi nào|loại nào|cách nào)/i;
          var qh = heads.filter(function (h) { return QRE.test(visibleText(h[2]).trim()); });
          out.qHeads = qh.length;
          out.qAnswered = qh.filter(function (h) { var pm = /<p\b[^>]*>([\s\S]*?)<\/p>/i.exec(h[3]); if (!pm) return false; var w = visibleText(pm[1]).split(/\s+/).filter(Boolean).length; return w >= 8 && w <= 80; }).length;
          out.secWords = Math.round((a.words || 0) / Math.max(1, out.h2 + out.h3));
          out.authorLd = a.nodes.some(function (n) { return n.author; });
          /* judge-1.1 (30/11/2026): dữ liệu cho PRD-01, PRD-03, REL-01, AUT-03, LOC-02, INT-04 */
          function one(v) { v = Array.isArray(v) ? v[0] : v; return v && typeof v === "object" ? v : null; }
          out.authorUrl = a.nodes.some(function (n) { return [].concat(n.author || []).some(function (x) { return x && typeof x === "object" && (x.url || x["@id"]); }); });
          var prods = a.nodes.filter(function (n) { return types(n).some(function (t) { return /^(Product|ProductGroup)$/.test(t); }); });
          if (prods.length) {
            var p0 = prods[0], of = one(p0.offers), ps = of ? one(of.priceSpecification) : null;
            out.prod = { n: prods.length, name: !!p0.name, image: !!p0.image, offer: !!of,
              price: !!(of && ((of.price != null && of.price !== "") || of.lowPrice != null || (ps && ps.price != null))), currency: !!(of && (of.priceCurrency || (ps && ps.priceCurrency))), avail: !!(of && of.availability),
              brand: !!p0.brand, ident: !!(p0.sku || p0.mpn || p0.gtin || p0.gtin8 || p0.gtin12 || p0.gtin13 || p0.gtin14) };
          } else {
            /* 02/12/2026: Product khai báo bằng Microdata (itemtype=schema.org/Product, vd Haravan, Sapo) — trước đây chỉ đọc JSON-LD nên báo nhầm 0 trang */
            var mi = r.text.search(/itemtype\s*=\s*["']https?:\/\/schema\.org\/(Product|ProductGroup)["']/i);
            /* 02/12/2026: trang danh mục liệt kê nhiều sản phẩm cũng có nhiều khối Product — chỉ tính khi trang có đúng 1 khối Product, hoặc là trang /product(s)/ */
            var mN = (r.text.match(/itemtype\s*=\s*["']https?:\/\/schema\.org\/(Product|ProductGroup)["']/gi) || []).length, mPath = "";
            try { mPath = new URL(out.finalUrl || out.url).pathname; } catch (e) { /* bỏ qua */ }
            if (mi >= 0 && (mN === 1 || /\/products?\//i.test(mPath)) && !/\/(collections?|danh-muc|category|categories)(\/|$)/i.test(mPath)) {
              var seg = r.text.slice(mi, mi + 60000), ip = function (n) { return new RegExp("itemprop\\s*=\\s*[\"'](?:[^\"']*\\s)?" + n + "(?:\\s[^\"']*)?[\"']", "i").test(seg); };
              var offM = /itemtype\s*=\s*["']https?:\/\/schema\.org\/(Offer|AggregateOffer)["']/i.test(seg) || ip("offers");
              if (out.ldTypes && out.ldTypes.indexOf("Product") < 0) out.ldTypes.push("Product");
              if (offM && out.ldTypes && out.ldTypes.indexOf("Offer") < 0) out.ldTypes.push("Offer");
              out.prod = { n: 1, micro: true, name: ip("name"), image: ip("image"), offer: offM, price: ip("price") || ip("lowPrice"), currency: ip("priceCurrency"), avail: ip("availability"), brand: ip("brand"), ident: ip("sku") || ip("mpn") || ip("gtin\\d*") };
            }
          }
          /* 11/12/2026 (tự động hóa đợt 1): giá trị schema có hiện trong chữ trên trang không — SD-02, PRD-02, SVC-03, AUT-02 */
          if (GEO.Algo && GEO.Algo.d1Vis) {
            var vt = visibleText(r.text), lv = {}, nm = function (v) { v = one(v) || v; return typeof v === "string" ? v : v && typeof v.name === "string" ? v.name : ""; };
            if (prods.length) { var q0 = prods[0], qo = one(q0.offers), qs = qo ? one(qo.priceSpecification) : null; lv.prod = GEO.Algo.d1Vis(vt, { name: typeof q0.name === "string" ? q0.name : "", price: qo ? (qo.price != null && qo.price !== "" ? qo.price : qo.lowPrice != null ? qo.lowPrice : qs ? qs.price : null) : null, avail: qo && typeof qo.availability === "string" ? qo.availability : "" }); }
            var svs = a.nodes.filter(function (n) { return types(n).some(function (t) { return /^(Service|ProfessionalService)$/.test(t); }); });
            if (svs.length && typeof svs[0].name === "string") lv.svc = GEO.Algo.d1Vis(vt, { name: svs[0].name });
            if (arts.length) lv.art = GEO.Algo.d1Vis(vt, { name: typeof arts[0].headline === "string" ? arts[0].headline : typeof arts[0].name === "string" ? arts[0].name : "", author: nm(arts[0].author) });
            if (Object.keys(lv).length) out.ldVis = lv;
            /* 12/12/2026 (đợt 2, docs/TU-DONG-DOT-2.md): PRD-04, BRD-03, REL-02, ORG-05, PER-01, PER-03, SVC-02, EEA-03, ACC-02 */
            var d2 = {}, str = function (v) { v = Array.isArray(v) ? v[0] : v; return typeof v === "string" ? v.trim() : v && typeof v === "object" && typeof v.name === "string" ? v.name.trim() : ""; };
            var arr = function (v) { return [].concat(v || []).map(function (x) { return typeof x === "string" ? x : x && x.url || x && x["@id"] || ""; }).filter(function (x) { return /^https?:\/\//.test(x); }); };
            var rt = null; a.nodes.forEach(function (n) { var ag = one(n.aggregateRating) || (types(n).indexOf("AggregateRating") >= 0 ? n : null); if (ag && !rt) rt = { value: ag.ratingValue, count: ag.reviewCount != null ? ag.reviewCount : ag.ratingCount }; if (!rt && (n.review || types(n).indexOf("Review") >= 0)) rt = {}; });
            if (rt && GEO.Algo.d2Rate) d2.rate = GEO.Algo.d2Rate(vt, rt);
            var og = a.nodes.filter(function (n) { return types(n).some(function (t) { return /Organization$|^(LocalBusiness|Corporation|Store|OnlineStore)$/.test(t) || /Business$/.test(t); }); });
            if (og.length) d2.org = og.slice(0, 3).map(function (n) { return { name: str(n.name), legalName: str(n.legalName), taxID: str(n.taxID || n.vatID), founder: str(n.founder), parentOrganization: str(n.parentOrganization), link: !!(n.brand || n.owns || n.parentOrganization || n.subOrganization) }; });
            var br = []; a.nodes.forEach(function (n) { if (types(n).indexOf("Brand") >= 0 && str(n.name)) br.push(str(n.name)); if (n.brand && types(n).some(function (t) { return /^(Product|ProductGroup)$/.test(t); })) { var b = str(n.brand); if (b) br.push(b); } });
            if (br.length) d2.brands = Array.from(new Set(br)).slice(0, 5);
            var pe = a.nodes.filter(function (n) { return types(n).indexOf("Person") >= 0 && str(n.name); });
            if (pe.length) d2.per = pe.slice(0, 5).map(function (n) { return { name: str(n.name), job: str(n.jobTitle), same: arr(n.sameAs).slice(0, 10) }; });
            var osm = []; og.forEach(function (n) { osm = osm.concat(arr(n.sameAs)); }); if (osm.length) d2.same = Array.from(new Set(osm)).slice(0, 15);
            var lt = [], lre = /(công ty|cong ty)\s+(tnhh|cổ phần|cp|trách nhiệm hữu hạn)[^.,;|\n<]{2,60}|(mst|mã số thuế|mã số doanh nghiệp)\s*:?\s*\d{10}(-\d{3})?/gi, lm;
            while ((lm = lre.exec(vt)) && lt.length < 3) lt.push(lm[0].replace(/\s+/g, " ").trim());
            if (lt.length) d2.legalTx = lt;
            if (svs.length || /\/(dich-vu|services?)\//i.test(out.finalUrl || out.url || "")) { d2.svc = true; d2.area = a.nodes.some(function (n) { return n.areaServed; }) || /(khu vực|phục vụ tại|phục vụ khách hàng tại|toàn quốc|tỉnh|thành phố|quận|huyện)/i.test(vt); }
            var hd = (out.title || "") + " " + (out.h1text || []).join(" ");
            if (/(sức khỏe|sức khoẻ|bệnh|thuốc|điều trị|triệu chứng|bác sĩ|mang thai|dinh dưỡng|vay|lãi suất|đầu tư|bảo hiểm|thuế|chứng khoán|pháp luật|luật|thủ tục|ly hôn|an toàn|cháy nổ|điện giật)/i.test(hd)) d2.ymyl = true;
            if (/<input[^>]+type\s*=\s*["']?password/i.test(r.text) && (a.words || 0) < 150) d2.wall = true;
            if (/style\s*=\s*["'][^"']*position\s*:\s*fixed[^"']*(width\s*:\s*100(%|vw)[^"']*height\s*:\s*100(%|vh)|height\s*:\s*100(%|vh)[^"']*width\s*:\s*100(%|vw)|inset\s*:\s*0)/i.test(r.text)) d2.pop = true;
            out.d2 = d2;
          }
          var refs = 0; a.nodes.forEach(function (n) { Object.keys(n).forEach(function (k) { if (k[0] === "@") return; [].concat(n[k]).forEach(function (v) { if (v && typeof v === "object" && !Array.isArray(v) && v["@id"] && !v["@type"]) refs++; }); }); });
          /* ldNodes: chỉ đếm thực thể chính (bỏ khối phụ như địa chỉ, giá, ảnh, đánh giá) */
          out.ldNodes = a.nodes.filter(function (n) { return !types(n).some(function (t) { return /^(PostalAddress|Offer|AggregateOffer|PriceSpecification|UnitPriceSpecification|Brand|ImageObject|ContactPoint|GeoCoordinates|OpeningHoursSpecification|PropertyValue|QuantitativeValue|AggregateRating|Rating|ListItem|SearchAction|EntryPoint|Question|Answer|Place|City|State|Country|AdministrativeArea)$/.test(t); }); }).length; out.idRefs = refs; out.orgNoId = orgs.filter(function (n) { return !n["@id"]; }).length;
          var area = []; a.nodes.forEach(function (n) { [].concat(n.areaServed || []).forEach(function (v) { var s = typeof v === "string" ? v : v && typeof v === "object" && typeof v.name === "string" ? v.name : ""; if (s.trim()) area.push(s.trim()); }); });
          out.areaServed = Array.from(new Set(area)).slice(0, 10);
          /* Liên kết ra ngoài (tên miền + rel) cho kiểm tra affiliate; loại trang cho kiểm tra schema */
          var ext = {}, rx = /<a\b([^>]*)>/gi, m2; var bodyA = r.text.replace(/<script[\s\S]*?<\/script>/gi, " ");
          while ((m2 = rx.exec(bodyA))) { var hr = attr("<a " + m2[1] + ">", "href"); if (!hr || !/^https?:/i.test(hr)) continue; var hh; try { hh = new URL(hr).hostname.replace(/^www\./, "").toLowerCase(); } catch (e) { continue; } if (sameSite(hh, host)) continue; var rel = (attr("<a " + m2[1] + ">", "rel") || "").toLowerCase(); var q = ext[hh] = ext[hh] || [0, 0]; q[0]++; if (!/sponsored|nofollow/.test(rel)) q[1]++; }
          out.extLinks = ext;
          var ogt = ms0(r.text, "og:type"); out.ogType = ogt;
          out.platform = GEO.Platform ? GEO.Platform.detect(r.text) : null; /* 01/12/2026: hồ sơ nền tảng */
          var vt = visibleText(r.text).toLowerCase();
          out.av = 2; /* 04/12/2026: phiên bản dữ liệu quét — 2: đọc được Product dạng Microdata. Máy chấm không kết luận trên dữ liệu cũ hơn mức quy tắc cần. */
          out.productHint = ogt === "product" || /(thêm vào giỏ|add to cart|mua ngay|đặt hàng)/.test(vt) && /(\d[\d.,]*\s?(đ|₫|vnđ|vnd))/.test(vt);
          out.articleHint = ogt === "article" || /\/(tin-tuc|blogs?|bai-viet|kinh-nghiem|huong-dan|news)\//.test(out.finalUrl);
          if (opt && opt.links) { var nl = navFooterLinks(r.text, out.finalUrl); out.navLinks = nl.nav; out.footerLinks = nl.footer; }
          if (opt && opt.links) {
            var og = orgs[0];
            out.org = og ? { found: true, type: types(og).join(", "), id: og["@id"] || null, name: typeof og.name === "string" ? og.name : null, url: typeof og.url === "string" ? og.url : null,
              logo: og.logo ? (typeof og.logo === "string" ? og.logo : og.logo.url || null) : null, sameAs: [].concat(og.sameAs || []).filter(function (x) { return typeof x === "string"; }).slice(0, 8),
              telephone: typeof og.telephone === "string" ? og.telephone.replace(/[^\d+]/g, "") : null, telLinks: Array.from(new Set(a.tels)).slice(0, 5),
              nameVisible: typeof og.name === "string" ? visibleText(r.text).toLowerCase().indexOf(og.name.toLowerCase()) >= 0 : null } : { found: false };
          }
          return rawCheck ? rawCheck.then(function () { return out; }) : out;
        });
      });
    }
    /* Danh sách URL trong sitemap (giống /sitemap của Worker) */
    /* 11/12/2026: opt.extra — sitemap riêng của dự án (website đặt sitemap ở đường dẫn lạ, không khai trong robots.txt); đọc thêm, đứng đầu danh sách.
       "declared" vẫn chỉ tính theo robots.txt (CRW-03 vẫn nhắc khai báo trong robots.txt). */
    function sitemap(input, opt) {
      var home = safe(input); if (!home) return Promise.resolve({ error: "URL không hợp lệ" });
      var extra = ((opt && opt.extra) || []).map(function (u) { var x = safe(u); return x && x.href; }).filter(Boolean);
      return robotsFor(home.origin).then(function (R) {
        var declared = R.robots.sitemaps.length > 0;
        if (extra.length) R = Object.assign({}, R, { robots: Object.assign({}, R.robots, { sitemaps: extra.concat(R.robots.sitemaps) }) });
        var declared0 = declared; declared = declared || extra.length > 0;
        /* 01/12/2026: bỏ trùng (robots.txt Haravan/Shopify lặp dòng Sitemap cho từng User-agent); nếu sitemap khai báo hỏng thì thử vị trí phổ biến (fallbackTried) */
        var COMMON = [home.origin + "/sitemap.xml", home.origin + "/sitemap_index.xml", home.origin + "/wp-sitemap.xml", home.origin + "/sitemap-index.xml"];
        var roots = (declared ? R.robots.sitemaps : COMMON).map(safe).filter(Boolean).map(function (x) { return x.href; }).filter(function (u, i, a) { return a.indexOf(u) === i; }).slice(0, 5);
        var dup = 0, fallbackTried = false;
        var urls = new Set(), files = [], queue = roots.slice();
        function step() {
          if (!queue.length && declared && !fallbackTried && !urls.size) {
            fallbackTried = true;
            COMMON.forEach(function (u) { if (!files.some(function (f) { return f.url === u; })) queue.push(u); });
          }
          if (!queue.length || files.length >= 50) return Promise.resolve();
          var sm = queue.shift();
          return load(sm, { xml: true }).then(function (r) {
            var valid = r.status === 200 && xmlOk(r.text);
            var locs = valid ? Array.from(r.text.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)).map(function (m) { return decode(m[1]); }) : [];
            var isIndex = valid ? /<sitemapindex/i.test(r.text) : false;
            files.push({ url: sm, status: r.status, chain: r.chain || [r.status], error: r.error || null, isIndex: isIndex, count: locs.length, xmlError: r.status === 200 && !valid, declared: declared, fallback: fallbackTried });
            if (fallbackTried && valid && locs.length) { var rest = queue.filter(function (u) { return COMMON.indexOf(u) < 0; }); queue.length = 0; rest.forEach(function (u) { queue.push(u); }); } /* đã thấy sitemap thay thế: bỏ các vị trí phổ biến còn lại */
            if (!declared && valid && !isIndex && files.filter(function (f) { return f.count; }).length > 1) return step();
            if (isIndex) locs.forEach(function (l) { queue.push(l); });
            else for (var i = 0; i < locs.length && urls.size < 200000; i++) { if (urls.has(locs[i])) dup++; urls.add(locs[i]); }
            if (!declared && valid && locs.length) queue.length = 0; /* đã tìm thấy sitemap ở vị trí phổ biến: dừng thử các vị trí khác */
            return step();
          });
        }
        return step().then(function () { return { declared: declared0, custom: extra, declaredUrls: roots, declaredBroken: declared && !files.some(function (f) { return !f.fallback && f.count; }), fallbackUsed: fallbackTried && urls.size > 0, duplicates: dup, files: files, urls: Array.from(urls), truncated: urls.size >= 200000 || queue.length > 0, crawlDelay: R.crawlDelay, robotsRules: R.mine.rules, robotsFound: R.found }; });
      });
    }
    /* Quét trang chủ (giống /scan của Worker) */
    function scanHome(input) {
      var home = safe(input); if (!home) return Promise.resolve({ error: "URL không hợp lệ" });
      var res = { url: home.href, scannedAt: new Date().toISOString(), checks: {} }, host = home.hostname.replace(/^www\./, "");
      return robotsFor(home.origin).then(function (R) {
        res.checks.robots = { status: R.status, error: R.error, found: R.found, sitemaps: R.robots.sitemaps,
          bots: SEARCH_BOTS.concat(TRAIN_BOTS).map(function (b) { var g = groupFor(R.robots, b); return { bot: b, type: SEARCH_BOTS.indexOf(b) >= 0 ? "search" : "training", group: g.matched, rootAllowed: pathAllowed(g.rules, "/") }; }) };
        if (!pathAllowed(R.mine.rules, home.pathname || "/")) { res.blocked = true; res.error = "robots.txt không cho máy quét đọc trang này. Máy quét dừng lại (tôn trọng robots.txt)."; return res; }
        return load(home.href, {}).then(function (hp) {
          res.checks.redirects = { chain: (hp.urls || [home.href]).map(function (u, i) { return { url: u, status: (hp.chain || [])[i] }; }), hops: Math.max(0, (hp.chain || [1]).length - 1), finalStatus: hp.status, finalUrl: hp.finalUrl };
          if (!hp.text) { res.error = "Không tải được trang (" + (hp.error || "HTTP " + hp.status) + ")."; return res; }
          var a = analyzeHtml(hp.text, hp.finalUrl), txt = visibleText(hp.text).toLowerCase();
          res.checks.page = { url: hp.finalUrl, status: hp.status, https: hp.finalUrl.indexOf("https:") === 0, xRobots: hp.xRobots, robotsMeta: a.robotsMeta, title: a.title, description: a.description, canonical: a.canonical,
            h1: a.h1, lang: a.lang, words: a.words, ldCount: a.ldCount, ldErrors: a.ldErrors, ldTypes: Array.from(new Set(a.nodes.reduce(function (x, n) { return x.concat(types(n)); }, []))), jsLinks: a.jsLinks.slice(0, 10), truncated: !!hp.truncated };
          var org = a.nodes.filter(function (n) { return types(n).some(function (t) { return ORG_RE.test(t); }); })[0];
          var chain = Promise.resolve();
          if (org) {
            var sameAs = [].concat(org.sameAs || []).filter(function (x) { return typeof x === "string"; }).slice(0, 8), sa = [];
            sameAs.forEach(function (u) { chain = chain.then(function () { var s = safe(u); if (!s) { sa.push({ url: u, status: null, note: "URL không hợp lệ" }); return; } return load(s.href, { head: true, external: true }).then(function (r) { sa.push({ url: u, status: r.status }); }); }); });
            var name = typeof org.name === "string" ? org.name : null, tel = typeof org.telephone === "string" ? org.telephone.replace(/[^\d+]/g, "") : null;
            chain = chain.then(function () {
              res.checks.organization = { found: true, type: types(org).join(", "), id: org["@id"] || null, name: name, nameVisible: name ? txt.indexOf(name.toLowerCase()) >= 0 : null,
                url: typeof org.url === "string" ? org.url : null, logo: org.logo ? (typeof org.logo === "string" ? org.logo : org.logo.url || null) : null, sameAs: sa,
                telephone: tel, telLinks: Array.from(new Set(a.tels)).slice(0, 5), telMatch: tel && a.tels.length ? a.tels.some(function (t) { return t.slice(-8) === tel.slice(-8); }) : null };
            });
          } else res.checks.organization = { found: false };
          return chain.then(function () { return sitemap(home.href); }).then(function (sm) {
            var sample = [], c2 = Promise.resolve();
            (sm.urls || []).slice(0, 5).forEach(function (u) { c2 = c2.then(function () { return load(u, { head: true }).then(function (r) { sample.push({ url: u, status: r.chain ? r.chain[0] : r.status }); }); }); });
            return c2.then(function () { res.checks.sitemap = { url: (sm.files[0] || {}).url || home.origin + "/sitemap.xml", declared: sm.declared, status: (sm.files[0] || {}).status, xml: (sm.files || []).some(function (f) { return f.count > 0; }), isIndex: (sm.files[0] || {}).isIndex, urls: (sm.urls || []).length, sample: sample }; });
          }).then(function () {
            var internal = Array.from(new Map(a.links.filter(function (l) { try { return sameSite(new URL(l.href).hostname, host); } catch (e) { return false; } }).map(function (l) { return [l.href.split("#")[0], l]; })).values());
            var vague = internal.filter(function (l) { return /^(xem thêm|tại đây|click here|here|read more|chi tiết|xem chi tiết)$/i.test(l.text.trim()); }).length;
            var checkL = internal.slice(0, 15), broken = [], c3 = Promise.resolve();
            checkL.forEach(function (l) { c3 = c3.then(function () { var s = safe(l.href); if (!s || !pathAllowed(R.mine.rules, s.pathname + s.search)) return; return load(s.href, { head: true }).then(function (r) { if (r.status >= 400 || r.status === 0) broken.push({ url: l.href, status: r.status, text: l.text }); }); }); });
            return c3.then(function () { res.checks.links = { internal: internal.length, checked: checkL.length, broken: broken, vagueAnchors: vague, jsOnly: a.jsLinks.length }; res.checks.breadcrumb = { onHome: a.nodes.some(function (n) { return types(n).indexOf("BreadcrumbList") >= 0; }) }; return res; });
          });
        });
      });
    }
    return { page: page, sitemap: sitemap, scanHome: scanHome, robotsFor: robotsFor };
  }
  /* SimHash 64 bit (2 nửa 32 bit) để phát hiện nội dung gần trùng; trả chuỗi hex */
  function simhash(text) {
    var words = String(text || "").toLowerCase().normalize("NFC").split(/[^\p{L}\p{N}]+/u).filter(function (w) { return w.length > 1; });
    if (words.length < 30) return null;
    var v = new Array(64).fill(0);
    for (var i = 0; i + 2 < words.length; i++) {
      var sh = words[i] + " " + words[i + 1] + " " + words[i + 2], h1 = 2166136261, h2 = 5381;
      for (var j = 0; j < sh.length; j++) { var c = sh.charCodeAt(j); h1 = Math.imul(h1 ^ c, 16777619) >>> 0; h2 = (Math.imul(h2, 33) + c) >>> 0; }
      for (var b = 0; b < 32; b++) { v[b] += (h1 >>> b) & 1 ? 1 : -1; v[32 + b] += (h2 >>> b) & 1 ? 1 : -1; }
    }
    var a = 0, c2 = 0; for (var k = 0; k < 32; k++) { if (v[k] > 0) a |= (1 << k); if (v[32 + k] > 0) c2 |= (1 << k); }
    return ("00000000" + (a >>> 0).toString(16)).slice(-8) + ("00000000" + (c2 >>> 0).toString(16)).slice(-8);
  }
  /* Quy tắc quyết định cho một đường dẫn (cùng logic pathAllowed): trả về quy tắc thắng hoặc null */
  function whichRule(rules, path) {
    let best = null;
    for (const r of rules) {
      if (r.path === "" && !r.allow) continue;
      const re = new RegExp("^" + r.path.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$"));
      if (r.path === "" || re.test(path)) { const len = r.path.length; if (!best || len > best.len || (len === best.len && r.allow)) best = { len, rule: r }; }
    }
    return best ? best.rule : null;
  }
  /* Kiểm tra cú pháp robots.txt dán tay (theo RFC 9309 và tài liệu Google): chỉ cảnh báo, không đổi cách đọc */
  function lintRobots(txt) {
    const out = [], known = ["user-agent", "allow", "disallow", "sitemap", "crawl-delay", "host", "clean-param"];
    if (/^\uFEFF/.test(txt)) out.push({ line: 1, msg: "File bắt đầu bằng ký tự BOM; đa số bot vẫn đọc được nhưng nên lưu dạng UTF-8 không BOM." });
    const bytes = new Blob([txt]).size; if (bytes > 512000) out.push({ line: 0, msg: "File lớn hơn 500 KiB: Google bỏ qua phần vượt quá 500 KiB." });
    let seenAgent = false;
    txt.replace(/^\uFEFF/, "").split(/\r?\n/).forEach(function (raw, i) {
      const line = raw.replace(/#.*$/, "").trim(); if (!line) return;
      const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line);
      if (!m) { out.push({ line: i + 1, msg: "Dòng không đúng dạng “Tên: giá trị”, bot sẽ bỏ qua: " + line.slice(0, 80) }); return; }
      const k = m[1].toLowerCase(), v = m[2].trim();
      if (known.indexOf(k) < 0) { out.push({ line: i + 1, msg: "Chỉ thị “" + m[1] + "” không phải chỉ thị chuẩn, bot lớn sẽ bỏ qua." }); return; }
      if (k === "user-agent") { seenAgent = true; if (!v) out.push({ line: i + 1, msg: "User-agent để trống." }); return; }
      if (k === "sitemap") { if (!/^https?:\/\//i.test(v)) out.push({ line: i + 1, msg: "Sitemap phải là URL đầy đủ (https://…): " + v.slice(0, 80) }); return; }
      if ((k === "allow" || k === "disallow") && !seenAgent) out.push({ line: i + 1, msg: m[1] + " nằm trước mọi dòng User-agent nên không thuộc nhóm nào, bot sẽ bỏ qua." });
      if ((k === "allow" || k === "disallow") && v && v[0] !== "/" && v[0] !== "*") out.push({ line: i + 1, msg: "Đường dẫn nên bắt đầu bằng “/”: " + v.slice(0, 80) });
      if (k === "crawl-delay") out.push({ line: i + 1, msg: "Googlebot không dùng Crawl-delay (Bing có dùng)." });
      if (k === "host" || k === "clean-param") out.push({ line: i + 1, msg: "“" + m[1] + "” chỉ Yandex dùng; Google, Bing bỏ qua." });
    });
    return out;
  }
  GEO.Analyzer = { make: make, simhash: simhash, pathAllowed: pathAllowed, parseRobots: parseRobots, groupFor: groupFor, whichRule: whichRule, lintRobots: lintRobots };
})();
