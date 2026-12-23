/* 22/12/2026: hỏi Google tình trạng index từng trang (URL Inspection API) — docs/TECHNICAL-SEO.md. Chỉ đọc. */
(function () {
  var GEO = window.GEO = window.GEO || {}, API = "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect", CAP = 2000, FRESH = 7 * 864e5;
  /* Lý do → mã. Hỏi bằng tiếng Anh để câu trả lời ổn định */
  function reason(s) {
    var c = String(s.coverageState || "");
    if (s.robotsTxtState === "DISALLOWED" || /blocked by robots/i.test(c)) return "robots";
    if (s.verdict === "PASS") return "in";
    if (/soft 404/i.test(c) || s.pageFetchState === "SOFT_404") return "soft404";
    if (/crawled.*not indexed/i.test(c)) return "crawled";
    if (/discovered.*not indexed/i.test(c)) return "disc";
    if (/unknown to google/i.test(c)) return "unknown";
    if (/duplicate|alternate/i.test(c)) return "dup";
    if (/noindex/i.test(c) || /^BLOCKED_BY_(META_TAG|HTTP_HEADER)$/.test(s.indexingState || "")) return "old";
    if (/redirect error/i.test(c)) return "fetch";
    if (/redirect/i.test(c)) return "old";
    if (/not found|server error|forbidden|unauthorized|4xx|5xx/i.test(c) || /NOT_FOUND|SERVER_ERROR|ACCESS|BLOCKED_4XX|REDIRECT_ERROR/.test(s.pageFetchState || "")) return "fetch";
    return c || (s.verdict && s.verdict !== "VERDICT_UNSPECIFIED") ? "other" : null;
  }
  /* Trả {r, c, at, crawl, gc} hoặc null khi Google không trả kết quả rõ ràng */
  function parse(j, now) {
    var s = j && j.inspectionResult && j.inspectionResult.indexStatusResult, r = s && reason(s); if (!r) return null;
    return { r: r, c: String(s.coverageState || "").slice(0, 90), at: now, crawl: String(s.lastCrawlTime || "").slice(0, 10), gc: r === "dup" ? String(s.googleCanonical || "").slice(0, 300) : "" };
  }
  function belongs(site, url) {
    try {
      var u = new URL(url), m = /^sc-domain:(.+)$/.exec(site || ""); if (m) return u.hostname === m[1] || u.hostname.slice(-m[1].length - 1) === "." + m[1];
      return !!site && u.href.indexOf(site) === 0;
    } catch (e) { return false; }
  }
  /* Ngày theo giờ Thái Bình Dương, lúc Google tính lại lượt */
  function day(now) { try { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date(now)); } catch (e) { return new Date(now).toISOString().slice(0, 10); } }
  function left(g, site, now) { var d = g && g.site === site && g.day; return d && d.d === day(now) ? Math.max(0, CAP - d.n) : CAP; }
  /* pages: [{url, key, seen: có hiển thị trên Google}] → danh sách cần hỏi theo thứ tự ưu tiên */
  function pick(pages, map, site, n, now, force) {
    map = map || {};
    return pages.filter(function (p) { var o = map[p.key]; return belongs(site, p.url) && (force || !o || now - o.at >= FRESH); })
      .map(function (p, i) { var o = map[p.key]; return { p: p, i: i, w: o ? 2 : p.seen ? 1 : 0, at: o ? o.at : 0 }; })
      .sort(function (a, b) { return a.w - b.w || a.at - b.at || a.i - b.i; }).slice(0, n).map(function (x) { return x.p; });
  }
  function ask(site, url) { return GEO.GSC.raw("gsc", API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ inspectionUrl: url, siteUrl: site, languageCode: "en-US" }) }).then(function (r) { return r.json(); }); }
  /* o: {site, list, map, tick(done, used), save()} ; trả {done, bad, stop}. Lỗi chung (hết lượt, hết phiên, không có quyền) thì dừng cả lượt */
  var halt = false;
  function run(o) {
    var i = 0, done = 0, bad = 0, used = 0, stop = ""; halt = false;
    function one() {
      if (halt || stop || i >= o.list.length) return Promise.resolve();
      var p = o.list[i++];
      return ask(o.site, p.url).then(function (j) { used++; var x = parse(j, Date.now()); if (x) o.map[p.key] = x; else bad++; }, function (e) {
        var m = String(e && e.message || e);
        if (e.status === 429 || /quota/i.test(m)) stop = "quota"; else if (e.status === 401 || /hết hạn/.test(m)) stop = "login"; else if (e.status === 403) stop = /not been used|disabled/i.test(m) ? "api" : "perm"; else if (!e.status) stop = "net"; else { used++; bad++; }
      }).then(function () { if (stop && stop !== "done") return; done++; if (o.tick) o.tick(done, used); return (done % 20 === 0 && o.save ? o.save(used) : Promise.resolve()).then(one); });
    }
    return Promise.all([one(), one(), one(), one()]).then(function () { return (o.save ? o.save(used) : Promise.resolve()).then(function () { return { done: done, bad: bad, used: used, stop: halt ? "user" : stop }; }); });
  }
  var WHY = { quota: "Google báo hết lượt hỏi hôm nay. Mai bấm tiếp, app nhớ chỗ dừng.", login: "Phiên đăng nhập Google đã hết. Bấm lại để đăng nhập và chạy tiếp.", perm: "Tài khoản Google này chưa có quyền với site đã chọn trong Search Console.", api: "Google Cloud chưa bật Google Search Console API.", net: "Mất kết nối mạng. Bấm lại để chạy tiếp.", user: "Đã dừng. Bấm lại để chạy tiếp." };
  GEO.GIndex = { parse: parse, belongs: belongs, pick: pick, left: left, day: day, run: run, stop: function () { halt = true; }, WHY: WHY, CAP: CAP };
})();
