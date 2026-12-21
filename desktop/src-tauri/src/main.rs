// GEO Workspace .exe — bản thử (docs/APP-DANG-NHAP-DONG-BO.md mục 15).
// geo_load thay tiện ích Chrome: tải trang công khai, ghi chuỗi chuyển hướng, chặn địa chỉ nội bộ.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use serde::Serialize;
use std::net::IpAddr;
use std::time::Duration;

const MAX_BYTES: usize = 3_000_000;
const BLOCKED: &str = "Địa chỉ nội bộ (máy này, mạng LAN, modem…) bị chặn để bảo vệ mạng của bạn. App chỉ tải website công khai.";

#[derive(Serialize, Default)]
#[serde(rename_all = "camelCase")]
struct Res {
    url: String,
    #[serde(skip_serializing_if = "Option::is_none")] final_url: Option<String>,
    urls: Vec<String>,
    chain: Vec<u16>,
    status: u16,
    content_type: String,
    x_robots: String,
    #[serde(skip_serializing_if = "Option::is_none")] text: Option<String>,
    truncated: bool,
    #[serde(skip_serializing_if = "Option::is_none")] error: Option<String>,
    blocked: bool,
    #[serde(rename = "loop")] is_loop: bool,
    rendered: bool,
}

fn private_ip(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v) => v.is_private() || v.is_loopback() || v.is_link_local() || v.is_unspecified() || v.is_broadcast() || v.octets()[0] == 0 || (v.octets()[0] == 100 && (v.octets()[1] & 0xc0) == 64),
        IpAddr::V6(v) => v.is_loopback() || v.is_unspecified() || (v.segments()[0] & 0xfe00) == 0xfc00 || (v.segments()[0] & 0xffc0) == 0xfe80 || v.to_ipv4_mapped().map(|x| private_ip(IpAddr::V4(x))).unwrap_or(false),
    }
}

async fn host_private(u: &url::Url) -> bool {
    let host = match u.host_str() { Some(h) => h.trim_matches(|c| c == '[' || c == ']').to_string(), None => return true };
    let hl = host.to_lowercase();
    if hl == "localhost" || hl.ends_with(".localhost") || hl.ends_with(".local") || hl.ends_with(".internal") { return true; }
    if let Ok(ip) = hl.parse::<IpAddr>() { return private_ip(ip); }
    let port = u.port_or_known_default().unwrap_or(443);
    let res = tokio::net::lookup_host((host.as_str(), port)).await;
    let blocked = match res {
        Ok(addrs) => { let v: Vec<_> = addrs.collect(); v.is_empty() || v.iter().any(|a| private_ip(a.ip())) }
        Err(_) => false, // để reqwest báo lỗi tên miền
    };
    blocked
}

#[tauri::command]
async fn geo_load(url: String, head: bool) -> Res {
    let mut out = Res { url: url.clone(), ..Default::default() };
    let start = match url::Url::parse(&url) { Ok(u) if u.scheme() == "http" || u.scheme() == "https" => u, _ => { out.error = Some("URL không hợp lệ".into()); out.blocked = true; return out; } };
    let client = match reqwest::Client::builder().redirect(reqwest::redirect::Policy::none()).timeout(Duration::from_secs(20))
        .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 GEOWorkspace").build() {
        Ok(c) => c, Err(e) => { out.error = Some(e.to_string()); return out; } };
    let mut cur = start; let mut use_get = !head;
    out.urls.push(cur.to_string());
    for hop in 0..=10 {
        if host_private(&cur).await { out.blocked = true; out.status = 0; out.error = Some(if hop == 0 { BLOCKED.into() } else { format!("{} (website chuyển hướng vào địa chỉ nội bộ)", BLOCKED) }); return out; }
        let req = if use_get { client.get(cur.clone()) } else { client.head(cur.clone()) };
        let r = match req.send().await { Ok(r) => r, Err(e) => { out.chain.push(0); out.error = Some(if e.is_timeout() { "Quá thời gian chờ".into() } else { e.to_string() }); return out; } };
        let st = r.status().as_u16();
        if !use_get && (st == 405 || st == 403) { use_get = true; continue; }
        if (300..400).contains(&st) {
            if let Some(next) = r.headers().get("location").and_then(|l| l.to_str().ok()).and_then(|l| cur.join(l).ok()) {
                out.chain.push(st); let s = next.to_string();
                if out.urls.contains(&s) { out.urls.push(s); out.is_loop = true; out.chain.push(0); out.error = Some("Vòng lặp chuyển hướng".into()); return out; }
                out.urls.push(s); cur = next;
                if hop == 10 { out.chain.push(0); out.error = Some("Quá nhiều lần chuyển hướng".into()); return out; }
                continue;
            }
        }
        out.chain.push(st); out.status = st; out.final_url = Some(cur.to_string());
        out.content_type = r.headers().get("content-type").and_then(|v| v.to_str().ok()).unwrap_or("").to_string();
        out.x_robots = r.headers().get("x-robots-tag").and_then(|v| v.to_str().ok()).unwrap_or("").to_string();
        if !head && st == 200 {
            let mut r = r; let mut buf: Vec<u8> = Vec::new();
            loop {
                match r.chunk().await {
                    Ok(Some(c)) => { buf.extend_from_slice(&c); if buf.len() > MAX_BYTES { buf.truncate(MAX_BYTES); out.truncated = true; break; } }
                    Ok(None) => break,
                    Err(e) => { out.error = Some(e.to_string()); break; }
                }
            }
            out.text = Some(String::from_utf8_lossy(&buf).into_owned());
        }
        return out;
    }
    out
}

