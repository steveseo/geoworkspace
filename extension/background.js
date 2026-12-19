/* GEO Workspace Helper — tải trang thay cho ứng dụng (không bị CORS, không giới hạn lượt).
   Chỉ tải theo yêu cầu của ứng dụng; không gửi dữ liệu đi đâu khác; không đọc cookie hay mật khẩu. */
const MAX_BYTES = 3000000;
const redirects = new Map(); // url -> { to, status, at }

chrome.webRequest.onBeforeRedirect.addListener(function (d) {
  redirects.set(d.url, { to: d.redirectUrl, status: d.statusCode, at: Date.now() });
  if (redirects.size > 5000) { const cut = Date.now() - 120000; for (const [k, v] of redirects) if (v.at < cut) redirects.delete(k); }
}, { urls: ["<all_urls>"] });

/* Bản 1.8: CHẶN địa chỉ nội bộ (máy này, mạng LAN, modem, mạng công ty) để tiện ích không bị lợi dụng đọc thiết bị trong mạng của bạn.
   Kiểm tra 2 lớp: tên máy/địa chỉ trong URL (trước khi tải) và địa chỉ IP thật mà Chrome đã kết nối (sau khi tải, chống đổi DNS). */
function privateIPv4(h) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h); if (!m) return false;
  const a = +m[1], b = +m[2];
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) || (a === 192 && b === 0 && +m[3] === 0) || (a === 198 && (b === 18 || b === 19));
}
function privateIP(ip) {
  if (!ip) return false;
  let h = String(ip).toLowerCase().replace(/^\[|\]$/g, "");
  if (h.indexOf(":") < 0) return privateIPv4(h);
  const v4 = /(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/.exec(h); if (v4 && /^::(ffff:)?/.test(h)) return privateIPv4(v4[1]);
  const mapped = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(h);
  if (mapped) { const x = parseInt(mapped[1], 16), y = parseInt(mapped[2], 16); return privateIPv4([x >> 8, x & 255, y >> 8, y & 255].join(".")); }
  return h === "::" || h === "::1" || /^f[cd]/.test(h) || /^fe[89ab]/.test(h) || /^ff/.test(h);
}
function privateHost(host) {
  const h = String(host || "").toLowerCase().replace(/\.$/, "");
  if (!h) return true;
  if (h.startsWith("[") || /^[\d.]+$/.test(h)) return privateIP(h);
  if (h.indexOf(".") < 0) return true; /* tên máy trong mạng nội bộ, ví dụ http://router/ */
  return h === "localhost" || /\.(localhost|local|internal|intranet|lan|home|corp|home\.arpa)$/.test(h);
}
function okUrl(u) {
  try { const x = new URL(u); if (!/^https?:$/.test(x.protocol) || x.username || x.password) return null; return privateHost(x.hostname) ? null : x.href; } catch (e) { return null; }
}
const BLOCKED_MSG = "Địa chỉ nội bộ (máy này, mạng LAN, modem…) bị chặn để bảo vệ mạng của bạn. Tiện ích chỉ tải website công khai.";
/* Ghi lại địa chỉ IP thật Chrome đã kết nối cho từng URL (để phát hiện tên miền công khai trỏ vào mạng nội bộ) */
const ipOf = new Map();
function noteIp(d) { if (d.ip) { ipOf.set(d.url, { ip: d.ip, at: Date.now() }); if (ipOf.size > 5000) { const cut = Date.now() - 120000; for (const [k, v] of ipOf) if (v.at < cut) ipOf.delete(k); } } }
chrome.webRequest.onResponseStarted.addListener(noteIp, { urls: ["<all_urls>"] });
chrome.webRequest.onBeforeRedirect.addListener(noteIp, { urls: ["<all_urls>"] });
function hitsPrivate(urls) {
  return (urls || []).some(function (x) { if (!x) return false; if (!okUrl(x)) return true; const r = ipOf.get(x); return !!(r && privateIP(r.ip)); });
}

/* Bản 1.8: chỉ trang ứng dụng mà người dùng đã bấm "Kết nối" trong bảng tiện ích mới được dùng tiện ích.
   Khóa = thư mục chứa file (file://) hoặc origin (localhost). Chrome tự điền sender.url nên trang khác không giả mạo được. */
function appKey(u) {
  try { const x = new URL(u); if (x.protocol === "file:") return "file://" + x.pathname.replace(/[^/]*$/, ""); if (/^https?:$/.test(x.protocol)) return x.origin; } catch (e) { /* bỏ qua */ }
  return null;
}
async function isTrusted(url) {
  const k = appKey(url); if (!k) return false;
  const st = await chrome.storage.local.get("trusted"); return (st.trusted || []).indexOf(k) >= 0;
}
const UNTRUSTED_MSG = "Tiện ích chưa được kết nối với trang ứng dụng này. Bấm biểu tượng GEO Workspace Helper trên thanh công cụ › “Kết nối với trang này”, rồi thử lại.";

function isHttp(u) { try { return /^https?:$/.test(new URL(u).protocol); } catch (e) { return false; } }

async function readText(r) {
  const reader = r.body ? r.body.getReader() : null; const chunks = []; let size = 0, truncated = false;
  if (reader) { while (true) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > MAX_BYTES) { chunks.push(value.slice(0, value.length - (size - MAX_BYTES))); truncated = true; try { await reader.cancel(); } catch (e) {} break; } chunks.push(value); } }
  const buf = new Uint8Array(chunks.reduce((a, c) => a + c.length, 0)); let o = 0; chunks.forEach(c => { buf.set(c, o); o += c.length; });
  return { text: new TextDecoder("utf-8").decode(buf), truncated };
}

