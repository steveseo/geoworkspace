/* Phân tích bằng AI qua prompt (17/11/2026, ai-prompt-1.0)
   Ứng dụng soạn prompt -> người dùng dán vào DeepSeek / ChatGPT / Gemini (bản chat miễn phí) -> dán câu trả lời lại.
   Không gọi API, không gửi gì đi. Kết quả AI là NHẬN ĐỊNH: chỉ là gợi ý, người dùng chọn mới áp dụng, không tự áp dụng. */
window.GEO = window.GEO || {};
(function () {
  "use strict";
  /* Các tiêu chí AI hỗ trợ: câu hỏi đánh giá cụ thể cho từng trang */
  var TASKS = {
    "STR-03": "Câu hỏi chính mà trang này nhắm tới có được trả lời trực tiếp, ngắn gọn ngay ở đầu trang (hoặc đầu phần liên quan) không? Nêu câu hỏi chính bạn nhận ra.",
    "EEA-02": "Nội dung có thể hiện kinh nghiệm thực tế không (ảnh/dự án/khách hàng thật, quy trình làm thật, số liệu từ công việc thật), hay chỉ là mô tả chung chung?",
    "QLT-02": "Các số liệu, tuyên bố quan trọng (thông số, cam kết, so sánh, “tốt nhất”, “số 1”…) có nguồn trích dẫn kiểm chứng được không? Liệt kê tuyên bố thiếu nguồn.",
    "QLT-04": "Thông tin sản phẩm/dịch vụ (giá, thông số, điều kiện, bảo hành, khu vực) có đầy đủ và rõ ràng không? Thiếu thông tin gì khách cần để quyết định?",
    "INT-01": "Trang này đáp ứng ý định tìm kiếm nào (tìm hiểu, so sánh, mua/thuê, liên hệ)? Nội dung có đúng với ý định đó không?"
  };
  var CODES = Object.keys(TASKS);
  var LEVEL_H = { "STR-03": true };
  var MAX_CHARS = 6000;

  /* HTML -> dàn ý chữ: tiêu đề + đoạn + danh sách + bảng; bỏ script, style, menu, chân trang */
  function outline(html) {
    var doc = new DOMParser().parseFromString(String(html || ""), "text/html");
    ["script", "style", "noscript", "svg", "iframe", "template", "nav", "footer", "header", "form"].forEach(function (t) {
      Array.prototype.slice.call(doc.querySelectorAll(t)).forEach(function (n) { n.remove(); });
    });
    var title = (doc.querySelector("title") || {}).textContent || "";
    var md = doc.querySelector('meta[name="description"]'), desc = md ? md.getAttribute("content") || "" : "";
    var root = doc.querySelector("main") || doc.querySelector("article") || doc.body || doc.documentElement;
    var lines = [], seen = {};
    Array.prototype.slice.call(root.querySelectorAll("h1,h2,h3,h4,p,li,td,th,blockquote,figcaption,dt,dd")).forEach(function (n) {
      if (n.closest("li") && n.tagName !== "LI" && n.tagName !== "P") return;
      var t = (n.textContent || "").replace(/\s+/g, " ").trim(); if (!t || t.length < 2 || seen[t]) return; seen[t] = 1;
      var tag = n.tagName;
      lines.push(/^H[1-4]$/.test(tag) ? "#".repeat(+tag[1]) + " " + t : tag === "LI" ? "- " + t : t);
    });
    var text = lines.join("\n"), cut = false;
    if (text.length > MAX_CHARS) { text = text.slice(0, MAX_CHARS); cut = true; }
    return { title: title.trim(), description: desc.trim(), text: text, cut: cut, chars: lines.join("\n").length };
  }

  function build(pages, codes, ctx) {
    codes = codes.filter(function (c) { return TASKS[c]; });
    var head = "Bạn là chuyên gia SEO và GEO (tối ưu cho công cụ tìm kiếm và trợ lý AI). Hãy đánh giá " + (pages.length > 1 ? pages.length + " trang" : "trang") + " dưới đây" +
      (ctx && ctx.brand ? " của doanh nghiệp “" + ctx.brand + "”" : "") + (ctx && ctx.industry ? " (ngành: " + ctx.industry + ")" : "") + " theo các câu hỏi sau:\n\n" +
      codes.map(function (c) { return c + ": " + TASKS[c]; }).join("\n") + "\n\n" +
      "QUY TẮC:\n- Chỉ dựa vào nội dung được cung cấp, không đoán thêm. Nếu nội dung không đủ để kết luận thì ghi \"unknown\".\n" +
      "- \"quote\" phải là câu trích NGUYÊN VĂN, ngắn (dưới 25 từ), có trong nội dung trang; không có thì để trống.\n" +
      "- \"fix\": cách sửa cụ thể, viết tiếng Việt, tối đa 2 câu.\n\n" +
      "CHỈ trả lời bằng một khối JSON đúng dạng sau, không viết gì khác:\n" +
      "[{\"url\":\"...\",\"code\":\"" + codes[0] + "\",\"verdict\":\"pass|partial|fail|unknown\",\"reason\":\"...\",\"quote\":\"...\",\"fix\":\"...\"}]\n" +
      "Mỗi trang × mỗi mã tiêu chí là một phần tử (tổng " + pages.length * codes.length + " phần tử).\n";
    var body = pages.map(function (p, i) {
      return "\n===== TRANG " + (i + 1) + " =====\nURL: " + p.url + "\nTitle: " + (p.title || "") + "\nMeta description: " + (p.description || "") + "\nNội dung (dàn ý):\n" + p.text + (p.cut ? "\n[…nội dung đã cắt bớt cho vừa khung chat]" : "");
    }).join("\n");
    return head + body;
  }

  /* Đọc câu trả lời: lấy khối [...] JSON đầu tiên, chấp nhận có ```json */
  function parse(answer, pages, codes) {
    var s = String(answer || "").replace(/```(json)?/gi, "").trim();
    var a = s.indexOf("["), b = s.lastIndexOf("]");
    if (a < 0 || b <= a) throw Object.assign(new Error("NOJSON"), { userMessage: "Không tìm thấy khối JSON trong câu trả lời. Hãy dán đủ câu trả lời, hoặc hỏi lại AI: “Chỉ trả lời bằng khối JSON đúng mẫu”." });
    var arr; try { arr = JSON.parse(s.slice(a, b + 1)); } catch (e) { throw Object.assign(new Error("BADJSON"), { userMessage: "Khối JSON bị lỗi cú pháp (thường do AI trả lời bị cắt). Hãy bấm “Continue/Tiếp tục” trong khung chat hoặc hỏi lại, rồi dán lại." }); }
    if (!Array.isArray(arr)) arr = [arr];
    var byUrl = {}; pages.forEach(function (p) { byUrl[norm(p.url)] = p; });
    var out = [], warn = [];
    arr.forEach(function (x) {
      if (!x || typeof x !== "object") return;
      var code = String(x.code || "").toUpperCase().trim(), v = String(x.verdict || "").toLowerCase().trim();
      if (codes.indexOf(code) < 0) { warn.push("Bỏ qua mã lạ: " + code); return; }
      var p = byUrl[norm(x.url)] || (pages.length === 1 ? pages[0] : null);
      if (!p) { warn.push("Bỏ qua URL không có trong prompt: " + x.url); return; }
      if (["pass", "partial", "fail", "unknown"].indexOf(v) < 0) v = "unknown";
      var quote = String(x.quote || "").trim(), quoteOk = !quote || has(p, quote);
      out.push({ url: p.url, code: code, verdict: v, reason: String(x.reason || "").trim(), quote: quote, quoteOk: quoteOk, fix: String(x.fix || "").trim() });
    });
    if (!out.length) throw Object.assign(new Error("EMPTY"), { userMessage: "Câu trả lời không có mục nào hợp lệ (mã tiêu chí hoặc URL không khớp prompt)." });
    return { items: out, warn: warn };
  }
  function norm(u) { return String(u || "").trim().replace(/#.*$/, "").replace(/\/+$/, "").replace(/^https?:\/\/(www\.)?/i, "").toLowerCase(); }
  function simp(t) { return String(t || "").toLowerCase().normalize("NFC").replace(/[“”"'‘’.,:;!?…()\[\]-]/g, " ").replace(/\s+/g, " ").trim(); }
  function has(p, q) { var hay = simp(p.title + " " + p.description + " " + p.text), n = simp(q); return n.length > 0 && hay.indexOf(n) >= 0; }

  /* Gộp theo tiêu chí -> mục gợi ý cho bảng "Kiểm tra tự động" (không bao giờ tự áp dụng) */
  function toItems(res, at) {
    var by = {}, order = [];
    res.items.forEach(function (r) { if (!by[r.code]) { by[r.code] = []; order.push(r.code); } by[r.code].push(r); });
    return order.map(function (code) {
      var rs = by[code], known = rs.filter(function (r) { return r.verdict !== "unknown"; });
      var v = !known.length ? null : known.some(function (r) { return r.verdict === "fail"; }) ? "fail" : known.every(function (r) { return r.verdict === "pass"; }) ? "pass" : "partial";
      var status = !v ? null : LEVEL_H[code] ? (v === "pass" ? "observed" : "not_observed") : v;
      var lines = rs.map(function (r) { return r.url + ": " + ({ pass: "Đạt", partial: "Một phần", fail: "Chưa đạt", unknown: "Không đủ thông tin" })[r.verdict] + ". " + r.reason + (r.quote ? " Trích: “" + r.quote + "”" + (r.quoteOk ? "" : " (KHÔNG tìm thấy câu này trong trang, cần kiểm tra lại)") : "") + (r.fix ? " Cách sửa: " + r.fix : ""); });
      var bad = rs.some(function (r) { return r.quote && !r.quoteOk; });
      return { code: code, src: "ai", result: v || "info", status: bad ? null : status, aiBadQuote: bad, detail: "AI nhận định (cần bạn xác nhận). " + lines.join(" || "),
        evidence: { title: "AI nhận định (dán prompt): " + code, source_type: "ai_answer", url: rs.length === 1 ? rs[0].url : "", reference: "", observed_at: at,
          content: "Nhận định của trợ lý AI do người dùng dán vào, không phải bằng chứng đo được. " + lines.join(" | "), evidence_class: "indirect", verification_status: "assessment", scope: rs.length > 1 ? "sample" : "single_url", valid_until: null } };
    });
  }

  GEO.AIP = { TASKS: TASKS, CODES: CODES, outline: outline, build: build, parse: parse, toItems: toItems, MAX_CHARS: MAX_CHARS, ALGO: "ai-prompt-1.0" };
})();
