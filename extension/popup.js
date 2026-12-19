/* Bảng kiểm tra trạng thái: cho người dùng biết tiện ích đang thiếu quyền gì và cách sửa. */
const bad = [];
function set(id, ok, text) {
  const r = document.getElementById("r-" + id);
  r.className = "row " + (ok ? "ok" : "bad");
  r.querySelector(".ic").textContent = ok ? "✓" : "!";
  document.getElementById("h-" + id).innerHTML = text;
  if (!ok) bad.push(id);
}
function summary() {
  const s = document.getElementById("sum");
  s.className = "state " + (bad.length ? "bad" : "ok");
  document.getElementById("sum-t").textContent = bad.length ? "Chưa sẵn sàng" : "Sẵn sàng hoạt động";
  document.getElementById("sum-h").textContent = bad.length ? "Sửa " + bad.length + " mục có dấu ! bên dưới" : "Ứng dụng GEO có thể dùng tiện ích để tải trang";
}
document.getElementById("ver").textContent = "Phiên bản " + chrome.runtime.getManifest().version;
/* Bản 1.8: chỉ trang ứng dụng được bấm "Kết nối" mới dùng được tiện ích (trang lạ, file HTML lạ không lợi dụng được) */
function appKey(u) {
  try { const x = new URL(u); if (x.protocol === "file:") return "file://" + x.pathname.replace(/[^/]*$/, ""); if (/^https?:$/.test(x.protocol)) return x.origin; } catch (e) { /* bỏ qua */ }
  return null;
}
async function getTrusted() { const st = await chrome.storage.local.get("trusted"); return st.trusted || []; }
async function pairCheck() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const trusted = await getTrusted();
  const url = tab && tab.url || "";
  const local = /^file:\/\//.test(url) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(url) || /^https:\/\/steveseo\.github\.io\//.test(url);
  let isApp = false;
  if (local) { try { const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => !!document.querySelector('meta[name="geo-workspace"]') }); isApp = !!(r && r.result); } catch (e) { isApp = false; } }
  const key = isApp ? appKey(url) : null, on = !!(key && trusted.indexOf(key) >= 0);
  const acts = document.getElementById("pair-acts");
  if (isApp) {
    acts.hidden = false;
    document.getElementById("pair").hidden = on;
    document.getElementById("unpair").hidden = !on;
    set("pair", on, on ? "Trang ứng dụng này đã được kết nối." : "Trang ứng dụng này <b>chưa được kết nối</b>. Bấm nút bên dưới (chỉ cần làm một lần cho thư mục ứng dụng).");
    document.getElementById("pair").onclick = async () => { const t = await getTrusted(); if (t.indexOf(key) < 0) t.push(key); await chrome.storage.local.set({ trusted: t }); await reannounce(tab.id); location.reload(); };
    document.getElementById("unpair").onclick = async () => { const t = (await getTrusted()).filter(k => k !== key); await chrome.storage.local.set({ trusted: t }); await reannounce(tab.id); location.reload(); };
  } else {
    set("pair", trusted.length > 0, trusted.length ? "Đã kết nối " + trusted.length + " thư mục ứng dụng. Muốn kết nối thêm: mở trang ứng dụng GEO rồi bấm lại biểu tượng này." :
      "Chưa kết nối. Mở trang ứng dụng GEO (file <b>index.html</b>), rồi bấm lại biểu tượng này và chọn <b>Kết nối với trang này</b>.");
  }
}
async function reannounce(tabId) { try { await chrome.scripting.executeScript({ target: { tabId }, files: ["bridge.js"] }); } catch (e) { /* bỏ qua */ } }
Promise.all([
  pairCheck().catch(() => set("pair", false, "Không kiểm tra được tab hiện tại.")),
  chrome.runtime.sendMessage({ op: "ping" }).then(r => set("sw", !!(r && r.ok), "Hoạt động bình thường. (Trong trang tiện ích, chữ “Không hoạt động” khi rảnh là bình thường: Chrome tự đánh thức khi cần.)"),
    () => set("sw", false, "Không phản hồi. Vào trang cài đặt tiện ích, tắt rồi bật lại GEO Workspace Helper.")),
  chrome.permissions.contains({ origins: ["<all_urls>"] }).then(ok => set("site", ok, ok ? "Được đọc mọi trang web (cần để kiểm tra website của bạn)." :
    "Đang bị giới hạn. Mở trang cài đặt tiện ích › mục <b>Quyền truy cập vào trang web</b> › chọn <b>Trên tất cả các trang web</b>.")),
  new Promise(res => chrome.extension.isAllowedFileSchemeAccess(ok => { set("file", ok, ok ? "Đã bật (cần vì ứng dụng mở bằng file index.html)." :
    "Đang tắt. Mở trang cài đặt tiện ích › bật <b>Cho phép truy cập vào các URL của tệp</b>."); res(); }))
]).then(summary);
document.getElementById("open").addEventListener("click", () => chrome.tabs.create({ url: "chrome://extensions/?id=" + chrome.runtime.id }));
document.getElementById("reload").addEventListener("click", () => chrome.runtime.reload());
