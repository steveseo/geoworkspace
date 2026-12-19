/* 02/12/2026: tính nặng (Crawled Pages, Liên kết nội bộ, Cannibalization, Topical Map) chạy ở luồng nền để giao diện không bị đơ.
   app.js tự quay về tính ở luồng chính nếu trình duyệt không cho tạo worker (mở bằng file://, bản một file). */
self.window = self;
/* 08/12/2026: mang theo ?v= của worker để không dùng bản algo.js cũ trong bộ nhớ đệm */
var V_ = self.location.search || "";
importScripts("platform.js" + V_, "algo.js" + V_, "explorer.js" + V_, "rival.js" + V_);
function run(t, a) {
  if (t === "rv") return GEO.Rival.compare(a[0], a[1], a[2]);
  if (t === "tm") return GEO.Algo.topicMap(a[0], a[1]);
  if (t === "can") return GEO.Algo.cannibalization(a[0], a[1], a[2]);
  /* 10/12/2026: Cơ hội SEO (ưu tiên sửa trang, Striking distance, Bài đang tụt) — trước đây tính ở luồng chính, gây đơ khi mở màn */
  if (t === "opp") { var o = a[1]; return { pp: a[0].length ? GEO.Algo.pagePriority(o.hasPQ ? o.rows : [], a[0]) : null, sd: o.hasPQ ? GEO.Algo.strikingDistance(o.rows, a[0], { brandWords: o.brand, posMin: o.range && o.range[0], posMax: o.range && o.range[1] }) : null, dc: o.dNow ? GEO.Algo.contentDecay(o.dNow, o.dPrev, a[0], { cannibal: o.canSet }) : null }; }
  if (t === "ex") {
    var l = a[0];
    return { iss: l.map(GEO.Explorer.pageIssues), platform: GEO.Platform ? GEO.Platform.ofSite(l.map(function (r) { return r.result; }), a[1]) : null, graph: GEO.Explorer.linkGraph(l, a[1]) };
  }
  throw new Error("Không rõ việc: " + t);
}
self.onmessage = function (e) {
  var d = e.data;
  try { self.postMessage({ id: d.id, ok: run(d.type, d.args) }); }
  catch (x) { self.postMessage({ id: d.id, err: String(x && x.message || x) }); }
};
