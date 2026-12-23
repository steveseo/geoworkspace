/* 23/12/2026: Geno hiểu câu hỏi (docs/TRO-LY-GENO.md). Hàm thuần, không AI, không gọi mạng. */
(function (G) {
  "use strict";
  function fold(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/[?!.,;:()"'“”…]/g, " ").replace(/\s+/g, " ").trim(); }
  /* Viết tắt, tiếng lóng (sau khi bỏ dấu) */
  var ABB = { k: "khong", ko: "khong", kh: "khong", hok: "khong", hong: "khong", khum: "khong", dc: "duoc", dk: "duoc", j: "gi", ji: "gi", z: "vay", v: "vay", ntn: "nhu the nao", bn: "bao nhieu", bnhieu: "bao nhieu", mk: "minh", mik: "minh", m: "minh", gg: "google", fb: "facebook", kw: "tu khoa", keyword: "tu khoa", keywords: "tu khoa", tk: "tu khoa", bl: "backlink", lnk: "link", sp: "san pham", nd: "noi dung", dt: "doi thu", kt: "kiem tra", lm: "lam", nv: "nhu vay", cty: "cong ty", website: "web", wed: "web", chatgpt: "chatgpt", gpt: "chatgpt", trc: "truoc", ns: "noi", hnay: "hom nay", nay: "hom nay", r: "roi", vs: "voi", bt: "binh thuong", ng: "nguoi", chi: "gi", hem: "khong", hen: "nhe", rang: "sao", site: "web", trafic: "traffic", post: "bai", map: "map", maps: "map", ssl: "https", adword: "ads", adwords: "ads" };
  var PHR = [[/\by (chang|het|xi|sì)\b/g, "giong nhau"], [/\bgiong nhau( nhau)+\b/g, "giong nhau"], [/\b(sdt|so dien thoai)\b/g, "dien thoai"], [/\bdt khach\b/g, "khach"], [/\bdoi thu( cua)? minh\b/g, "doi thu"], [/\bchat gpt\b/g, "chatgpt"], [/\brobots? ?txt\b/g, "robots txt"], [/\bgoogle maps?\b/g, "google map"], [/\bhom hom nay\b/g, "hom nay"], [/\b(ngay|thang|tuan|nam|dao|gan day|den|bua) hom nay\b/g, "$1 nay"], [/\bchatchatgpt\b/g, "chatgpt"]];
  /* Đồng nghĩa và từ vùng miền: đổi cả câu hỏi lẫn kho về một cách viết */
  var SYN = [[/\btri tue nhan tao\b/g, "ai"], [/\b(ban do|google map)\b/g, "map"], [/\b(co so|chi nhanh)\b/g, "chi nhanh"], [/\b(tiem|quan|shop|cua hang|cua tiem)\b/g, "cua hang"], [/\bvo\b/g, "vao"], [/\b(tui|tao|em|anh|chi em)\b/g, "minh"], [/\b(gianh nhau|gianh|tranh nhau|canh tranh nhau)\b/g, "tranh nhau"], [/\b(tro ly|robot nay|con robot|be geno|con geno)\b/g, "geno"], [/\b(click|nhap vao|nhan vao|bam vao|nhap chuot)\b/g, "bam"], [/\b(nhet|chen|lap lai|lap di lap lai)\b/g, "chen"], [/\bo khoa\b/g, "https"], [/\b(giai thich|cat nghia)\b/g, "nghia la gi"], [/\b(rot|tuot|sut|giam|xuong)( hang| doc)?\b/g, "tut$2"], [/\b(bi chep|copy|dao van|sao chep)\b/g, "copy"], [/\b(web|trang) (?:cua )?minh\b/g, "$1 minh"], [/\b(hinh anh|hinh|buc anh)\b/g, "anh"], [/\b(nguoi mua|khach hang|nguoi ta)\b/g, "khach"], [/\b(chay cham|cham ri|cham qua|i ach|lag)\b/g, "cham"]];
  var TERMS = "backlink backlinks canonical sitemap schema internal external cannibalization keyword traffic anchor index google facebook chatgpt gemini perplexity redirect breadcrumb entity featured snippet nofollow noindex hreflang disavow pagespeed content cluster pillar analytics topical striking robots position ranking overview citation conversion console penalty facebook tiktok website domain hosting volume perplexity guest disavow sponsored freshness".split(" ");
  /* Khoảng cách sửa lỗi, tính cả đảo hai chữ liền nhau */
  function dist(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9; var d = [], i, j;
    for (i = 0; i <= a.length; i++) { d[i] = [i]; } for (j = 0; j <= b.length; j++) d[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) { var c = a[i - 1] === b[j - 1] ? 0 : 1; d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); }
    return d[a.length][b.length];
  }
  function fix(w, known) {
    if (w.length < 5 || known[w] || TERMS.indexOf(w) >= 0) return w;
    var best = w, bd = 9; TERMS.forEach(function (t) { var x = dist(w, t); if (x < bd) { bd = x; best = t; } });
    return bd <= (w.length >= 9 ? 2 : 1) ? (best === "keyword" ? "tu khoa" : best) : w;
  }
  /* Thêm cách hỏi đời thường. Khóa = id kho kiến thức hoặc "#" + id ý định số liệu */
  var MORE = {
    "indexing": ["khong len google", "khong thay tren google", "bai moi chua len google", "google chua nhan bai", "tim tren google khong ra", "chua duoc index", "khong index", "google khong hien trang"],
    "google-penalty": ["web bi phat", "bi google phat", "dinh an phat"],
    "seo-time": ["bao gio seo hieu qua", "bao gio thi seo co hieu qua", "seo mat bao lau", "bao gio seo co hieu qua", "khi nao len top", "bao lau moi len top", "bao lau co khach"],
    "content-length": ["bai viet bao nhieu tu", "bai dai bao nhieu chu", "bao nhieu tu la du", "viet may chu", "do dai bai viet"],
    "buy-links": ["mua link", "mua backlink", "ban backlink"], "bad-links": ["web co bac tro link", "web ban tro link ve", "link la tro ve web minh", "backlink xau", "backlink doc hai", "link spam"],
    "page-speed": ["web cham", "load cham", "mo lau", "tai lau", "web chay nhanh hon", "tang toc web", "toc do web", "trang mo lau"],
    "geo-chatgpt-search": ["chatgpt lay bai o dau", "chatgpt co lay bai cua minh", "chatgpt tim web the nao"],
    "geo-cited": ["ai nhac toi thuong hieu", "ai trich web minh", "gemini trich web", "chatgpt nhac ten minh", "ai gioi thieu web minh", "len cau tra loi cua ai"],
    "geo-misinfo": ["ai noi sai", "chatgpt noi sai", "ai tra loi sai ve cong ty", "ai dua thong tin sai"],
    "ai-content": ["viet bai bang ai", "dung chatgpt viet bai", "noi dung ai viet", "bai ai co bi phat"],
    "title-meta": ["viet tieu de", "the tieu de", "mo ta trang", "the mo ta", "viet title", "viet mo ta"],
    "heading": ["may the h1", "may h1", "hai the h1", "nhieu h1", "tieu de h2"], "image-seo": ["toi uu anh", "ten anh", "alt anh", "dat ten hinh", "nen anh"],
    "content-refresh": ["bai cu co nen sua lai", "sua lai hay viet bai moi", "bai lau roi sua lai", "bai dang lau roi", "sua lai bai cu", "viet lai bai cu", "cap nhat bai cu", "lam moi bai"], "content-prune": ["xoa bai cu", "xoa bai khong ai doc", "go bai kem", "bai khong co traffic co nen xoa", "bo bai"],
    "social-signals": ["dang facebook", "chia se facebook", "share facebook", "tiktok co giup seo", "mang xa hoi len top"],
    "local-ranking": ["len top ban do", "len top google map", "hien tren ban do", "cua hang tren ban do", "xep hang map"], "gbp": ["toi uu google map", "ho so doanh nghiep google", "tao google map"],
    "local-reviews": ["khach danh gia", "danh gia 1 sao", "danh gia xau", "xin danh gia", "review xau"], "seo-vs-ads": ["ads hay seo", "quang cao hay seo", "quang cao voi seo", "chay ads tot hon"],
    "new-site": ["moi lap web", "vua lam web", "moi co web", "moi lam web", "web moi lam gi", "web moi bat dau tu dau", "moi bat dau seo", "web moi lam gi truoc"],
    "404": ["link gay", "link chet", "trang loi", "khong tim thay trang", "nhieu trang 404", "link hong"],
    "redirect": ["doi ten mien", "chuyen ten mien", "doi url", "doi duong dan", "doi link bai"], "domain-age": ["ten mien cu", "tuoi ten mien"],
    "rank-tracking": ["do thu hang", "theo doi hang", "kiem tra thu hang bao lau", "check top", "do hang tu khoa"], "translate-content": ["dich bai", "dich bai nuoc ngoai", "dich bai tieng anh"],
    "faq-content": ["cau hoi thuong gap", "muc hoi dap", "hoi dap cuoi bai", "lam faq"], "competitor-backlinks": ["backlink doi thu", "doi thu co backlink", "nghien cuu backlink doi thu"],
    "duplicate": ["noi dung giong nhau", "copy bai", "trung noi dung", "bi copy bai", "sao chep noi dung"], "schema-org": ["gan schema", "schema la gi", "du lieu cau truc"],
    "internal-links": ["link noi bo la gi", "internal link", "internal link la gi"], "eeat-geo": ["tang do tin cay", "tin web minh", "tang uy tin web", "eeat"], "search-intent": ["muon mua hay tim hieu", "muon mua hay muon doc", "y dinh tim kiem", "nguoi tim muon gi"],
    "keyword-types": ["tu khoa dai", "tu khoa ngan", "long tail"], "gsc-what": ["search console de lam gi", "search console la gi"], "seo-report": ["bao cao seo gui khach", "bao cao cho khach", "bao cao thang gom gi"],
    "content-calendar": ["may bai mot tuan", "moi tuan may bai", "bao lau dang mot bai", "len lich dang bai"], "popup": ["quang cao che man hinh", "popup che man hinh"], "service-area": ["khong co cua hang", "dich vu tai nha", "lam tan noi"],
    "backlink-quality": ["backlink tot", "backlink chat luong"], "link-building": ["web khac dat link ve web minh", "xin web khac dat link", "cach kiem backlink", "di backlink", "xin backlink", "lam backlink"], "search-volume": ["bao nhieu nguoi tim", "luong tim kiem", "volume tu khoa"],
    "local-seo": ["seo dia phuong", "seo local", "seo khu vuc"], "ranking-factors": ["yeu to xep hang", "google xep hang theo gi"], "anchor-mix": ["anchor bao nhieu phan tram", "ti le anchor an toan"],
    "app-score": ["diem geo tinh", "cach tinh diem", "diem tinh kieu gi"], "app-raise-score": ["tang diem", "diem thap", "nang diem"], "app-backup": ["mat du lieu", "xoa trinh duyet", "sao luu du an", "chuyen sang may khac"],
    "app-reports": ["xuat file", "tai bao cao", "xuat excel", "in bao cao"], "app-geno-off": ["geno che man hinh tat di", "tat geno", "an geno", "tat con geno"],
    "geo-what": ["toi uu cho ai", "geo la gi", "seo cho ai", "seo cho chatgpt"], "geo-vs-seo": ["geo voi seo khac", "seo va geo", "lam geo co bo seo"], "ai-overviews": ["tom tat ai tren google", "khung ai tren google", "google tu tra loi", "doan ai o dau google"],
    "zero-click": ["khong can bam vao web", "xem xong khong vao web", "doc cau tra loi tren google"], "geo-answer-first": ["viet cho ai de doc", "tra loi truoc", "viet bai de ai lay", "tra loi ngay dau bai"], "geo-stats": ["dua so lieu vao bai", "trich dan nguon", "dan nguon so lieu", "them so lieu"],
    "author-page": ["trang gioi thieu tac gia", "ten nguoi viet bai", "ghi ten tac gia", "ai viet bai co can ghi"], "geo-mentions": ["nhac ten khong gan link", "nhac den ma khong co link", "bao nhac ten"], "ai-crawlers": ["chan bot ai", "cam ai doc web", "chan chatgpt doc web", "ai lay noi dung"],
    "geo-measure": ["do hieu qua geo", "biet ai co nhac minh", "kiem tra ai nhac"], "ai-referral": ["khach tu chatgpt", "nguoi tu chatgpt vao web", "truy cap tu chatgpt", "bao nhieu nguoi tu chatgpt", "chatgpt bam qua web"], "geo-freshness": ["ai thich bai moi", "ai lay bai moi"],
    "geo-perplexity": ["perplexity lay nguon", "len perplexity"], "bing": ["tim kiem bing", "len bing", "co can bing"], "geo-compare-pages": ["bai so sanh", "so sanh voi doi thu", "viet bai so sanh san pham"], "llms-txt": ["file llms", "llms txt"], "sameas": ["same as", "noi mang xa hoi vao schema"],
    "robots-txt": ["file robots", "chan google quet", "robots chan"], "sitemap": ["so do web", "sitemap la gi", "gui sitemap", "nop sitemap"], "canonical": ["the canonical", "url chinh"], "noindex": ["an trang khoi google", "khong cho google hien trang", "khong muon trang len google"],
    "redirect-chain": ["chuyen huong nhieu lan", "redirect nhieu buoc", "chuyen huong vong"], "soft-404": ["trang trong ma bao 200", "loi soft 404"], "https": ["web khong an toan", "bao khong bao mat", "o khoa tren trinh duyet", "mua https", "chung chi bao mat"],
    "cwv": ["lcp", "inp", "cls", "chi so lcp inp", "core web vital", "chi so toc do"], "mobile": ["xem tren dien thoai", "web tren dien thoai", "giao dien dien thoai", "ban di dong"], "hreflang": ["web nhieu ngon ngu", "web tieng anh va tieng viet", "hai ngon ngu"],
    "thin-content": ["bai ngan qua", "bai so sai", "noi dung mong", "bai qua it chu"], "crawl-budget": ["google quet bao nhieu trang", "ngan sach quet", "bot quet it"], "js-seo": ["web lam bang react", "web javascript", "web react vue"], "ctr": ["it nguoi bam", "ti le bam thap", "tang ti le bam", "ctr thap"],
    "url-slug": ["dat duong dan", "duong dan dai", "duong dan co dau", "url dai", "url tieng viet"], "keyword-placement": ["de tu khoa cho nao", "dat tu khoa cho nao", "chen tu khoa"], "keyword-stuffing": ["lap tu khoa nhieu", "nhac tu khoa nhieu lan", "nhoi tu khoa", "tu khoa lap lai"],
    "lsi": ["tu dong nghia", "tu lien quan", "tu khoa phu"], "anchor-internal": ["chu gan link trong bai", "viet anchor", "chu xem them tai day"], "outbound-links": ["link ra web khac", "dan link web khac", "tro link ra ngoai"], "nofollow": ["dung nofollow", "link tai tro", "link quang cao gan the"],
    "breadcrumb": ["thanh dieu huong", "trang chu danh muc bai viet", "duong dan tren dau trang"], "toc": ["muc luc", "muc luc dau bai"], "featured-snippet": ["o tra loi tren cung", "doan trich noi bat", "top 0", "vi tri 0"], "paa": ["moi nguoi cung hoi", "o cau hoi tren google"],
    "above-fold": ["phan dau trang", "man hinh dau tien", "vua vao web thay gi"], "date-display": ["ngay dang bai", "hien ngay dang", "sua ngay dang", "doi ngay bai cu"], "og-tags": ["chia se link hien hinh", "hinh khi share", "anh khi gui link", "open graph", "gui link zalo khong hien hinh"],
    "page-type-intent": ["trang san pham khac bai viet", "trang danh muc", "trang ban hang va bai viet"], "video-seo": ["chen video", "nhung youtube", "video trong bai"], "topic-coverage": ["bai viet day du", "bai du y", "viet bai the nao la du"],
    "information-gain": ["bai khac gi doi thu", "noi dung moi la", "bai giong het tren mang", "thong tin rieng"], "ai-writing-tells": ["van giong ai", "bai doc giong may viet", "nhan ra bai ai", "bai giong robot viet"], "brand-voice": ["giong van", "cach xung ho trong bai", "van phong thuong hieu"],
    "pillar-cluster": ["bai tru cot", "cum chu de", "bai chinh bai phu"], "topical-authority": ["chuyen gia trong linh vuc", "phu het chu de", "uy tin chu de"], "content-brief": ["dan y bai viet", "giao bai cho nguoi viet", "brief", "yeu cau cho cong tac vien"], "intro-writing": ["mo bai", "doan mo dau", "viet mo dau"],
    "readability": ["bai kho doc", "de doc", "doan van dai", "chia doan"], "cta": ["nut mua hang", "nut lien he", "nut goi dien", "keu goi mua", "dat nut o dau"], "ugc-reviews": ["binh luan cua khach", "comment khach"], "case-study": ["ke chuyen khach hang", "du an da lam", "bai ve khach hang da lam"],
    "ymyl": ["web y te", "web suc khoe tai chinh", "nganh y te", "bai ve suc khoe"], "seo-what": ["seo la gi", "seo nghia la gi", "seo la lam gi"], "how-google-works": ["google tim bai the nao", "google hoat dong", "google doc web the nao"], "white-black-hat": ["seo mu den", "seo ban", "seo gian lan", "seo mu trang"],
    "core-update": ["google cap nhat thuat toan", "google doi thuat toan", "google update"], "keyword-difficulty": ["tu khoa kho", "do kho tu khoa", "tu khoa canh tranh"], "serp-features": ["trang ket qua google", "serp"], "disavow": ["tu choi link xau", "bao google bo link", "go link xau", "go backlink ban"],
    "pbn": ["web ve tinh", "he thong web ve tinh", "lap nhieu web tro link"], "guest-post": ["viet bai cho web khac", "dang bai tren web khac", "gui bai len bao"], "digital-pr": ["len bao", "dang bao", "bao chi viet ve minh", "pr bao"], "broken-link-building": ["tim link hong web khac", "thay link hong"],
    "web20": ["blogspot", "wordpress mien phi", "link web 2 0", "tao blog mien phi"], "link-velocity": ["tang link nhanh", "nhieu backlink mot luc", "di link nhanh"], "nap": ["ten dia chi dien thoai", "dia chi dien thoai giong nhau", "thong tin cua hang giong nhau"], "citations": ["dang ky danh ba", "trang vang", "danh ba doanh nghiep"],
    "local-landing": ["may chi nhanh", "co 3 chi nhanh", "nhieu chi nhanh", "moi quan mot trang", "nhieu cua hang", "moi tinh mot trang"], "local-schema": ["schema cua hang", "schema dia chi", "schema doanh nghiep"], "near-me": ["gan day", "gan toi", "tim quan gan day"], "gbp-posts": ["dang bai len google map", "bai dang tren google business"], "local-ai": ["ai goi y cua hang", "chatgpt gioi thieu quan"],
    "gsc-metrics": ["luot hien thi la gi", "vi tri trung binh", "hien thi khac click"], "ga4-what": ["analytics khac search console", "ga4 la gi", "ga4", "google analytics"], "organic-traffic": ["traffic tu nhien", "khach tu google", "organic la gi"], "conversion": ["bao nhieu khach mua", "do don hang tu seo", "khach goi tu web", "ra don hang", "chuyen doi"],
    "seo-roi": ["seo co lai khong", "tien bo ra lam seo", "chi phi seo", "hieu qua dau tu"], "traffic-drop": ["tut dot ngot", "traffic tut manh kiem tra gi"], "kpi-seo": ["kpi", "dat muc tieu seo", "chi tieu seo"], "branded-search": ["nguoi tim ten minh", "tim ten thuong hieu", "tim ten cong ty"],
    "log-analysis": ["log may chu", "file log", "log server"], "lookerstudio": ["looker studio", "dashboard", "bang theo doi so lieu"], "app-audit": ["cham diem web", "kiem tra web", "audit la gi"], "app-crawl": ["quet web", "quet trang", "quet lai web"], "app-action": ["action plan", "danh sach viec"],
    "app-ai": ["trang ai visibility", "ai visibility"], "app-entity": ["entity brand", "trang thuong hieu"], "app-prompt": ["tao lenh ai", "lenh viet bai", "tao prompt"], "app-keywords": ["nghien cuu tu khoa", "tim tu khoa", "keyword research"], "app-topicmap": ["so do chu de", "ban do chu de"], "app-backlinks": ["nhap backlink", "kiem tra link con song"], "app-content": ["khong gian noi dung", "quan ly bai viet"],
    "#overview": ["web minh on khong", "tinh hinh web", "web co van de gi", "web dang the nao"], "#priority": ["nay lam gi", "nen lam gi tiep", "lam gi tiep", "co viec gi", "hom nay co viec gi", "viec can lam hom nay"], "#traffic": ["traffic dao nay sao", "traffic dao nay", "traffic the nao", "click dao nay", "luot truy cap dao nay", "khach vao web", "luot vao web", "nguoi vao web", "luong truy cap", "web dong khach", "vao web tang hay giam"],
    "#diagnose": ["vi sao click giam", "sao click giam", "vi sao traffic giam", "vi sao luot truy cap giam", "vi sao web giam", "sao web tut", "vi sao web tut", "sao traffic giam", "tai sao click giam", "web dang tut", "sao web minh tut"], "#decay": ["bai rot hang", "bai mat hang", "bai nao rot hang", "bai tut hang", "bai nao dang mat hang"],
    "#striking": ["tu khoa de len top", "tu khoa sap len trang 1", "tu khoa gan len top", "tu khoa hang 11 toi 20", "tu khoa trang 2", "tu nao de len top", "sap len trang 1"],
    "#kwchange": ["tu khoa rot hang", "tu khoa mat hang", "tu khoa len hang"], "#pages": ["trang nao tang", "trang nao rot"],
    "#cannibal": ["nhieu bai cung viet ve mot tu khoa", "2 bai cung tu khoa", "bai giong nhau tranh top", "hai bai tranh nhau", "trung tu khoa", "bai tranh top", "bai an thit nhau"], "#gaps": ["goi y chu de", "goi y bai viet", "chu de chua viet", "nen viet them bai nao", "con thieu bai", "viet bai gi tiep"],
    "#ilinks": ["trang chua co link noi bo", "trang mo coi", "thieu link noi bo", "it link noi bo"], "#lowctr": ["thay ma khong bam", "nhieu nguoi thay khong bam", "hien thi nhieu it click", "nhieu hien thi it click", "khong ai bam vao"]
  };
  /* Câu hỏi đại diện cho ý định số liệu, dùng làm nút khi hỏi lại */
  var IQ = { priority: "Hôm nay nên làm gì?", overview: "Tình hình dự án thế nào?", traffic: "Traffic tăng hay giảm?", pages: "Trang nào đang tụt?", striking: "Từ khóa nào sắp lên top?", decay: "Bài nào đang tụt?", kwchange: "Từ khóa nào tụt hạng?", cannibal: "Bài nào trùng từ khóa?", gaps: "Nên viết bài gì tiếp?", ilinks: "Trang nào ít link nội bộ?", lowctr: "Từ khóa nào nhiều hiển thị ít click?", diagnose: "Vì sao traffic giảm?" };
  var STOP = {}; "la gi cua the nao sao co khong nen lam cho va voi minh toi ban nhu de duoc mot cac nhung o dau thi ma a oi nhe vay hay khi can di cai con day do roi nua luon giup hon qua kieu cach phai muon bi may bao nhieu lau ha nhi u em anh chi mai trong ra vao cung dang moi se da ve tu den toi thay noi dung len chua dang bay gio xong nhien cu nghe biet hieu nho may tam kha sau lai them duoi tren ngay vay do kia no ho ay hoi nhung nen neu vi boi rang thoi het tat ca moi hoac hoac that su".split(" ").forEach(function (w) { STOP[w] = 1; });
  var KEEP = { "noi dung": 1, "nhieu tu": 1, "nhieu chu": 1, "may chu": 1, "may tu": 1 };
  /* Từ chung: chỉ trùng những từ này mà câu còn từ lạ thì không tính là khớp ("hôm nay trời mưa không") */
  var WEAK = {}; "hom nay bai viet trang web thang tuan ngay nam nguoi tot xem hoi gia dung mua ban ten lay tim".split(" ").forEach(function (w) { WEAK[w] = 1; });
  var IX = null;
  function toks(s) { var W = s.split(" ").filter(Boolean), o = [], i; for (i = 0; i < W.length; i++) { if (!STOP[W[i]]) o.push(W[i]); if (i && !(STOP[W[i]] && STOP[W[i - 1]]) || i && KEEP[W[i - 1] + " " + W[i]]) o.push(W[i - 1] + "_" + W[i]); } return o; }
  function abbr(s) { s = s.split(" ").map(function (w) { return ABB.hasOwnProperty(w) ? ABB[w] : w; }).join(" "); PHR.forEach(function (p) { s = s.replace(p[0], p[1]); }); return s; }
  function syn(s) { SYN.forEach(function (p) { s = s.replace(p[0], p[1]); }); return s; }
  function index() {
    if (IX) return IX; var C = [], df = {}, known = {};
    (G.GenoKB || []).forEach(function (e) { C.push({ id: e.id, q: e.q, p: [e.q].concat(e.k, MORE[e.id] || []) }); });
    ((G.GenoData && G.GenoData.INTENTS) || []).forEach(function (it) { if (IQ[it.id]) C.push({ id: "#" + it.id, q: IQ[it.id], p: it.k.concat(MORE["#" + it.id] || []) }); });
    C.forEach(function (c) { var all = {}; c.p = c.p.map(function (p) { var f = syn(abbr(fold(p))); f.split(" ").forEach(function (w) { known[w] = 1; }); var t = toks(f); t.forEach(function (x) { all[x] = 1; }); return { s: f, t: t }; }); c.all = all; Object.keys(all).forEach(function (x) { df[x] = (df[x] || 0) + 1; }); });
    return IX = { C: C, known: known, w: function (x) { var n = df[x] || 0; return (x.indexOf("_") > 0 ? 0.8 : 1) * Math.log(1 + C.length / (n + 1)); } };
  }
  function clean(q) { var I = index(); return abbr(abbr(fold(q)).split(" ").map(function (w) { return fix(w, I.known); }).join(" ")); }
  /* → [{id, q, sc}] điểm 0–1: phần câu hỏi được phủ và mức giống cụm gần nhất */
  function rank1(q) {
    var I = index(), s = syn(clean(q)), T = toks(s), U = {}, tot = 0; T.forEach(function (x) { if (!U[x]) { U[x] = 1; if (x.indexOf("_") < 0) tot += I.w(x); } }); if (!tot) return [];
    var S = " " + s + " ", odd = s.split(" ").some(function (w) { return w.length > 1 && !I.known[w] && !STOP[w] && !/^\d+$/.test(w); });
    /* hỏi về dữ liệu của mình ("mấy trang", "bài nào") nghiêng về số liệu; hỏi khái niệm nghiêng về kho kiến thức */
    var mine = /\b(bai|trang|tu khoa|tu|chu de) nao\b|\bmay (trang|bai|tu khoa)\b/.test(s), def = /\b(la gi|la sao|nghia la)\b/.test(s);
    return I.C.map(function (c) {
      var cov = 0, best = 0; Object.keys(U).forEach(function (x) { if (x.indexOf("_") < 0 && c.all[x]) cov += I.w(x); });
      if (!cov) return { id: c.id, q: c.q, sc: 0 };
      c.p.forEach(function (p) { var a = 0, b = 0, m = 0; p.t.forEach(function (x) { var w = I.w(x); b += w; if (U[x]) m += w; }); Object.keys(U).forEach(function (x) { a += I.w(x); }); var v = b ? 2 * m / (a + b) : 0; if (b && m) v = Math.max(v, 0.75 * m / b * Math.min(1, p.t.length / 3)); if (p.t.length >= 2 && S.indexOf(" " + p.s + " ") >= 0) v = Math.max(v, 0.8 + Math.min(0.2, p.t.length * 0.03)); if (v > best) best = v; });
      var sc = 0.35 * cov / tot + 0.65 * best, num = c.id.charAt(0) === "#";
      if (c.id === "#priority" && !c.p.some(function (p) { return p.s.indexOf(" ") > 0 && S.indexOf(" " + p.s + " ") >= 0; })) sc *= 0.5; /* "hôm nay" một mình không phải hỏi việc */
      if (num ? mine : def) sc += 0.08; else if (num && def) sc -= 0.1;
      if (odd && !Object.keys(U).some(function (x) { return c.all[x] && x.split("_").some(function (w) { return !WEAK[w] && !STOP[w]; }); })) sc *= 0.5;
      return { id: c.id, q: c.q, sc: sc, cov: cov / tot };
    }).filter(function (x) { return x.sc > 0; }).sort(function (a, b) { return b.sc - a.sc; });
  }
  /* Câu dài nhiều vế ("sitemap là gì, web nhỏ có cần không"): chấm cả câu và từng vế, lấy điểm cao nhất; vế phụ bị trừ nhẹ */
  function rank(q) {
    var raw = String(q || ""), P = raw.split(/[,;.!?\n]+(?:\s|$)/).filter(function (x) { return fold(x).split(" ").length >= 2; }), M = {}, O = [];
    [raw].concat(P.length > 1 ? P : []).forEach(function (x, i) { rank1(x).forEach(function (r) { var v = i > 1 ? r.sc * 0.85 : r.sc, m = M[r.id]; if (!m) { M[r.id] = m = { id: r.id, q: r.q, sc: 0, cov: 0 }; O.push(m); } if (v > m.sc) { m.sc = v; m.cov = r.cov; } }); });
    return O.sort(function (a, b) { return b.sc - a.sc; });
  }
  var T = { sure: 0.62, gap: 0.08, maybe: 0.36, cov: 0.5 };
  /* → {go: ứng viên} | {ask: [ứng viên]} | {} */
  function decide(q) {
    var L = rank(q), a = L[0]; if (!a || a.sc < T.maybe) return { list: L };
    var gap = L[1] ? a.sc - L[1].sc : 1;
    if (a.sc < 0.7 && a.cov < 0.25) return { list: L }; /* chỉ trùng một mẩu nhỏ của câu */
    if (a.sc >= T.sure && a.cov >= 0.35 && gap >= 0.2) return { go: a, list: L };
    if (a.sc >= T.sure && a.cov >= T.cov && (!L[1] || a.sc - L[1].sc >= T.gap || a.sc >= 0.85)) return { go: a, list: L };
    return { ask: L.filter(function (x) { return x.sc >= Math.max(T.maybe * 0.8, a.sc * 0.7); }).slice(0, 3), list: L };
  }
  /* Câu nối tiếp: chỉ có chữ hỏi, không có chủ đề */
  var FOL = /^(the |vay |ma |roi )*(vi sao|tai sao|sao|sao vay|sao the|nguyen nhan( la gi)?|ly do( la gi)?|cach sua|sua the nao|sua sao|khac phuc( the nao| sao)?|lam sao|lam the nao|gio lam gi|vay lam gi|chi tiet( hon)?|noi ro( hon)?|vi du|cu the( hon)?)( vay| the| a| ha| nhi| day)*$/;
  function follow(q) { return FOL.test(clean(q)); }
  G.GenoNLU = { clean: clean, rank: rank, stop: STOP, decide: decide, follow: follow, IQ: IQ, T: T, dist: dist };
})(window.GEO = window.GEO || {});
