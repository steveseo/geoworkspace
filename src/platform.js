/* Hồ sơ nền tảng website (01/12/2026).
   detect(html): nhận biết nền tảng từ HTML trang (dấu hiệu chắc chắn: biến toàn cục, CDN riêng, thẻ generator).
   pageType(path, id): loại trang theo quy ước đường dẫn của nền tảng → "product" | "collection" | "article" | "bloglist" | "page" | null (không chắc).
   Chỉ dùng để PHÂN LOẠI trang (Topical Map, Cannibalization, tự chấm schema); không chấm điểm.
   Thêm nền tảng mới: thêm một dòng vào P (thứ tự = độ ưu tiên khi nhiều dấu hiệu cùng xuất hiện). */
window.GEO = window.GEO || {};
(function () {
  "use strict";
  function seg(path) { return String(path || "").replace(/\/+$/, "").split("/").filter(Boolean); }
  /* Haravan và Shopify cùng quy ước đường dẫn */
  function shopLike(path) {
    var s = seg(path);
    if (!s.length) return null;
    if (s[0] === "products" && s.length >= 2) return "product";
    if (s[0] === "collections") return s.indexOf("products") > 0 ? "product" : "collection";
    if (s[0] === "blogs") return s.length >= 3 ? "article" : "bloglist";
    if (s[0] === "pages") return "page";
    return null;
  }
  var P = [
    { id: "haravan", name: "Haravan", re: /\bHaravan\s*=|\.myharavan\.com|haravan\.com\/|we use Haravan/i, type: shopLike },
    { id: "shopify", name: "Shopify", re: /cdn\.shopify\.com|\bShopify\.(shop|theme)\b|\.myshopify\.com/i, type: shopLike },
    { id: "sapo", name: "Sapo", re: /\bBizweb\s*=|\bSapo\.|mysapo\.net|\bsapo\.vn\/.*(theme|store)/i,
      /* Sapo để sản phẩm và danh mục ngay sau tên miền: chỉ nhận chắc bài viết và trang tĩnh */
      type: function (path) { var s = seg(path); if (s[0] === "blogs" || s[0] === "tin-tuc") return s.length >= 2 ? "article" : "bloglist"; return null; } },
    { id: "woocommerce", name: "WordPress + WooCommerce", re: /woocommerce/i,
      type: function (path) { var s = seg(path); if (s[0] === "product" || s[0] === "san-pham" && s.length >= 2) return "product"; if (s[0] === "product-category" || s[0] === "danh-muc-san-pham") return "collection"; if (s[0] === "category" || s[0] === "tag") return "bloglist"; if (/^\d{4}$/.test(s[0] || "") && s.length >= 3) return "article"; return null; } },
    { id: "wordpress", name: "WordPress", re: /wp-content\/|wp-includes\/|<meta[^>]+generator[^>]+WordPress/i,
      type: function (path) { var s = seg(path); if (s[0] === "category" || s[0] === "tag" || s[0] === "author") return "bloglist"; if (/^\d{4}$/.test(s[0] || "") && s.length >= 3) return "article"; return null; } },
    { id: "wix", name: "Wix", re: /static\.wixstatic\.com|<meta[^>]+generator[^>]+Wix/i,
      type: function (path) { var s = seg(path); if (s[0] === "product-page") return "product"; if (s[0] === "post") return "article"; if (s[0] === "blog") return "bloglist"; return null; } },
    { id: "blogger", name: "Blogger", re: /blogger\.com\/static|<meta[^>]+generator[^>]+blogger/i,
      type: function (path) { var s = seg(path); if (/^\d{4}$/.test(s[0] || "") && /\.html$/.test(s[s.length - 1] || "")) return "article"; if (s[0] === "search") return "bloglist"; return null; } },
    /* Không có dấu hiệu trong HTML (dữ liệu quét cũ): đoán từ đường dẫn kiểu Haravan/Shopify */
    { id: "shoplike", name: "Haravan/Shopify (đoán từ đường dẫn)", re: /$^/, type: shopLike }
  ];
  function detect(html) { var t = String(html || ""); for (var i = 0; i < P.length; i++) if (P[i].re.test(t)) return P[i].id; return null; }
  function byId(id) { return P.filter(function (p) { return p.id === id; })[0] || null; }
  function pageType(path, id) { var p = byId(id); return p ? p.type(path) : null; }
  /* Nền tảng của cả website: ưu tiên trang chủ, không có thì nền tảng xuất hiện nhiều nhất */
  function ofSite(pages, root) {
    var cnt = {}, home = null;
    pages.forEach(function (p) { if (!p || !p.platform) return; cnt[p.platform] = (cnt[p.platform] || 0) + 1; var u = String(p.finalUrl || p.url || ""); if (root && u.replace(/\/$/, "") === String(root).replace(/\/$/, "")) home = p.platform; });
    if (home) return home;
    var best = null; Object.keys(cnt).forEach(function (k) { if (!best || cnt[k] > cnt[best]) best = k; });
    if (best) return best;
    var paths = pages.map(function (p) { try { return new URL(p.finalUrl || p.url).pathname; } catch (e) { return ""; } }).filter(Boolean);
    var shop = paths.filter(function (x) { return /^\/(products|collections|blogs)\//.test(x); }).length;
    return paths.length >= 5 && shop / paths.length >= 0.2 ? "shoplike" : null;
  }
  var LABEL = { product: "Sản phẩm", collection: "Danh mục sản phẩm", article: "Bài viết", bloglist: "Danh sách bài viết", page: "Trang tĩnh" };
  GEO.Platform = { detect: detect, pageType: pageType, ofSite: ofSite, name: function (id) { var p = byId(id); return p ? p.name : null; }, LABEL: LABEL, LIST: P.map(function (p) { return { id: p.id, name: p.name }; }) };
})();
