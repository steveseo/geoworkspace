/* Dự án mẫu: chỉ nằm trong bộ nhớ, không bao giờ được lưu, xuất hay sao lưu. */
window.GEO = window.GEO || {};
GEO.GROUPS = [
  ["CRAWL", "Crawlability"],
  ["ACCESS", "Content Accessibility"],
  ["STRUCT", "Content Structure"],
  ["ENTITY", "Entity Consistency"],
  ["QUALITY", "Content Quality & Verifiability"],
  ["EEAT", "E-E-A-T & External Validation"],
  ["INTENT", "Search Intent Alignment"],
  ["SCHEMA", "Structured Data"],
  ["LINK", "Internal Linking"],
  ["PERF", "Website Performance"]
];

GEO.SAMPLE = {
  project: { name: "Dự án mẫu", domain: "vidu-mau.vn", industry: "Xây dựng", market: "Việt Nam", language: "vi" },
  /* Chỉ nhóm Entity Consistency có tiêu chí mẫu (lấy từ GEO Entity Framework). 9 nhóm còn lại chưa có bộ tiêu chí đã duyệt. */
  criteria: [
    { code: "ORG-01", group: "ENTITY", title: "Có schema Organization hợp lệ trên trang chủ hoặc trang Giới thiệu", level: "V", priority: "P1",
      method: "Kiểm tra JSON-LD trang chủ bằng Rich Results Test hoặc Schema Markup Validator.", fix: "Tạo một khối Organization chuẩn." },
    { code: "ORG-02", group: "ENTITY", title: "name, logo, url trong schema khớp nội dung hiển thị", level: "V", priority: "P1",
      method: "So sánh giá trị trong schema với nội dung trang.", fix: "Sửa schema theo nội dung thật." },
    { code: "ORG-03", group: "ENTITY", title: "Organization có @id cố định, các trang tham chiếu cùng @id", level: "R", priority: "P2",
      method: "Đọc @id trên các trang bằng Schema Markup Validator.", fix: "Đặt @id dạng https://tenmien/#organization." },
    { code: "BRD-01", group: "ENTITY", title: "Có một tên thương hiệu chuẩn; biến thể khai bằng alternateName", level: "R", priority: "P1",
      method: "Liệt kê các cách viết tên đang dùng.", fix: "Chốt tên chuẩn, khai alternateName." },
    { code: "LOC-01", group: "ENTITY", title: "Địa chỉ viết nhất quán trên toàn site", level: "R", priority: "P1",
      method: "Đối chiếu địa chỉ ở footer, trang Liên hệ, schema.", fix: "Chuẩn hóa một định dạng." },
    { code: "SOC-01", group: "ENTITY", title: "sameAs chỉ gồm tài khoản chính chủ còn hoạt động", level: "R", priority: "P2",
      method: "Mở từng link sameAs.", fix: "Gỡ tài khoản bỏ hoang." },
    { code: "AIM-01", group: "ENTITY", title: "Trợ lý AI mô tả thương hiệu đúng thông tin cốt lõi", level: "H", priority: "P2",
      method: "Ghi câu trả lời AI cho prompt về thương hiệu.", fix: "Sửa nguồn gốc thông tin sai trên web." },
    { code: "EXT-02", group: "ENTITY", title: "Có mục Wikidata hoặc Knowledge Panel nếu đủ tiêu chí độ nổi bật", level: "H", priority: "P3",
      method: "Tìm trên Wikidata và Google.", fix: "Không tạo mục chỉ để SEO." }
  ],
  findings: {
    "ORG-01": { status: "pass", confidence: "High", evidence: 2 },
    "ORG-02": { status: "partial", confidence: "Medium", evidence: 1 },
    "ORG-03": { status: "fail", confidence: "High", evidence: 1 },
    "BRD-01": { status: "unverified", confidence: null, evidence: 0 },
    "LOC-01": { status: "pass", confidence: "Medium", evidence: 1 },
    "AIM-01": { status: "observed", confidence: "Low", evidence: 1 }
  },
  entities: [
    { type: "Organization", name: "Công ty Mẫu", url: "https://vidu-mau.vn/", verified: true },
    { type: "Brand", name: "Mẫu Machinery", url: "https://vidu-mau.vn/", verified: false },
    { type: "LocalBusiness", name: "Chi nhánh TP.HCM", url: "https://vidu-mau.vn/lien-he", verified: true },
    { type: "Person", name: "Nhà sáng lập (mẫu)", url: "", verified: false }
  ],
  relations: [
    ["Mẫu Machinery", "brand_of", "Công ty Mẫu"],
    ["Chi nhánh TP.HCM", "location_of", "Công ty Mẫu"],
    ["Nhà sáng lập (mẫu)", "founder", "Công ty Mẫu"]
  ],
  runs: [
    { platform: "ChatGPT", prompt: "Công ty cho thuê máy xây dựng uy tín ở TP.HCM", relevance: "category", status: "valid", verification: "confirmed", mention: true, ownCitation: false, accuracy: "accurate" },
    { platform: "ChatGPT", prompt: "Mẫu Machinery là công ty gì", relevance: "branded", status: "valid", verification: "confirmed", mention: true, ownCitation: true, accuracy: "partly" },
    { platform: "Gemini", prompt: "Công ty cho thuê máy xây dựng uy tín ở TP.HCM", relevance: "category", status: "valid", verification: "confirmed", mention: false, ownCitation: false, accuracy: null },
    { platform: "Gemini", prompt: "Giá thuê máy đào ở TP.HCM", relevance: "category", status: "incomplete", verification: "confirmed", mention: false, ownCitation: false, accuracy: null },
    { platform: "Perplexity", prompt: "Công ty cho thuê máy xây dựng uy tín ở TP.HCM", relevance: "category", status: "valid", verification: "draft", mention: true, ownCitation: true, accuracy: null }
  ],
  issues: [
    { title: "Organization dùng @id khác nhau giữa các trang", source: "Audit ORG-03", priority: "P1", impact: "High", status: "in_progress", owner: "", due: "" },
    { title: "Logo trong schema khác logo hiển thị", source: "Audit ORG-02", priority: "P2", impact: "Med", status: "open", owner: "SEO", due: "2026-11-30" },
    { title: "AI mô tả sai năm thành lập", source: "AI misconception", priority: "P1", impact: "High", status: "open", owner: "", due: "" }
  ]
};