// Đọc trang sau khi JavaScript chạy: một cửa sổ ẩn cho mỗi trang, lần lượt từng trang (docs mục 15).
static RENDER_LOCK: tokio::sync::Mutex<u64> = tokio::sync::Mutex::const_new(0);

#[derive(serde::Deserialize)]
struct Snap { html: String, url: String }

#[cfg(windows)]
fn run_script(w: &tauri::WebviewWindow, js: &str) -> tokio::sync::oneshot::Receiver<String> {
    let (tx, rx) = tokio::sync::oneshot::channel::<String>();
    let js = js.to_string();
    let _ = w.with_webview(move |pw| unsafe {
        use webview2_com::ExecuteScriptCompletedHandler;
        let core = match pw.controller().CoreWebView2() { Ok(c) => c, Err(_) => return };
        let mut tx = Some(tx);
        let h = ExecuteScriptCompletedHandler::create(Box::new(move |_e, r: String| { if let Some(t) = tx.take() { let _ = t.send(r); } Ok(()) }));
        let _ = core.ExecuteScript(&windows::core::HSTRING::from(js.as_str()), &h);
    });
    rx
}

#[tauri::command]
async fn geo_render(app: tauri::AppHandle, url: String) -> Res {
    use tauri::{webview::PageLoadEvent, Manager, WebviewUrl, WebviewWindowBuilder};
    let mut base = geo_load(url.clone(), false).await;
    if base.status != 200 || base.error.is_some() { return base; }
    let target = match url::Url::parse(base.final_url.as_deref().unwrap_or(&url)) { Ok(u) => u, Err(_) => return base };
    let mut n = RENDER_LOCK.lock().await; *n += 1;
    let label = format!("geo-render-{}", *n);
    let (tx, mut rx) = tokio::sync::mpsc::unbounded_channel::<()>();
    let win = WebviewWindowBuilder::new(&app, &label, WebviewUrl::External(target))
        .visible(false).focused(false).skip_taskbar(true)
        .on_navigation(|u| (u.scheme() == "http" || u.scheme() == "https") && !u.host_str().map(|h| { let h = h.trim_matches(|c| c == '[' || c == ']').to_lowercase(); h == "localhost" || h.ends_with(".localhost") || h.parse::<IpAddr>().map(private_ip).unwrap_or(false) }).unwrap_or(true))
        .on_page_load(move |_, p| { if p.event() == PageLoadEvent::Finished { let _ = tx.send(()); } })
        .build();
    let win = match win { Ok(w) => w, Err(e) => { base.error = Some(format!("Không mở được trang để đọc JavaScript: {}", e)); return base; } };
    let done = tokio::time::timeout(Duration::from_secs(30), rx.recv()).await.is_ok();
    if done { tokio::time::sleep(Duration::from_millis(1500)).await; }
    #[cfg(windows)]
    let snap: Option<Snap> = match tokio::time::timeout(Duration::from_secs(10), run_script(&win, "JSON.stringify({html:'<!doctype html>'+document.documentElement.outerHTML,url:location.href})")).await {
        Ok(Ok(r)) => serde_json::from_str::<String>(&r).ok().and_then(|s| serde_json::from_str::<Snap>(&s).ok()),
        _ => None,
    };
    #[cfg(not(windows))]
    let snap: Option<Snap> = None;
    let _ = win.destroy();
    if let Some(w) = app.get_webview_window(&label) { let _ = w.destroy(); }
    match snap {
        Some(s) => {
            if let Ok(u) = url::Url::parse(&s.url) { if host_private(&u).await { return Res { url, status: 0, blocked: true, error: Some(BLOCKED.into()), ..Default::default() }; } }
            let mut h = s.html; if h.len() > MAX_BYTES { let mut c = MAX_BYTES; while !h.is_char_boundary(c) { c -= 1; } h.truncate(c); base.truncated = true; }
            base.text = Some(h); base.rendered = true; base
        }
        None => { base.error = Some("Không đọc được trang sau khi chạy JavaScript (quá thời gian chờ).".into()); base }
    }
}

// Tự cập nhật vỏ app (docs/APP-DANG-NHAP-DONG-BO.md mục 16): hỏi trước khi tải.
async fn check_update(app: tauri::AppHandle) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    use tauri_plugin_dialog::{DialogExt, MessageDialogButtons};
    use tauri_plugin_updater::UpdaterExt;
    let Some(up) = app.updater()?.check().await? else { return Ok(()) };
    let msg = format!("Có bản app mới {} (đang dùng {}).\nCập nhật ngay? App sẽ tự mở lại.", up.version, up.current_version);
    let (tx, rx) = tokio::sync::oneshot::channel();
    app.dialog()
        .message(msg)
        .title("GEO Workspace")
        .buttons(MessageDialogButtons::OkCancelCustom("Cập nhật".into(), "Để sau".into()))
        .show(move |ok| { let _ = tx.send(ok); });
    if rx.await.unwrap_or(false) {
        up.download_and_install(|_, _| {}, || {}).await?;
        app.restart();
    }
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let h = app.handle().clone();
            tauri::async_runtime::spawn(async move { let _ = check_update(h).await; });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![geo_load, geo_render])
        .run(tauri::generate_context!())
        .expect("không mở được GEO Workspace");
}