function chainFrom(start, since, finalStatus) {
  const urls = [start], chain = []; let cur = start;
  for (let i = 0; i < 10; i++) { const r = redirects.get(cur); if (!r || r.at < since) break; chain.push(r.status); cur = r.to; urls.push(cur); }
  chain.push(finalStatus);
  return { urls, chain };
}

async function load(url, head) {
  const u = okUrl(url); if (!u) return { url, status: 0, blocked: true, error: isHttp(url) ? BLOCKED_MSG : "URL không hợp lệ" };
  const since = Date.now() - 50;
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 20000);
  try {
    let r = await fetch(u, { method: head ? "HEAD" : "GET", redirect: "follow", credentials: "omit", cache: "no-store", signal: ctl.signal });
    if (head && (r.status === 405 || r.status === 403)) r = await fetch(u, { method: "GET", redirect: "follow", credentials: "omit", cache: "no-store", signal: ctl.signal });
    const c = chainFrom(u, since, r.status);
    if (hitsPrivate(c.urls.concat([r.url]))) { try { await r.body?.cancel(); } catch (e) {} return { url: u, status: 0, blocked: true, error: BLOCKED_MSG + " (website chuyển hướng hoặc trỏ vào địa chỉ nội bộ)" }; }
    const out = { url: u, finalUrl: r.url || c.urls[c.urls.length - 1], urls: c.urls, chain: c.chain, status: r.status, contentType: r.headers.get("content-type") || "", xRobots: r.headers.get("x-robots-tag") || "" };
    if (!head && r.status === 200) Object.assign(out, await readText(r)); else { try { await r.body?.cancel(); } catch (e) {} }
    return out;
  } catch (e) {
    /* Tải lỗi (ví dụ vòng lặp chuyển hướng): vẫn gửi chuỗi chuyển hướng đã ghi nhận để ứng dụng nhận ra vòng lặp */
    const c = chainFrom(u, since, 0), rep = new Set(), loop = c.urls.some(x => rep.has(x) || !rep.add(x));
    return { url: u, status: 0, urls: c.urls, chain: c.chain, loop: loop, error: e.name === "AbortError" ? "Quá thời gian chờ" : loop ? "Vòng lặp chuyển hướng (" + String(e.message || e) + ")" : String(e.message || e) };
  }
  finally { clearTimeout(t); }
}

