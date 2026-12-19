/* Bổ sung dữ liệu cho bộ CRW (duyệt 16/11/2026):
   - Nhập file xuất từ Search Console (người dùng chọn lý do cho từng file; ứng dụng chỉ lấy cột URL).
   - Đọc nhật ký truy cập ở CHẾ ĐỘ AN TOÀN: xử lý từng phần ngay trên máy; chỉ giữ lượt của bot có IP thuộc danh sách
     chính thức (Google, Microsoft, OpenAI, Perplexity); mọi dòng khác bỏ ngay, không lưu IP; chỉ lưu số tổng hợp.
   Không gửi dữ liệu đi đâu. */
window.GEO = window.GEO || {};
(function () {
  "use strict";
  /* Danh sách IP chính thức do các công ty công bố (định dạng {prefixes:[{ipv4Prefix|ipv6Prefix}]}) */
  var RANGES = {
    Googlebot: "https://developers.google.com/static/search/apis/ipranges/googlebot.json",
    Bingbot: "https://www.bing.com/toolbox/bingbot.json",
    "OAI-SearchBot": "https://openai.com/searchbot.json",
    "ChatGPT-User": "https://openai.com/chatgpt-user.json",
    GPTBot: "https://openai.com/gptbot.json",
    PerplexityBot: "https://www.perplexity.com/perplexitybot.json"
  };
  var UA = [["OAI-SearchBot", /OAI-SearchBot/i], ["ChatGPT-User", /ChatGPT-User/i], ["GPTBot", /GPTBot/i], ["PerplexityBot", /PerplexityBot/i], ["Bingbot", /bingbot/i], ["Googlebot", /Googlebot/i]];

  /* ---------- So khớp IP với dải CIDR (IPv4 và IPv6) ---------- */
  function ip4(s) { var p = s.split("."); if (p.length !== 4) return null; var n = 0n; for (var i = 0; i < 4; i++) { var v = +p[i]; if (!(v >= 0 && v <= 255) || p[i] === "") return null; n = (n << 8n) + BigInt(v); } return n; }
  function ip6(s) {
    s = s.replace(/^\[|\]$/g, "").split("%")[0];
    if (s.indexOf(".") >= 0) { var last = s.slice(s.lastIndexOf(":") + 1), v4 = ip4(last); if (v4 === null) return null; s = s.slice(0, s.lastIndexOf(":") + 1) + (v4 >> 16n).toString(16) + ":" + (v4 & 0xffffn).toString(16); }
    var parts = s.split("::"); if (parts.length > 2) return null;
    var head = parts[0] ? parts[0].split(":") : [], tail = parts.length > 1 && parts[1] ? parts[1].split(":") : [];
    var fill = 8 - head.length - tail.length; if (fill < 0 || (parts.length === 1 && fill !== 0)) return null;
    var all = head.concat(new Array(parts.length > 1 ? fill : 0).fill("0"), tail), n = 0n;
    for (var i = 0; i < 8; i++) { if (!/^[0-9a-f]{1,4}$/i.test(all[i])) return null; n = (n << 16n) + BigInt(parseInt(all[i], 16)); }
    return n;
  }
  function parseIp(s) { if (!s) return null; if (s.indexOf(":") >= 0) { var v = ip6(s); return v === null ? null : { v: 6, n: v }; } var w = ip4(s); return w === null ? null : { v: 4, n: w }; }
  function cidr(c) { var a = c.split("/"), ip = parseIp(a[0]); if (!ip) return null; var bits = ip.v === 4 ? 32 : 128, len = a[1] === undefined ? bits : +a[1]; var mask = len === 0 ? 0n : ((1n << BigInt(len)) - 1n) << BigInt(bits - len); return { v: ip.v, net: ip.n & mask, mask: mask }; }
  function inRanges(ip, list) { var p = parseIp(ip); if (!p) return false; return list.some(function (r) { return r.v === p.v && (p.n & r.mask) === r.net; }); }
  function parseRangeJson(text) {
    var j; try { j = JSON.parse(text); } catch (e) { return []; }
    return (j.prefixes || []).map(function (x) { return cidr(x.ipv4Prefix || x.ipv6Prefix || ""); }).filter(Boolean);
  }
  function loadRanges(load) {
    var out = {}, chain = Promise.resolve();
    Object.keys(RANGES).forEach(function (b) { chain = chain.then(function () { return load(RANGES[b], {}).then(function (r) { out[b] = r && r.status === 200 && r.text ? parseRangeJson(r.text) : []; }, function () { out[b] = []; }); }); });
    return chain.then(function () { return out; });
  }

  /* ---------- Nhật ký truy cập: định dạng Combined/Common Log của Apache, Nginx ---------- */
  var LINE = /^(\S+) \S+ \S+ \[([^\]]+)\] "(?:[A-Z]+) ([^ "]+)[^"]*" (\d{3}) \S+(?: "[^"]*" "([^"]*)")?/;
  /* Đọc file từng phần 4 MB; onLine chỉ nhận dòng của bot (dòng khác bỏ ngay, không giữ). */
  function scanLog(file, ranges, onProgress) {
    var CH = 4 * 1024 * 1024, pos = 0, rest = "", dec = new TextDecoder("utf-8"), gz = /\.gz$/i.test(file.name);
    var agg = { byBot: {}, unverified: 0, other: 0, unparsed: 0, lines: 0, first: null, last: null, rangesMissing: [] };
    Object.keys(RANGES).forEach(function (b) { if (!ranges[b] || !ranges[b].length) agg.rangesMissing.push(b); });
    function handle(line) {
      if (!line) return; agg.lines++;
      var m = LINE.exec(line); if (!m) { agg.unparsed++; return; }
      var ua = m[5] || "", bot = null;
      for (var i = 0; i < UA.length; i++) if (UA[i][1].test(ua)) { bot = UA[i][0]; break; }
      if (!bot) { agg.other++; return; } /* khách thật: chỉ đếm, không giữ gì */
      var ip = m[1];
      if (!ranges[bot] || !ranges[bot].length || !inRanges(ip, ranges[bot])) { agg.unverified++; return; } /* bot giả mạo hoặc không xác minh được: chỉ đếm */
      var x = agg.byBot[bot] = agg.byBot[bot] || { verified: 0, blocked: 0, status: {}, paths: {} };
      var st = m[4], path = m[3].split("?")[0].slice(0, 200);
      x.verified++; x.status[st] = (x.status[st] || 0) + 1; if (st === "403" || st === "429") x.blocked++;
      x.paths[path] = (x.paths[path] || 0) + 1;
      var d = m[2].split(":")[0]; if (!agg.first) agg.first = d; agg.last = d;
    }
    function finish() {
      if (rest) handle(rest);
      Object.keys(agg.byBot).forEach(function (b) { var p = agg.byBot[b].paths; agg.byBot[b].topPaths = Object.keys(p).sort(function (a, c) { return p[c] - p[a]; }).slice(0, 20).map(function (k) { return [k, p[k]]; }); delete agg.byBot[b].paths; });
      agg.range = (agg.first || "?") + " – " + (agg.last || "?");
      return agg;
    }
    if (gz) {
      if (typeof DecompressionStream === "undefined") return Promise.reject(new Error("Trình duyệt không giải nén được .gz; hãy giải nén file trước."));
      var reader = file.stream().pipeThrough(new DecompressionStream("gzip")).pipeThrough(new TextDecoderStream()).getReader(), read = 0;
      function pump() {
        return reader.read().then(function (r) {
          if (r.done) return finish();
          var text = rest + r.value, lines = text.split(/\r?\n/); rest = lines.pop(); lines.forEach(handle);
          read += r.value.length; if (onProgress) onProgress(Math.min(0.99, read / (file.size * 8)), agg);
          return pump();
        });
      }
      return pump();
    }
    function step() {
      if (pos >= file.size) return Promise.resolve(finish());
      return file.slice(pos, pos + CH).arrayBuffer().then(function (buf) {
        pos += CH;
        var text = rest + dec.decode(buf, { stream: pos < file.size }), lines = text.split(/\r?\n/); rest = lines.pop(); lines.forEach(handle);
        if (onProgress) onProgress(Math.min(1, pos / file.size), agg);
        return new Promise(function (r) { setTimeout(r, 0); }).then(step);
      });
    }
    return step();
  }

  /* ---------- Search Console: lấy URL từ file CSV hoặc Excel ---------- */
  function urlsFromFile(file) {
    var isX = /\.xlsx$/i.test(file.name);
    var p = isX ? GEO.needExcel().then(function () { return file.arrayBuffer(); }).then(function (b) { var wb = new ExcelJS.Workbook(); return wb.xlsx.load(b).then(function () { var out = []; wb.eachSheet(function (ws) { ws.eachRow(function (row) { row.eachCell(function (c) { var v = c.value && c.value.text ? c.value.text : c.value; if (typeof v === "string") out.push(v); }); }); }); return out.join("\n"); }); }) : file.text();
    return p.then(function (text) {
      var m = String(text).match(/https?:\/\/[^\s",;<>]+/g) || [], seen = {};
      return m.map(function (u) { return u.replace(/[).,]+$/, ""); }).filter(function (u) { if (seen[u]) return false; seen[u] = 1; return true; });
    });
  }

  GEO.CRWPlus = { RANGES: RANGES, loadRanges: loadRanges, scanLog: scanLog, inRanges: inRanges, cidr: cidr, parseRangeJson: parseRangeJson, urlsFromFile: urlsFromFile, LINE: LINE };
})();
