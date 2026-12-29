/* Lớp dữ liệu: IndexedDB + Repositories.
   Giao diện không gọi IndexedDB trực tiếp; mọi đọc/ghi đi qua GEO.Repo.
   Quy tắc transaction: chuẩn bị dữ liệu xong mới mở transaction; trong transaction chỉ có lệnh IndexedDB;
   chỉ báo thành công khi transaction "complete". */
window.GEO = window.GEO || {};
(function () {
  "use strict";
  var DB_NAME = "geo-workspace" + GEO.Projects.suffix; /* bản dùng thử dùng kho dữ liệu riêng */
  var SCHEMA_VERSION = 3; /* 2: thêm 5 kho SEO (docs/seo-flow/du-lieu-chung.md); 3: kho seo_ga4 (đợt 1e); backup.js có migrate 1→2→3 */
  var DB_VERSION = 4; /* 2: thêm kho kỹ thuật crawl_pages (không thuộc 17 bảng, không vào file sao lưu); 3: 5 kho SEO; 4: seo_ga4 */
  var APP_VERSION = "0.32.0";
  /* 17 bảng MVP (Blueprint mục 6) + 5 kho SEO A–Z + store kỹ thuật app_meta */
  var TABLES = ["projects", "project_domains", "competitors", "criteria", "audits", "findings", "evidence", "evidence_links",
    "entities", "entity_relations", "prompts", "ai_runs", "ai_mentions", "ai_citations", "misconceptions", "issues", "activity_logs",
    "seo_kw", "seo_pages", "seo_kw_page", "seo_rank", "seo_sync", "seo_ga4"];
  /* Chỉ mục thêm cho kho SEO (ngoài project_id) */
  var SEO_INDEX = { seo_kw: ["kw_norm"], seo_pages: ["url_norm"], seo_kw_page: ["keyword_id", "page_id"], seo_rank: ["keyword_id", "page_id", "period_start"], seo_sync: ["job"], seo_ga4: ["page_id", "url_norm", "period_start"] };
  var dbp = null;
  /* Cài đặt của máy/người dùng, không thuộc dự án: giữ khi xóa dự án hoặc phục hồi bản sao lưu */
  var KEEP = ["app_version", "schema_version", "fetch_provider", "gemini", "psi_api_key", "scanner_url", "scanner_key", "ui_bg_image", "report_sign", "onboarding_hidden", "crw_js_enabled"];
  var failNext = null, failCount = 0; // chỉ dùng cho kiểm thử: giả lập lỗi ghi

  var crawlCache = null; /* Promise<mảng dòng crawl_pages> — xem crawlGetAll */
  function open() {
    if (dbp) return dbp;
    dbp = new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(err("NO_IDB")); return; }
      var req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function () {
        var db = req.result;
        TABLES.forEach(function (t) {
          if (!db.objectStoreNames.contains(t)) {
            var st = db.createObjectStore(t, { keyPath: "id" });
            if (t !== "projects") st.createIndex("project_id", "project_id", { unique: false });
            (SEO_INDEX[t] || []).forEach(function (f) { st.createIndex(f, f, { unique: false }); });
          }
        });
        if (!db.objectStoreNames.contains("app_meta")) db.createObjectStore("app_meta", { keyPath: "key" });
        if (!db.objectStoreNames.contains("crawl_pages")) db.createObjectStore("crawl_pages", { keyPath: "url" });
      };
      req.onsuccess = function () {
        var db = req.result;
        db.onversionchange = function () { db.close(); if (GEO.onDbVersionChange) GEO.onDbVersionChange(); };
        resolve(db);
      };
      req.onerror = function () { reject(err("OPEN", req.error)); };
      req.onblocked = function () { reject(err("BLOCKED")); };
    });
    return dbp;
  }
  function err(code, cause) { var e = new Error(code); e.code = code; e.cause = cause; e.name = cause && cause.name || code; return e; }
  function uuid() { return (crypto.randomUUID ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3 | 8)).toString(16); })); }
  function now() { return new Date().toISOString(); }

  /* Đọc: transaction chỉ đọc */
  function getAll(store) {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(store, "readonly"), req = tx.objectStore(store).getAll();
        tx.oncomplete = function () { resolve(req.result || []); };
        tx.onerror = tx.onabort = function () { reject(err("READ", tx.error)); };
      });
    });
  }

  /* Ghi: ops = [{store, value} | {store, key, del:true}], check = hàm kiểm tra chạy trong transaction (đọc rồi quyết định) */
  function write(stores, build) {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx;
        try { tx = db.transaction(stores, "readwrite"); } catch (e) { reject(err("TX", e)); return; }
        var result;
        tx.oncomplete = function () { resolve(result); };
        tx.onabort = function () { reject(tx._why || err("ABORT", tx.error)); };
        tx.onerror = function (ev) { ev.preventDefault && ev.preventDefault(); };
        try {
          if (failCount > 0) { failCount--; tx._why = err(failNext, { name: failNext }); tx.abort(); return; }
          build(tx, function (r) { result = r; }, function (why) { tx._why = why; tx.abort(); });
        } catch (e) { tx._why = err("BUILD", e); try { tx.abort(); } catch (x) { /* đã đóng */ } }
      });
    });
  }

  /* Ghi lịch sử và tăng bộ đếm thay đổi, trong transaction đang mở.
     extra (tùy chọn) = { changed_by: "user" | "system:<luồng>", reason, sync_id } — Change Log SEO A–Z */
  function logChange(tx, pid, table, rid, action, before, after, extra) {
    var t = now(), x = extra || {};
    tx.objectStore("activity_logs").add({ id: uuid(), project_id: pid, table_name: table, record_id: rid, action: action, at: t, before: before, after: after,
      changed_by: x.changed_by || "user", reason: x.reason || null, sync_id: x.sync_id || null });
    var meta = tx.objectStore("app_meta");
    meta.put({ key: "last_saved_at", value: t });
    var c = meta.get("changes_since_backup");
    c.onsuccess = function () { meta.put({ key: "changes_since_backup", value: ((c.result && c.result.value) || 0) + 1 }); };
  }

  var Repo = {
    TABLES: TABLES,
    SCHEMA_VERSION: SCHEMA_VERSION,
    APP_VERSION: APP_VERSION,
    uuid: uuid,
    open: open,
    /* Dự án hiện tại: bản ghi chưa xóa duy nhất */
    getProject: function () {
      return getAll("projects").then(function (rows) { return rows.filter(function (p) { return !p.deleted_at; })[0] || null; });
    },
    getDomains: function (pid) { return getAll("project_domains").then(function (r) { return r.filter(function (d) { return d.project_id === pid && !d.deleted_at; }); }); },
    getActivity: function (pid, n) {
      return getAll("activity_logs").then(function (r) {
        return r.filter(function (a) { return a.project_id === pid; }).sort(function (a, b) { return a.at < b.at ? 1 : -1; }).slice(0, n || 10);
      });
    },
    /* Kho SEO: đọc theo dự án (chỉ mục project_id) */
    seoList: function (table, pid) {
      return open().then(function (db) {
        return new Promise(function (resolve, reject) {
          var tx = db.transaction(table, "readonly"), r = tx.objectStore(table).index("project_id").getAll(pid);
          tx.oncomplete = function () { resolve((r.result || []).filter(function (x) { return !x.deleted_at; })); };
          tx.onerror = tx.onabort = function () { reject(err("READ", tx.error)); };
        });
      });
    },
    /* Đợt 1a: một lần đồng bộ = một transaction: dòng seo_rank (ghi đè theo id băm) + một dòng seo_sync + app_meta.seo_fresh.
       sync: {job, source, trigger, period_start, period_end, status, truncated, mode, file_name, error}; fresh: {nhóm: {...}} hoặc null.
       Không ghi activity_logs từng dòng (du-lieu-chung mục 1.8). Trả về dòng seo_sync đã ghi. */
    /* Đợt 1b: ent = {brand: [cụm], seen: "gsc"|"csv"} → cùng transaction tạo/cập nhật seo_kw, seo_pages và gắn keyword_id/page_id (GEO.SEO.entityPlan) */
    seoRankWrite: function (pid, sync, rows, fresh, ent, store) {
      store = store || "seo_rank"; /* 1e: dùng chung cho seo_ga4 */
      var t = now(), sid = uuid(), list = (rows || []).map(function (r) { return Object.assign({}, r, { sync_id: sid, synced_at: t, created_at: t, updated_at: t }); });
      var useEnt = !!(ent && list.length && GEO.SEO && GEO.SEO.entityPlan);
      var s = Object.assign({ id: sid, project_id: pid, job: "gsc", source: "gsc", trigger: "manual", period_start: null, period_end: null, status: "ok",
        rows_in: list.length, rows_new: 0, rows_updated: 0, rows_rejected: 0, truncated: false, mode: "merge", file_name: null, file_sha256: null, error: null,
        started_at: t, finished_at: t, attempt: 1, created_at: t, updated_at: t, deleted_at: null, row_version: 1 }, sync, { id: sid, project_id: pid, rows_in: list.length });
      return write(useEnt ? [store, "seo_sync", "app_meta", "seo_kw", "seo_pages"] : [store, "seo_sync", "app_meta"], function (tx, done) {
        var rs = tx.objectStore(store), meta = tx.objectStore("app_meta"), ks = rs.getAllKeys(), kwR = null, pgR = null, left = useEnt ? 3 : 1;
        if (useEnt) {
          kwR = tx.objectStore("seo_kw").index("project_id").getAll(pid); kwR.onsuccess = step;
          pgR = tx.objectStore("seo_pages").index("project_id").getAll(pid); pgR.onsuccess = step;
        }
        ks.onsuccess = step;
        function step() {
          if (--left) return;
          if (useEnt) {
            var plan = GEO.SEO.entityPlan(list, kwR.result || [], pgR.result || [], { pid: pid, at: t, seen: ent.seen || "gsc", brand: ent.brand || [] });
            list = plan.rows;
            plan.kw.forEach(function (k) { tx.objectStore("seo_kw").put(k); });
            plan.pages.forEach(function (g) { tx.objectStore("seo_pages").put(g); });
            s.kw_new = plan.kw.filter(function (k) { return k.created_at === t; }).length;
            s.pages_new = plan.pages.filter(function (g) { return g.created_at === t; }).length;
          }
          var have = {}; (ks.result || []).forEach(function (k) { have[k] = true; });
          list.forEach(function (r) { if (have[r.id]) s.rows_updated++; else s.rows_new++; rs.put(r); });
          tx.objectStore("seo_sync").put(s);
          meta.put({ key: "last_saved_at", value: t });
          var c = meta.get("changes_since_backup"); c.onsuccess = function () { meta.put({ key: "changes_since_backup", value: ((c.result && c.result.value) || 0) + 1 }); };
          if (fresh) { var f = meta.get("seo_fresh"); f.onsuccess = function () { var cur = Object.assign({}, f.result && f.result.value); Object.keys(fresh).forEach(function (g) { var o = cur[g] || {}, n = Object.assign({}, o, fresh[g], { last_synced_at: t }); if (o.period_end && (!n.period_end || n.period_end < o.period_end)) n.period_end = o.period_end; /* kỳ cũ ghi sau không lùi độ mới */ cur[g] = n; }); meta.put({ key: "seo_fresh", value: cur }); }; }
          done(s);
        }
      });
    },
    /* Đợt 1d: F5 — gợi ý trang mục tiêu cho từ khóa Đang theo dõi (GEO.SEO.mapPlan), một transaction. Máy ghi, không ghi activity_logs từng dòng */
    seoMapRun: function (pid) {
      var t = now();
      return write(["seo_kw", "seo_kw_page", "seo_rank", "app_meta"], function (tx, done) {
        var get = function (s) { return tx.objectStore(s).index("project_id").getAll(pid); };
        var a = get("seo_kw"), b = get("seo_kw_page"), c = get("seo_rank"), left = 3;
        a.onsuccess = b.onsuccess = c.onsuccess = function () {
          if (--left) return;
          var plan = GEO.SEO.mapPlan(a.result || [], b.result || [], c.result || [], { pid: pid, at: t, newId: uuid });
          plan.put.forEach(function (r) { tx.objectStore("seo_kw_page").put(r); });
          if (plan.put.length) {
            var meta = tx.objectStore("app_meta"); meta.put({ key: "last_saved_at", value: t });
            var g = meta.get("changes_since_backup"); g.onsuccess = function () { meta.put({ key: "changes_since_backup", value: ((g.result && g.result.value) || 0) + 1 }); };
          }
          done(plan);
        };
      });
    },
    /* Đợt 1d: người dùng Duyệt / Bỏ qua / Chọn trang khác (GEO.SEO.targetPlan); mỗi dòng đổi một activity_logs */
    seoTarget: function (pid, kwId, action, pageId, reason) {
      var t = now();
      return write(["seo_kw_page", "activity_logs", "app_meta"], function (tx, done, fail) {
        var st = tx.objectStore("seo_kw_page"), g = st.index("keyword_id").getAll(kwId);
        g.onsuccess = function () {
          var plan;
          try { plan = GEO.SEO.targetPlan((g.result || []).filter(function (x) { return x.project_id === pid; }), kwId, action, pageId, reason, { pid: pid, at: t, newId: uuid }); }
          catch (e) { fail(err(e.code || "TARGET", e)); return; }
          plan.put.forEach(function (r) { st.put(r); logChange(tx, pid, "seo_kw_page", r.id, r.row_version === 1 ? "create" : "update", null, { page_id: r.page_id, decision: r.decision, is_current: r.is_current, change_reason: r.change_reason }, { reason: reason || action }); });
          done(plan.put.length);
        };
      });
    },
    /* Đợt 1c: người dùng đổi trường Manual của seo_kw / seo_pages (nhiều bản ghi, một transaction); mỗi bản ghi một dòng activity_logs */
    seoUpdate: function (table, pid, ids, patch) {
      var t = now();
      return write([table, "activity_logs", "app_meta"], function (tx, done, fail) {
        var st = tx.objectStore(table), left = ids.length, n = 0;
        if (!left) { done(0); return; }
        ids.forEach(function (id) {
          var g = st.get(id);
          g.onsuccess = function () {
            var cur = g.result;
            if (!cur || cur.deleted_at || cur.project_id !== pid) { fail(err("NOT_FOUND")); return; }
            var before = {}, after = {}, ch = false;
            Object.keys(patch).forEach(function (k) { if (cur[k] !== patch[k]) { before[k] = cur[k]; after[k] = patch[k]; ch = true; } });
            if (ch) { st.put(Object.assign({}, cur, patch, { updated_at: t, row_version: (cur.row_version || 1) + 1 })); logChange(tx, pid, table, id, "update", before, after); n++; }
            if (!--left) done(n);
          };
        });
      });
    },
    getMeta: function () {
      return getAll("app_meta").then(function (r) { var m = {}; r.forEach(function (x) { m[x.key] = x.value; }); return m; });
    },
    /* Tạo dự án: projects + project_domains + activity_logs + app_meta trong một transaction */
    createProject: function (data) {
      var t = now(), pid = uuid();
      var p = { id: pid, name: data.name, domain: data.domain, industry: data.industry || "", market: data.market || "", language: data.language || "vi", goals: data.goals || "",
        created_at: t, updated_at: t, deleted_at: null, row_version: 1 };
      var d = { id: uuid(), project_id: pid, domain: data.domain, include_subdomains: true, is_primary: true, created_at: t, updated_at: t, deleted_at: null, row_version: 1 };
      var log = { id: uuid(), project_id: pid, table_name: "projects", record_id: pid, action: "create", at: t, before: null, after: p, changed_by: "user", reason: null, sync_id: null };
      return write(["projects", "project_domains", "activity_logs", "app_meta"], function (tx, done, fail) {
        var ps = tx.objectStore("projects");
        var req = ps.getAll();
        req.onsuccess = function () {
          if ((req.result || []).some(function (x) { return !x.deleted_at; })) { fail(err("PROJECT_EXISTS")); return; }
          ps.add(p);
          tx.objectStore("project_domains").add(d);
          tx.objectStore("activity_logs").add(log);
          var meta = tx.objectStore("app_meta");
          meta.put({ key: "schema_version", value: SCHEMA_VERSION });
          meta.put({ key: "app_version", value: APP_VERSION });
          meta.put({ key: "last_saved_at", value: t });
          meta.put({ key: "changes_since_backup", value: 1 });
          done(p);
        };
      });
    },
    /* Sửa dự án: kiểm tra row_version trong cùng transaction; đổi domain thì cập nhật tên miền chính */
    updateProject: function (pid, patch, expectedVersion) {
      var t = now();
      return write(["projects", "project_domains", "activity_logs", "app_meta"], function (tx, done, fail) {
        var ps = tx.objectStore("projects"), g = ps.get(pid);
        g.onsuccess = function () {
          var cur = g.result;
          if (!cur || cur.deleted_at) { fail(err("NOT_FOUND")); return; }
          if (cur.row_version !== expectedVersion) { fail(err("CONFLICT")); return; }
          var next = Object.assign({}, cur, patch, { updated_at: t, row_version: cur.row_version + 1 });
          ps.put(next);
          var before = {}, after = {};
          Object.keys(patch).forEach(function (k) { before[k] = cur[k]; after[k] = patch[k]; });
          tx.objectStore("activity_logs").add({ id: uuid(), project_id: pid, table_name: "projects", record_id: pid, action: "update", at: t, before: before, after: after, changed_by: "user", reason: null, sync_id: null });
          if (patch.domain !== undefined) {
            var ds = tx.objectStore("project_domains"), q = ds.index("project_id").getAll(pid);
            q.onsuccess = function () { (q.result || []).forEach(function (d) { if (d.is_primary && !d.deleted_at) ds.put(Object.assign({}, d, { domain: patch.domain, updated_at: t, row_version: d.row_version + 1 })); }); };
          }
          var meta = tx.objectStore("app_meta");
          meta.put({ key: "last_saved_at", value: t });
          var c = meta.get("changes_since_backup");
          c.onsuccess = function () { meta.put({ key: "changes_since_backup", value: ((c.result && c.result.value) || 0) + 1 }); };
          done(next);
        };
      });
    },
    /* Đọc toàn bộ dữ liệu trong MỘT transaction chỉ đọc để bản sao lưu nhất quán */
    dumpAll: function () {
      return open().then(function (db) {
        return new Promise(function (resolve, reject) {
          var tx = db.transaction(TABLES.concat(["app_meta"]), "readonly"), out = {}, meta = {};
          TABLES.forEach(function (t) { var r = tx.objectStore(t).getAll(); r.onsuccess = function () { out[t] = r.result || []; }; });
          var m = tx.objectStore("app_meta").getAll(); m.onsuccess = function () { (m.result || []).forEach(function (x) { meta[x.key] = x.value; }); };
          tx.oncomplete = function () { resolve({ data: out, meta: meta }); };
          tx.onerror = tx.onabort = function () { reject(err("READ", tx.error)); };
        });
      });
    },
    /* Thay toàn bộ dữ liệu trong MỘT transaction; đếm lại và kiểm tra liên kết trong chính transaction đó.
       expected: số bản ghi mỗi bảng; fkCheck(data đọc lại) trả về chuỗi lỗi hoặc null. Sai thì abort trước commit. */
    replaceAll: function (data, expected, metaPatch, verify) {
      var stores = TABLES.concat(["app_meta"]);
      return open().then(function (db) {
        return new Promise(function (resolve, reject) {
          var tx;
          try { tx = db.transaction(stores, "readwrite", { durability: "strict" }); } catch (e) { try { tx = db.transaction(stores, "readwrite"); } catch (e2) { reject(err("TX", e2)); return; } }
          var why = null;
          tx.oncomplete = function () { resolve(true); };
          tx.onabort = function () { reject(why || err("ABORT", tx.error)); };
          tx.onerror = function (ev) { ev.preventDefault && ev.preventDefault(); };
          function fail(e) { why = e; try { tx.abort(); } catch (x) { /* đã đóng */ } }
          try {
            if (failCount > 0) { failCount--; fail(err(failNext, { name: failNext })); return; }
            TABLES.forEach(function (t) { tx.objectStore(t).clear(); });
            TABLES.forEach(function (t) { var st = tx.objectStore(t); (data[t] || []).forEach(function (r) { st.add(r); }); });
            var meta = tx.objectStore("app_meta");
            /* metaPatch.__wipe: file sao lưu có phần cài đặt -> xóa dữ liệu dự án cũ trong app_meta trước (giữ cài đặt máy), tránh lẫn với công ty khác */
            if (metaPatch && metaPatch.__wipe) { var wk = meta.getAllKeys(); wk.onsuccess = function () { (wk.result || []).forEach(function (k) { if (KEEP.indexOf(k) < 0 && !(k in metaPatch)) meta.delete(k); }); }; }
            Object.keys(metaPatch || {}).filter(function (k) { return k !== "__wipe"; }).forEach(function (k) { if (metaPatch[k] === undefined) meta.delete(k); else meta.put({ key: k, value: metaPatch[k] }); });
            /* Đọc lại trong cùng transaction */
            var back = {}, left = TABLES.length;
            TABLES.forEach(function (t) {
              var r = tx.objectStore(t).getAll();
              r.onsuccess = function () {
                back[t] = r.result || [];
                if (--left) return;
                for (var i = 0; i < TABLES.length; i++) {
                  var k = TABLES[i];
                  if (back[k].length !== (expected[k] || 0)) { fail(err("VERIFY_COUNT", { name: "VERIFY_COUNT", table: k })); return; }
                }
                var v = verify ? verify(back) : null;
                if (v) fail(err("VERIFY_LINKS", { name: "VERIFY_LINKS", detail: v }));
              };
            });
          } catch (e) { fail(err("BUILD", e)); }
        });
      });
    },
    /* Xóa toàn bộ dự án khỏi trình duyệt trong MỘT transaction */
    clearAll: function () {
      return write(TABLES.concat(["app_meta"]), function (tx, done) {
        TABLES.forEach(function (t) { tx.objectStore(t).clear(); });
        /* 04/12/2026: xóa mọi dữ liệu của dự án trong app_meta (hồ sơ doanh nghiệp, CRW, đối thủ, nguồn ngoài…) để dự án/công ty mới bắt đầu sạch.
           Chỉ giữ cài đặt của máy và người dùng (khóa API, máy quét, giao diện, người ký báo cáo). */
        var meta = tx.objectStore("app_meta"), ks = meta.getAllKeys();
        ks.onsuccess = function () { (ks.result || []).forEach(function (k) { if (KEEP.indexOf(k) < 0) meta.delete(k); }); done(true); };
      });
    },
    /* ---------- GEO Audit ---------- */
    getAuditData: function (pid) {
      return open().then(function (db) {
        return new Promise(function (resolve, reject) {
          var st = ["audits", "criteria", "findings", "evidence", "evidence_links", "activity_logs"], out = {};
          var tx = db.transaction(st, "readonly");
          st.forEach(function (t) { var r = tx.objectStore(t).index("project_id").getAll(pid); r.onsuccess = function () { out[t] = (r.result || []).filter(function (x) { return !x.deleted_at; }); }; });
          tx.oncomplete = function () { resolve(out); };
          tx.onerror = tx.onabort = function () { reject(err("READ", tx.error)); };
        });
      });
    },
    /* Tạo lần audit mới: bản sao tiêu chí + kết luận "Chưa kiểm tra" cho mọi tiêu chí, trong một transaction */
    createAudit: function (pid, catalog, name, carry) {
      var t = now(), aid = uuid(), rows = [], finds = [], links = []; carry = carry || {};
      Object.keys(catalog.groups).forEach(function (g) {
        catalog.groups[g].forEach(function (c, i) {
          var cid = uuid();
          rows.push({ id: cid, project_id: pid, audit_id: aid, criteria_version: catalog.version, group_code: g, code: c.code, subgroup: c.subgroup, title: c.title,
            level: c.level, priority: c.priority, applies_to: c.applies_to, method: c.method, fix: c.fix, basis: c.basis || "", sort: i,
            assessment_mode: c.level === "H" ? "observational" : "graded", freshness_days: (catalog.freshness_days || {})[g] || null,
            guide_what: c.title, guide_why: c.guide.why || "", guide_where: c.guide.where || "", guide_how: c.guide.how || "", guide_evidence: c.guide.evidence || "",
            guide_tools: c.guide.tools || "", guide_pass_example: "", guide_fail_example: "", guide_insufficient: "",
            created_at: t, updated_at: t, deleted_at: null, row_version: 1 });
          finds.push({ id: uuid(), project_id: pid, audit_id: aid, criterion_id: cid, status: "not_checked", confidence: null, confidence_suggested: null, confidence_reason: "",
            impact: "", note: "", method_note: "", checked_at: null, created_at: t, updated_at: t, deleted_at: null, row_version: 1 });
          /* 29/12/2026: mang theo kết luận người dùng tự chấm (Algo.carryManual); bằng chứng dùng chung, chỉ thêm liên kết */
          var k = carry[c.code], nf = finds[finds.length - 1];
          if (k) {
            ["status", "confidence", "confidence_suggested", "confidence_reason", "impact", "note", "method_note", "checked_at", "assessed_at"].forEach(function (x) { if (k.from[x] !== undefined) nf[x] = k.from[x]; });
            nf.assessed_by = "user";
            k.evidence.forEach(function (e) { links.push({ id: uuid(), project_id: pid, evidence_id: e.id, stance: e.stance || "supports", finding_id: nf.id, created_at: t, updated_at: t, deleted_at: null, row_version: 1 }); });
          }
        });
      });
      var audit = { id: aid, project_id: pid, name: name, criteria_version: catalog.version, status: "in_progress", started_at: t, completed_at: null, created_at: t, updated_at: t, deleted_at: null, row_version: 1 };
      return write(["audits", "criteria", "findings", "evidence_links", "activity_logs", "app_meta"], function (tx, done) {
        tx.objectStore("audits").add(audit);
        rows.forEach(function (r) { tx.objectStore("criteria").add(r); });
        finds.forEach(function (r) { tx.objectStore("findings").add(r); });
        links.forEach(function (r) { tx.objectStore("evidence_links").add(r); });
        logChange(tx, pid, "audits", aid, "create", null, { name: name });
        done(audit);
      });
    },
    /* 02/12/2026: xóa mềm một lần audit — audit, tiêu chí, kết luận, liên kết bằng chứng của lần đó; bằng chứng chỉ gắn với lần đó cũng xóa.
       Việc trong Action Plan giữ nguyên. Một transaction. */
    deleteAudit: function (pid, aid) {
      var t = now();
      return write(["audits", "criteria", "findings", "evidence", "evidence_links", "activity_logs", "app_meta"], function (tx, done, fail) {
        var as = tx.objectStore("audits"), ga = as.get(aid);
        ga.onsuccess = function () {
          var a = ga.result; if (!a || a.deleted_at || a.project_id !== pid) { fail(err("NOT_FOUND")); return; }
          function soft(store, x) { tx.objectStore(store).put(Object.assign({}, x, { deleted_at: t, updated_at: t, row_version: (x.row_version || 1) + 1 })); }
          soft("audits", a);
          var n = { criteria: 0, findings: 0, evidence: 0 };
          var qc = tx.objectStore("criteria").index("project_id").getAll(pid);
          qc.onsuccess = function () { (qc.result || []).forEach(function (c) { if (c.audit_id === aid && !c.deleted_at) { soft("criteria", c); n.criteria++; } }); };
          var qf = tx.objectStore("findings").index("project_id").getAll(pid);
          qf.onsuccess = function () {
            var fids = {}; (qf.result || []).forEach(function (f) { if (f.audit_id === aid && !f.deleted_at) { fids[f.id] = 1; soft("findings", f); n.findings++; } });
            var ql = tx.objectStore("evidence_links").index("project_id").getAll(pid);
            ql.onsuccess = function () {
              var links = (ql.result || []).filter(function (l) { return !l.deleted_at; }), gone = {}, keep = {};
              links.forEach(function (l) { if (l.finding_id && fids[l.finding_id]) { soft("evidence_links", l); gone[l.evidence_id] = 1; } else keep[l.evidence_id] = 1; });
              var es = tx.objectStore("evidence");
              Object.keys(gone).forEach(function (eid) { if (keep[eid]) return; var ge = es.get(eid); ge.onsuccess = function () { if (ge.result && !ge.result.deleted_at) { soft("evidence", ge.result); n.evidence++; } }; });
              logChange(tx, pid, "audits", aid, "delete", { name: a.name }, null);
              done(n);
            };
          };
        };
      });
    },
    /* Sửa kết luận: kiểm tra row_version; Pass/Fail/Partial thiếu bằng chứng tự hạ về Unverified (trong cùng transaction) */
    updateFinding: function (pid, fid, patch, expectedVersion) {
      var t = now();
      return write(["findings", "evidence_links", "evidence", "activity_logs", "app_meta"], function (tx, done, fail) {
        var fs = tx.objectStore("findings"), g = fs.get(fid);
        g.onsuccess = function () {
          var cur = g.result;
          if (!cur || cur.deleted_at) { fail(err("NOT_FOUND")); return; }
          if (expectedVersion != null && cur.row_version !== expectedVersion) { fail(err("CONFLICT")); return; }
          /* 29/12/2026: máy không ghi đè kết luận người dùng, kể cả khi họ chấm lúc máy đang quét */
          if (GEO.Algo.manualKept(cur, patch)) { done({ finding: cur, downgraded: false, kept: true }); return; }
          var lq = tx.objectStore("evidence_links").index("project_id").getAll(pid);
          lq.onsuccess = function () {
            var n = (lq.result || []).filter(function (l) { return l.finding_id === fid && !l.deleted_at; }).length;
            var next = Object.assign({}, cur, patch, { updated_at: t, row_version: cur.row_version + 1 });
            var downgraded = false;
            if (["pass", "fail", "partial"].indexOf(next.status) >= 0 && n === 0) { next.status = "unverified"; downgraded = true; }
            if (n === 0) { next.confidence = null; next.confidence_reason = ""; }
            if (patch.status !== undefined && next.status !== "not_checked" && !cur.checked_at) next.checked_at = t;
            if (patch.status === "not_checked") next.checked_at = null;
            fs.put(next);
            var before = {}, after = {};
            Object.keys(patch).forEach(function (k) { before[k] = cur[k]; after[k] = next[k]; });
            logChange(tx, pid, "findings", fid, "update", before, after);
            done({ finding: next, downgraded: downgraded });
          };
        };
      });
    },
    addEvidence: function (pid, fid, ev) {
      var t = now(), eid = uuid();
      var e = Object.assign({ id: eid, project_id: pid, created_at: t, updated_at: t, deleted_at: null, row_version: 1 }, ev.evidence);
      var target = typeof fid === "string" ? { finding_id: fid } : fid;
      var link = Object.assign({ id: uuid(), project_id: pid, evidence_id: eid, stance: ev.stance || "supports", created_at: t, updated_at: t, deleted_at: null, row_version: 1 }, target);
      return write(["evidence", "evidence_links", "activity_logs", "app_meta"], function (tx, done) {
        tx.objectStore("evidence").add(e); tx.objectStore("evidence_links").add(link);
        logChange(tx, pid, "evidence", eid, "create", null, Object.assign({ title: e.title }, target));
        done(e);
      });
    },
    /* Xóa mềm bằng chứng; nếu kết luận không còn bằng chứng mà đang Pass/Fail/Partial thì hạ về Unverified */
    removeEvidence: function (pid, linkId) {
      var t = now();
      return write(["evidence", "evidence_links", "findings", "entities", "activity_logs", "app_meta"], function (tx, done, fail) {
        var ls = tx.objectStore("evidence_links"), g = ls.get(linkId);
        g.onsuccess = function () {
          var l = g.result; if (!l || l.deleted_at) { fail(err("NOT_FOUND")); return; }
          ls.put(Object.assign({}, l, { deleted_at: t, updated_at: t, row_version: l.row_version + 1 }));
          var es = tx.objectStore("evidence"), ge = es.get(l.evidence_id);
          ge.onsuccess = function () { if (ge.result) es.put(Object.assign({}, ge.result, { deleted_at: t, updated_at: t, row_version: ge.result.row_version + 1 })); };
          logChange(tx, pid, "evidence", l.evidence_id, "delete", null, null);
          var all = ls.index("project_id").getAll(pid);
          all.onsuccess = function () {
            if (l.entity_id) {
              var leftE = (all.result || []).filter(function (x) { return x.entity_id === l.entity_id && !x.deleted_at && x.id !== linkId; }).length;
              var ens = tx.objectStore("entities"), ge2 = ens.get(l.entity_id);
              ge2.onsuccess = function () {
                var en = ge2.result, un = false;
                if (en && leftE === 0 && en.verified) { ens.put(Object.assign({}, en, { verified: false, updated_at: t, row_version: en.row_version + 1 })); logChange(tx, pid, "entities", en.id, "update", { verified: true }, { verified: false }); un = true; }
                done({ unverified: un });
              };
              return;
            }
            var left = (all.result || []).filter(function (x) { return x.finding_id === l.finding_id && !x.deleted_at && x.id !== linkId; }).length;
            var fs = tx.objectStore("findings"), gf = fs.get(l.finding_id);
            gf.onsuccess = function () {
              var f = gf.result, down = false;
              if (f && left === 0 && (["pass", "fail", "partial"].indexOf(f.status) >= 0 || f.confidence)) {
                var nf = Object.assign({}, f, { confidence: null, confidence_reason: "", updated_at: t, row_version: f.row_version + 1 });
                if (["pass", "fail", "partial"].indexOf(f.status) >= 0) { nf.status = "unverified"; down = true; }
                fs.put(nf);
                logChange(tx, pid, "findings", f.id, "update", { status: f.status, confidence: f.confidence }, { status: nf.status, confidence: null });
              }
              done({ downgraded: down });
            };
          };
        };
      });
    },
    /* ---------- Entity & Brand ---------- */
    getEntityData: function (pid) {
      return open().then(function (db) {
        return new Promise(function (resolve, reject) {
          var st = ["entities", "entity_relations", "evidence", "evidence_links", "project_domains", "activity_logs"], out = {};
          var tx = db.transaction(st, "readonly");
          st.forEach(function (t) { var r = tx.objectStore(t).index("project_id").getAll(pid); r.onsuccess = function () { out[t] = (r.result || []).filter(function (x) { return !x.deleted_at; }); }; });
          tx.oncomplete = function () { resolve(out); };
          tx.onerror = tx.onabort = function () { reject(err("READ", tx.error)); };
        });
      });
    },
    createEntity: function (pid, data) {
      var t = now(), e = { id: uuid(), project_id: pid, type: data.type, name: data.name, canonical_url: "", same_as: [], attributes: [], description: "", verified: false, origin: "manual",
        created_at: t, updated_at: t, deleted_at: null, row_version: 1 };
      return write(["entities", "activity_logs", "app_meta"], function (tx, done) { tx.objectStore("entities").add(e); logChange(tx, pid, "entities", e.id, "create", null, { name: e.name, type: e.type }); done(e); });
    },
    /* Sửa thực thể; muốn đánh dấu "Đã xác minh" phải có ít nhất một nguồn xác minh */
    updateEntity: function (pid, id, patch, expectedVersion) {
      var t = now();
      return write(["entities", "evidence_links", "activity_logs", "app_meta"], function (tx, done, fail) {
        var es = tx.objectStore("entities"), g = es.get(id);
        g.onsuccess = function () {
          var cur = g.result;
          if (!cur || cur.deleted_at) { fail(err("NOT_FOUND")); return; }
          if (expectedVersion != null && cur.row_version !== expectedVersion) { fail(err("CONFLICT")); return; }
          var q = tx.objectStore("evidence_links").index("project_id").getAll(pid);
          q.onsuccess = function () {
            var n = (q.result || []).filter(function (l) { return l.entity_id === id && !l.deleted_at; }).length;
            if (patch.verified === true && n === 0) { fail(err("NEED_SOURCE")); return; }
            var next = Object.assign({}, cur, patch, { updated_at: t, row_version: cur.row_version + 1 });
            es.put(next);
            var before = {}, after = {};
            Object.keys(patch).forEach(function (k) { before[k] = cur[k]; after[k] = patch[k]; });
            logChange(tx, pid, "entities", id, "update", before, after);
            done(next);
          };
        };
      });
    },
    /* Xóa mềm thực thể cùng các quan hệ và liên kết nguồn của nó */
    deleteEntity: function (pid, id) {
      var t = now();
      return write(["entities", "entity_relations", "evidence_links", "evidence", "activity_logs", "app_meta"], function (tx, done, fail) {
        var es = tx.objectStore("entities"), g = es.get(id);
        g.onsuccess = function () {
          var cur = g.result; if (!cur || cur.deleted_at) { fail(err("NOT_FOUND")); return; }
          es.put(Object.assign({}, cur, { deleted_at: t, updated_at: t, row_version: cur.row_version + 1 }));
          var rs = tx.objectStore("entity_relations"), rq = rs.index("project_id").getAll(pid);
          rq.onsuccess = function () { (rq.result || []).forEach(function (r) { if (!r.deleted_at && (r.from_entity_id === id || r.to_entity_id === id)) rs.put(Object.assign({}, r, { deleted_at: t, updated_at: t, row_version: r.row_version + 1 })); }); };
          var ls = tx.objectStore("evidence_links"), lq = ls.index("project_id").getAll(pid), evs = tx.objectStore("evidence");
          lq.onsuccess = function () {
            (lq.result || []).forEach(function (l) {
              if (l.deleted_at || l.entity_id !== id) return;
              ls.put(Object.assign({}, l, { deleted_at: t, updated_at: t, row_version: l.row_version + 1 }));
              var ge = evs.get(l.evidence_id); ge.onsuccess = function () { if (ge.result && !ge.result.deleted_at) evs.put(Object.assign({}, ge.result, { deleted_at: t, updated_at: t, row_version: ge.result.row_version + 1 })); };
            });
          };
          logChange(tx, pid, "entities", id, "delete", { name: cur.name }, null);
          done(true);
        };
      });
    },
    addRelation: function (pid, fromId, relation, toId) {
      var t = now(), r = { id: uuid(), project_id: pid, from_entity_id: fromId, to_entity_id: toId, relation: relation, note: "", created_at: t, updated_at: t, deleted_at: null, row_version: 1 };
      return write(["entity_relations", "entities", "activity_logs", "app_meta"], function (tx, done, fail) {
        var es = tx.objectStore("entities"), a = es.get(fromId);
        a.onsuccess = function () {
          var b = es.get(toId);
          b.onsuccess = function () {
            if (!a.result || a.result.deleted_at || !b.result || b.result.deleted_at) { fail(err("NOT_FOUND")); return; }
            if (fromId === toId) { fail(err("SELF_RELATION")); return; }
            tx.objectStore("entity_relations").add(r); logChange(tx, pid, "entity_relations", r.id, "create", null, { relation: relation }); done(r);
          };
        };
      });
    },
    deleteRelation: function (pid, id) {
      var t = now();
      return write(["entity_relations", "activity_logs", "app_meta"], function (tx, done, fail) {
        var rs = tx.objectStore("entity_relations"), g = rs.get(id);
        g.onsuccess = function () { var r = g.result; if (!r || r.deleted_at) { fail(err("NOT_FOUND")); return; } rs.put(Object.assign({}, r, { deleted_at: t, updated_at: t, row_version: r.row_version + 1 })); logChange(tx, pid, "entity_relations", id, "delete", null, null); done(true); };
      });
    },
    addDomain: function (pid, domain, sub) {
      var t = now(), d = { id: uuid(), project_id: pid, domain: domain, include_subdomains: !!sub, is_primary: false, created_at: t, updated_at: t, deleted_at: null, row_version: 1 };
      return write(["project_domains", "activity_logs", "app_meta"], function (tx, done, fail) {
        var q = tx.objectStore("project_domains").index("project_id").getAll(pid);
        q.onsuccess = function () {
          if ((q.result || []).some(function (x) { return !x.deleted_at && x.domain === domain; })) { fail(err("DUP_DOMAIN")); return; }
          tx.objectStore("project_domains").add(d); logChange(tx, pid, "project_domains", d.id, "create", null, { domain: domain }); done(d);
        };
      });
    },
    updateDomain: function (pid, id, patch) {
      var t = now();
      return write(["project_domains", "activity_logs", "app_meta"], function (tx, done, fail) {
        var ds = tx.objectStore("project_domains"), g = ds.get(id);
        g.onsuccess = function () {
          var d = g.result; if (!d || d.deleted_at) { fail(err("NOT_FOUND")); return; }
          if (patch.deleted && d.is_primary) { fail(err("PRIMARY_DOMAIN")); return; }
          var next = patch.deleted ? Object.assign({}, d, { deleted_at: t }) : Object.assign({}, d, patch);
          next.updated_at = t; next.row_version = d.row_version + 1; ds.put(next);
          logChange(tx, pid, "project_domains", id, patch.deleted ? "delete" : "update", null, patch.deleted ? null : patch); done(next);
        };
      });
    },
    /* ---------- AI Visibility ---------- */
    getAIData: function (pid) {
      return open().then(function (db) {
        return new Promise(function (resolve, reject) {
          var st = ["prompts", "competitors", "ai_runs", "ai_mentions", "ai_citations", "misconceptions"], out = {};
          var tx = db.transaction(st, "readonly");
          st.forEach(function (t) { var r = tx.objectStore(t).index("project_id").getAll(pid); r.onsuccess = function () { out[t] = (r.result || []).filter(function (x) { return !x.deleted_at; }); }; });
          tx.oncomplete = function () { resolve(out); };
          tx.onerror = tx.onabort = function () { reject(err("READ", tx.error)); };
        });
      });
    },
    /* Thêm hoặc sửa một bản ghi đơn giản (prompts, competitors) có kiểm tra row_version */
    upsert: function (pid, table, id, data, expectedVersion) {
      var t = now();
      return write([table, "activity_logs", "app_meta"], function (tx, done, fail) {
        var st = tx.objectStore(table);
        if (!id) {
          var rec = Object.assign({ id: uuid(), project_id: pid, created_at: t, updated_at: t, deleted_at: null, row_version: 1 }, data);
          st.add(rec); logChange(tx, pid, table, rec.id, "create", null, data); done(rec); return;
        }
        var g = st.get(id);
        g.onsuccess = function () {
          var cur = g.result; if (!cur || cur.deleted_at) { fail(err("NOT_FOUND")); return; }
          if (expectedVersion != null && cur.row_version !== expectedVersion) { fail(err("CONFLICT")); return; }
          var next = Object.assign({}, cur, data, { updated_at: t, row_version: cur.row_version + 1 });
          st.put(next); logChange(tx, pid, table, id, "update", null, data); done(next);
        };
      });
    },
    softDelete: function (pid, table, id) {
      var t = now();
      return write([table, "activity_logs", "app_meta"], function (tx, done, fail) {
        var st = tx.objectStore(table), g = st.get(id);
        g.onsuccess = function () { var cur = g.result; if (!cur || cur.deleted_at) { fail(err("NOT_FOUND")); return; } st.put(Object.assign({}, cur, { deleted_at: t, updated_at: t, row_version: cur.row_version + 1 })); logChange(tx, pid, table, id, "delete", null, null); done(true); };
      });
    },
    /* Lưu một lần chạy cùng mention, citation, thông tin sai trong MỘT transaction.
       Sửa lần chạy: xóa mềm các bản ghi con cũ rồi ghi bộ mới. Không trùng subject_key trong một lần chạy. */
    saveRun: function (pid, run, mentions, citations, misconceptions, expectedVersion) {
      var t = now(), isNew = !run.id, rid = run.id || uuid();
      var seen = {};
      for (var i = 0; i < mentions.length; i++) { if (seen[mentions[i].subject_key]) return Promise.reject(err("DUP_SUBJECT")); seen[mentions[i].subject_key] = true; }
      return write(["ai_runs", "ai_mentions", "ai_citations", "misconceptions", "prompts", "activity_logs", "app_meta"], function (tx, done, fail) {
        var rs = tx.objectStore("ai_runs");
        var pg = tx.objectStore("prompts").get(run.prompt_id);
        pg.onsuccess = function () {
          if (!pg.result) { fail(err("NOT_FOUND")); return; }
          var after = function (prev) {
            var rec = Object.assign({}, prev || { id: rid, project_id: pid, created_at: t, deleted_at: null, row_version: 0 }, run, { id: rid, project_id: pid, updated_at: t, row_version: (prev ? prev.row_version : 0) + 1 });
            rs.put(rec);
            var keepMis = {}; misconceptions.forEach(function (m) { if (m.id) keepMis[m.id] = m; });
            ["ai_mentions", "ai_citations", "misconceptions"].forEach(function (tb) {
              var st = tx.objectStore(tb), q = st.index("project_id").getAll(pid);
              q.onsuccess = function () { (q.result || []).forEach(function (x) {
                if (x.ai_run_id !== rid || x.deleted_at) return;
                /* Thông tin sai giữ nguyên ID (và việc đã gắn) nếu vẫn còn trong danh sách */
                if (tb === "misconceptions" && keepMis[x.id]) { var m = keepMis[x.id]; st.put(Object.assign({}, x, { claim_text: m.claim_text, correct_fact: m.correct_fact, updated_at: t, row_version: x.row_version + 1 })); return; }
                st.put(Object.assign({}, x, { deleted_at: t, updated_at: t, row_version: x.row_version + 1 }));
              }); };
            });
            function child(o) { return Object.assign({ id: uuid(), project_id: pid, ai_run_id: rid, created_at: t, updated_at: t, deleted_at: null, row_version: 1 }, o); }
            mentions.forEach(function (m) { tx.objectStore("ai_mentions").add(child(m)); });
            citations.forEach(function (c) { tx.objectStore("ai_citations").add(child(c)); });
            misconceptions.forEach(function (m) { if (!m.id) tx.objectStore("misconceptions").add(child(m)); });
            logChange(tx, pid, "ai_runs", rid, isNew ? "create" : "update", null, { platform: run.platform, verification_status: run.verification_status });
            done(rec);
          };
          if (isNew) { after(null); return; }
          var g = rs.get(rid);
          g.onsuccess = function () {
            var cur = g.result; if (!cur || cur.deleted_at) { fail(err("NOT_FOUND")); return; }
            if (expectedVersion != null && cur.row_version !== expectedVersion) { fail(err("CONFLICT")); return; }
            after(cur);
          };
        };
      });
    },
    deleteRun: function (pid, rid) {
      var t = now();
      return write(["ai_runs", "ai_mentions", "ai_citations", "misconceptions", "activity_logs", "app_meta"], function (tx, done, fail) {
        var rs = tx.objectStore("ai_runs"), g = rs.get(rid);
        g.onsuccess = function () {
          var cur = g.result; if (!cur || cur.deleted_at) { fail(err("NOT_FOUND")); return; }
          rs.put(Object.assign({}, cur, { deleted_at: t, updated_at: t, row_version: cur.row_version + 1 }));
          ["ai_mentions", "ai_citations", "misconceptions"].forEach(function (tb) {
            var st = tx.objectStore(tb), q = st.index("project_id").getAll(pid);
            q.onsuccess = function () { (q.result || []).forEach(function (x) { if (x.ai_run_id === rid && !x.deleted_at) st.put(Object.assign({}, x, { deleted_at: t, updated_at: t, row_version: x.row_version + 1 })); }); };
          });
          logChange(tx, pid, "ai_runs", rid, "delete", null, null); done(true);
        };
      });
    },
    /* ---------- Action Plan ---------- */
    getIssues: function (pid) {
      return open().then(function (db) {
        return new Promise(function (resolve, reject) {
          var tx = db.transaction(["issues"], "readonly"), r = tx.objectStore("issues").index("project_id").getAll(pid), out = [];
          r.onsuccess = function () { out = (r.result || []).filter(function (x) { return !x.deleted_at; }); };
          tx.oncomplete = function () { resolve(out); };
          tx.onerror = tx.onabort = function () { reject(err("READ", tx.error)); };
        });
      });
    },
    /* Tạo việc; nếu từ thông tin sai thì gắn issue_id cho thông tin sai trong cùng transaction */
    createIssue: function (pid, data) {
      var t = now(), iss = Object.assign({ id: uuid(), project_id: pid, description: "", solution: "", owner_name: "", impact: "", priority: "P2", status: "open",
        finding_id: null, ai_run_id: null, misconception_id: null, source_type: "manual", started_at: null, due_date: null, completed_at: null, recheck_result: "", recheck_at: null,
        created_at: t, updated_at: t, deleted_at: null, row_version: 1 }, data);
      return write(["issues", "misconceptions", "findings", "activity_logs", "app_meta"], function (tx, done, fail) {
        function go() { tx.objectStore("issues").add(iss); logChange(tx, pid, "issues", iss.id, "create", null, { title: iss.title, status: iss.status }); done(iss); }
        if (iss.finding_id) {
          var gf = tx.objectStore("findings").get(iss.finding_id);
          gf.onsuccess = function () { if (!gf.result || gf.result.deleted_at) { fail(err("NOT_FOUND")); return; }
            var q = tx.objectStore("issues").index("project_id").getAll(pid);
            q.onsuccess = function () { if ((q.result || []).some(function (x) { return !x.deleted_at && x.finding_id === iss.finding_id; })) { fail(err("ISSUE_EXISTS")); return; } go(); };
          };
          return;
        }
        if (iss.misconception_id) {
          var ms = tx.objectStore("misconceptions"), g = ms.get(iss.misconception_id);
          g.onsuccess = function () {
            var m = g.result; if (!m || m.deleted_at) { fail(err("NOT_FOUND")); return; }
            if (m.issue_id) { fail(err("ISSUE_EXISTS")); return; }
            ms.put(Object.assign({}, m, { issue_id: iss.id, updated_at: t, row_version: m.row_version + 1 }));
            go();
          };
          return;
        }
        go();
      });
    },
    /* Sửa việc: tự ghi thời điểm bắt đầu, hoàn thành khi đổi trạng thái */
    updateIssue: function (pid, id, patch, expectedVersion) {
      var t = now();
      return write(["issues", "activity_logs", "app_meta"], function (tx, done, fail) {
        var st = tx.objectStore("issues"), g = st.get(id);
        g.onsuccess = function () {
          var cur = g.result; if (!cur || cur.deleted_at) { fail(err("NOT_FOUND")); return; }
          if (expectedVersion != null && cur.row_version !== expectedVersion) { fail(err("CONFLICT")); return; }
          var next = Object.assign({}, cur, patch, { updated_at: t, row_version: cur.row_version + 1 });
          if (patch.status && patch.status !== cur.status) {
            if (patch.status === "in_progress" && !cur.started_at) next.started_at = t;
            next.completed_at = patch.status === "done" ? t : null;
          }
          st.put(next);
          var before = {}, after = {};
          Object.keys(patch).forEach(function (k) { before[k] = cur[k]; after[k] = patch[k]; });
          logChange(tx, pid, "issues", id, "update", before, after);
          done(next);
        };
      });
    },
    deleteIssue: function (pid, id) {
      var t = now();
      return write(["issues", "misconceptions", "activity_logs", "app_meta"], function (tx, done, fail) {
        var st = tx.objectStore("issues"), g = st.get(id);
        g.onsuccess = function () {
          var cur = g.result; if (!cur || cur.deleted_at) { fail(err("NOT_FOUND")); return; }
          st.put(Object.assign({}, cur, { deleted_at: t, updated_at: t, row_version: cur.row_version + 1 }));
          if (cur.misconception_id) {
            var ms = tx.objectStore("misconceptions"), gm = ms.get(cur.misconception_id);
            gm.onsuccess = function () { var m = gm.result; if (m && m.issue_id === id) ms.put(Object.assign({}, m, { issue_id: null, updated_at: t, row_version: m.row_version + 1 })); };
          }
          logChange(tx, pid, "issues", id, "delete", { title: cur.title }, null);
          done(true);
        };
      });
    },
    /* ---------- Kho kỹ thuật kết quả quét toàn site ---------- */
    /* 02/12/2026: nhớ kết quả quét trong bộ nhớ — chuyển trang không đọc lại hàng nghìn dòng từ IndexedDB.
       Ghi/xóa (crawlPut/crawlClear) làm mới bộ nhớ. Trả mảng mới mỗi lần (dòng dùng chung, không sửa trực tiếp). */
    crawlGetAll: function () {
      if (crawlCache) return crawlCache.then(function (a) { return a.slice(); });
      var p = crawlCache = open().then(function (db) { return new Promise(function (resolve, reject) {
        var tx = db.transaction(["crawl_pages"], "readonly"), r = tx.objectStore("crawl_pages").getAll(), out = [];
        r.onsuccess = function () { out = r.result || []; };
        tx.oncomplete = function () { resolve(out); }; tx.onerror = tx.onabort = function () { reject(err("READ", tx.error)); };
      }); });
      p.catch(function () { if (crawlCache === p) crawlCache = null; });
      return p.then(function (a) { return a.slice(); });
    },
    crawlPut: function (rows) {
      crawlCache = null;
      return write(["crawl_pages"], function (tx, done) { var st = tx.objectStore("crawl_pages"); rows.forEach(function (r) { st.put(r); }); done(rows.length); }).then(function (x) { crawlCache = null; return x; });
    },
    crawlClear: function () { crawlCache = null; return write(["crawl_pages"], function (tx, done) { tx.objectStore("crawl_pages").clear(); done(true); }).then(function (x) { crawlCache = null; return x; }); },
    setMeta: function (key, value) { return write(["app_meta"], function (tx, done) { tx.objectStore("app_meta").put({ key: key, value: value }); done(value); }); },
    /* Chỉ cho kiểm thử: lần ghi kế tiếp thất bại với lỗi giả lập */
    _failNextWrite: function (name, n) { failNext = name || "TEST_ERROR"; failCount = n || 1; }
  };
  GEO.Repo = Repo;
})();