/* Đọc trang sau khi JavaScript chạy: dùng MỘT cửa sổ riêng thu nhỏ và MỘT tab dùng lại cho mọi trang,
   để không có tab nhảy ra nhảy vào trong cửa sổ người dùng đang làm việc.
   Mã cửa sổ lưu trong chrome.storage.session (service worker có thể bị tắt bất cứ lúc nào). */
async function scanTab() {
  const st = await chrome.storage.session.get("scanWin");
  if (st.scanWin) {
    try { const t = await chrome.tabs.get(st.scanWin.tabId); if (t) return t.id; } catch (e) { /* đã bị đóng */ }
  }
  let w = null;
  try { w = await chrome.windows.create({ url: "about:blank", focused: false, state: "minimized" }); }
  catch (e) { try { w = await chrome.windows.create({ url: "about:blank", focused: false, width: 400, height: 300, left: 0, top: 0 }); } catch (e2) { w = null; } }
  if (w && w.tabs && w.tabs[0]) { await chrome.storage.session.set({ scanWin: { windowId: w.id, tabId: w.tabs[0].id } }); return w.tabs[0].id; }
  /* Dự phòng khi không tạo được cửa sổ: một tab nền duy nhất, dùng lại, đóng khi xong */
  const t = await chrome.tabs.create({ url: "about:blank", active: false });
  await chrome.storage.session.set({ scanWin: { windowId: null, tabId: t.id } });
  return t.id;
}
async function closeScanWindow() {
  await unblockTracking();
  const st = await chrome.storage.session.get("scanWin");
  if (st.scanWin) { try { if (st.scanWin.windowId) await chrome.windows.remove(st.scanWin.windowId); else await chrome.tabs.remove(st.scanWin.tabId); } catch (e) { /* đã đóng */ } await chrome.storage.session.remove("scanWin"); }
}
function waitComplete(tabId, ms) {
  return new Promise((resolve) => {
    const t = setTimeout(done, ms);
    function done() { clearTimeout(t); chrome.tabs.onUpdated.removeListener(fn); resolve(); }
    function fn(id, info) { if (id === tabId && info.status === "complete") done(); }
    chrome.tabs.onUpdated.addListener(fn);
  });
}
/* Chặn mã đo lường, quảng cáo CHỈ trong tab quét (luật phiên, gắn theo tabId): không tạo lượt xem ảo cho website.
   Cửa sổ trình duyệt thường của người dùng không bị ảnh hưởng. */
const TRACK_DOMAINS = ["google-analytics.com", "analytics.google.com", "googletagmanager.com", "doubleclick.net", "googleadservices.com", "googlesyndication.com",
  "connect.facebook.net", "analytics.tiktok.com", "clarity.ms", "hotjar.com", "hotjar.io", "static.cloudflareinsights.com", "bat.bing.com", "mc.yandex.ru",
  "sp.zalo.me", "px.ads.linkedin.com", "snap.licdn.com", "static.ads-twitter.com", "ads-twitter.com"];
const TRACK_PATHS = ["||facebook.com/tr", "/g/collect", "/j/collect", "/collect?v=", "/gtm.js", "/gtag/js", "/cdn-cgi/zaraz/", "/cdn-cgi/rum"];
const RULE_BASE = 9100;
const ALL_SUB = ["script", "xmlhttprequest", "image", "ping", "sub_frame", "other", "media", "font", "stylesheet", "websocket"];
/* Bản 1.8: trong tab quét, bỏ cookie gửi đi và cookie website đặt lại → trang được đọc như khách chưa đăng nhập
   (không lộ nội dung tài khoản của bạn, không ghi cookie mới vào Chrome). */
