/* GEO Workspace Scanner — Cloudflare Worker (bản miễn phí), bản 1.4 (thêm POST /suggest cho Nghiên cứu từ khóa).
   CHỈ CÒN MỘT VIỆC: POST /fetch  body {"url":"https://tenmien.vn/","head":false}  → tải thô trang (mã trạng thái, chuỗi chuyển hướng,
   header, nội dung). Mọi phân tích làm trong trình duyệt bằng src/analyzer.js (giống hệt khi dùng tiện ích),
   nên KHÔNG còn phải chép mã phân tích sang file này. Các đường dẫn cũ /scan, /page, /sitemap đã bỏ (ứng dụng không dùng).
   Nguyên tắc: chỉ đọc trang công khai; tôn trọng robots.txt với user-agent của máy quét; chặn địa chỉ nội bộ;
   giới hạn dung lượng, thời gian; khóa truy cập ACCESS_KEY bắt buộc. */
const UA = "GEOWorkspaceScanner/1.0 (+kiem tra GEO theo yeu cau chu website)";
const UA_TOKEN = "geoworkspacescanner";
const MAX_BYTES = 1500000;
const TIMEOUT = 10000;
const MAX_FETCH = 40; // Workers miễn phí giới hạn 50 truy vấn con mỗi lần gọi

const CORS = { "access-control-allow-origin": "*", "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type, x-geo-key" };
function json(d, s = 200) { return new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json; charset=utf-8", ...CORS } }); }

/* So khóa với thời gian không đổi (không lộ độ dài khớp qua thời gian phản hồi) */
function sameKey(a, b) {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let d = x.length ^ y.length; const n = Math.max(x.length, y.length);
  for (let i = 0; i < n; i++) d |= (x[i] || 0) ^ (y[i] || 0);
  return d === 0;
}

function safeUrl(u, env) {
  try {
    const x = new URL(/^https?:\/\//i.test(u) ? u : "https://" + u);
    if (!/^https?:$/.test(x.protocol) || x.username || x.password) return null;
    const h = x.hostname.toLowerCase();
    if (env && env.ALLOW_LOCAL === "1") return x; // chỉ dùng khi kiểm thử
    if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal") || h.endsWith(".lan") || !h.includes(".")) return null;
    if (/^\d+\.\d+\.\d+\.\d+$/.test(h) || h.includes(":") || h.startsWith("[")) return null; // không cho địa chỉ IP trực tiếp
    if (x.port && !["80", "443"].includes(x.port)) return null;
    return x;
  } catch { return null; }
}

function makeFetcher(env) {
  let n = 0;
  return async function get(url, opt = {}) {
    if (n >= MAX_FETCH) return { status: 0, url, error: "Đã đạt giới hạn số lần tải trong một lần quét" };
    n++;
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), TIMEOUT);
    try {
      const r = await fetch(url, { method: opt.method || "GET", redirect: opt.redirect || "follow", signal: ctl.signal, headers: { "user-agent": UA, accept: opt.accept || "text/html,application/xhtml+xml,*/*" } });
      const out = { status: r.status, url: r.url || url, location: r.headers.get("location"), contentType: r.headers.get("content-type") || "", xRobots: r.headers.get("x-robots-tag") || "" };
      if (opt.method === "HEAD" || (opt.redirect === "manual" && !opt.read)) { try { await r.body?.cancel(); } catch {} return out; }
      const reader = r.body ? r.body.getReader() : null; const chunks = []; let size = 0;
      if (reader) { while (true) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > MAX_BYTES) { chunks.push(value.slice(0, value.length - (size - MAX_BYTES))); try { await reader.cancel(); } catch {} break; } chunks.push(value); } }
      const buf = new Uint8Array(chunks.reduce((a, c) => a + c.length, 0)); let o = 0; chunks.forEach(c => { buf.set(c, o); o += c.length; });
      out.text = new TextDecoder("utf-8").decode(buf); out.truncated = size > MAX_BYTES;
      return out;
    } catch (e) { return { status: 0, url, error: e.name === "AbortError" ? "Quá thời gian chờ" : String(e.message || e) }; }
    finally { clearTimeout(t); }
  };
}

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

/* ---------- Dùng chung cho quét toàn site ---------- */
const RCACHE = new Map(); // bộ nhớ đệm robots.txt theo origin, 10 phút
async function robotsFor(origin, get) {
  const c = RCACHE.get(origin);
  if (c && Date.now() - c.at < 600000) return c.v;
  const rb = await get(origin + "/robots.txt", { accept: "text/plain,*/*" });
  const robots = rb.status === 200 && rb.text && !/<html/i.test(rb.text.slice(0, 500)) ? parseRobots(rb.text) : { groups: [], sitemaps: [] };
  const mine = groupFor(robots, UA_TOKEN);
  const v = { found: rb.status === 200, status: rb.status, robots, mine, crawlDelay: mine.delay };
  RCACHE.set(origin, { at: Date.now(), v });
  return v;
}