/* Bổ sung cho giao diện (vẫn là dữ liệu mẫu, chỉ trong bộ nhớ) */
GEO.SAMPLE.notes = {
  "ORG-02": "Logo trong schema là bản cũ; tên và url khớp.",
  "ORG-03": "Trang chủ và trang Liên hệ dùng hai @id khác nhau.",
  "BRD-01": "Chưa đối chiếu được đủ các cách viết tên trên mạng xã hội.",
  "AIM-01": "ChatGPT mô tả đúng ngành nhưng sai năm thành lập."
};
GEO.SAMPLE.entities.forEach(function (e, i) {
  e.attrs = [["Tên pháp lý", "Công ty TNHH Mẫu"], ["Điện thoại", "028 0000 0000"], ["Ngành", "Cho thuê máy xây dựng"], ["Chức danh", "Nhà sáng lập"]][i];
  e.source = ["Trang Giới thiệu", "Trang chủ", "Google Business Profile", "Chưa có nguồn"][i];
});
GEO.SAMPLE.issues[0].history = [["12/11", "Tạo từ kết quả audit ORG-03"], ["13/11", "Mở → Đang làm"]];
GEO.SAMPLE.issues[1].history = [["13/11", "Tạo từ kết quả audit ORG-02"]];
GEO.SAMPLE.issues[2].history = [["14/11", "Tạo từ thông tin sai trong câu trả lời ChatGPT"]];
GEO.SAMPLE.activity = [
  ["Ghi lần chạy AI trên Perplexity (Draft)", "14/11 09:40"],
  ["Thêm việc “AI mô tả sai năm thành lập”", "14/11 09:12"],
  ["Chấm ORG-03: Fail, độ tin cậy High", "13/11 16:05"],
  ["Thêm thực thể Chi nhánh TP.HCM", "13/11 10:30"]
];

/* Số lần chạy được tính theo kỳ (mẫu) để minh họa biểu đồ xu hướng */
GEO.SAMPLE.periods = [
  { label: "Th7", runs: 12, mention: 3, cite: 1 },
  { label: "Th8", runs: 14, mention: 5, cite: 2 },
  { label: "Th9", runs: 15, mention: 4, cite: 3 },
  { label: "Th10", runs: 16, mention: 7, cite: 3 },
  { label: "Th11*", runs: 3, mention: 2, cite: 1 }
];
