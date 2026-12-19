/* BackupService — sao lưu và khôi phục JSON (Blueprint mục 7).
   File = { manifest, data }. Checksum SHA-256 tính trên phần data sau khi chuẩn hóa theo JCS (RFC 8785):
   khóa đối tượng sắp theo thứ tự đơn vị UTF-16, giữ nguyên thứ tự mảng và nội dung chuỗi, mã hóa UTF-8.
   Khi tạo file, bản ghi trong mỗi bảng được sắp theo id. */
window.GEO = window.GEO || {};
(function () {
  "use strict";
  var R = GEO.Repo;
  var FORMAT = "geo-workspace-backup", FORMAT_VERSION = 1;
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  /* Khóa ngoại cần kiểm tra: bảng -> {trường: bảng đích} */
  var FK = {
    project_domains: {}, competitors: {}, prompts: {}, entities: {}, audits: {},
    criteria: { audit_id: "audits" },
    findings: { audit_id: "audits", criterion_id: "criteria" },
    evidence: {},
    evidence_links: { evidence_id: "evidence", finding_id: "findings", entity_id: "entities", issue_id: "issues", ai_run_id: "ai_runs", misconception_id: "misconceptions" },
    entity_relations: { from_entity_id: "entities", to_entity_id: "entities" },
    ai_runs: { prompt_id: "prompts" },
    ai_mentions: { ai_run_id: "ai_runs", competitor_id: "competitors" },
    ai_citations: { ai_run_id: "ai_runs", competitor_id: "competitors" },
    misconceptions: { ai_run_id: "ai_runs", issue_id: "issues" },
    issues: { finding_id: "findings", ai_run_id: "ai_runs", misconception_id: "misconceptions" },
    activity_logs: {},
    /* SEO A–Z (schema 2). seo_rank.sync_id không kiểm tra: seo_sync có thể được cắt bớt */
    seo_kw: {}, seo_pages: {}, seo_rank: {}, seo_sync: {},
    seo_kw_page: { keyword_id: "seo_kw", page_id: "seo_pages" },
    seo_ga4: { page_id: "seo_pages" }
  };
  /* Trường mới của issues (Action) và activity_logs (Change Log) — mặc định khi chuyển đổi file cũ */
  var ISSUE_V2 = { rule_code: null, rule_version: null, finding_key: null, evidence: [], confidence: null, risk: null, approval: null,
    baseline: null, evaluation: null, eval_after_days: null, snooze_until: null };

  /* ---------- JCS (RFC 8785) cho dữ liệu JSON thông thường ---------- */
  function jcs(v) {
    if (v === null || typeof v !== "object") {
      if (typeof v === "number" && !isFinite(v)) throw new Error("NON_FINITE_NUMBER");
      return JSON.stringify(v);
    }
    if (Array.isArray(v)) return "[" + v.map(function (x) { return x === undefined ? "null" : jcs(x); }).join(",") + "]";
    return "{" + Object.keys(v).filter(function (k) { return v[k] !== undefined; }).sort().map(function (k) { return JSON.stringify(k) + ":" + jcs(v[k]); }).join(",") + "}";
  }
  function sha256(str) {
    if (!(window.crypto && crypto.subtle)) return Promise.reject(Object.assign(new Error("NO_CRYPTO"), { code: "NO_CRYPTO" }));
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode(str)).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
    });
  }
  function sortById(data) {
    var out = {};
    R.TABLES.forEach(function (t) { out[t] = (data[t] || []).slice().sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; }); });
    return out;
  }
  /* Từ 0.30.0: file sao lưu có thêm phần "settings" = quyết định và dữ liệu người dùng nhập nằm trong app_meta
     (trước đây bị mất khi khôi phục). Có mã kiểm tra riêng manifest.settings_sha256. KHÔNG chứa khóa bí mật
     (API key PageSpeed, Gemini, khóa máy quét), KHÔNG chứa dữ liệu kỹ thuật tạm (kết quả quét, trạng thái CRW).
     Ứng dụng bản cũ mở file mới vẫn được (bỏ qua phần settings); file cũ không có settings thì giữ nguyên app_meta hiện tại. */
  var SETTINGS_KEYS = ["rc_last", "kw_trend_hide", "kw_trend_dec", "cannibal", "webm", "pgroups", "pgroups_v1", "tmap", "crw_overrides", "crw_gsc", "crw_cf", "crw_stats", "crw_bots",
    "affiliate_domains", "profiles", "ent_setup", "report_sign", "rb_paste", "crw_auto_days", "lh_hist",
    "autopilot", "judge_calib", "ext_names", "ext_found", "content" /* 15/12/2026: không gian Nội dung (bài viết, mẫu lệnh, giọng văn) */ /* 04/12/2026: tên thường gọi, link nguồn ngoài */ /* 0.31.0: cấu hình Trợ lý vận hành, kết quả học từ người dùng của bộ nhận định */];
  function pickSettings(meta) {
    var s = {};
    SETTINGS_KEYS.forEach(function (k) { if (meta && meta[k] !== undefined && meta[k] !== null) s[k] = meta[k]; });
    return JSON.parse(JSON.stringify(s)); /* chuẩn hóa JSON: NaN/Infinity → null, bỏ undefined (JCS không nhận số không hữu hạn) */
  }
  function checkSettings(s) {
    if (s === undefined) return null;
    if (!s || typeof s !== "object" || Array.isArray(s)) throw fail(5, "Phần cài đặt (settings) trong file không đúng định dạng.");
    Object.keys(s).forEach(function (k) { if (SETTINGS_KEYS.indexOf(k) < 0) throw fail(5, "Phần cài đặt có mục không xác định: " + k + "."); });
    return s;
  }
  function counts(data) { var c = {}; R.TABLES.forEach(function (t) { c[t] = (data[t] || []).length; }); return c; }
  function stamp(d) { function p(n) { return ("0" + n).slice(-2); } return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "_" + p(d.getHours()) + p(d.getMinutes()); }

  /* ---------- Tạo bản sao lưu ---------- */
  function build() {
    return R.dumpAll().then(function (dump) {
      var data = sortById(dump.data);
      var proj = data.projects.filter(function (p) { return !p.deleted_at; })[0];
      if (!proj) throw Object.assign(new Error("NO_PROJECT"), { code: "NO_PROJECT" });
      var settings = pickSettings(dump.meta);
      return Promise.all([sha256(jcs(data)), sha256(jcs(settings))]).then(function (hs) {
        var hash = hs[0], created = new Date();
        var file = {
          manifest: { format: FORMAT, format_version: FORMAT_VERSION, app_version: R.APP_VERSION, schema_version: R.SCHEMA_VERSION,
            created_at: created.toISOString(), project_id: proj.id, project_name: proj.name, project_domain: proj.domain,
            record_counts: counts(data), data_sha256: hash, settings_keys: Object.keys(settings).sort(), settings_sha256: hs[1] },
          data: data,
          settings: settings
        };
        var text = JSON.stringify(file);
        var safe = String(proj.domain || "du-an").replace(/[^a-z0-9.-]/gi, "_");
        return { text: text, name: "GEO_backup_" + safe + "_" + stamp(created) + ".json", manifest: file.manifest };
      });
    });
  }
  function download(name, text) {
    var blob = new Blob([text], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  /* Tạo, tải xuống, ghi nhận thời điểm sao lưu. Ném lỗi nếu bất kỳ bước nào thất bại. */
  function backupNow() {
    return build().then(function (b) {
      download(b.name, b.text);
      return R.setMeta("last_backup_at", b.manifest.created_at).then(function () { return R.setMeta("changes_since_backup", 0); }).then(function () { return b; });
    });
  }

  /* ---------- Kiểm tra file khôi phục (bước 1–5) ---------- */
  function fail(step, msg) { var e = new Error(msg); e.code = "INVALID_BACKUP"; e.step = step; e.userMessage = msg; return e; }
  function parse(text) {
    var file;
    try { file = JSON.parse(text); } catch (e) { throw fail(1, "File không phải JSON hợp lệ."); }
    if (!file || typeof file !== "object" || !file.manifest || !file.data) throw fail(1, "File không phải bản sao lưu của ứng dụng này.");
    return file;
  }
  function checkManifest(m) {
    if (m.format !== FORMAT) throw fail(2, "File không phải bản sao lưu của GEO Intelligence Workspace.");
    if (m.format_version !== FORMAT_VERSION) throw fail(2, "Định dạng bản sao lưu không được hỗ trợ (phiên bản " + esc(m.format_version) + ").");
    if (typeof m.schema_version !== "number") throw fail(2, "Bản sao lưu thiếu thông tin phiên bản dữ liệu.");
    if (m.schema_version > R.SCHEMA_VERSION) throw fail(2, "File được tạo bởi phiên bản ứng dụng mới hơn. Hãy cập nhật ứng dụng rồi mở lại.");
  }
  function esc(v) { return String(v); }
  function migrate(data, fromVersion) {
    /* Chuyển đổi bậc thang, chạy trên bản sao trong bộ nhớ (checksum đã kiểm tra trên dữ liệu gốc). */
    if (fromVersion === R.SCHEMA_VERSION) return data;
    if (fromVersion < 1 || fromVersion > R.SCHEMA_VERSION) throw fail(4, "Chưa hỗ trợ chuyển đổi từ phiên bản dữ liệu " + fromVersion + ".");
    if (fromVersion === 1) { /* 1 → 2: thêm 5 kho SEO rỗng; issues, activity_logs thêm trường mới */
      ["seo_kw", "seo_pages", "seo_kw_page", "seo_rank", "seo_sync"].forEach(function (t) { if (!data[t]) data[t] = []; });
      data.issues = (data.issues || []).map(function (r) { var o = Object.assign({}, r); Object.keys(ISSUE_V2).forEach(function (k) { if (o[k] === undefined) o[k] = JSON.parse(JSON.stringify(ISSUE_V2[k])); }); return o; });
      data.activity_logs = (data.activity_logs || []).map(function (r) { return Object.assign({ changed_by: "user", reason: null, sync_id: null }, r); });
      fromVersion = 2;
    }
    else if (fromVersion === 2) { /* 2 → 3: thêm kho seo_ga4 rỗng (đợt 1e) */
      if (!data.seo_ga4) data.seo_ga4 = [];
      fromVersion = 3;
    }
    return migrate(data, fromVersion);
  }
  function linkErrors(data, pid) {
    var ids = {};
    R.TABLES.forEach(function (t) { ids[t] = {}; (data[t] || []).forEach(function (r) { ids[t][r.id] = true; }); });
    for (var ti = 0; ti < R.TABLES.length; ti++) {
      var t = R.TABLES[ti], fk = FK[t] || {}, rows = data[t] || [];
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        if (t !== "projects" && r.project_id !== pid) return "Bản ghi " + r.id + " (" + t + ") không thuộc dự án trong file.";
        for (var f in fk) if (r[f] != null && !ids[fk[f]][r[f]]) return "Bản ghi " + r.id + " (" + t + ") liên kết tới " + fk[f] + " không tồn tại.";
      }
    }
    var seen = {};
    for (var j = 0; j < (data.ai_mentions || []).length; j++) {
      var m = data.ai_mentions[j];
      if (m.deleted_at) continue;
      var k = m.ai_run_id + "|" + m.subject_key;
      if (seen[k]) return "Một lần chạy AI có hai mention cho cùng một thương hiệu.";
      seen[k] = true;
    }
    return null;
  }
  function checkData(data, m) {
    var tables = Object.keys(data);
    for (var i = 0; i < tables.length; i++) if (R.TABLES.indexOf(tables[i]) < 0) throw fail(5, "File có bảng không xác định: " + tables[i] + ".");
    var all = {};
    for (var ti = 0; ti < R.TABLES.length; ti++) {
      var t = R.TABLES[ti], rows = data[t] || [];
      if (!Array.isArray(rows)) throw fail(5, "Bảng " + t + " không đúng định dạng.");
      for (var j = 0; j < rows.length; j++) {
        var r = rows[j];
        if (!r || typeof r !== "object" || Array.isArray(r)) throw fail(5, "Bảng " + t + " có bản ghi không đúng định dạng.");
        if (typeof r.id !== "string" || !UUID.test(r.id)) throw fail(5, "Bảng " + t + " có ID không hợp lệ.");
        if (all[r.id]) throw fail(5, "File có ID bị trùng: " + r.id + ".");
        all[r.id] = true;
        if (t !== "activity_logs") {
          if (typeof r.created_at !== "string" || isNaN(Date.parse(r.created_at))) throw fail(5, "Bản ghi " + r.id + " thiếu hoặc sai thời điểm tạo.");
          if (typeof r.row_version !== "number" || r.row_version < 1 || Math.floor(r.row_version) !== r.row_version) throw fail(5, "Bản ghi " + r.id + " sai row_version.");
        } else if (typeof r.at !== "string" || isNaN(Date.parse(r.at))) throw fail(5, "Lịch sử thay đổi có thời điểm không hợp lệ.");
      }
    }
    var live = (data.projects || []).filter(function (p) { return !p.deleted_at; });
    if (live.length !== 1) throw fail(5, "File phải có đúng một dự án.");
    var p = live[0];
    if (typeof p.name !== "string" || !p.name.trim() || typeof p.domain !== "string" || !p.domain.trim()) throw fail(5, "Dự án trong file thiếu tên hoặc website.");
    var le = linkErrors(data, p.id);
    if (le) throw fail(5, le);
    return p;
  }
  /* Bước 1–5. Trả về { project, data, counts, manifest } để xem trước. */
  function inspect(text) {
    var file = parse(text);                                  // 1
    var m = file.manifest; checkManifest(m);                 // 2
    var raw = file.data;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw fail(3, "Phần dữ liệu của file không đúng định dạng.");
    var c = counts(raw);
    var mc = m.record_counts || {};
    for (var i = 0; i < R.TABLES.length; i++) { var t = R.TABLES[i]; if ((mc[t] || 0) !== c[t]) throw fail(3, "Số bản ghi của bảng " + t + " không khớp với thông tin trong file. File có thể bị sửa hoặc bị hỏng."); }
    var hasSet = file.settings !== undefined;
    if (hasSet !== (m.settings_sha256 !== undefined)) throw fail(3, "Phần cài đặt trong file không khớp với thông tin kiểm tra. File có thể bị sửa hoặc bị hỏng.");
    return Promise.all([sha256(jcs(raw)), hasSet ? sha256(jcs(file.settings)) : Promise.resolve(null)]).then(function (hs) { // 3: checksum trên dữ liệu gốc
      if (hs[0] !== m.data_sha256) throw fail(3, "Mã kiểm tra (checksum) không khớp. File có thể bị sửa hoặc tải về không đầy đủ.");
      if (hasSet && hs[1] !== m.settings_sha256) throw fail(3, "Mã kiểm tra phần cài đặt không khớp. File có thể bị sửa hoặc tải về không đầy đủ.");
      var data = migrate(JSON.parse(JSON.stringify(raw)), m.schema_version); // 4: trên bản sao
      var p = checkData(data, m);                                            // 5
      var settings = hasSet ? checkSettings(JSON.parse(JSON.stringify(file.settings))) : null;
      return { project: p, data: data, counts: counts(data), manifest: m, settings: settings };
    });
  }
  /* Bước 8–9: thay thế trong một transaction, kiểm tra trong chính transaction đó */
  function restore(inspected) {
    var t = new Date().toISOString();
    var patch = { schema_version: R.SCHEMA_VERSION, app_version: R.APP_VERSION, last_restore_at: t, last_saved_at: t, changes_since_backup: 0 };
    /* File có phần cài đặt: thay toàn bộ các mục trong danh sách (mục không có trong file thì xóa, giá trị undefined = xóa) */
    if (inspected.settings) patch.__wipe = true;
    if (inspected.settings) SETTINGS_KEYS.forEach(function (k) { patch[k] = inspected.settings[k] !== undefined ? inspected.settings[k] : undefined; });
    return R.replaceAll(inspected.data, inspected.counts, patch,
      function (back) { return linkErrors(back, inspected.project.id); });
  }
  function readFile(file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(fr.result); };
      fr.onerror = function () { reject(fail(1, "Không đọc được file.")); };
      fr.readAsText(file, "utf-8");
    });
  }
  GEO.Backup = { SETTINGS_KEYS: SETTINGS_KEYS, build: build, backupNow: backupNow, inspect: inspect, restore: restore, readFile: readFile, jcs: jcs, sha256: sha256, _migrate: migrate /* chỉ để kiểm thử */,
    MAX_BYTES: 70 * 1024 * 1024 /* đo ở GĐ3: 100.000 bản ghi, 70 MB khôi phục được */ };
})();