/* ---------- Tải thô (phân tích làm ở trình duyệt, đỡ tốn CPU của Worker) ---------- */
async function rawLoad(input, head, env) {
  const get = makeFetcher(env);
  const u = safeUrl(input, env);
  if (!u) return { url: input, error: "URL không hợp lệ hoặc không được phép tải" };
  if (u.pathname !== "/robots.txt") { const R = await robotsFor(u.origin, get); if (!pathAllowed(R.mine.rules, u.pathname)) return { url: u.href, blocked: true }; }
  const urls = [u.href], chain = []; let cur = u.href, last = null;
  for (let i = 0; i < 6; i++) {
    const r = await get(cur, { redirect: "manual", method: head ? "HEAD" : "GET" });
    chain.push(r.status); last = r;
    if (r.status >= 300 && r.status < 400 && r.location) { const nx = safeUrl(new URL(r.location, cur).href, env); if (!nx) break; cur = nx.href; urls.push(cur); continue; }
    break;
  }
  if (head && last && (last.status === 405 || last.status === 0)) { const g = await get(cur, { redirect: "manual" }); chain[chain.length - 1] = g.status; last = g; }
  let text = null, truncated = false;
  if (!head && last && last.status === 200) { const g = await get(cur, { redirect: "manual", read: true }); chain[chain.length - 1] = g.status; if (g.status !== 200) { last = g; } text = g.text || ""; truncated = !!g.truncated; last = Object.assign({}, last, { contentType: g.contentType, xRobots: g.xRobots }); }
  return { url: u.href, finalUrl: cur, urls, chain, status: last ? last.status : 0, contentType: last ? last.contentType : "", xRobots: last ? last.xRobots : "", text, truncated, error: last && last.error || null };
}


/* ---------- Bản 1.4: gợi ý tìm kiếm Google cho Nghiên cứu từ khóa ----------
   POST /suggest  body {"q":["máy xúc mini","máy xúc mini a"], "hl":"vi", "gl":"vn"} → {"results":{"máy xúc mini":["…","…"]}}
   Chỉ gọi tới suggestqueries.google.com (cố định, không nhận URL từ ngoài). Tối đa 30 cụm mỗi lần, cách nhau 120 ms. */
const SUGGEST_MAX = 30;
async function suggest(body) {
  const list = (Array.isArray(body.q) ? body.q : []).map(s => String(s || "").trim().slice(0, 120)).filter(Boolean).slice(0, SUGGEST_MAX);
  const hl = /^[a-z]{2}$/i.test(body.hl || "") ? body.hl : "vi", gl = /^[a-z]{2}$/i.test(body.gl || "") ? body.gl : "vn";
  const results = {}, errors = {};
  for (const q of list) {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), TIMEOUT);
    try {
      const r = await fetch("https://suggestqueries.google.com/complete/search?client=firefox&ie=utf-8&oe=utf-8&hl=" + hl + "&gl=" + gl + "&q=" + encodeURIComponent(q), { signal: ctl.signal, headers: { "user-agent": UA, accept: "application/json" } });
      if (r.status !== 200) { errors[q] = "HTTP " + r.status; if (r.status === 429) break; continue; }
      const j = JSON.parse(new TextDecoder("utf-8").decode(await r.arrayBuffer()));
      results[q] = Array.isArray(j[1]) ? j[1].map(String).slice(0, 20) : [];
    } catch (e) { errors[q] = e.name === "AbortError" ? "Quá thời gian chờ" : String(e.message || e); }
    finally { clearTimeout(t); }
    await new Promise(res => setTimeout(res, 120));
  }
  return { results, errors };
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { headers: CORS });
    /* Bản 1.3: khóa truy cập BẮT BUỘC. Chưa đặt biến ACCESS_KEY trong Cloudflare thì máy quét từ chối mọi yêu cầu tải trang
       (tránh người lạ biết địa chỉ Worker dùng ké, tiêu hết hạn mức miễn phí). ALLOW_LOCAL=1 chỉ dùng khi kiểm thử trên máy. */
    const keyOff = env && env.ALLOW_LOCAL === "1" && !env.ACCESS_KEY;
    const u = new URL(request.url);
    if (request.method === "GET" && (u.pathname === "/" || u.pathname === "/health")) return json({ ok: true, name: "GEO Workspace Scanner", version: "1.4", keyConfigured: !!(env && env.ACCESS_KEY) });
    if (request.method === "POST" && !keyOff) {
      if (!env || !env.ACCESS_KEY || String(env.ACCESS_KEY).length < 12) return json({ error: "Máy quét chưa đặt khóa truy cập (bắt buộc từ bản 1.3). Trong Cloudflare: Worker › Settings › Variables and Secrets › thêm ACCESS_KEY (ít nhất 12 ký tự), rồi dán cùng khóa vào ứng dụng.", code: "NO_KEY_SET" }, 401);
      if (!sameKey(request.headers.get("x-geo-key") || "", String(env.ACCESS_KEY))) return json({ error: "Sai hoặc thiếu khóa truy cập máy quét. Kiểm tra ô “Khóa truy cập” trong ứng dụng.", code: "BAD_KEY" }, 401);
    }
    if (request.method !== "POST" || (u.pathname !== "/fetch" && u.pathname !== "/suggest")) return json({ error: "Không tìm thấy" }, 404);
    let body; try { body = await request.json(); } catch { return json({ error: "Dữ liệu gửi lên không hợp lệ" }, 400); }
    if (u.pathname === "/suggest") { try { return json(await suggest(body)); } catch (e) { return json({ error: "Máy quét gặp lỗi: " + String(e.message || e) }, 500); } }
    try { return json(await rawLoad(String(body.url || "").trim(), !!body.head, env)); }
    catch (e) { return json({ error: "Máy quét gặp lỗi: " + String(e.message || e) }, 500); }
  }
};
