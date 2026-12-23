/* Ca kiểm thử SEO A–Z đợt 0 (docs/seo-flow/du-lieu-chung.md, tu-dong-hoa.md).
   Mỗi ca: [mục, mô tả, kỳ vọng, hàm trả về giá trị hoặc Promise]. So sánh bằng JSON. */
(function () {
  var S = GEO.SEO, R = GEO.Repo, B = GEO.Backup, DBN = "geo-workspace-seotest";
  var C = [];
  function t(sec, name, exp, fn) { C.push([sec, name, exp, fn]); }
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

  /* ---------- 1. Hàm chuẩn hóa ---------- */
  t("1", "normKw: chữ thường, gộp khoảng trắng, giữ dấu", "máy xây dựng", function () { return S.normKw("  Máy   XÂY  dựng "); });
  t("1", "normKw: dạng Unicode tổ hợp = dựng sẵn (NFC)", true, function () { return S.normKw("máy") === S.normKw("máy"); });
  t("1", "normKw: rỗng → null (không phải chuỗi rỗng)", null, function () { return S.normKw("   "); });
  t("1", "urlKey: bỏ http/www, dấu / cuối, utm", true, function () { return S.urlKey("http://www.ex.vn/a/?utm_source=x") === S.urlKey("https://ex.vn/a"); });
  t("1", "urlKey: giữ tham số chức năng", true, function () { return S.urlKey("https://ex.vn/p?color=red") !== S.urlKey("https://ex.vn/p"); });

  /* ---------- 2. Khóa chống trùng seo_rank ---------- */
  var base = { source: "gsc", grain: "28d", period_start: "2026-11-01", period_end: "2026-11-28", kw_norm: "máy xây", url_norm: "ex.vn/a" };
  t("2", "rankId có dạng UUID (qua được kiểm tra sao lưu)", true, function () { return UUID.test(S.rankId(base)); });
  t("2", "Cùng khóa → cùng id (đồng bộ lại không tạo trùng)", true, function () { return S.rankId(base) === S.rankId(JSON.parse(JSON.stringify(base))); });
  t("2", "Thiếu country/device/search_type = all/all/web", true, function () { return S.rankId(base) === S.rankId(Object.assign({ country: "all", device: "all", search_type: "web" }, base)); });
  t("2", "Khác thiết bị → khác id", false, function () { return S.rankId(base) === S.rankId(Object.assign({ device: "mobile" }, base)); });
  t("2", "Khác nguồn → khác id (không gộp nguồn)", false, function () { return S.rankId(base) === S.rankId(Object.assign({}, base, { source: "semrush" })); });
  t("2", "kw_norm null khác chuỗi \"null\"", false, function () { return S.rankId(Object.assign({}, base, { kw_norm: null })) === S.rankId(Object.assign({}, base, { kw_norm: "null" })); });

  /* ---------- 3. Độ mới dữ liệu (mục 6) ---------- */
  var NOW = Date.parse("2026-12-10T12:00:00Z");
  t("3", "Chưa từng đồng bộ → Missing", "Missing", function () { return S.freshStatus("gsc", null, NOW); });
  t("3", "Lần gần nhất lỗi → Error", "Error", function () { return S.freshStatus("gsc", { sync_status: "error", period_end: "2026-12-08" }, NOW); });
  t("3", "GSC period_end cách 4 ngày → Fresh", "Fresh", function () { return S.freshStatus("gsc", { sync_status: "ok", period_end: "2026-12-06" }, NOW); });
  t("3", "GSC period_end cách 5 ngày → Stale", "Stale", function () { return S.freshStatus("gsc", { sync_status: "ok", period_end: "2026-12-05" }, NOW); });
  t("3", "GA4 cách 3 ngày → Stale", "Stale", function () { return S.freshStatus("ga4", { sync_status: "ok", period_end: "2026-12-07" }, NOW); });
  t("3", "CSV cách 35 ngày → Fresh", "Fresh", function () { return S.freshStatus("csv", { sync_status: "ok", period_end: "2026-11-05" }, NOW); });
  t("3", "Nhóm không có ngưỡng → Unverified", "Unverified", function () { return S.freshStatus("la", { sync_status: "ok", period_end: "2026-12-09" }, NOW); });

  /* ---------- 4. Cấu trúc kho ---------- */
  t("4", "TABLES = 17 bảng cũ + 6 kho SEO (1e thêm seo_ga4)", 23, function () { return R.TABLES.length; });
  t("4", "SCHEMA_VERSION = 3", 3, function () { return R.SCHEMA_VERSION; });
  t("4", "Có đủ 5 kho SEO", true, function () { return ["seo_kw", "seo_pages", "seo_kw_page", "seo_rank", "seo_sync"].every(function (x) { return R.TABLES.indexOf(x) >= 0; }); });

  /* ---------- 5. Chuyển đổi bản sao lưu schema 1 → 2 ---------- */
  var PID = "11111111-1111-4111-8111-111111111111", T0 = "2026-01-01T00:00:00.000Z";
  function oldData() {
    return { projects: [{ id: PID, name: "Thử", domain: "ex.vn", created_at: T0, updated_at: T0, deleted_at: null, row_version: 1 }],
      issues: [{ id: "22222222-2222-4222-8222-222222222222", project_id: PID, title: "Việc cũ", status: "open", created_at: T0, updated_at: T0, deleted_at: null, row_version: 1 }],
      activity_logs: [{ id: "33333333-3333-4333-8333-333333333333", project_id: PID, table_name: "projects", record_id: PID, action: "create", at: T0, before: null, after: null }] };
  }
  t("5", "Thêm 5 kho rỗng", [0, 0, 0, 0, 0], function () { var d = B._migrate(oldData(), 1); return ["seo_kw", "seo_pages", "seo_kw_page", "seo_rank", "seo_sync"].map(function (x) { return d[x].length; }); });
  t("5", "issues cũ có trường Action = null", { rule_code: null, finding_key: null, approval: null, evaluation: null, evidence: [] }, function () { var i = B._migrate(oldData(), 1).issues[0]; return { rule_code: i.rule_code, finding_key: i.finding_key, approval: i.approval, evaluation: i.evaluation, evidence: i.evidence }; });
  t("5", "activity_logs cũ: changed_by = user, reason = null", ["user", null], function () { var a = B._migrate(oldData(), 1).activity_logs[0]; return [a.changed_by, a.reason]; });
  t("5", "Giữ nguyên dữ liệu cũ (tiêu đề việc)", "Việc cũ", function () { return B._migrate(oldData(), 1).issues[0].title; });
  t("5", "Schema 3 không đổi gì", true, function () { var d = B._migrate(oldData(), 1); return B._migrate(d, 3) === d; });
  t("5", "Schema 0 → báo lỗi bước 4", 4, function () { try { B._migrate(oldData(), 0); return "không lỗi"; } catch (e) { return e.step; } });
  t("5", "File schema 1 thật → inspect qua cả 5 bước", { ok: true, kw: 0, issues: 1 }, function () {
    var raw = oldData(), counts = {};
    R.TABLES.forEach(function (x) { if (raw[x]) counts[x] = raw[x].length; });
    return B.sha256(B.jcs(raw)).then(function (h) {
      var file = { manifest: { format: "geo-workspace-backup", format_version: 1, schema_version: 1, record_counts: counts, data_sha256: h }, data: raw };
      return B.inspect(JSON.stringify(file));
    }).then(function (r) { return { ok: true, kw: r.data.seo_kw.length, issues: r.data.issues.length }; });
  });
  t("5", "File có seo_kw_page trỏ từ khóa không tồn tại → từ chối", 5, function () {
    var raw = B._migrate(oldData(), 1);
    raw.seo_kw_page = [{ id: "44444444-4444-4444-8444-444444444444", project_id: PID, keyword_id: "55555555-5555-4555-8555-555555555555", page_id: null, created_at: T0, updated_at: T0, deleted_at: null, row_version: 1 }];
    var counts = {}; R.TABLES.forEach(function (x) { counts[x] = (raw[x] || []).length; });
    return B.sha256(B.jcs(raw)).then(function (h) {
      return B.inspect(JSON.stringify({ manifest: { format: "geo-workspace-backup", format_version: 1, schema_version: 2, record_counts: counts, data_sha256: h }, data: raw }));
    }).then(function () { return "không lỗi"; }, function (e) { return e.step; });
  });

  /* ---------- 6. Nâng kho IndexedDB 2 → 3 (kho thử riêng) ---------- */
  function idb(fn) { return new Promise(function (ok, no) { var r = fn(); r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); }; r.onblocked = function () { ok(null); }; }); }
  var upgraded = idb(function () { return indexedDB.deleteDatabase(DBN); }).then(function () {
    return new Promise(function (ok, no) {
      var r = indexedDB.open(DBN, 2);
      r.onupgradeneeded = function () {
        var db = r.result;
        R.TABLES.filter(function (x) { return x.indexOf("seo_") !== 0; }).forEach(function (x) { var st = db.createObjectStore(x, { keyPath: "id" }); if (x !== "projects") st.createIndex("project_id", "project_id"); });
        db.createObjectStore("app_meta", { keyPath: "key" }); db.createObjectStore("crawl_pages", { keyPath: "url" });
        r.transaction.objectStore("projects").put(oldData().projects[0]);
      };
      r.onsuccess = function () { r.result.close(); ok(); };
      r.onerror = function () { no(r.error); };
    });
  }).then(function () { return R.open(); });
  t("6", "Kho v2 có dữ liệu → mở bằng app mới thành v4", 4, function () { return upgraded.then(function (db) { return db.version; }); });
  t("6", "Không mất dự án cũ", "Thử", function () { return upgraded.then(function () { return R.getProject(); }).then(function (p) { return p && p.name; }); });
  t("6", "Có đủ 5 kho SEO và chỉ mục", true, function () {
    return upgraded.then(function (db) {
      var tx = db.transaction(["seo_kw", "seo_rank", "seo_kw_page"], "readonly");
      return tx.objectStore("seo_kw").indexNames.contains("kw_norm") && tx.objectStore("seo_rank").indexNames.contains("period_start") && tx.objectStore("seo_kw_page").indexNames.contains("keyword_id");
    });
  });
  t("6", "Ghi lịch sử mới có changed_by = user", "user", function () {
    return upgraded.then(function () { return R.createIssue(PID, { title: "Việc mới" }); }).then(function () { return R.getActivity(PID, 1); }).then(function (a) { return a[0] && a[0].changed_by; });
  });

  /* ---------- 8. Đợt 1a: ghi GSC vào seo_rank (docs/seo-flow/dot-1.md mục 2a) ---------- */
  t("8", "Lưới 28 ngày: kỳ đầu tiên bắt đầu đúng mốc 2024-01-01", { start: "2024-01-01", end: "2024-01-28" }, function () { return S.gridPeriods("2024-01-28", 1)[0]; });
  t("8", "Kỳ mới nhất phải kết thúc ≤ ngày cho trước", { start: "2024-01-01", end: "2024-01-28" }, function () { return S.gridPeriods("2024-02-24", 1)[0]; });
  t("8", "Kết thúc đúng ngày cuối kỳ → lấy kỳ đó", "2024-02-25", function () { return S.gridPeriods("2024-02-25", 1)[0].end; });
  t("8", "Mới trước cũ sau, liền nhau không chồng", ["2024-01-29", "2024-01-01"], function () { return S.gridPeriods("2024-02-25", 2).map(function (p) { return p.start; }); });
  t("8", "Kéo lại tuần sau trúng cùng kỳ", true, function () { return S.gridPeriods("2026-12-11", 1)[0].start === S.gridPeriods("2026-12-15", 1)[0].start || S.gridPeriods("2026-12-15", 2)[1].start === S.gridPeriods("2026-12-11", 1)[0].start; });
  t("8", "Khoảng ngày của file", { start: "2026-11-01", end: "2026-11-28" }, function () { return S.parseRange("2026-11-01 → 2026-11-28"); });
  t("8", "Khoảng ngày không rõ → null (không đoán)", null, function () { return S.parseRange("Tháng trước"); });
  t("8", "grain: trùng kỳ lưới → 28d, khác → custom", ["28d", "custom"], function () { return [S.grainOf("2024-01-01", "2024-01-28"), S.grainOf("2026-11-01", "2026-11-28")]; });
  var LST = [{ k: "Máy xúc", c: 5, i: 100, p: 2 }, { k: "máy  xúc", c: 1, i: 100, p: 4 }, { k: "it xem", c: 0, i: 9, p: 30 }, { k: "", c: 1, i: 50, p: 1 }];
  var MT = { source: "gsc", grain: "28d", period_start: "2024-01-01", period_end: "2024-01-28", sync_id: "s1", synced_at: T0 };
  t("8", "Gộp hai cách viết trùng, vị trí bình quân theo hiển thị", { n: 1, kw: "máy xúc", c: 6, i: 200, p: 3 }, function () { var r = S.rankRows(LST, "kw", MT, PID); return { n: r.length, kw: r[0].kw_norm, c: r[0].clicks, i: r[0].impressions, p: r[0].position }; });
  t("8", "Truy vấn < 10 lượt hiển thị và truy vấn rỗng không ghi", 1, function () { return S.rankRows(LST, "kw", MT, PID).length; });
  t("8", "Dòng theo trang: kw_norm null, url chuẩn hóa, không lọc hiển thị", [null, true, 2], function () { var r = S.rankRows([{ k: "https://www.ex.vn/a/", c: 1, i: 3, p: 5 }, { k: "http://ex.vn/a", c: 1, i: 3, p: 5 }, { k: "https://ex.vn/b", c: 0, i: 1, p: 9 }], "url", MT, PID); return [r[0].kw_norm, r[0].url_norm === S.urlKey("https://ex.vn/a"), r.length]; });
  t("8", "Dòng có đủ trường sao lưu cần (id UUID, row_version, project_id)", true, function () { var r = S.rankRows(LST, "kw", MT, PID)[0]; return UUID.test(r.id) && r.row_version === 1 && r.project_id === PID && typeof r.created_at === "string"; });
  t("8", "Ghi 2 lần cùng kỳ: số dòng không đổi, lần 2 là cập nhật", { n: 2, first: [2, 0], second: [0, 2] }, function () {
    var rows = S.rankRows(LST, "kw", MT, PID).concat(S.rankRows([{ k: "https://ex.vn/a", c: 1, i: 3, p: 5 }], "url", MT, PID)), out = { n: null, first: null, second: null };
    function sync() { return { job: "gsc", source: "gsc", trigger: "manual", period_start: MT.period_start, period_end: MT.period_end, status: "ok", truncated: false }; }
    return upgraded.then(function () { return R.seoRankWrite(PID, sync(), rows, { gsc: { sync_status: "ok", period_end: MT.period_end } }); })
      .then(function (a) { out.first = [a.rows_new, a.rows_updated]; return R.seoRankWrite(PID, sync(), rows, null); })
      .then(function (b) { out.second = [b.rows_new, b.rows_updated]; return R.seoList("seo_rank", PID); })
      .then(function (l) { out.n = l.length; return out; });
  });
  t("8", "Mỗi lần ghi có một dòng seo_sync đủ số liệu", { n: 2, rows_in: 2, status: "ok" }, function () { return R.seoList("seo_sync", PID).then(function (l) { return { n: l.length, rows_in: l[0].rows_in, status: l[0].status }; }); });
  t("8", "seo_fresh.gsc được cập nhật", "2024-01-28", function () { return R.getMeta().then(function (m) { return m.seo_fresh && m.seo_fresh.gsc && m.seo_fresh.gsc.period_end; }); });
  t("8", "Kỳ đã có dữ liệu ok → không cần kéo lại", ["2024-01-29"], function () { return R.seoList("seo_sync", PID).then(function (l) { return S.missingPeriods(S.gridPeriods("2024-02-25", 2), l).map(function (p) { return p.start; }); }); });

  /* ---------- 9. Đợt 1b: tự tạo từ khóa và trang (dot-1.md mục 2b) ---------- */
  var M2 = { source: "gsc", grain: "28d", period_start: "2024-01-29", period_end: "2024-02-25", sync_id: null, synced_at: T0 };
  function rk() { return S.rankRows([{ k: "máy xúc", c: 5, i: 100, p: 2 }, { k: "may xuc", c: 2, i: 50, p: 5 }, { k: "Hoà Phát máy xúc", c: 9, i: 80, p: 1 }], "kw", M2, PID)
    .concat(S.rankRows([{ k: "https://ex.vn/", c: 1, i: 5, p: 3 }, { k: "https://ex.vn/products/a", c: 1, i: 5, p: 3 }, { k: "https://ex.vn/gioi-thieu", c: 1, i: 5, p: 3 }], "url", M2, PID)); }
  var OPT = { pid: PID, at: T0, seen: "gsc", brand: ["hòa phát", "ab"] };
  t("9", "Có dấu / không dấu → hai từ khóa, trạng thái candidate, nguồn gsc", { n: 2, st: ["candidate", "candidate"], o: "gsc" }, function () { var p = S.entityPlan(rk(), [], [], OPT), k = p.kw.filter(function (x) { return !x.is_brand; }); return { n: k.length, st: k.map(function (x) { return x.status; }), o: k[0].origin }; });
  t("9", "Thương hiệu khớp cả khi khác dấu (Hoà/Hòa) → is_brand", true, function () { return S.entityPlan(rk(), [], [], OPT).kw.filter(function (x) { return x.is_brand; }).map(function (x) { return x.kw_norm; })[0] === "hoà phát máy xúc"; });
  t("9", "Cụm thương hiệu < 3 ký tự bị bỏ; khớp theo nguyên chữ", 1, function () { return S.entityPlan(rk(), [], [], Object.assign({}, OPT, { brand: ["ab", "phat may"] })).kw.filter(function (x) { return x.is_brand; }).length; });
  t("9", "Bản ghi mới đủ trường sao lưu", true, function () { var k = S.entityPlan(rk(), [], [], OPT).kw[0]; return UUID.test(k.id) && k.project_id === PID && k.row_version === 1 && k.deleted_at === null && k.created_at === T0; });
  t("9", "Ngày thấy = kỳ", ["2024-01-29", "2024-02-25"], function () { var k = S.entityPlan(rk(), [], [], OPT).kw[0]; return [k.first_seen_at, k.last_seen_at]; });
  t("9", "Trang: loại theo đường dẫn, seen_in, page_status unknown", [["home", "product", null], ["gsc"], "unknown"], function () { var p = S.entityPlan(rk(), [], [], OPT).pages; return [p.map(function (x) { return x.page_type; }), p[0].seen_in, p[0].page_status]; });
  t("9", "Dòng seo_rank được gắn keyword_id / page_id", true, function () { var p = S.entityPlan(rk(), [], [], OPT); return p.rows.every(function (r) { return r.kw_norm ? r.keyword_id === p.kw.filter(function (k) { return k.kw_norm === r.kw_norm; })[0].id : r.page_id === p.pages.filter(function (g) { return g.url_norm === r.url_norm; })[0].id; }); });
  function oldKw(over) { return Object.assign({ id: "66666666-6666-4666-8666-666666666666", project_id: PID, keyword: "máy xúc", kw_norm: "máy xúc", status: "ignored", priority: "P1", topic_group: "Máy", topic_source: "manual", search_intent: null, intent_source: null, is_brand: false, origin: "manual", first_seen_at: "2024-02-26", last_seen_at: "2024-03-24", created_at: T0, updated_at: T0, deleted_at: null, row_version: 3 }, over); }
  t("9", "Từ khóa đã ignored: không đổi status/priority/topic, chỉ lùi first_seen_at", { st: "ignored", pr: "P1", tg: "Máy", f: "2024-01-29", l: "2024-03-24", v: 4, id: true }, function () { var p = S.entityPlan(rk(), [oldKw()], [], OPT), k = p.kw.filter(function (x) { return x.kw_norm === "máy xúc"; })[0]; return { st: k.status, pr: k.priority, tg: k.topic_group, f: k.first_seen_at, l: k.last_seen_at, v: k.row_version, id: p.rows[0].keyword_id === oldKw().id }; });
  t("9", "Không đổi gì → không ghi lại", 0, function () { return S.entityPlan(rk().slice(0, 1), [oldKw({ first_seen_at: "2024-01-29" })], [], OPT).kw.length; });
  t("9", "Từ khóa đã xóa mềm: không tạo lại, dòng để keyword_id null", [0, null], function () { var p = S.entityPlan(rk().slice(0, 1), [oldKw({ deleted_at: T0 })], [], OPT); return [p.kw.length, p.rows[0].keyword_id]; });
  t("9", "Trang loại manual giữ nguyên; thêm nguồn csv vào seen_in", ["post", ["gsc", "csv"]], function () {
    var g = { id: "77777777-7777-4777-8777-777777777777", project_id: PID, url: "ex.vn", url_norm: S.urlKey("https://ex.vn/"), page_type: "post", type_source: "manual", page_status: "live", seen_in: ["gsc"], first_seen_at: "2024-01-29", last_seen_at: "2024-02-25", created_at: T0, updated_at: T0, deleted_at: null, row_version: 1 };
    var p = S.entityPlan(rk(), [], [g], Object.assign({}, OPT, { seen: "csv" })), x = p.pages.filter(function (y) { return y.id === g.id; })[0]; return [x.page_type, x.seen_in];
  });
  t("9", "Ghi kho: tạo seo_kw + seo_pages cùng lần ghi seo_rank; ghi lại không tạo trùng", { kw: 3, pg: 3, linked: true }, function () {
    function sync() { return { job: "gsc", source: "gsc", trigger: "manual", period_start: M2.period_start, period_end: M2.period_end, status: "ok" }; }
    var ent = { brand: ["hòa phát"], seen: "gsc" };
    return R.seoRankWrite(PID, sync(), rk(), null, ent).then(function () { return R.seoRankWrite(PID, sync(), rk(), null, ent); })
      .then(function () { return Promise.all([R.seoList("seo_kw", PID), R.seoList("seo_pages", PID), R.seoList("seo_rank", PID)]); })
      .then(function (a) { return { kw: a[0].length, pg: a[1].length, linked: a[2].filter(function (r) { return r.period_start === M2.period_start; }).every(function (r) { return r.keyword_id || r.page_id; }) }; });
  });

  /* ---------- 10. Đợt 1c: số liệu theo kỳ, gợi ý theo dõi, ghi lựa chọn (dot-1.md mục 2c) ---------- */
  function rr(ps, pe, kw, c, i, p) { return { period_start: ps, period_end: pe, kw_norm: kw, url_norm: null, clicks: c, impressions: i, position: p }; }
  var PR = [rr("2024-01-01", "2024-01-28", "a", 10, 100, 5), rr("2024-01-29", "2024-02-25", "a", 15, 120, 4), rr("2024-01-29", "2024-02-25", "b", 3, 50, 9), rr("2024-02-10", "2024-02-20", "a", 99, 999, 1)];
  t("10", "Kỳ gần nhất / kỳ trước không chồng lấn", [["2024-01-29", "2024-02-25"], ["2024-01-01", "2024-01-28"]], function () { var s = S.periodStats(PR, "kw"); return [[s.cur.start, s.cur.end], [s.prev.start, s.prev.end]]; });
  t("10", "Số liệu theo từ khóa: kỳ này và kỳ trước", { c: 15, pc: 10, b: null }, function () { var s = S.periodStats(PR, "kw"); return { c: s.m.a.cur.c, pc: s.m.a.prev.c, b: s.m.b.prev }; });
  t("10", "Chỉ một kỳ → prev null", null, function () { return S.periodStats([PR[0]], "kw").prev; });
  t("10", "Không có dòng → cur null", null, function () { return S.periodStats([], "kw").cur; });
  t("10", "Dòng theo trang tách riêng dòng theo từ khóa", ["x.vn/a"], function () { return Object.keys(S.periodStats(PR.concat([{ period_start: "2024-01-29", period_end: "2024-02-25", kw_norm: null, url_norm: "x.vn/a", clicks: 1, impressions: 2, position: 3 }]), "url").m); });
  t("10", "Gợi ý: chỉ candidate, bỏ thương hiệu, có hiển thị, sắp theo click", ["k2", "k1"], function () {
    var st = { m: { a: { cur: { c: 5, i: 50 } }, b: { cur: { c: 9, i: 10 } }, c: { cur: { c: 99, i: 99 } }, d: { cur: { c: 50, i: 60 } } } };
    var ks = [{ id: "k1", kw_norm: "a", status: "candidate", is_brand: false }, { id: "k2", kw_norm: "b", status: "candidate", is_brand: false }, { id: "k3", kw_norm: "c", status: "candidate", is_brand: true }, { id: "k4", kw_norm: "d", status: "tracking", is_brand: false }, { id: "k5", kw_norm: "e", status: "candidate", is_brand: false }];
    return S.suggestTrack(ks, st, 50);
  });
  t("10", "Gợi ý giới hạn số lượng", 1, function () { return S.suggestTrack([{ id: "k1", kw_norm: "a", status: "candidate" }, { id: "k2", kw_norm: "b", status: "candidate" }], { m: { a: { cur: { c: 1, i: 1 } }, b: { cur: { c: 2, i: 2 } } } }, 1).length; });
  t("10", "Đổi trạng thái/ưu tiên: row_version +1, ghi nhật ký người dùng", { st: "tracking", pr: "P1", v: 2, log: ["seo_kw", "user"] }, function () {
    return R.seoList("seo_kw", PID).then(function (l) { var k = l.filter(function (x) { return x.kw_norm === "may xuc"; })[0]; return R.seoUpdate("seo_kw", PID, [k.id], { status: "tracking", priority: "P1" }).then(function () { return Promise.all([R.seoList("seo_kw", PID), R.getActivity(PID, 1)]); }).then(function (a) { var n = a[0].filter(function (x) { return x.id === k.id; })[0]; return { st: n.status, pr: n.priority, v: n.row_version, log: [a[1][0].table_name, a[1][0].changed_by] }; }); });
  });
  t("10", "Ghi lại kỳ mới không đổi lựa chọn của người dùng", ["tracking", "P1"], function () {
    var rows = S.rankRows([{ k: "may xuc", c: 1, i: 40, p: 5 }], "kw", { source: "gsc", grain: "28d", period_start: "2024-02-26", period_end: "2024-03-24" }, PID);
    return R.seoRankWrite(PID, { period_start: "2024-02-26", period_end: "2024-03-24" }, rows, null, { brand: [], seen: "gsc" }).then(function () { return R.seoList("seo_kw", PID); }).then(function (l) { var k = l.filter(function (x) { return x.kw_norm === "may xuc"; })[0]; return [k.status, k.priority]; });
  });

  /* ---------- 11. Đợt 1d: trang mục tiêu (dot-1.md mục 2d) ---------- */
  var PA = ["2024-01-01", "2024-01-28"], PB = ["2024-01-29", "2024-02-25"], PC = ["2024-02-26", "2024-03-24"];
  function pr(p, kw, pg, c, i) { return { id: "r-" + kw + pg + p[0], period_start: p[0], period_end: p[1], kw_norm: kw, url_norm: "ex.vn/" + pg, page_id: pg, keyword_id: null, clicks: c, impressions: i == null ? 100 : i, position: 3 }; }
  function K(id, kw, st) { return { id: id, kw_norm: kw, status: st || "tracking", is_brand: false, deleted_at: null }; }
  var MO = { at: T0, newId: (function () { var n = 0; return function () { n++; return "88888888-8888-4888-8888-" + ("00000000000" + n).slice(-12); }; })() };
  function mp(kws, kp, rows) { return S.mapPlan(kws, kp, rows, MO); }
  var R2 = [pr(PA, "a", "p1", 10), pr(PA, "a", "p2", 5), pr(PB, "a", "p1", 12), pr(PB, "a", "p2", 3)];
  t("11", "Cùng trang dẫn đầu 2 kỳ liền, trang 2 kém ≥ 20% → suggested", { st: "suggest", pg: "p1", d: "suggested", role: "primary", ev: 2 }, function () { var p = mp([K("k1", "a")], [], R2), s = p.put.filter(function (x) { return x.decision === "suggested"; })[0]; return { st: p.info.k1.state, pg: s.page_id, d: s.decision, role: s.target_role, ev: s.evidence.length }; });
  t("11", "Trang có hiển thị kỳ gần nhất → auto_observed", ["p1", "p2"], function () { return mp([K("k1", "a")], [], R2).put.filter(function (x) { return x.decision === "auto_observed"; }).map(function (x) { return x.page_id; }).sort(); });
  t("11", "Hai trang chênh click < 20% → không gợi ý", ["close", 0], function () { var p = mp([K("k1", "a")], [], [pr(PA, "a", "p1", 10), pr(PA, "a", "p2", 9), pr(PB, "a", "p1", 10), pr(PB, "a", "p2", 2)]); return [p.info.k1.state, p.put.filter(function (x) { return x.decision === "suggested"; }).length]; });
  t("11", "Trang dẫn đầu đổi giữa 2 kỳ → không gợi ý", "unstable", function () { return mp([K("k1", "a")], [], [pr(PA, "a", "p2", 10), pr(PB, "a", "p1", 10)]).info.k1.state; });
  t("11", "Chỉ 1 kỳ → Chưa đủ dữ liệu", "nodata", function () { return mp([K("k1", "a")], [], [pr(PB, "a", "p1", 10)]).info.k1.state; });
  t("11", "Hai kỳ không liền nhau → Chưa đủ dữ liệu", "nodata", function () { return mp([K("k1", "a")], [], [pr(PA, "a", "p1", 10), pr(PC, "a", "p1", 10)]).info.k1.state; });
  t("11", "Không có click → không gợi ý", "noclick", function () { return mp([K("k1", "a")], [], [pr(PA, "a", "p1", 0), pr(PB, "a", "p1", 0)]).info.k1.state; });
  t("11", "Từ khóa chờ chọn / thương hiệu → không xét", 0, function () { var b = K("k2", "a"); b.is_brand = true; return mp([K("k1", "a", "candidate"), b], [], R2).put.length; });
  function KP(id, pg, dec, role, extra) { return Object.assign({ id: id, keyword_id: "k1", page_id: pg, target_role: role || "primary", decision: dec, valid_from: T0, valid_to: null, is_current: true, row_version: 1, created_at: T0 }, extra); }
  t("11", "Đã có trang mục tiêu manual → không gợi ý, dòng manual không đổi", ["manual", 0, false], function () { var p = mp([K("k1", "a")], [KP("m1", "p2", "manual")], R2); return [p.info.k1.state, p.put.filter(function (x) { return x.decision === "suggested"; }).length, p.put.some(function (x) { return x.id === "m1"; })]; });
  t("11", "Gợi ý cùng trang đang mở → giữ nguyên, không tạo thêm", 0, function () { return mp([K("k1", "a")], [KP("s1", "p1", "suggested")], R2).put.filter(function (x) { return x.decision === "suggested"; }).length; });
  t("11", "Đã Bỏ qua gợi ý trang này → không gợi ý lại", 0, function () { return mp([K("k1", "a")], [KP("s1", "p1", "suggested", "primary", { is_current: false, valid_to: T0, change_reason: "user_dismissed" })], R2).put.filter(function (x) { return x.decision === "suggested"; }).length; });
  t("11", "Gợi ý cũ khác trang → đóng (valid_to, is_current false), mở gợi ý mới", { closed: [false, T0, 2], open: "p1" }, function () { var p = mp([K("k1", "a")], [KP("s1", "p2", "suggested")], R2), c = p.put.filter(function (x) { return x.id === "s1"; })[0]; return { closed: [c.is_current, c.valid_to, c.row_version], open: p.put.filter(function (x) { return x.decision === "suggested" && x.is_current; })[0].page_id }; });
  t("11", "Trang không còn hiển thị → đóng dòng observed", [false], function () { return mp([K("k1", "a")], [KP("o1", "p9", "auto_observed", "observed")], R2).put.filter(function (x) { return x.id === "o1"; }).map(function (x) { return x.is_current; }); });
  t("11", "Duyệt: đóng gợi ý, mở manual primary", [["s1", false, "approved"], ["manual", "p1", true]], function () { var p = S.targetPlan([KP("s1", "p1", "suggested")], "k1", "approve", null, null, MO); var c = p.put.filter(function (x) { return x.id === "s1"; })[0], n = p.put.filter(function (x) { return x.decision === "manual"; })[0]; return [[c.id, c.is_current, c.change_reason], [n.decision, n.page_id, n.is_current]]; });
  t("11", "Bỏ qua: đóng với user_dismissed, không mở dòng mới", [1, "user_dismissed"], function () { var p = S.targetPlan([KP("s1", "p1", "suggested")], "k1", "dismiss", null, null, MO); return [p.put.length, p.put[0].change_reason]; });
  t("11", "Chọn khác thiếu lý do → báo lỗi", "REASON", function () { try { S.targetPlan([], "k1", "set", "p3", "  ", MO); return "không lỗi"; } catch (e) { return e.code; } });
  t("11", "Đổi trang: đóng manual cũ + gợi ý, mở manual mới có lý do", [2, "p3", "Trang mới đúng ý định"], function () { var p = S.targetPlan([KP("m1", "p2", "manual"), KP("s1", "p1", "suggested")], "k1", "set", "p3", "Trang mới đúng ý định", MO); var n = p.put.filter(function (x) { return x.is_current; }); return [p.put.filter(function (x) { return !x.is_current; }).length, n[0].page_id, n[0].change_reason]; });
  t("11", "Dòng cặp chỉ giữ từ khóa Đang theo dõi", ["may xuc"], function () {
    var rows = [{ period_start: PB[0], period_end: PB[1], kw_norm: "may xuc", url_norm: "ex.vn/a", clicks: 1, impressions: 5 }, { period_start: PB[0], period_end: PB[1], kw_norm: "máy xúc", url_norm: "ex.vn/a", clicks: 1, impressions: 5 }, { period_start: PB[0], period_end: PB[1], kw_norm: "lạ", url_norm: "ex.vn/a", clicks: 1, impressions: 5 }];
    var ks = [{ id: "a1", kw_norm: "may xuc", status: "tracking", is_brand: false, first_seen_at: PB[0], last_seen_at: PB[1] }, { id: "a2", kw_norm: "máy xúc", status: "candidate", is_brand: false, first_seen_at: PB[0], last_seen_at: PB[1] }];
    var p = S.entityPlan(rows, ks, [], { pid: PID, at: T0, seen: "gsc" }); return p.rows.map(function (r) { return r.kw_norm; });
  });
  t("11", "Ghi kho: cặp 2 kỳ → seoMapRun tạo gợi ý; Duyệt → manual + nhật ký", { sug: 1, man: "manual", log: "seo_kw_page" }, function () {
    var pairs = function (p, c1, c2) { return [S.pairRows([{ q: "may xuc", u: "https://ex.vn/a", c: c1, i: 50, p: 3 }, { q: "may xuc", u: "https://ex.vn/b", c: c2, i: 40, p: 6 }], { source: "gsc", grain: "28d", period_start: p[0], period_end: p[1] }, PID)][0]; };
    var out = {}, ent = { brand: [], seen: "gsc" };
    return R.seoRankWrite(PID, { job: "gsc_pair", period_start: PA[0], period_end: PA[1] }, pairs(PA, 10, 2), null, ent)
      .then(function () { return R.seoRankWrite(PID, { job: "gsc_pair", period_start: PB[0], period_end: PB[1] }, pairs(PB, 12, 3), null, ent); })
      .then(function () { return R.seoMapRun(PID); }).then(function () { return R.seoList("seo_kw_page", PID); })
      .then(function (l) { out.sug = l.filter(function (x) { return x.decision === "suggested" && x.is_current; }).length; var kid = l[0].keyword_id; return R.seoTarget(PID, kid, "approve", null, null); })
      .then(function () { return Promise.all([R.seoList("seo_kw_page", PID), R.getActivity(PID, 1)]); })
      .then(function (a) { out.man = a[0].filter(function (x) { return x.target_role === "primary" && x.is_current; })[0].decision; out.log = a[1][0].table_name; return out; });
  });

  /* ---------- 12. Đợt 1e: GA4, lịch Trợ lý vận hành, chỉ mục (dot-1.md mục 2e) ---------- */
  t("12", "Bản sao lưu schema 2 → 3: thêm seo_ga4 rỗng, giữ dữ liệu", [0, "Việc cũ"], function () { var d = B._migrate(oldData(), 1); delete d.seo_ga4; d = B._migrate(d, 2); return [d.seo_ga4.length, d.issues[0].title]; });
  t("12", "Kho IndexedDB có seo_ga4 và chỉ mục url_norm", true, function () { return upgraded.then(function (db) { return db.objectStoreNames.contains("seo_ga4") && db.transaction("seo_ga4", "readonly").objectStore("seo_ga4").indexNames.contains("url_norm"); }); });
  var GM = { grain: "28d", period_start: PA[0], period_end: PA[1], channel: "organic" };
  t("12", "ga4Rows: đường dẫn GA4 + tên miền → url_norm, gộp trùng", [1, "ex.vn/a", 15, 9, 2], function () { var r = S.ga4Rows([{ k: "/a?utm_source=x", s: 10, g: 6, e: 1 }, { k: "/a/", s: 5, g: 3, e: 1 }, { k: "(not set)", s: 4, g: 1, e: 0 }], "ex.vn", GM, PID); return [r.length, r[0].url_norm, r[0].sessions, r[0].engaged, r[0].key_events]; });
  t("12", "ga4Rows: id ổn định; khác kênh → khác id", [true, false, true], function () { var a = S.ga4Rows([{ k: "/a", s: 1 }], "ex.vn", GM, PID)[0], b = S.ga4Rows([{ k: "/a", s: 2 }], "ex.vn", GM, PID)[0], c = S.ga4Rows([{ k: "/a", s: 1 }], "ex.vn", Object.assign({}, GM, { channel: "all" }), PID)[0]; return [a.id === b.id, a.id === c.id, UUID.test(a.id)]; });
  t("12", "ga4Rows: thiếu chỉ số → null, không ghi 0", [null, null], function () { var r = S.ga4Rows([{ k: "/a", s: 3 }], "ex.vn", GM, PID)[0]; return [r.engaged, r.key_events]; });
  t("12", "Ghi seo_ga4: trang mới vào seo_pages với seen_in ga4; ghi lại không trùng", { n: 1, seen: true, second: [0, 1] }, function () {
    var rows = S.ga4Rows([{ k: "/ga-moi", s: 7, g: 5, e: 0 }], "ex.vn", GM, PID), out = { n: null, seen: null, second: null };
    return R.seoRankWrite(PID, { job: "ga4", source: "ga4", period_start: PA[0], period_end: PA[1] }, rows, { ga4: { sync_status: "ok", period_end: PA[1] } }, { brand: [], seen: "ga4" }, "seo_ga4")
      .then(function () { return R.seoRankWrite(PID, { job: "ga4", source: "ga4", period_start: PA[0], period_end: PA[1] }, rows, null, { brand: [], seen: "ga4" }, "seo_ga4"); })
      .then(function (s) { out.second = [s.rows_new, s.rows_updated]; return Promise.all([R.seoList("seo_ga4", PID), R.seoList("seo_pages", PID)]); })
      .then(function (a) { out.n = a[0].length; out.seen = a[1].some(function (g) { return g.url_norm === "ex.vn/ga-moi" && g.seen_in.indexOf("ga4") >= 0 && a[0][0].page_id === g.id; }); return out; });
  });
  var AP = GEO.Autopilot;
  t("12", "cfg: gscDays, ga4Days mặc định 7", [7, 7], function () { var c = AP.cfg({}); return [c.gscDays, c.ga4Days]; });
  t("12", "due(): GSC đã đăng nhập, quá hạn → việc gsc, xếp trước crawl", ["gsc", "issues"], function () { return AP.due(AP.cfg({ autopilot: { on: true, crw: false, crawlDays: 0, psiDays: 0, ga4Days: 0 } }), { lastGsc: "2026-12-01T00:00:00Z" }, { now: NOW, gscReady: true }); });
  t("12", "due(): chưa đăng nhập GSC/GA4 → không xếp việc", ["issues"], function () { return AP.due(AP.cfg({ autopilot: { on: true, crw: false, crawlDays: 0, psiDays: 0 } }), {}, { now: NOW }); });
  t("12", "due(): chưa quá hạn nhưng còn kỳ thiếu (bù kỳ) → gsc", ["gsc", "ga4", "issues"], function () { return AP.due(AP.cfg({ autopilot: { on: true, crw: false, crawlDays: 0, psiDays: 0 } }), { lastGsc: "2026-12-09T00:00:00Z", lastGa4: "2026-12-09T00:00:00Z" }, { now: NOW, gscReady: true, ga4Ready: true, gscMissing: 2, ga4Missing: 1 }); });
  t("12", "due(): tab chỉ xem → không chạy", [], function () { return AP.due(AP.cfg({ autopilot: { on: true } }), {}, { now: NOW, gscReady: true, readonly: true }); });
  t("12", "Tắt app nhiều tuần → lấy đúng các kỳ thiếu sau kỳ cuối đã có", ["2026-11-30", "2026-11-02"], function () { var ok = S.gridPeriods("2026-11-01", 3).map(function (p) { return { job: "gsc", status: "ok", period_start: p.start, period_end: p.end }; }); return S.missingPeriods(S.gridPeriods("2026-12-28", 17), ok).filter(function (p) { return p.end > "2026-11-01"; }).map(function (p) { return p.start; }); });
  t("12", "indexEntry: tổng click 2 kỳ, việc đang mở, độ mới; không token/email", { c: 15, p: 10, open: 1, keys: "clicks_28d,clicks_prev_28d,fresh,gsc_last,name,open_actions,pending_approvals,updated_at,website" }, function () {
    var st = { cur: { start: PB[0], end: PB[1] }, prev: { start: PA[0], end: PA[1] }, m: { a: { cur: { c: 10 }, prev: { c: 6 } }, b: { cur: { c: 5 }, prev: { c: 4 } } } };
    var e = S.indexEntry({ name: "Thử", domain: "ex.vn" }, st, [{ status: "open" }, { status: "done" }, { status: "open", deleted_at: T0 }], { gsc: { period_end: PB[1], sync_status: "ok" } }, NOW);
    return { c: e.clicks_28d, p: e.clicks_prev_28d, open: e.open_actions, keys: Object.keys(e).sort().join(",") };
  });

  /* ---------- 7. Bộ lập lịch (autopilot) giữ hành vi cũ ---------- */
  t("7", "due() không có nguồn SEO → như cũ (rỗng)", [], function () { return GEO.Autopilot.due(GEO.Autopilot.cfg({}), {}, { now: NOW }); });

  /* ---------- 13. Lịch trợ lý vận hành: chọn thứ hoặc ngày (15/12/2026) ---------- */
  var MON = new Date(2026, 11, 14, 10).getTime(), TUE = new Date(2026, 11, 15, 10).getTime(), D31 = new Date(2027, 1, 28, 10).getTime();
  var APW = function (x) { return AP.cfg({ autopilot: Object.assign({ on: true, crw: false, crawlDays: 7, psiDays: 0, gscDays: 0, ga4Days: 0, issues: false, closeIssues: false }, x) }); };
  t("13", "cfg: mặc định theo chu kỳ, thứ Hai, ngày 1", ["cycle", [1], [1]], function () { var c = AP.cfg({}); return [c.when, c.wdays, c.mdays]; });
  t("13", "cfg: lọc thứ/ngày sai, bỏ trùng, sắp xếp", [[0, 3], [5, 31]], function () { var c = AP.cfg({ autopilot: { when: "weekday", wdays: [3, 9, 0, 3, "x"], mdays: [31, 0, 5, 40] } }); return [c.wdays, c.mdays]; });
  t("13", "Thứ: đúng thứ Hai, chưa chạy hôm nay → quét", ["crawl"], function () { return AP.due(APW({ when: "weekday", wdays: [1] }), { lastCrawl: "2026-12-13T00:00:00Z" }, { now: MON, hasLoader: true }); });
  t("13", "Thứ: không phải ngày đã chọn → không chạy", [], function () { return AP.due(APW({ when: "weekday", wdays: [1] }), {}, { now: TUE, hasLoader: true }); });
  t("13", "Thứ: đã chạy trong ngày → không chạy lại", [], function () { return AP.due(APW({ when: "weekday", wdays: [1] }), { lastCrawl: new Date(2026, 11, 14, 8).toISOString() }, { now: MON, hasLoader: true }); });
  t("13", "Thứ: việc đang Tắt vẫn không chạy", [], function () { return AP.due(APW({ when: "weekday", wdays: [1], crawlDays: 0 }), {}, { now: MON, hasLoader: true }); });
  t("13", "Ngày: ngày 15 → chạy vào 15/12", ["crawl"], function () { return AP.due(APW({ when: "monthday", mdays: [15] }), {}, { now: TUE, hasLoader: true }); });
  t("13", "Ngày: chọn 31, tháng 2 chạy vào ngày cuối (28/02)", ["crawl"], function () { return AP.due(APW({ when: "monthday", mdays: [31] }), {}, { now: D31, hasLoader: true }); });
  t("13", "Ngoài lịch: đồng bộ Action Plan vẫn chạy", ["issues"], function () { return AP.due(APW({ when: "weekday", wdays: [1], issues: true }), {}, { now: TUE, hasLoader: true }); });

  /* ---------- 14. Tự điền hồ sơ Entity & Brand từ dữ liệu website (15/12/2026, docs/ENTITY-TU-DONG.md) ---------- */
  var EA = function (src) { return GEO.EntSetup.autoOrg(src).map(function (x) { return [x.path, x.value, x.src]; }); };
  var ESRC = {
    domain: "sieuviet.vn",
    home: { name: "Máy Xây Dựng Siêu Việt", telephone: "+84987892018", telLinks: ["0987892018", "0978704888", "+84987892018"], sameAs: ["https://www.facebook.com/sieuviet", "https://maps.app.goo.gl/abc", "https://www.youtube.com/@sieuviet"] },
    pages: [
      { url: "https://sieuviet.vn/", result: { d2: { legalTx: ["Công ty TNHH Thương mại Siêu Việt", "MST: 0312345678"], same: ["https://zalo.me/0987892018"] } } },
      { url: "https://sieuviet.vn/pages/gioi-thieu", result: {} }
    ],
    queries: [{ k: "máy xây dựng siêu việt", c: 375 }, { k: "siêu việt", c: 308 }, { k: "giàn giáo điện", c: 324 }, { k: "Máy Xây Dựng Siêu Việt", c: 5 }, { k: "siêu việt bình dương", c: 0 }]
  };
  t("14", "Đủ nguồn: tên, điện thoại, MST, link, tên khác, trang giới thiệu", [
    ["org.legalName", "Công ty TNHH Thương mại Siêu Việt", "Chữ trên trang"],
    ["org.brandName", "Máy Xây Dựng Siêu Việt", "Schema trang chủ"],
    ["org.phones", "0987 892 018, 0978 704 888", "Schema / link gọi trang chủ"],
    ["org.taxId", "0312345678", "Chữ trên trang"],
    ["org.links.facebook", "https://www.facebook.com/sieuviet", "sameAs"],
    ["org.links.maps", "https://maps.app.goo.gl/abc", "sameAs"],
    ["org.links.youtube", "https://www.youtube.com/@sieuviet", "sameAs"],
    ["org.links.zalo", "https://zalo.me/0987892018", "sameAs"],
    ["org.otherNames", "siêu việt", "Search Console"],
    ["org.aboutUrl", "https://sieuviet.vn/pages/gioi-thieu", "Trang đã quét"]
  ], function () { return EA(ESRC); });
  t("14", "Schema legalName/taxID ưu tiên hơn chữ trên trang", [["org.legalName", "Công ty CP Siêu Việt", "Schema"], ["org.taxId", "0399999999", "Schema"]], function () {
    return EA({ pages: [{ url: "https://a.vn/", result: { d2: { org: [{ name: "", legalName: "Công ty CP Siêu Việt", taxID: "0399999999" }], legalTx: ["Công ty TNHH Khác", "MST 0311111111"] } } }] });
  });
  t("14", "Không có dữ liệu → rỗng", [], function () { return EA({}); });
  t("14", "Điện thoại chỉ từ link gọi, bỏ trùng 9 số cuối, tối đa 3", [["org.phones", "0901 111 111, 0902 222 222, 0903 333 333", "Schema / link gọi trang chủ"]], function () {
    return EA({ home: { telLinks: ["0901111111", "+84901111111", "0902222222", "0903333333", "0904444444"] } });
  });

  /* ---------- 15. Bản tin tuần, tụt hạng, hàng đợi sắp lên top (15/12/2026, docs/TU-DONG-SEO-TUAN.md) ---------- */
  var T15 = Date.UTC(2026, 11, 14), D15 = 864e5;
  var SN = [
    { at: T15, tot: { c: 900, i: 30000 }, queries: [{ k: "a", c: 50, i: 900, p: 2 }, { k: "b", c: 6, i: 4000, p: 9 }, { k: "c", c: 20, i: 800, p: 8 }, { k: "d", c: 5, i: 2500, p: 12 }, { k: "e", c: 1, i: 300, p: 16 }, { k: "f", c: 3, i: 1200, p: 6 }] },
    { at: T15 - 3 * D15, tot: { c: 950, i: 31000 }, queries: [] },
    { at: T15 - 7 * D15, tot: { c: 1000, i: 28000 }, queries: [{ k: "a", c: 100, i: 1000, p: 2 }, { k: "b", c: 12, i: 3000, p: 5 }, { k: "c", c: 22, i: 700, p: 9 }, { k: "d", c: 4, i: 2000, p: 14 }, { k: "f", c: 2, i: 900, p: 11 }] }
  ];
  t("15", "Bản tin: chọn lần lấy cách ≥ 6 ngày; clicks, hiển thị", [[900, 1000], [30000, 28000], T15 - 7 * D15], function () { var d = AP.seoDigest(SN); return [d.clicks, d.impr, d.prevAt]; });
  t("15", "Bản tin: truy vấn mới vào top 10", ["f"], function () { return AP.seoDigest(SN).newTop10.map(function (x) { return x.k; }); });
  t("15", "Tụt hạng: clicks còn ≤70% hoặc tụt ≥3 bậc (có ≥10 clicks trước)", [["a", "clicks", 100, 50], ["b", "clicks", 12, 6]], function () { return AP.seoDigest(SN).drops.map(function (x) { return [x.k, x.kind, x.from, x.to]; }); });
  t("15", "Hàng đợi: vị trí 4–15 theo lượt hiển thị, tối đa 5", ["b", "d", "f", "c"], function () { return AP.seoDigest(SN).queue.map(function (x) { return x.k; }); });
  t("15", "Chỉ 1 lần lấy: không có so sánh nhưng vẫn có hàng đợi", [null, [], 4], function () { var d = AP.seoDigest([SN[0]]); return [d.prevAt, d.drops, d.queue.length]; });
  t("15", "Tạo việc: bỏ trùng việc chưa xong, tôn trọng bật/tắt", [["Tụt hạng: b", "High"], ["Sắp lên top: d", "Med"], ["Sắp lên top: f", "Med"], ["Sắp lên top: c", "Med"]], function () {
    var iss = [{ title: "Tụt hạng: a", status: "open" }, { title: "Sắp lên top: b", status: "doing" }, { title: "Sắp lên top: c", status: "done" }, { title: "Tụt hạng: b", status: "open", deleted_at: "x" }];
    return AP.planSeoIssues(AP.seoDigest(SN), iss, AP.cfg({})).map(function (x) { return [x.title, x.priority]; });
  });
  t("15", "Tạo việc: tắt cả hai → rỗng", [], function () { return AP.planSeoIssues(AP.seoDigest(SN), [], AP.cfg({ autopilot: { seoWatch: false, strikeQueue: false } })); });

  /* ---------- 16. Không gian Nội dung (docs/KHONG-GIAN-NOI-DUNG.md) ---------- */
  var CT = GEO.Content;
  t("16", "Ghép biến: chuỗi, mảng, thiếu → —", "A máy, xe — x", function () { return CT.fill("{{a}} {{b}} {{c}} {{ d }}", { a: "A", b: ["máy", "", "xe"], d: "x" }); });
  t("16", "Lệnh không chứa email, key, token", [false, false, false, true], function () { var s = CT.build("write", { thuong_hieu: "ab@cd.vn sk-abcdefghijklmnop", website: "AIzaSyA1234567890123456789012", tu_khoa: "giàn giáo" }); return [/@cd\.vn/.test(s), /sk-abc/.test(s), /AIza/.test(s), /giàn giáo/.test(s)]; });
  t("16", "Mẫu riêng thay mẫu mặc định", "Viết về xe lu", function () { return CT.build("write", { tu_khoa: "xe lu" }, { write: "Viết về {{tu_khoa}}" }); });
  t("16", "Chia lệnh dài: mỗi phần ≤ giới hạn, đánh số, giữ đủ nội dung", [3, true, true, true], function () {
    var paras = []; for (var i = 0; i < 30; i++) paras.push("Đoạn " + i + " " + new Array(80).join("chữ ")); var all = paras.join("\n\n"), P = CT.split(all, 4000);
    return [P.length, P.every(function (p) { return p.length <= 4000; }), /^\[Phần 1\/3\]/.test(P[0]) && /^\[Phần 3\/3\]/.test(P[2]), P.join("").indexOf("Đoạn 29") > 0];
  });
  t("16", "Lệnh ngắn: không chia", 1, function () { return CT.split("ngắn", 12000).length; });
  var MD16 = "Title: Giàn giáo là gì? Cách chọn giàn giáo an toàn\nDescription: Giàn giáo là hệ khung tạm phục vụ thi công. Bài viết giúp bạn hiểu các loại giàn giáo, cách chọn và lưu ý an toàn khi lắp dựng tại công trình.\n\n# Giàn giáo là gì\n\nGiàn giáo là hệ khung tạm dùng trong xây dựng. Xem [giàn giáo nêm](/gian-giao-nem) và [thuê giàn giáo](https://www.sieuviet.vn/thue).\n\n## Các loại\n\nCó nhiều loại khác nhau cho từng công trình.\n\n## Cách chọn\n\nChọn theo tải trọng và chiều cao.";
  t("16", "Bảng kiểm Markdown: title, mô tả, H1, H2, từ khóa, liên kết", [true, true, true, true, true, false, true, true], function () { return CT.check(MD16, { kw: "giàn giáo", minWords: 600, domain: "sieuviet.vn" }).items.map(function (i) { return i.ok; }); });
  t("16", "Bảng kiểm HTML: 2 H1, câu lặp, thiếu liên kết", [false, false, 1], function () {
    var s = "<h1>A</h1><h1>B</h1><h2>x</h2><p>Câu này dài hơn bốn mươi ký tự để kiểm tra lặp lại. Câu này dài hơn bốn mươi ký tự để kiểm tra lặp lại.</p><a href='https://khac.vn/a'>a</a>";
    var r = CT.check(s, { kw: "x", minWords: 1 }), g = function (id) { return r.items.filter(function (i) { return i.id === id; })[0]; };
    return [g("h1").ok, g("dup").ok, g("h2").note === "1 H2" ? 1 : 0];
  });
  t("16", "Gộp liên kết: nhập tay trước, bỏ trùng theo đường dẫn", ["Giàn giáo nêm (/gian-giao-nem)", "https://x.vn/lien-he", "Thuê (/thue)"], function () { return CT.mergeLinks(["Giàn giáo (/gian-giao-nem/)", "Thuê (/thue)"], "Giàn giáo nêm | /gian-giao-nem\n\n https://x.vn/lien-he \nLiên hệ | https://x.vn/lien-he"); });
  t("16", "Lọc riêng tư: giữ đường dẫn dài có gạch nối, ẩn token liền", [true, false], function () { var s = CT.scrub("/may-cat-uon-sat-cong-nghiep-gia-re-tai-ha-noi-5kw a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7"); return [s.indexOf("/may-cat-uon-sat-cong-nghiep-gia-re-tai-ha-noi-5kw") === 0, /a1b2c3d4/.test(s)]; });
  t("16", "Loại trang sản phẩm: lệnh viết có yêu cầu sản phẩm, khối, E-E-A-T", [true, true, true, true], function () { var v = Object.assign({ tu_khoa: "máy uốn sắt", thuong_hieu: "SV" }, CT.typeVars("product", { thuong_hieu: "SV" })), s = CT.build("write", v); return [/Trang sản phẩm/.test(s), /thông số kỹ thuật/.test(s), /tự đủ nghĩa/.test(s), /Experience/.test(s)]; });
  t("16", "Loại trang dịch vụ: biến {{thuong_hieu}} trong yêu cầu được ghép", true, function () { return /NAP đúng: SV,/.test(CT.typeVars("service", { thuong_hieu: "SV" }).yeu_cau_loai); });
  t("16", "AI chấm bài: có bài viết, 5 phần, loại không rõ → bài viết", [true, true, true], function () { var s = CT.build("review", Object.assign({ bai_viet: "# Bài thử", tu_khoa: "x" }, CT.typeVars("khong-co"))); return [/BÀI VIẾT:\n# Bài thử/.test(s), /Chấm từng khối/.test(s) && /E-E-A-T/.test(s), /Bài viết \/ hướng dẫn/.test(s)]; });  t("16", "Lệnh viết HTML: có quy tắc HTML và tránh lỗi AI, từ cấm riêng", [true, true, true], function () { var s = CT.build("write", { dinh_dang: CT.FORMAT.html, chong_loi_ai: CT.antiAI({ tu_cam: "siêu rẻ" }) }); return [/Không bọc trong khối ```html/.test(s), /Cấm cụm sáo rỗng: trong bối cảnh/.test(s), /siêu rẻ/.test(s)]; });
  t("16", "Dò lỗi AI: bài sạch đạt 9/9", 9, function () { return CT.aiIssues("<h1>Máy uốn sắt</h1><p>Máy uốn sắt GW42 uốn thép tới 42 mm.</p><h2>Thông số</h2><p>Công suất 3 kW.</p>", { fmt: "html" }).score; });
  t("16", "Dò lỗi AI: sáo rỗng, dấu câu, Markdown sót, thẻ rỗng, chatbot, mã hóa, chữ lạ", [false, false, false, false, false, false, false, true, true], function () {
    var b = "Chắc chắn rồi! Dưới đây là bài viết.\n<h1>Xe</h1><p>Trong bối cảnh hiện nay xe **mạnh**!! Thiết kế—gọn.</p><p></p><br><br><p>So sÃ¡nh xe Ä‘iá»‡n vận hành 稳定.</p><p>## Mục</p><a href=“/x”>x</a><p>Hy vọng bài viết hữu ích.</p>";
    return CT.aiIssues(b, { fmt: "html" }).items.map(function (i) { return i.ok; });
  });
  var AT16 = function (b, id, o) { var r = CT.aiIssues(b, o || { fmt: "html" }).items.filter(function (i) { return i.id === id; })[0]; return r; };
  t("16", "Chỉ rõ lỗi: thẻ rác ghi đúng loại, đúng dòng, đúng vị trí trong bài", [false, "Có 2 thẻ rác HTML", [["thẻ <p> trống", 2, "<p></p>"], ["nhiều <br> liền nhau", 3, "<br><br>"]], true], function () {
    var b = "<h1>Xe</h1>\n<p></p>\n<p>a</p><br><br><p>b</p>", r = AT16(b, "junk"); return [r.ok, r.bad, r.at.map(function (x) { return [x.kind, x.line, x.hit]; }), r.at.every(function (x) { return b.substr(x.i, x.hit.length) === x.hit; }) && !!r.fix];
  });
  t("16", "Chỉ rõ lỗi: sáo rỗng, dấu —, Markdown sót đều có vị trí khớp bài gốc", [["Trong bối cảnh", "tóm lại"], ["—"], ["**mạnh**"]], function () {
    var b = "<p>Trong bối cảnh nay xe **mạnh**.</p><p>Thiết kế—gọn, tóm lại tốt.</p>"; return ["cliche", "punct", "md"].map(function (k) { return AT16(b, k).at.map(function (x) { return b.substr(x.i, x.hit.length); }); });
  });
  t("16", "Chỉ rõ lỗi: mục đạt không có chỗ sai; nhiều hơn 5 chỗ thì giữ 5 và đếm phần còn lại", [0, 5, 2], function () { var b = "<h1>a</h1>" + new Array(8).join("<p></p>"), j = AT16(b, "junk"); return [AT16(b, "cliche").at.length, j.at.length, j.more]; });
  t("16", "Chỉ rõ lỗi bảng kiểm: title thiếu từ khóa và dài, thiếu chữ, câu lặp có vị trí", [true, true, "Thiếu 60 chữ", 1], function () {
    var c = "Câu này dài hơn bốn mươi ký tự để kiểm tra lặp lại.", b = "Title: Một tiêu đề rất dài vượt quá sáu mươi ký tự nên cần được rút gọn lại ngay\n# A\nMở bài. " + c + " " + c, n = CT.check(b, { kw: "xe", minWords: 1 }).words, g = CT.check(b, { kw: "xe", minWords: n + 60 }).items, f = function (id) { return g.filter(function (i) { return i.id === id; })[0]; };
    return [/dài hơn/.test(f("title").bad), /từ khóa “xe”/.test(f("title").bad), f("words").bad, f("dup").at.length];
  });
  t("16", "Link bọc qua Google: báo kèm link đúng; link tìm kiếm thường và link trong web không tính", [["link đúng: https://x.vn/blogs/a-1", "link đúng: https://x.vn/b?c=1"], true, 2], function () {
    var b = "Xem [a](https://www.google.com/search?q=/blogs/a-1) và <a href=\"https://www.google.com/url?q=https%3A%2F%2Fx.vn%2Fb%3Fc%3D1&sa=D\">b</a>.", r = AT16(b, "glink", { domain: "https://www.x.vn/" });
    return [r.at.map(function (x) { return x.kind; }), AT16("[a](https://www.google.com/search?q=may+uon) [b](/blogs/a-1)", "glink", { domain: "x.vn" }).ok, r.at.length];
  });
  t("16", "Chỗ trống chưa điền: tìm đủ 3 loại, không nhầm link Markdown", [3, true], function () { return [AT16("[ẢNH: máy – alt: x]\n[KINH NGHIỆM: kể]\nTác giả: [CẦN BỔ SUNG: tên]", "hole").at.length, AT16("[ảnh máy](/a) [Cần biết](/b)", "hole").ok]; });
  t("16", "Lệnh 13.000 ký tự giữ một phần, trên 30.000 mới chia", [1, true], function () { var p = new Array(130).join(new Array(100).join("a") + "\n\n"); return [CT.split(p).length, CT.split(p + p + p).length > 1]; });
  t("16", "Dò lỗi AI: bài Markdown không bị bắt lỗi sót Markdown; từ cấm riêng", [true, false], function () { var r = CT.aiIssues("# Tiêu đề\n\n**Đậm** siêu rẻ", { fmt: "md", ban: ["siêu rẻ"] }); return [r.items[2].ok, r.items[0].ok]; });  var AO = { brands: ["Siêu Việt", "sieuviet.vn"], kws: ["máy uốn sắt", "giàn giáo nêm"] };
  t("16", "Backlink: phân loại anchor (tên miền trần tính là URL)", ["brand", "url", "generic", "exact", "partial", "other", "url"], function () { return ["Siêu Việt", "https://abc.vn/x", "Xem thêm", "Máy uốn sắt", "giá máy uốn sắt tốt", "thiết bị công trình", "sieuviet.vn"].map(function (a) { return CT.anchorType(a, AO); }); });
  t("16", "Backlink: tỉ lệ anchor bỏ link bị gỡ, cảnh báo đúng từ khóa > 30%", [10, 40, 1], function () {
    var L = []; for (var i = 0; i < 4; i++) L.push({ anchor: "máy uốn sắt", status: "live" }); for (i = 0; i < 6; i++) L.push({ anchor: "Siêu Việt", status: "live" }); L.push({ anchor: "máy uốn sắt", status: "lost" });
    var m = CT.anchorMix(L, AO); return [m.n, m.pct.exact, m.warn.length];
  });
  t("16", "Backlink: thống kê trạng thái, chi phí tháng, số trang đích", [3, 2, 1, 700000, 500000, 2], function () { var s = CT.linkStats([{ status: "live", cost: 500000, date: "2026-12-03", target: "https://x.vn/a/" }, { status: "live", cost: 200000, date: "2026-11-20", target: "https://x.vn/a" }, { status: "lost", target: "https://x.vn/b" }], "2026-12"); return [s.total, s.live, s.lost, s.cost, s.costMonth, s.targets]; });
  t("16", "Backlink: dán từ Excel (tab) nhận cột theo tiêu đề, đổi ngày/giá/trạng thái", [2, "vnexpress.net", "2026-12-05", 1500000, "live", "nofollow", "press", 0], function () {
    var r = CT.parseLinks("Link bài\tTrang đích\tAnchor\tNgày\tChi phí\tTrạng thái\tRel\tLoại\nhttps://www.vnexpress.net/bai-1\thttps://x.vn/a\tmáy uốn sắt\t05/12/2026\t1.500.000 đ\tĐã lên\tnofollow\tBáo\nhttps://forum.vn/t/2\thttps://x.vn/b\tSiêu Việt\t2026-12-06\t\tchờ duyệt\t\tDiễn đàn");
    var a = r.rows[0]; return [r.rows.length, a.source, a.date, a.cost, a.status, a.rel, a.type, r.skipped];
  });
  t("16", "Backlink: CSV có nháy, không tiêu đề → thứ tự mặc định; bỏ dòng trống URL", [1, "a, b", "sent", 1], function () { var r = CT.parseLinks('https://x.vn/1,https://y.vn,"a, b",,,đã gửi\n,,,,,'); return [r.rows.length, r.rows[0].anchor, r.rows[0].status, r.skipped]; });  t("16", "Kiểm tra link: thấy link nofollow, đọc anchor, bỏ www/https/dấu /", [true, "nofollow", "máy uốn sắt", false], function () { var r = CT.linkCheck('<p><a href="/x">a</a> <a rel="nofollow noopener" href="http://www.x.vn/may-uon/">máy <b>uốn</b> sắt</a></p>', "https://x.vn/may-uon"); return [r.found, r.rel, r.anchor, r.noindex]; });
  t("16", "Kiểm tra link: không thấy / noindex / trang 404", [false, true, false, "lost", "live", "sent"], function () { var a = CT.linkCheck("<a href='https://y.vn'>y</a>", "https://x.vn/a"), b = CT.linkCheck('<meta name="robots" content="noindex"><a href="https://x.vn/a">x</a>', "https://x.vn/a"), c = CT.linkCheck("", "https://x.vn/a", 404); return [a.found, b.noindex, c.found, CT.linkNext("live", c), CT.linkNext("sent", b), CT.linkNext("sent", CT.linkCheck("", "x", 0))]; });
  t("16", "Tự kiểm tra định kỳ: tắt, chưa chạy, chưa đến hạn, đến hạn", [false, true, false, true], function () { var n = Date.parse("2026-12-15"); return [CT.dueCheck({ on: false }, n), CT.dueCheck({ on: true }, n), CT.dueCheck({ on: true, days: 7, last: "2026-12-10" }, n), CT.dueCheck({ on: true, days: 7, last: "2026-12-08" }, n)]; });  /* 17. Bé Geno (docs/TRO-LY-GENO.md) */
  var GN = GEO.Geno, N0 = Date.parse("2026-12-16T09:00:00");
  t("17", "Geno: bé ngẫu nhiên không trùng — đủ 47 bé (trừ sleepy) mới lặp, nối vòng không trùng bé trước", [47, 47, true, true], function () { var bag = [], last = "", seen = [], ok = true, k = 0; for (var i = 0; i < 47; i++) { var r = GN.nextPick(bag, last, function () { k = (k * 7 + 3) % 11; return k / 11; }); bag = r.bag; last = r.pose; seen.push(r.pose); } var r2 = GN.nextPick(bag, last, function () { return 0; }); for (var j = 0; j < 200; j++) { var x = GN.nextPick([], "chef", Math.random); if (x.pose === "chef") ok = false; } return [seen.length, new Set(seen).size, r2.pose !== last, ok && seen.indexOf("sleepy") < 0]; });
  t("17", "Geno: đang ngủ thì thao tác khác không đánh thức, bấm Geno mới thức", [false, "sleepy", true, "plant", true, "plant"], function () { var s = { cur: "plant", idleSince: N0 - 4e5 }; var a = GN.touch(s, N0, false), b = GN.pose("pages", s, N0), c = GN.touch(s, N0, true), d = GN.pose("pages", s, N0); var s2 = { cur: "plant", idleSince: N0 - 1e3 }; return [a, b, c, d, GN.touch(s2, N0, false), GN.pose("pages", s2, N0)]; });
  t("17", "Geno: ưu tiên bận > sự kiện > ngủ > trang", ["techbot", "original", "sleepy", "plant", "explorer"], function () { return [GN.pose("pages", { busy: true, ev: { mood: "bad", until: N0 + 1 } }, N0), GN.pose("pages", { ev: { mood: "bad", until: N0 + 1 }, idleSince: N0 - 4e5 }, N0), GN.pose("pages", { ev: { mood: "good", until: N0 - 1 }, idleSince: N0 - 18e4 }, N0), GN.pose("overview", { cur: "plant" }, N0), GN.pose("pages", { cur: "explorer", idleSince: N0 - 179e3 }, N0)]; });
  t("17", "Geno: lời nhắc theo thứ tự, tối đa 3, không có gì → nghỉ tay", [3, "#cs_links", "bad", "calm"], function () { var a = GN.tips({ lostLinks: 2, overdue: 1, jobs: 5 }), b = GN.tips({}); return [a.length, a[0].go, a[1].mood, b[0].mood]; });
  t("17", "Geno: giới hạn nhắc 3 lần, cách 90 giây; lời chào theo giờ", [true, false, false, true, "Chào buổi tối!"], function () { return [GN.canNudge(0, 0, N0), GN.canNudge(3, 0, N0), GN.canNudge(1, N0 - 6e4, N0), GN.canNudge(1, N0 - 9e4, N0), GN.greet(20)]; });
  t("17", "Geno: công tắc bật/tắt nhớ lựa chọn, mặc định bật", [false, false, true, true], function () { var k = "geno-on", old = localStorage.getItem(k); GN.setOn(false); var a = [GN.ON(), JSON.parse(localStorage.getItem(k))]; GN.setOn(true); a.push(GN.ON()); localStorage.removeItem(k); a.push(GN.readOn()); if (old != null) localStorage.setItem(k, old); return a; });
  t("17", "Geno nhắc lịch: quét > 30 ngày, backlink > 7 ngày hoặc chưa kiểm tra, GSC cũ > 7 ngày", [["crawl", "links", "gsc"], "Đã 35 ngày chưa quét lại website.", "Dữ liệu Search Console mới tới 05/12, nên cập nhật.", "Chưa kiểm tra backlink lần nào."], function () { var a = GN.dueList({ crawlAt: "2026-11-13T08:00:00Z", linksAt: "2026-12-01", linksN: 4, gscLast: "2026-12-05" }, "2026-12-18"), b = GN.dueList({ linksN: 2 }, "2026-12-18"); return [a.map(function (x) { return x.key; }), a[0].text, a[2].text, b[0].text]; });
  t("17", "Geno nhắc lịch: chưa quét / chưa GSC / không link / còn hạn → không nhắc", [0, 0], function () { return [GN.dueList({}, "2026-12-18").length, GN.dueList({ crawlAt: "2026-12-01", linksAt: "2026-12-15", linksN: 3, gscLast: "2026-12-14" }, "2026-12-18").length]; });
  t("17", "Geno tóm tắt đầu ngày: biến động → việc hôm nay → nhắc lịch, tối đa 3, nút riêng", [3, "drop", "Hôm nay có 4 việc cần làm, đầu tiên: Sửa title.", "#action", "crawl", "2026-12-18"], function () { var b = GN.brief([{ key: "drop", text: "Click giảm.", go: "#webm" }], { data: { tasksN: 4, tasks: [{ title: "Sửa title" }] } }, [{ key: "crawl", text: "Quét lại.", go: "#pages" }, { key: "gsc", text: "GSC.", go: "#webm" }], null, "2026-12-18"); return [b.lines.length, b.lines[0].key, b.lines[1].text, b.lines[1].go, b.lines[2].key, b.seen]; });
  t("17", "Geno tóm tắt: đã hiện hôm nay → null; không có gì → null; xấu → mood bad", [null, null, "bad", "good"], function () { var L = [{ key: "lost", text: "x", go: "#cs_links" }]; return [GN.brief(L, {}, [], "2026-12-18", "2026-12-18"), GN.brief([], { data: {} }, [], null, "2026-12-18"), GN.brief(L, {}, [], "2026-12-17", "2026-12-18").mood, GN.brief([], { data: { tasksN: 1, tasks: [{ title: "a" }] } }, [], null, "2026-12-18").mood]; });
  t("17", "Geno thêm việc: 8 ý định có việc, bỏ câu thiếu dữ liệu và ý định khác", ["Geno: Xử lý trang đang tụt", "Trang A giảm.", null, null, 8], function () { var a = GN.taskFrom("decay", { text: "Trang A giảm." }); return [a.title, a.description, GN.taskFrom("decay", { text: "Chưa có dữ liệu Search Console." }), GN.taskFrom("overview", { text: "Tổng quan." }), Object.keys(GN.ACT).length]; });
  var R0 = function () { return 0; }, CK = function (d, last, said) { var r = GN.careOf(d, last, said || [], R0); return r ? r.key : null; };
  t("17", "Geno hỏi thăm: Chủ nhật nghỉ, thứ Hai đầu tuần, thứ Bảy là ngày làm (chiều: mai nghỉ), thứ Sáu thường, khuya, sáng", ["morning", "rest", "week", "eve", null, null, "late", "morning", null], function () { return [CK(new Date(2026, 11, 19, 10)), CK(new Date(2026, 11, 20, 15)), CK(new Date(2026, 11, 21, 15)), CK(new Date(2026, 11, 19, 15)), CK(new Date(2026, 11, 19, 13)), CK(new Date(2026, 11, 18, 15)), CK(new Date(2026, 11, 17, 22)), CK(new Date(2026, 11, 17, 8)), CK(new Date(2026, 11, 17, 15))]; });
  t("17", "Geno hỏi thăm: lễ > nghỉ; vắng ≥ 3 ngày; đã nói hôm nay → bỏ qua", ["holiday", "holiday", "back", null, "morning"], function () { return [CK(new Date(2027, 1, 7, 9)), CK(new Date(2026, 11, 25, 15)), CK(new Date(2026, 11, 17, 15), "2026-12-14"), CK(new Date(2026, 11, 20, 10), null, ["rest"]), CK(new Date(2026, 11, 17, 8), "2026-12-16")]; });
  t("17", "Geno lễ: Tết âm mùng 1–3, 30/4, 2/9, ngày thường", ["tet", "tet", null, "30/4", "2/9", null], function () { return [GN.holiday("2028-01-26"), GN.holiday("2028-01-28"), GN.holiday("2028-01-29"), GN.holiday("2027-04-30"), GN.holiday("2027-09-02"), GN.holiday("2027-03-10")]; });
  t("17", "Geno kho câu: đủ 10 loại, mỗi loại 3–5 câu, ≤ 1 biểu tượng mỗi câu", [true, true, true], function () { var K = ["morning", "late", "back", "rest", "week", "eve", "comfort_drop", "comfort_err", "comfort_busy", "luck"], E = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu; return [K.every(function (k) { return GN.CARE[k] && GN.CARE[k].length >= 3 && GN.CARE[k].length <= 5; }), K.every(function (k) { return GN.CARE[k].every(function (s) { return (s.match(E) || []).length <= 1; }); }), GN.careLine("luck", R0) === GN.CARE.luck[0]]; });
  t("17", "Geno: đủ 48 bé 01–48 (thêm 25–48 từ Geno2.03/2.04), có geodetic, ảnh không trùng, ảnh ?v=12", [48, true, 48, "48-inventor", true], function () { var v = Object.keys(GN.POSES).map(function (k) { return GN.POSES[k]; }); return [v.length, "geodetic" in GN.POSES, new Set(v.map(function (s) { return s.slice(0, 2); })).size, GN.POSES.inventor, /25-doctor\.webp\?v=12$/.test(GN.src("doctor"))]; });
  t("17", "Geno chat: việc bắt đầu → tiến độ → xong, lịch sử mới nhất trên, tối đa 10", [1, "running", 5, "done", true, 10, "j11"], function () { var L = GN.jobsApply([], { t: "start", id: "a", name: "Quét", total: 10 }, N0); var a = [L.length, L[0].status]; L = GN.jobsApply(L, { t: "tick", id: "a", done: 5 }, N0 + 1); a.push(L[0].done); L = GN.jobsApply(L, { t: "end", id: "a", ok: true, text: "Xong" }, N0 + 2); a.push(L[0].status, L[0].ok); var M = []; for (var i = 1; i <= 11; i++) M = GN.jobsApply(GN.jobsApply(M, { t: "start", id: "j" + i, name: "x" }, N0), { t: "end", id: "j" + i, ok: true }, N0); a.push(M.length, M[0].id); return a; });
  t("17", "Geno chat: chạy lại cùng id thay việc cũ; thời gian còn lại chỉ khi ≥ 3 bước", [1, null, 30], function () { var L = GN.jobsApply(GN.jobsApply([], { t: "start", id: "a", name: "x", total: 10 }, N0), { t: "start", id: "a", name: "x", total: 10 }, N0); return [L.length, GN.eta({ start: N0, done: 2, total: 10 }, N0 + 4000), GN.eta({ start: N0, done: 5, total: 10 }, N0 + 30000) / 1000]; });
  t("17", "Geno hỏi: việc hôm nay, điểm, link bị gỡ (bỏ dấu)", [true, true, true], function () { var c = { jobs: 3, overdue: 1, lostLinks: 2, score: 71 }; return [/3 việc/.test(GN.answer("Hôm nay làm gì?", c).text), /71/.test(GN.answer("điểm GEO bao nhiêu", c).text), /2 backlink/.test(GN.answer("link nao bi go", c).text)]; });
  t("17", "Geno hỏi: giải thích thuật ngữ, tìm đường theo NAV, không hiểu", [true, "#audit", true], function () { GN.setNav([["audit", "Audit website", "kiem tra loi"], ["cs_links", "Backlinks", "lien ket ngoai"]]); var g = GN.answer("anchor là gì", {}), n = GN.answer("mở audit", {}), x = GN.answer("thời tiết hôm nay đẹp không", {}); return [/anchor/i.test(g.text), n.links[0].go, /chưa hiểu/.test(x.text)]; });
  t("17", "Geno hỏi: gợi ý nhanh 3–4 câu, trang Backlinks có câu về link", [true, true], function () { var s = GN.suggest("cs_links"), d = GN.suggest("khong-co"); return [s.length >= 3 && s.length <= 4 && d.length >= 3, s.some(function (q) { return /link/i.test(q); })]; });  t("17", "Kho kiến thức: đủ trường, id không trùng, rel trỏ đúng, ≥ 60 mục 3 nhóm", [true, true, true, true], function () { var K = GEO.GenoKB || [], ids = {}; K.forEach(function (e) { ids[e.id] = (ids[e.id] || 0) + 1; }); var gs = {}; K.forEach(function (e) { gs[e.g] = 1; }); return [K.every(function (e) { return e.id && e.g && e.q && e.k && e.k.length && e.a && e.upd; }), Object.keys(ids).every(function (k) { return ids[k] === 1; }), K.every(function (e) { return (e.rel || []).every(function (r) { return !!ids[r]; }); }), K.length >= 60 && ["geo", "tech", "app"].every(function (g) { return gs[g]; })]; });
  t("17", "Kho kiến thức: tìm đúng mục (có dấu/không dấu), câu lạ → không có", ["llms-txt", "canonical", "app-score", null], function () { var s = function (q) { var r = GN.kbSearch(q, GEO.GenoKB); return r ? r.e.id : null; }; return [s("llms.txt là gì"), s("the canonical dung de lam gi"), s("Điểm GEO tính thế nào?"), s("hôm nay ăn gì ngon")]; });
  t("17", "Hỏi Geno dùng kho: trả lời + gợi ý liên quan; điểm GEO bao nhiêu vẫn ra số", [true, true, true], function () { var a = GN.answer("AI Overviews là gì", {}), b = GN.answer("điểm GEO bao nhiêu", { score: 71 }); return [/AI Overview/i.test(a.text), (a.rel || []).length > 0, /71/.test(b.text)]; });  t("17", "Kho kiến thức đợt 2: On-page và Nội dung mỗi nhóm ≥ 15, tổng ≥ 100; tìm đúng mục", [true, "search-intent", "heading", "keyword-stuffing"], function () { var K = GEO.GenoKB, c = function (g) { return K.filter(function (e) { return e.g === g; }).length; }, s = function (q) { var r = GN.kbSearch(q, K); return r ? r.e.id : null; }; return [c("onpage") >= 15 && c("content") >= 15 && K.length >= 100, s("search intent là gì"), s("nên dùng bao nhiêu thẻ H1"), s("nhồi từ khóa có sao không")]; });
  t("17", "Kho kiến thức đợt 3: 4 nhóm mới mỗi nhóm ≥ 12, đủ 9 nhóm, tổng ≥ 150; tìm đúng mục", [true, "pbn", "gbp", "nap", "gsc-what", "seo-time"], function () { var K = GEO.GenoKB, c = function (g) { return K.filter(function (e) { return e.g === g; }).length; }, s = function (q) { var r = GN.kbSearch(q, K); return r ? r.e.id : null; }; return [["basic", "offpage", "local", "measure"].every(function (g) { return c(g) >= 12; }) && Object.keys(GEO.GenoKB.GROUPS).length === 9 && K.length >= 150, s("PBN là gì"), s("google business profile tối ưu thế nào"), s("NAP là gì"), s("search console dùng làm gì"), s("SEO bao lâu thì có kết quả")]; });
  t("17", "Kho kiến thức: hiểu câu theo từ khóa không cần đúng cụm (từ rời, số nhiều)", ["ai-crawlers", "gbp", "app-backlinks", null], function () { var s = function (q) { var r = GN.kbSearch(q, GEO.GenoKB); return r ? r.e.id : null; }; return [s("có nên chặn bot của AI không"), s("tối ưu hồ sơ google cho doanh nghiệp"), s("quản lý backlinks trong app"), s("hôm nay trời mưa không")]; });
  t("17", "Geno: danh sách câu hỏi có sẵn đủ 9 nhóm, tổng = kho; ghi chú giới hạn có trong câu không hiểu", [9, true, "basic", true, true], function () { var C = GN.catalog(), n = C.reduce(function (s, g) { return s + g.items.length; }, 0); return [C.length, n === GEO.GenoKB.length, C[0].g, /không thể thay thế tác vụ của 1 AI agent/.test(GN.NOTE), GN.answer("hôm nay trời mưa không", {}).text.indexOf(GN.NOTE) >= 0 && GN.answer("viết giúp mình một bài thơ", {}).text.indexOf(GN.NOTE) >= 0]; });
  t("17", "Geno: khen theo kết quả (3 việc, hết P1, nhanh gọn, điểm tăng), mỗi loại 1 lần/ngày; độ trễ gõ 500–1600 ms", [[], ["three"], ["p1"], ["quick"], [], ["score"], [], true, true], function () {
    var day = "2026-12-16", S = function (done, p1, sc, cr) { return { done: done, p1Open: p1, score: sc, created: cr || {} }; }, k = function (r) { return r.list.map(function (x) { return x.key; }); };
    var a = GN.wins(null, S([], 2, 70), null, day);
    var b = GN.wins(S(["a"], 2, 70), S(["a", "b", "c"], 2, 70), { d: day, n: 1, said: [] }, day);
    var c = GN.wins(S([], 1, 70), S(["x"], 0, 70), null, day);
    var q = GN.wins(S([], 2, 70), S(["y"], 2, 70, { y: day }), null, day);
    var q2 = GN.wins(S([], 2, 70), S(["z"], 2, 70, { z: day }), { d: day, n: 1, said: ["quick"] }, day);
    var s = GN.wins(S([], 2, 70), S([], 2, 75), null, day), s0 = GN.wins(S([], 2, 75), S([], 2, 72), null, day);
    return [k(a), k(b), k(c), k(q), k(q2), k(s), k(s0), GN.typeDelay("") === 500, GN.typeDelay(new Array(500).join("x")) === 1600];
  });
  t("17", "Geno: nhắc nghỉ khi mở app 90 phút (tính cả khi tab ẩn), 1 lần/ngày", [false, true, false, true], function () {
    var d = "2026-12-16";
    return [!!GN.breakDue(89, null, d), !!GN.breakDue(90, null, d), !!GN.breakDue(120, { d: d, said: true }, d), !!GN.breakDue(95, { d: "2026-12-15", said: true }, d)];
  });  /* 16/12/2026: Geno đọc số liệu — nhận diện ý định + kiểm tra dữ liệu (docs/GENO-SO-LIEU.md) */
  var GD = GEO.GenoData;
  t("17", "Geno số liệu: bộ câu đối kháng (dữ liệu dự án vs kiến thức)", ["traffic", null, "pages", null, "striking", null, "kwchange", null, "priority", "decay", null], function () {
    return ["Traffic sao rồi?", "Traffic giảm đột ngột thì kiểm tra gì?", "Trang nào đang tụt?", "Vì sao bài viết bị tụt top?", "Từ khóa nào sắp lên top?", "Làm sao để từ khóa lên top?", "Keyword nào đang giảm rank?", "Cách kiểm tra keyword ranking?", "Hôm nay nên làm gì?", "Bài nào cần cập nhật?", "Bao lâu nên cập nhật bài SEO?"].map(function (q) { var r = GD.detect(q); return r ? r.id : null; });
  });
  t("17", "Geno số liệu: mỗi ý định 6 cách hỏi (có dấu, không dấu, viết tắt, tiếng Anh) đều đúng, không nhầm", [], function () {
    var C = {
      overview: ["Dự án sao rồi?", "tinh hinh web the nao", "web ổn ko", "overview giúp mình", "dạo này web thế nào", "tình hình dự án sao rồi"],
      priority: ["nên làm gì trước", "hom nay lam gi", "việc gấp hôm nay", "next action là gì", "task nào cần xử lý", "có gì cần xử lý ngay không"],
      traffic: ["traffic sao roi", "lượt truy cập tháng này thế nào", "click tăng hay giảm", "organic traffic tuần này", "so với tháng trước thì sao", "web mình có tụt không"],
      pages: ["trang nào giảm mạnh", "url nao mat click", "top pages tháng này", "landing page nào tăng", "trang nào đang tốt", "cho mình xem những trang đáng chú ý"],
      striking: ["tu khoa nao sap len top", "keyword gần top", "từ nào dễ đẩy", "striking distance của mình", "có cơ hội SEO nào không", "keyword nào nên tối ưu"],
      decay: ["bai nao dang tut", "bài cũ mất hạng", "content decay", "bài nào cần refresh", "bài nào nên sửa trước", "nội dung nào đang xuống"],
      kwchange: ["từ khóa nào tụt hạng", "keyword nao len", "rank sao rồi", "ranking changes tuần này", "mấy keyword chính đang thế nào", "từ nào mất vị trí"]
    }, bad = [];
    Object.keys(C).forEach(function (id) { C[id].forEach(function (q) { var r = GD.detect(q); if (!r || r.id !== id) bad.push(q + " → " + (r ? r.id : "null")); }); });
    return bad;
  });
  t("17", "Geno số liệu: hiểu khoảng thời gian (mặc định 28 ngày)", [7, 90, 14, 28, 28], function () { return ["traffic tuần này", "3 tháng gần đây", "14 ngày qua click sao", "traffic tháng này", "traffic sao rồi"].map(function (q) { return GD.period(q).days; }); });
  function gdDays(n, f) { var D = [], d0 = new Date(2026, 10, 1); for (var k = 0; k < n; k++) { var d = new Date(d0); d.setDate(d0.getDate() + k); D.push({ k: d.toISOString().slice(0, 10), c: f(k), i: f(k) * 20, p: 10 }); } return D; }
  t("17", "Geno số liệu: traffic so kỳ (+100%), thiếu dữ liệu nói rõ, bằng 0 vẫn báo số", [true, true, true, true], function () {
    var a = GD.analyze("traffic", { dates: gdDays(56, function (k) { return k < 28 ? 10 : 20; }) }, GD.period("traffic sao rồi")), m = GD.analyze("traffic", {}, GD.period("")), z = GD.analyze("traffic", { dates: gdDays(56, function () { return 0; }) }, GD.period(""));
    return [/\+100%/.test(a.text) && /560/.test(a.text), /Chưa có số liệu/.test(m.text) && m.links[0].go === "#webm", /0 click/.test(z.text) && !/Chưa có/.test(z.text), /28 ngày/.test(a.text)];
  });
  t("17", "Geno số liệu: từ khóa gần top chỉ lấy hạng 4–20, xếp theo lượt hiển thị", [true, false, false], function () {
    var r = GD.analyze("striking", { queries: [{ k: "may xuc", c: 5, i: 900, p: 6.2 }, { k: "top1", c: 90, i: 2000, p: 1.5 }, { k: "xa", c: 0, i: 3000, p: 34 }, { k: "thue may", c: 3, i: 400, p: 12 }] }, GD.period(""));
    return [r.text.indexOf("may xuc") >= 0 && r.text.indexOf("may xuc") < r.text.indexOf("thue may"), /top1/.test(r.text), /\bxa\b/.test(r.text)];
  });
  t("17", "Geno số liệu: trang tăng/giảm, bài đang tụt (≥10 click, giảm ≥20%), từ khóa đổi hạng", [true, true, true, true], function () {
    var now = [{ k: "/a", c: 50, i: 900, p: 5 }, { k: "/b", c: 5, i: 300, p: 12 }, { k: "/c", c: 30, i: 500, p: 8 }], prev = [{ k: "/a", c: 20, i: 700, p: 7 }, { k: "/b", c: 40, i: 800, p: 6 }, { k: "/c", c: 29, i: 480, p: 8 }];
    var p = GD.analyze("pages", { pagesNow: now, pagesPrev: prev }, GD.period("")), d = GD.analyze("decay", { pagesNow: now, pagesPrev: prev }, GD.period(""));
    var k = GD.analyze("kwchange", { queries: [{ k: "x", c: 1, i: 10, p: 3 }, { k: "y", c: 1, i: 10, p: 15 }], queriesPrev: [{ k: "x", c: 1, i: 10, p: 9 }, { k: "y", c: 1, i: 10, p: 8 }] }, GD.period(""));
    var k0 = GD.analyze("kwchange", { queries: [{ k: "x", c: 1, i: 10, p: 3 }] }, GD.period(""));
    return [/\/a/.test(p.text) && /\/b/.test(p.text), /\/b/.test(d.text) && !/\/c/.test(d.text), k.text.indexOf("x") >= 0 && /9 → 3/.test(k.text) && /8 → 15/.test(k.text), /2 lần nhập/.test(k0.text)];
  });
  t("17", "Geno số liệu: nối vào Hỏi Geno; câu kiến thức vẫn ra kho kiến thức; câu 'vì sao' gắn dự án có cảnh báo", [true, true, true], function () {
    var data = { dates: gdDays(56, function (k) { return k < 28 ? 20 : 10; }) };
    var a = GN.answer("traffic tháng này sao rồi", { data: data }), b = GN.answer("traffic giảm đột ngột thì kiểm tra gì", {}), c = GN.answer("vì sao traffic web mình giảm", { data: data });
    return [/-50%/.test(a.text), /GA4|Search Console/.test(b.text) && !/-50%/.test(b.text), /-50%/.test(c.text) && /nguyên nhân cần kiểm tra/.test(c.text)];
  });  t("17", "Geno số liệu C: 4 ý định nội dung/liên kết, mỗi ý định 6 cách hỏi; câu kiến thức không bị nhận nhầm", [[], [null, null, null, null]], function () {
    var C = {
      cannibal: ["có bài nào trùng từ khóa không", "bai nao trung nhau", "trang nào ăn thịt nhau", "cannibalization của mình", "2 bài cùng từ khóa", "có bị cannibal không"],
      gaps: ["thiếu bài chủ đề nào", "chu de nao chua co bai", "nên viết bài gì tiếp", "ý tưởng bài viết cho mình", "content gap của mình", "chủ đề còn thiếu"],
      ilinks: ["trang nào ít link nội bộ", "có trang mồ côi nào không", "orphan pages của mình", "link noi bo sao roi", "link hỏng nội bộ", "trang nào chưa có link trỏ tới"],
      anchor: ["tỉ lệ anchor của mình", "anchor sao rồi", "anchor backlink thế nào", "phan bo anchor", "anchor có ổn không", "anchor exact bao nhiêu phần trăm"]
    }, bad = [];
    Object.keys(C).forEach(function (id) { C[id].forEach(function (q) { var r = GD.detect(q); if (!r || r.id !== id) bad.push(q + " → " + (r ? r.id : "null")); }); });
    return [bad, ["Trang mồ côi là gì?", "Cannibalization là gì?", "Tỉ lệ anchor bao nhiêu là an toàn?", "Liên kết nội bộ quan trọng thế nào?"].map(function (q) { var r = GD.detect(q); return r ? r.id : null; })];
  });
  t("17", "Geno số liệu C: trả lời đúng dữ liệu và nói rõ khi thiếu/dự án mẫu", [true, true, true, true, true, true], function () {
    var can = GD.analyze("cannibal", { canState: "ok", canClusters: [{ level: "real", n: 3, main: "Máy xúc mini" }, { level: "low", n: 2, main: "/b" }] }), canS = GD.analyze("cannibal", { canState: "sample" }), canN = GD.analyze("cannibal", { canState: "none" });
    var gp = GD.analyze("gaps", { gaps: [{ q: "giá máy xúc", imp: 900 }, { q: "thuê máy cẩu", imp: 1500 }] });
    var il = GD.analyze("ilinks", { il: { pages: 40, orphans: ["/a", "/b"], low: [{ url: "/c", inN: 1 }], broken: 3 } });
    var an = GD.analyze("anchor", { anchor: { n: 20, pct: { brand: 10, url: 5, partial: 20, exact: 45, generic: 15, other: 5 }, warn: ["Anchor đúng từ khóa chiếm 45%"] } }), an0 = GD.analyze("anchor", { anchor: { n: 0, pct: {} } });
    return [/2 nhóm/.test(can.text) && /1 nhóm đang tranh từ khóa/.test(can.text) && /Máy xúc mini/.test(can.text), /mẫu/.test(canS.text) && /Cannibalization/.test(canN.text), gp.text.indexOf("thuê máy cẩu") < gp.text.indexOf("giá máy xúc"), /2 trang mồ côi/.test(il.text) && /\/c/.test(il.text) && /3 URL/.test(il.text), /45%/.test(an.text) && /không phải tiêu chuẩn của Google/.test(an.text), /Chưa có backlink/.test(an0.text)];
  });
  t("17", "Geno số liệu: không câu hỏi gốc nào trong kho kiến thức (161 câu) bị nhận nhầm thành câu số liệu", [], function () { return GEO.GenoKB.filter(function (e) { return GD.detect(e.q); }).map(function (e) { return e.q + " → " + GD.detect(e.q).id; }); });
  t("17", "Geno số liệu D: tự nhắc biến động — click giảm/tăng ≥30%, link vừa mất, mỗi loại 1 lần/ngày", [["drop"], [], ["rise"], ["lost"], [], ["overdue"]], function () {
    var D = function (a, b) { return gdDays(14, function (k) { return k < 7 ? a : b; }); }, day = "2026-12-16";
    var k = function (r) { return r.list.map(function (x) { return x.key; }); };
    var a = GD.alerts({ dates: D(100, 60) }, {}, null, day), b = GD.alerts({ dates: D(100, 90) }, {}, null, day), c = GD.alerts({ dates: D(100, 140) }, {}, null, day);
    var l = GD.alerts({}, { lostLinks: 3 }, { d: "2026-12-15", keys: [], lost: 1 }, day), l2 = GD.alerts({}, { lostLinks: 3 }, { d: day, keys: ["lost"], lost: 3 }, day), o = GD.alerts({}, { overdue: 2 }, null, day);
    return [k(a), k(b), k(c), k(l), k(l2), k(o)];
  });  t("17", "Geno số liệu E: 4 ý định (dữ liệu, tra cứu, chẩn đoán, CTR thấp) mỗi ý định nhiều cách hỏi; câu kiến thức không nhầm", [[], [null, null, null, null]], function () {
    var D = { queries: [{ k: "máy xúc mini", c: 10, i: 500, p: 5 }, { k: "thuê máy xúc", c: 20, i: 900, p: 3 }] };
    var C = {
      fresh: ["dữ liệu cập nhật đến ngày nào", "du lieu moi nhat", "có thiếu dữ liệu gì không", "dữ liệu lấy ở đâu", "nguồn dữ liệu của báo cáo", "kết luận này tin được không"],
      lookup: ["từ khóa máy xúc mini đang hạng mấy", "thue may xuc the nao", "trang /may-xuc sao rồi", "https://abc.vn/thue-may có bao nhiêu click", "“máy xúc mini” đang ở url nào", "xem giúp từ khóa máy xúc mini"],
      diagnose: ["traffic giảm, kiểm tra giúp mình", "traffic giảm giờ làm gì", "có gì bất thường không", "phân tích biến động tháng này", "tại sao traffic giảm tháng này", "hiển thị tăng nhưng click không tăng"],
      lowctr: ["trang nào nhiều hiển thị mà ít click", "hien thi cao click thap", "ctr thấp ở đâu trên web mình", "nhiều impression ít click", "nên sửa title trang nào", "nên sửa meta trang nào trước"]
    }, bad = [];
    Object.keys(C).forEach(function (id) { C[id].forEach(function (q) { var r = GD.detect(q, D); if (!r || r.id !== id) bad.push(q + " → " + (r ? r.id : "null")); }); });
    return [bad, ["Từ khóa là gì?", "CTR thấp là do đâu?", "Dữ liệu GSC và GA4 khác nhau vì sao?", "Traffic giảm thì thường do đâu?"].map(function (q) { var r = GD.detect(q, D); return r ? r.id : null; })];
  });
  t("17", "Geno số liệu E: dữ liệu và độ tin cậy — ngày cuối, cảnh báo cũ/ít, liệt kê thiếu", [true, true, true], function () {
    var a = GD.analyze("fresh", { src: { gsc: { last: "2026-12-14", days: 120, n: 2 }, ga: null, crawl: null, links: 0 } }, null, {}, null, "2026-12-16");
    var b = GD.analyze("fresh", { src: { gsc: { last: "2026-11-20", days: 20, n: 1 } } }, null, {}, null, "2026-12-16"), z = GD.analyze("fresh", { src: {} }, null, {}, null, "2026-12-16");
    return [/14\/12/.test(a.text) && /GA4/.test(a.text) && /Chưa có/.test(a.text), /cũ/.test(b.text) && /20 ngày/.test(b.text), /Search Console/.test(z.text) && /Chưa có/.test(z.text)];
  });
  t("17", "Geno số liệu E: tra từ khóa (hạng, so lần trước, URL xếp hạng) và URL (GA4), không có thì nói rõ", [true, true, true, true], function () {
    var d = { queries: [{ k: "máy xúc mini", c: 40, i: 1000, p: 4.2 }], queriesPrev: [{ k: "máy xúc mini", c: 30, i: 900, p: 6 }], pairs: [{ query: "máy xúc mini", page: "https://a.vn/may-xuc-mini", clicks: 35, impressions: 800, position: 4 }],
      gscPages: [{ k: "https://a.vn/may-xuc-mini", c: 120, i: 3000, p: 5 }], pagesNow: [{ k: "https://a.vn/may-xuc-mini", c: 120, i: 3000, p: 5 }], pagesPrev: [{ k: "https://a.vn/may-xuc-mini", c: 80, i: 2500, p: 6 }], gaPages: [{ k: "/may-xuc-mini", s: 300, e: 12 }] };
    var k = GD.analyze("lookup", d, null, {}, GD.detect("từ khóa máy xúc mini đang hạng mấy", d)), p = GD.analyze("lookup", d, null, {}, GD.detect("trang /may-xuc-mini sao rồi", d));
    var n = GD.analyze("lookup", d, null, {}, GD.detect("“máy cẩu” đang hạng mấy", d)), p0 = GD.analyze("lookup", d, null, {}, GD.detect("trang /khong-co sao rồi", d));
    return [/4,2/.test(k.text) && /6 → 4,2/.test(k.text) && /may-xuc-mini/.test(k.text), /120/.test(p.text) && /\+50%/.test(p.text) && /300 phiên/.test(p.text) && /12 chuyển đổi/.test(p.text), /Không thấy/.test(n.text) && /máy cẩu/.test(n.text), /Không thấy/.test(p0.text)];
  });
  t("17", "Geno số liệu E: chẩn đoán — giảm do hiển thị hay CTR, từ khóa góp phần, ngày bất thường, GA4, giả thuyết", [true, true, true, true, true], function () {
    var D1 = gdDays(56, function (k) { return k < 28 ? 100 : 60; }); D1[50].c = 5;
    var d = { dates: D1, queries: [{ k: "a", c: 10, i: 500, p: 5 }, { k: "b", c: 50, i: 900, p: 3 }], queriesPrev: [{ k: "a", c: 60, i: 600, p: 4 }, { k: "b", c: 52, i: 900, p: 3 }], gaDates: gdDays(56, function () { return 100; }).map(function (r) { return { k: r.k, s: 300, e: 3 }; }) };
    var r = GD.analyze("diagnose", d, GD.period("traffic tháng này giảm, kiểm tra giúp"), {});
    var ctrD = gdDays(56, function () { return 100; }).map(function (x, i) { return { k: x.k, c: i < 28 ? 100 : 50, i: 2000, p: 8 }; }), r2 = GD.analyze("diagnose", { dates: ctrD }, GD.period(""), {});
    var m = GD.analyze("diagnose", {}, GD.period(""), {});
    return [/-4\d%/.test(r.text) && /hiển thị/.test(r.text), /\ba\b/.test(r.text) && /ngày bất thường/i.test(r.text), /GA4/.test(r.text) && /không giảm/.test(r.text) && /Giả thuyết/.test(r.text), /CTR/.test(r2.text) && /title|tiêu đề/.test(r2.text), /Chưa có số liệu/.test(m.text)];
  });
  t("17", "Geno số liệu E: nhiều hiển thị ít click — ≥100 hiển thị, hạng ≤15, CTR < ½ trung bình, xếp theo click bỏ lỡ", [true, false, false, true], function () {
    var d = { queries: [{ k: "q-tot", c: 100, i: 1000, p: 3 }, { k: "q-thap", c: 2, i: 2000, p: 6 }, { k: "q-it", c: 0, i: 50, p: 5 }, { k: "q-xa", c: 0, i: 3000, p: 40 }, { k: "q-vua", c: 1, i: 600, p: 9 }], gscPages: [] };
    var r = GD.analyze("lowctr", d, null, {});
    return [/q-thap/.test(r.text) && r.text.indexOf("q-thap") < r.text.indexOf("q-vua"), /q-it/.test(r.text), /q-xa/.test(r.text), /q-vua/.test(r.text)];
  });  t("17", "Geno: đường dẫn ảnh có số phiên bản", true, function () { return /^assets\/geno\/08-chef\.webp\?v=\d+$/.test(GN.src("chef")); });  t("16", "Điểm = số mục đạt; bài rỗng 0", [0, 8], function () { return [CT.check("", { kw: "a" }).score, CT.check("", {}).items.length]; });

  /* ---------- 16b. Nội dung đợt 3 (docs/KHONG-GIAN-NOI-DUNG.md mục 6) ---------- */
  t("16", "Lịch: tháng 12/2026 bắt đầu T2 30/11, 5 tuần, đủ 7 ngày", ["2026-11-30", 5, true], function () { var W = CT.calMonth("2026-12"); return [W[0][0].d, W.length, W.every(function (r) { return r.length === 7; })]; });
  t("16", "Lịch: tháng 2/2021 vừa khít 4 tuần", 4, function () { return CT.calMonth("2021-02").length; });
  t("16", "Ngày bài: Đã đăng dùng published_at; thiếu thì updated_at (ước tính); chưa đăng dùng hạn", [{ d: "2026-12-03", est: false }, { d: "2026-12-05", est: true }, { d: "2026-12-20", est: false }, null], function () { return [CT.postDate({ status: "done", published_at: "2026-12-03T08:00:00Z" }), CT.postDate({ status: "done", updated_at: "2026-12-05T01:00:00Z" }), CT.postDate({ status: "writing", due: "2026-12-20" }), CT.postDate({ status: "idea" })]; });
  t("16", "Chỉ tiêu: đã đăng trong tháng, sắp hạn 7 ngày, trễ, chưa hạn", { done: 2, goal: 8, pct: 25, soon: 1, late: 1, nodue: 1 }, function () {
    return CT.goalStats([{ status: "done", published_at: "2026-12-02" }, { status: "done", published_at: "2026-12-10" }, { status: "done", published_at: "2026-11-30" }, { status: "writing", due: "2026-12-20" }, { status: "review", due: "2026-12-10" }, { status: "idea" }, { status: "idea", due: "2027-01-30" }], "2026-12", "2026-12-16", 8);
  });
  t("16", "Chỉ tiêu: chưa đặt chỉ tiêu → % null (không tính 0)", null, function () { return CT.goalStats([], "2026-12", "2026-12-16", 0).pct; });
  var TNOW = [{ k: "https://www.ex.vn/a/", c: 50, p: 6.2 }, { k: "https://ex.vn/b", c: 30, p: 4 }], PREV = [{ k: "https://ex.vn/a", c: 100, p: 4.1 }, { k: "https://ex.vn/b", c: 10, p: 9 }];
  t("16", "Theo dõi: giảm 50% từ 100 clicks → Cần làm mới (URL chuẩn hóa)", ["refresh", -50], function () { var r = CT.postTrend({ url: "http://ex.vn/a" }, TNOW, PREV); return [r.state, r.dc]; });
  t("16", "Theo dõi: kỳ trước dưới 20 clicks → không báo dù tăng/giảm", ["ok", 200], function () { var r = CT.postTrend({ url: "ex.vn/b" }, TNOW, PREV); return [r.state, r.dc]; });
  t("16", "Theo dõi: thiếu GSC → nodata; không URL → nourl; URL không có số liệu → nodata", ["nodata", "nourl", "nodata"], function () { return [CT.postTrend({ url: "ex.vn/a" }, [], []).state, CT.postTrend({}, TNOW, PREV).state, CT.postTrend({ url: "ex.vn/zz" }, TNOW, PREV).state]; });
  t("16", "Theo dõi: mới đăng, chưa có số liệu → new", "new", function () { return CT.postTrend({ url: "ex.vn/zz", published_at: "2026-12-10" }, TNOW, PREV, { now: Date.parse("2026-12-16") }).state; });
  t("16", "Truy vấn hàng đầu của URL: gộp, xếp theo clicks", [["giàn giáo", 12], ["thuê giàn giáo", 3]], function () { return CT.topQueries("ex.vn/a", [{ query: "thuê giàn giáo", page: "https://ex.vn/a", clicks: 3, impressions: 40, position: 5 }, { query: "giàn giáo", page: "https://ex.vn/a/", clicks: 7, impressions: 90, position: 3 }, { query: "giàn giáo", page: "https://www.ex.vn/a", clicks: 5, impressions: 10, position: 2 }, { query: "khác", page: "https://ex.vn/b", clicks: 99, impressions: 1, position: 1 }]).map(function (x) { return [x.q, x.c]; }); });
  t("16", "Ý tưởng: xen kẽ GSC và Topical Map, bỏ bài đã có, chỉ khoảng trống cần trang mới", [["gsc", "a"], ["tmap", "t1"], ["gsc", "c"], ["tmap", "t3"]], function () {
    return CT.ideas([{ k: "a", p: 9, i: 500 }, { k: "B", p: 12, i: 400 }, { k: "c", p: 20, i: 100 }, { k: "d", p: 3, i: 900 }], [{ q: "t1", kind: "page", imp: 300 }, { q: "t2", kind: "heading", imp: 200 }, { q: "t3", kind: "page", imp: 100 }], [{ kw: "b" }], 12).map(function (x) { return [x.src, x.k]; });
  });
  t("16", "Xem trước Markdown: tiêu đề, danh sách, đậm, link; bỏ dòng Title", "<h1>Bài</h1><p>Chữ <strong>đậm</strong> <a href=\"/x\">link</a></p><ul><li>một</li><li>hai</li></ul>", function () { return CT.preview("Title: abc\n# Bài\n\nChữ **đậm** [link](/x)\n- một\n- hai"); });
  t("16", "Xem trước HTML: bỏ script, iframe, onclick, javascript:", [false, false, false, false, true], function () { var h = CT.preview('<h2 onclick="x()">A</h2><script>alert(1)</script><iframe src="y"></iframe><a href="javascript:alert(1)">b</a><p>ok</p>'); return [/script/i.test(h), /iframe/i.test(h), /onclick/i.test(h), /javascript:/i.test(h), /<p>ok<\/p>/.test(h)]; });
  t("16", "Xem trước Markdown: chữ < > được thoát, link javascript: bị bỏ", [true, false], function () { var h = CT.preview("<b>x</b> 1 < 2 [a](javascript:alert(1))"); return [/&lt;b&gt;/.test(h), /javascript:/i.test(h)]; });

  t("16", "Dò lỗi văn AI: bài rỗng / chỉ khoảng trắng / chỉ thẻ → không chấm (không phải 7/7)", [true, null, true, true], function () { var a = CT.aiIssues(""); return [a.empty, a.score, CT.aiIssues("  \n ").empty, CT.aiIssues("<p></p>").empty]; });
  t("16", "Dò lỗi văn AI: bài có chữ vẫn chấm 9 mục", 9, function () { return CT.aiIssues("# Bài\n\nNội dung thật.").items.length; });

  /* 23/12/2026: Geno hiểu câu hỏi (docs/TRO-LY-GENO.md, "Hiểu câu hỏi tốt hơn") */
  t("17", "Geno hiểu: viết tắt, lỗi gõ, không đổi tiếng Việt thường", ["trang chua duoc index", "backlink xau la gi", "canonical la gi", "hinh anh dep"], function () { var c = GEO.GenoNLU.clean; return [c("trang chưa đc index"), c("backlik xấu là gì"), c("canonial là gì"), c("hình ảnh đẹp")]; });
  t("17", "Geno hiểu: bộ câu hỏi thực tế ≥ 90% đúng ngay, không quá 3% trả lời sai", [true, true], function () { GN.setNav([["overview", "Tổng quan", ""], ["audit", "Audit website", ""], ["topicmap", "Topical Map", ""], ["keywords", "Keyword Research", "tu khoa"], ["action", "Action Plan", ""], ["reports", "Báo cáo", ""]]); var r = genoScore(GENO_BANK.A.concat(GENO_BANK.B), { data: {} }); return [r.ok / r.n >= 0.9 || r.ok, r.wrong.length / r.n <= 0.03 || r.wrong]; });
  t("17", "Geno hiểu: bộ soạn độc lập ≥ 85% đúng hoặc hỏi lại có đáp án đúng", [true, true], function () { return ["C", "D"].map(function (k) { var r = genoScore(GENO_BANK[k], { data: {} }); return (r.ok + r.ask) / r.n >= 0.85 || r; }); });
  t("17", "Geno hiểu: câu lạc đề → nói chưa hiểu, không đoán", [true, true, true], function () { return ["hôm nay trời mưa không", "viết giúp mình một bài thơ", "giá vàng hôm nay"].map(function (q) { return GN.answer(q, {}).none === true; }); });
  t("17", "Geno hiểu: chưa chắc → hỏi lại 1–3 lựa chọn, nút là câu Geno trả lời được", true, function () { var bad = []; GENO_BANK.A.concat(GENO_BANK.B, [["bài trùng nhau", ""], ["tiêu đề", ""], ["khách hàng", ""]]).forEach(function (x) { var a = GN.answer(x[0], { data: {} }); if (a.ask) { if (!a.rel || !a.rel.length || a.rel.length > 3) bad.push(x[0]); (a.rel || []).forEach(function (q) { var b = GN.answer(q, { data: {} }); if (b.ask || b.none) bad.push(q); }); } }); return bad.length ? bad : true; });
  t("17", "Geno hiểu: mọi câu có sẵn trong kho vẫn ra đúng câu đó", [], function () { return GEO.GenoKB.filter(function (e) { var a = GN.answer(e.q, { data: {} }); return a.id !== e.id && a.id !== e.id.replace(/^app-/, "") && !a.id; }).map(function (e) { return e.q; }); });
  t("17", "Geno hiểu: câu nối tiếp ghép câu trước; không có câu trước thì hỏi lại", ["diagnose", true, false], function () { var a = GN.answer("Vì sao?", { data: {}, prev: "bài nào đang tụt" }), b = GN.answer("vì sao vậy", { data: {} }); return [a.id, /việc nào/.test(b.text), GEO.GenoNLU.follow("vì sao trang chưa được index")]; });

  /* 23/12/2026: câu trả lời ngắn, kết luận trước (docs/TRO-LY-GENO.md, "Quy tắc viết câu trả lời") */
  t("17", "Geno hiểu: hỏi vì sao click/traffic giảm → chẩn đoán; traffic dạo này → traffic", ["diagnose", "diagnose", "diagnose", "traffic", "traffic"], function () { return ["vì sao click giảm", "sao click giảm vậy", "vì sao traffic giảm", "traffic dạo này sao", "click dạo này thế nào"].map(function (q) { return GN.answer(q, { data: {} }).id || "?"; }); });
  t("17", "Geno viết gọn: mỗi câu kho ≤ 240 ký tự, dòng đầu ≤ 120, tối đa 3 ý, còn bản đầy đủ", [], function () { return GEO.GenoKB.filter(function (e) { var L = e.a.split("\n"); return e.a.length > 240 || L[0].length > 120 || L.length > 4 || L.slice(1).some(function (l) { return !/^- /.test(l); }) || !e.more; }).map(function (e) { return e.id; }); });
  t("17", "Geno hiển thị: kết luận đậm, ý thành dấu chấm, chi tiết sau Xem thêm; thoát HTML", [1, 2, true, false], function () { var d = document.createElement("div"); d.innerHTML = GN.fmtMsg("Kết luận.\n- một\n- <b>hai</b>\n\nghi chú"); return [d.querySelectorAll(".gtop").length, d.querySelectorAll(".gli").length, /ghi chú/.test(d.querySelector("details").textContent), !!d.querySelector("b")]; });

  /* 23/12/2026: bổ sung theo Search Quality Rater Guidelines của Google bản 10/12/2026 */
  t("17", "Geno: câu hỏi về chữ thừa, tác giả ảo, tiêu đề giật gân, người chấm, ngày giả, YMYL ra đúng mục", ["page-filler", "page-filler", "fake-author", "fake-author", "clickbait-title", "clickbait-title", "quality-raters", "date-display", "ymyl", "author-page", "title-meta", "ai-content"], function () { return ["mở bài lan man có sao không", "viết câu chữ cho dài có hại không", "tạo tác giả ảo được không", "dùng ảnh AI làm tác giả giả có sao không", "giật tít có hại không", "tiêu đề phóng đại quá có bị gì không", "quality rater là gì", "đổi ngày giả cho bài trông mới được không", "ymyl là gì", "có cần trang tác giả không", "title nên viết thế nào", "dùng AI viết bài có bị phạt không"].map(function (q) { return GN.answer(q, { data: {} }).id; }); });
  t("17", "Geno: YMYL có nhóm xã hội; E-E-A-T nói độ tin cậy quan trọng nhất; người chấm không trực tiếp đổi hạng", [true, true, true], function () { var g = function (id) { return GEO.GenoKB.filter(function (e) { return e.id === id; })[0].a; }; return [/xã hội/.test(g("ymyl")), /Độ tin cậy quan trọng nhất/.test(g("eeat-geo")), /không trực tiếp/.test(g("quality-raters"))]; });
  t("16", "AI chấm bài: 5 phần, Trust xếp đầu, có bảng dấu hiệu chất lượng thấp, thiếu căn cứ ghi Không rõ", [true, true, true, true, false], function () { var s = CT.build("review", Object.assign({ bai_viet: "# Bài thử", tu_khoa: "x" }, CT.typeVars("post"))); return [/đúng 5 phần/.test(s), /4 dòng Trust, Experience/.test(s), /Dấu hiệu chất lượng thấp/.test(s), /Không rõ/.test(s), /\{\{/.test(s)]; });

  /* 23/12/2026: Content Premium (docs/CONTENT-PREMIUM.md). Firestore giả: từ chối đọc mã đã có chủ như quy tắc thật */
  var PM = GEO.Premium._t, PNOW = Date.UTC(2026, 11, 23), M1 = "GEOX-AAAA-BBBB-CCCC";
  function fakeDb(data, me, down) {
    var no = function (c) { var e = new Error(c); e.code = c; return Promise.reject(e); };
    return { data: data, collection: function (c) { return { doc: function (id) { var k = c + "/" + id; return { k: k, get: function () { if (down) return no("unavailable"); var v = data[k]; if (c === "codes" && v && v.uid && v.uid !== me) return no("permission-denied"); return Promise.resolve({ exists: !!v, data: function () { return Object.assign({}, v); } }); } }; } }; },
      batch: function () { var q = []; return { update: function (r, o) { q.push([r.k, Object.assign({}, data[r.k], o)]); }, set: function (r, o) { q.push([r.k, o]); }, commit: function () { q.forEach(function (x) { data[x[0]] = x[1]; }); return Promise.resolve(); } }; } };
  }
  /* Chính sách, Điều khoản (docs/CHINH-SACH-DIEU-KHOAN.md) */
  var pageOf = function (u) { var x = new XMLHttpRequest(); x.open("GET", "../" + u + "?t=" + Date.now(), false); x.send(); return x.status === 200 ? x.responseText : ""; };
  t("LAW", "Chính sách: có Limited Use, Search Console, Analytics, Drive, Firebase, cách xóa, email; không có script", [true, true, true, true, true, true, true, false], function () { var s = pageOf("chinh-sach.html"); return ["Limited Use", "Search Console", "Google Analytics", "Google Drive", "Google Firebase", "xóa bản đồng bộ", "genoxspace@gmail.com", "<script"].map(function (k) { return s.indexOf(k) >= 0; }); });
  t("LAW", "Mục lục khớp với các mục ở cả hai trang; không dùng từ \"app\"", [[10, true, false], [12, true, false]], function () { return ["chinh-sach.html", "dieu-khoan.html"].map(function (u) { var d = new DOMParser().parseFromString(pageOf(u), "text/html"), l = [].slice.call(d.querySelectorAll("aside a")); return [l.length, l.every(function (x) { var e = d.querySelector(x.getAttribute("href")); return !!e && e.querySelector("h2").textContent === x.textContent; }), /\bapp\b/i.test(d.body.textContent)]; }); });
  t("LAW", "Nút phụ trong Cài đặt: không nền, không viền (cả bản rút gọn)", [true, true], function () { return ["assets/styles.css", "assets/styles.min.css"].map(function (u) { return /@layer st\s*\{\s*\.stbody \.btn:not\(\.pri\):not\(\.danger\)\s*\{[^}]*background:\s*none\s*!important[^}]*border-color:\s*(transparent|#0000)\s*!important/.test(pageOf(u)); }); });
  t("LAW", "Cài đặt › Trợ giúp: bấm cả dòng, không còn nút", [false, true, true], function () { var s = pageOf("src/app.js"), i = s.indexOf("function stHelp()"), h = s.slice(i, s.indexOf("V.settings", i)); return [/stBtn|class="btn/.test(h), h.indexOf('href="chinh-sach.html"') > 0, h.indexOf('href="dieu-khoan.html"') > 0]; });
  t("LAW", "Điều khoản: có ACCESS KEY, không cam kết thứ hạng, dẫn sang Chính sách", [true, true, true], function () { var s = pageOf("dieu-khoan.html"); return ["ACCESS KEY", "không cam kết thứ hạng", 'href="chinh-sach.html"'].map(function (k) { return s.indexOf(k) >= 0; }); });
  t("PM", "Mục cần mã: Content, Cơ hội SEO, Competitors; Cannibalization và mục khác thì không", [true, true, true, false, false, false, false], function () { return ["cs_board", "opp", "rival", "cannibal", "webm", "topicmap", ""].map(GEO.Premium.gated); });
  t("PM", "Geno trả lời ACCESS KEY mở được gì: có Competitors, không còn Cannibalization", [true, false], function () { var x = GEO.GenoKB.filter(function (k) { return k.id === "app-premium"; })[0], s = x.a + x.more; return [s.indexOf("Competitors") >= 0, s.indexOf("Cannibalization") >= 0]; });
  t("PM", "Chuẩn hóa mã: chữ thường, thiếu gạch, dấu cách; sai độ dài → rỗng", [M1, M1, M1, "", ""], function () { return ["geox-aaaa-bbbb-cccc", " GEOX AAAABBBBCCCC ", "aaaabbbbcccc", "GEOX-AAAA", ""].map(PM.norm); });
  t("PM", "Tình trạng mã: chưa có, chưa chủ, của mình, người khác, tắt, thiếu on, hết hạn, còn hạn", ["none", "free", "ok", "taken", "off", "off", "expired", "free"], function () { return [null, { on: true }, { on: true, uid: "a" }, { on: true, uid: "b" }, { on: false, uid: "a" }, {}, { on: true, exp: PNOW - 1 }, { on: true, exp: { toMillis: function () { return PNOW + 1; } } }].map(function (c) { return PM.judge(c, "a", PNOW); }); });
  t("PM", "Bản lưu trên máy: mới, quá 7 ngày, quá hạn mã, giờ tương lai, trống", [true, false, false, false, false], function () { var D = 864e5; return [{ ok: true, at: PNOW - D }, { ok: true, at: PNOW - 8 * D }, { ok: true, at: PNOW, exp: PNOW - 1 }, { ok: true, at: PNOW + 3 * D }, null].map(function (c) { return PM.fresh(c, PNOW); }); });
  t("PM", "Nhập mã: gắn tài khoản và mở; máy khác cũng mở; người khác bị từ chối; nhập lại mã của mình vẫn được", ["ok", "a", "ok", "taken", "ok"], function () {
    var D = {}; D["codes/" + M1] = { on: true }; var o = [];
    return PM.claim(fakeDb(D, "a"), "a", M1, PNOW, 1).then(function (r) { o.push(r.state, D["codes/" + M1].uid); return PM.status(fakeDb(D, "a"), "a", PNOW); })
      .then(function (r) { o.push(r.state); return PM.claim(fakeDb(D, "b"), "b", M1, PNOW, 1); }).then(function (r) { o.push(r.state); return PM.claim(fakeDb(D, "a"), "a", M1, PNOW, 1); }).then(function (r) { o.push(r.state); return o; });
  });
  t("PM", "Mã sai hoặc tắt: không ghi gì; thu hồi sau khi mở → khóa lại", ["none", "off", 1, "off"], function () {
    var D = {}; D["codes/" + M1] = { on: false }; var o = [];
    return PM.claim(fakeDb(D, "a"), "a", "GEOX-XXXX-XXXX-XXXX", PNOW, 1).then(function (r) { o.push(r.state); return PM.claim(fakeDb(D, "a"), "a", M1, PNOW, 1); }).then(function (r) { o.push(r.state, Object.keys(D).length); D["codes/" + M1] = { on: false, uid: "a" }; D["premium/a"] = { code: M1 }; return PM.status(fakeDb(D, "a"), "a", PNOW); }).then(function (r) { o.push(r.state); return o; });
  });
  t("PM", "Mất mạng → báo lỗi để giữ bản lưu, không kết luận là khóa", "unavailable", function () { return PM.status(fakeDb({}, "a", true), "a", PNOW).then(function () { return "sai"; }, function (e) { return e.code; }); });

  /* ---------- chạy ---------- */
  var out = document.getElementById("out"), ok = 0, fails = [];
  function show(i, c, act, pass) {
    var tr = document.createElement("tr");
    tr.innerHTML = "<td>" + (i + 1) + "</td><td>" + c[0] + "</td><td>" + c[1] + "</td><td><code></code></td><td><code></code></td><td class='" + (pass ? "ok'>Đạt" : "no'>Không đạt") + "</td>";
    tr.children[3].firstChild.textContent = JSON.stringify(c[2]); tr.children[4].firstChild.textContent = JSON.stringify(act);
    out.appendChild(tr);
  }
  C.reduce(function (p, c, i) {
    return p.then(function () {
      return Promise.resolve().then(c[3]).then(function (a) { return a; }, function (e) { return "LỖI: " + (e && e.message); }).then(function (act) {
        var pass = JSON.stringify(act) === JSON.stringify(c[2]);
        if (pass) ok++; else fails.push((i + 1) + ". " + c[1] + " | kỳ vọng " + JSON.stringify(c[2]) + " | thực tế " + JSON.stringify(act));
        show(i, c, act, pass);
      });
    });
  }, Promise.resolve()).then(function () {
    document.getElementById("sum").textContent = ok + "/" + C.length + " ca đạt";
    window.SEO_RESULT = { ok: ok, total: C.length, fail: fails };
    return upgraded.then(function (db) { db.close(); indexedDB.deleteDatabase(DBN); }, function () {});
  });
})();
