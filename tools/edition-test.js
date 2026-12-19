/* Chỉ chép vào gói test (tools/tao-ban-test.ps1 → src/edition.js). Bản dùng chính không có file này. */
window.GEO_TEST = true;
window.GEO = window.GEO || {};
(function () {
  var L = ["bWF5eGF5ZHVuZ3R1ZG9uZy5jb20="].map(function (x) { return atob(x); });
  GEO.hostBlocked = function (u) {
    var h = ""; try { h = new URL(/^[a-z]+:\/\//i.test(u) ? u : "https://" + u).hostname.toLowerCase().replace(/\.$/, ""); } catch (e) { return false; }
    return L.some(function (d) { return h === d || h.slice(-d.length - 1) === "." + d; });
  };
})();