const RULE_COOKIE = RULE_BASE + 50;
async function blockTracking(tabId) {
  const rules = [{ id: RULE_BASE, priority: 1, action: { type: "block" }, condition: { tabIds: [tabId], requestDomains: TRACK_DOMAINS, resourceTypes: ALL_SUB } }]
    .concat(TRACK_PATHS.map((p, i) => ({ id: RULE_BASE + 1 + i, priority: 1, action: { type: "block" }, condition: { tabIds: [tabId], urlFilter: p, resourceTypes: ALL_SUB } })))
    .concat([{ id: RULE_COOKIE, priority: 2, action: { type: "modifyHeaders", requestHeaders: [{ header: "cookie", operation: "remove" }], responseHeaders: [{ header: "set-cookie", operation: "remove" }] },
      condition: { tabIds: [tabId], resourceTypes: ["main_frame"].concat(ALL_SUB) } }]);
  try { await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: rules.map(r => r.id), addRules: rules }); return true; } catch (e) { return false; }
}
async function unblockTracking() {
  const ids = [RULE_BASE, RULE_COOKIE].concat(TRACK_PATHS.map((p, i) => RULE_BASE + 1 + i));
  try { await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: ids }); } catch (e) { /* bỏ qua */ }
}
async function render(url) {
  const u = okUrl(url); if (!u) return { url, status: 0, error: "URL không hợp lệ" };
  const base = await load(u, true); // lấy mã trạng thái, chuỗi chuyển hướng, header
  if (base.status !== 200) return base;
  try {
    const tabId = await scanTab();
    const blocked = await blockTracking(tabId);
    if (!blocked) return Object.assign(base, { error: "Không bật được chặn mã đo lường nên không đọc JavaScript (tránh tạo lượt xem ảo)" });
    const done = waitComplete(tabId, 30000);
    await chrome.tabs.update(tabId, { url: u, muted: true });
    await done;
    await new Promise(r => setTimeout(r, 2500)); // cửa sổ thu nhỏ chạy chậm hơn: đợi lâu hơn một chút
    const [res] = await chrome.scripting.executeScript({ target: { tabId }, func: () => ({ html: "<!doctype html>" + document.documentElement.outerHTML, url: location.href }) });
    chrome.tabs.update(tabId, { url: "about:blank" }).catch(() => {});
    if (res && res.result && hitsPrivate([res.result.url])) return Object.assign(base, { status: 0, blocked: true, text: "", error: BLOCKED_MSG });
    const html = res && res.result ? res.result.html : "";
    return Object.assign(base, { text: html.slice(0, MAX_BYTES), truncated: html.length > MAX_BYTES, rendered: true, trackingBlocked: true, contentType: base.contentType || "text/html" });
  } catch (e) { return Object.assign(base, { error: "Không mở được trang để đọc JavaScript: " + (e.message || e) }); }
}

chrome.runtime.onMessage.addListener(function (msg, sender, send) {
  if (!msg) return;
  const fromPopup = sender.id === chrome.runtime.id && !sender.tab && String(sender.url || "").indexOf("chrome-extension://" + chrome.runtime.id + "/") === 0;
  const pageUrl = sender.tab ? (sender.url || sender.tab.url) : null;
  if (msg.op === "ping") {
    if (fromPopup || !pageUrl) { send({ ok: true, version: chrome.runtime.getManifest().version }); return; }
    isTrusted(pageUrl).then(tr => send({ ok: true, version: chrome.runtime.getManifest().version, trusted: tr })); return true;
  }
  if (msg.op !== "done" && msg.op !== "load") return;
  isTrusted(pageUrl).then(function (tr) {
    if (!tr) { send({ url: msg.url, status: 0, untrusted: true, error: UNTRUSTED_MSG }); return; }
    if (msg.op === "done") return closeScanWindow().then(() => send({ ok: true }));
    return (msg.render ? render(msg.url) : load(msg.url, msg.head)).then(send);
  });
  return true;
});

/* Sau khi tiện ích được cài, cập nhật, tải lại hoặc trình duyệt khởi động: gắn lại cầu nối vào các tab ứng dụng đang mở,
   để người dùng không phải tải lại trang (lỗi "Chưa thấy tiện ích" sang ngày mới). */
function geoReattach() {
  chrome.tabs.query({ url: ["file:///*", "http://localhost/*", "http://127.0.0.1/*"] }, function (tabs) {
    (tabs || []).forEach(function (t) {
      chrome.scripting.executeScript({ target: { tabId: t.id }, files: ["bridge.js"] }, function () { void chrome.runtime.lastError; });
    });
  });
}
chrome.runtime.onInstalled.addListener(geoReattach);
chrome.runtime.onStartup.addListener(geoReattach);
