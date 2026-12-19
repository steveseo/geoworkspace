/* Lời thường cho người đọc (02/12/2026) — CHỈ để hiển thị, không đổi phương pháp hay bộ tiêu chí.
   GEO.PLAIN[code] = { ok: kết luận khi Đạt, bad: kết luận khi Chưa đạt, why: nghĩa là gì / vì sao quan trọng (một câu, không thuật ngữ) }
   GEO.GLOSS: thuật ngữ → giải thích một câu; GEO.gloss(html) gắn chú thích rê chuột cho thuật ngữ trong đoạn đã escape.
   Thêm tiêu chí mới: thêm một dòng ở đây (thiếu thì app dùng tiêu đề gốc). */
window.GEO = window.GEO || {};
(function () {
  "use strict";
  var P = {
    "CRW-01": ["Google và AI vào được website, không bị chặn nhầm", "File robots.txt đang chặn hoặc không truy cập được", "robots.txt là “biển chỉ dẫn” cho bot; chặn nhầm thì Google và AI không đọc được trang."],
    "CRW-02": ["Không trang quan trọng nào bị ẩn khỏi Google", "Có trang quan trọng đang bị ẩn khỏi Google (noindex)", "Trang gắn noindex sẽ không xuất hiện trên Google và câu trả lời AI."],
    "CRW-03": ["Sitemap đầy đủ, đúng chuẩn", "Sitemap thiếu, hỏng hoặc chứa URL sai", "Sitemap là danh mục trang gửi cho Google; thiếu hoặc sai thì trang mới chậm được biết tới."],
    "CRW-04": ["Trang quan trọng mở thẳng, không chuyển hướng vòng vèo", "Có trang lỗi hoặc chuyển hướng nhiều bước", "Mỗi lần chuyển hướng làm chậm và có thể khiến bot bỏ cuộc giữa chừng."],
    "CRW-05": ["Bot tìm kiếm của AI được vào website", "Đang chặn bot tìm kiếm của AI", "Chặn bot tìm kiếm của ChatGPT, Perplexity… thì website không được trích dẫn trong câu trả lời AI."],
    "CRW-06": ["Đã quyết định rõ việc cho AI dùng nội dung để huấn luyện", "Chưa có quyết định rõ về bot huấn luyện AI", "Đây là lựa chọn kinh doanh: cho hay không cho AI học nội dung, tách riêng với việc xuất hiện trên AI."],
    "CRW-07": ["Mỗi nội dung có một địa chỉ chính thống", "Địa chỉ chính thống (canonical) bị lệch hoặc mâu thuẫn", "Canonical sai khiến Google chọn nhầm trang để hiển thị, chia nhỏ sức mạnh của trang."],
    "CRW-08": ["Không bị Google phạt, không có cảnh báo bảo mật", "Có cảnh báo phạt hoặc bảo mật trong Search Console", "Bị phạt hoặc có mã độc thì trang bị hạ hoặc ẩn khỏi kết quả tìm kiếm."],
    "ACC-01": ["Nội dung đọc được ngay, không phụ thuộc JavaScript", "Nội dung chỉ hiện sau khi chạy JavaScript", "Nhiều bot AI không chạy JavaScript; nội dung ẩn sau JavaScript coi như không tồn tại với chúng."],
    "ACC-02": ["Nội dung không bị popup che hay khóa sau đăng nhập", "Nội dung bị popup che hoặc khóa", "Popup che kín trang làm người đọc khó chịu và bot không thấy nội dung chính."],
    "ACC-03": ["Thông tin quan trọng ở dạng chữ, ảnh có mô tả", "Thông tin nằm trong ảnh, ảnh thiếu mô tả", "Máy đọc chữ tốt, đọc ảnh kém; thông tin chỉ có trong ảnh sẽ bị bỏ qua."],
    "ACC-04": ["Dùng tốt trên điện thoại", "Trang khó dùng trên điện thoại", "Google đánh giá website chủ yếu qua bản điện thoại."],
    "ACC-05": ["Toàn bộ website dùng kết nối an toàn (HTTPS)", "Còn trang dùng kết nối không an toàn (HTTP)", "Trình duyệt cảnh báo “không an toàn”, làm giảm lòng tin của khách và Google."],
    "STR-01": ["Mỗi trang có tiêu đề chính rõ ràng", "Tiêu đề trang thiếu hoặc lộn xộn", "Tiêu đề rõ giúp Google và AI hiểu trang nói về gì, chia đúng từng phần."],
    "STR-02": ["Mỗi trang có tiêu đề và mô tả tìm kiếm riêng", "Tiêu đề hoặc mô tả tìm kiếm bị trùng, thiếu", "Đây là dòng chữ khách thấy trên Google; trùng lặp làm khách không phân biệt được trang."],
    "STR-03": ["Câu hỏi chính được trả lời ngay đầu trang", "Câu trả lời bị chìm sâu trong bài", "AI ưu tiên trích đoạn trả lời thẳng, ngắn gọn ở đầu phần nội dung."],
    "STR-04": ["Thông số, so sánh trình bày bằng bảng/danh sách", "Thông số đang viết thành đoạn văn dày", "Bảng và danh sách giúp khách đọc nhanh và AI trích chính xác."],
    "STR-05": ["Mỗi trang một chủ đề, địa chỉ dễ đọc", "Trang lẫn nhiều chủ đề hoặc địa chỉ khó đọc", "Một trang một chủ đề giúp trang lên đúng từ khóa, không giẫm chân trang khác."],
    "ORG-01": ["Website đã khai báo thông tin doanh nghiệp cho máy đọc", "Chưa khai báo thông tin doanh nghiệp (schema Organization)", "Khai báo giúp Google và AI nhận đúng tên, logo, liên hệ của doanh nghiệp."],
    "ORG-02": ["Tên, logo khai báo khớp với trang", "Tên, logo khai báo lệch với trang", "Thông tin lệch nhau làm máy không chắc đâu là thông tin đúng."],
    "ORG-03": ["Doanh nghiệp có một mã nhận diện cố định", "Doanh nghiệp chưa có mã nhận diện cố định (@id)", "Mã cố định giúp máy hiểu mọi trang đang nói về cùng một doanh nghiệp."],
    "ORG-04": ["Có trang Giới thiệu và Liên hệ dễ tìm", "Thiếu hoặc khó tìm trang Giới thiệu, Liên hệ", "Khách và Google dựa vào hai trang này để tin doanh nghiệp có thật."],
    "ORG-05": ["Tên pháp lý khớp giấy đăng ký", "Tên pháp lý chưa khớp giấy đăng ký", "Tên khớp hồ sơ nhà nước giúp xác minh doanh nghiệp có thật."],
    "BRD-01": ["Thương hiệu dùng một tên thống nhất", "Tên thương hiệu viết nhiều kiểu khác nhau", "Nhiều cách viết khiến AI tưởng là nhiều thương hiệu khác nhau."],
    "BRD-02": ["Đã kiểm tra không trùng tên với đơn vị khác", "Chưa kiểm tra trùng tên với đơn vị khác", "Trùng tên dễ khiến AI lẫn thông tin của bạn với người khác."],
    "BRD-03": ["Thương hiệu gắn rõ với doanh nghiệp", "Thương hiệu chưa gắn với doanh nghiệp", "Máy cần biết thương hiệu này thuộc công ty nào."],
    "PRD-01": ["Trang sản phẩm khai báo đủ tên, giá cho máy đọc", "Trang sản phẩm thiếu khai báo sản phẩm, giá", "Khai báo đúng giúp sản phẩm hiện giá, tình trạng hàng trên Google và AI."],
    "PRD-02": ["Giá và tình trạng hàng khai báo khớp trang", "Giá hoặc tình trạng hàng khai báo lệch trang", "Giá lệch có thể bị Google phạt và làm khách mất lòng tin."],
    "PRD-03": ["Sản phẩm có thương hiệu và mã sản phẩm", "Sản phẩm thiếu thương hiệu hoặc mã", "Mã sản phẩm giúp máy nhận đúng model khi khách hỏi."],
    "PRD-04": ["Đánh giá sao chỉ dùng khi có thật", "Đánh giá sao khai báo không có thật hoặc không hiển thị", "Đánh giá giả là vi phạm, có thể bị Google phạt."],
    "SVC-01": ["Mỗi dịch vụ chính có trang riêng", "Dịch vụ chưa có trang riêng", "Trang riêng giúp khách tìm đúng dịch vụ và AI trả lời cụ thể."],
    "SVC-02": ["Dịch vụ nêu rõ phạm vi và khu vực", "Mô tả dịch vụ chưa rõ phạm vi, khu vực", "Khách và AI cần biết bạn làm gì, cho ai, ở đâu."],
    "SVC-03": ["Dịch vụ khai báo cho máy đọc khớp nội dung", "Khai báo dịch vụ thiếu hoặc lệch nội dung", "Khai báo đúng giúp máy hiểu dịch vụ và khu vực phục vụ."],
    "PER-01": ["Người chủ chốt có hồ sơ thật", "Thiếu hồ sơ người chủ chốt", "Người thật, chuyên môn thật làm tăng độ tin cậy của doanh nghiệp."],
    "PER-02": ["Chức danh khớp với nguồn bên ngoài", "Chức danh lệch với nguồn bên ngoài", "Thông tin lệch làm máy nghi ngờ độ chính xác."],
    "PER-03": ["Liên kết hồ sơ cá nhân đúng người", "Liên kết hồ sơ cá nhân sai người", "Liên kết sai làm AI ghép nhầm thông tin."],
    "AUT-01": ["Bài viết ghi tên tác giả thật", "Bài viết chưa có tác giả thật", "Tác giả thật giúp Google đánh giá bài có người chịu trách nhiệm."],
    "AUT-02": ["Tác giả khai báo khớp tên hiển thị", "Tác giả khai báo lệch tên hiển thị", "Hai thông tin phải khớp thì máy mới tin."],
    "AUT-03": ["Có trang giới thiệu tác giả", "Chưa có trang giới thiệu tác giả", "Trang tác giả cho thấy người viết có chuyên môn."],
    "LOC-01": ["Địa chỉ, số điện thoại viết thống nhất", "Địa chỉ hoặc số điện thoại viết không thống nhất", "Mỗi nơi một kiểu khiến Google không chắc đâu là thông tin đúng."],
    "LOC-02": ["Tách rõ trụ sở và khu vực phục vụ", "Chưa tách trụ sở và khu vực phục vụ", "Giúp khách ở tỉnh khác biết bạn có phục vụ họ không."],
    "LBZ-01": ["Hồ sơ Google Maps đã xác minh", "Hồ sơ Google Maps chưa xác minh", "Hồ sơ xác minh là nguồn chính để Google và AI trả lời về địa chỉ, giờ mở cửa."],
    "LBZ-02": ["Tên, địa chỉ, điện thoại khớp ở mọi nơi", "Tên, địa chỉ, điện thoại lệch giữa các nơi", "Thông tin lệch giữa web, Maps, danh bạ làm giảm thứ hạng tìm kiếm địa phương."],
    "LBZ-03": ["Không có hồ sơ trùng trên Maps", "Có hồ sơ trùng trên Maps", "Hồ sơ trùng chia nhỏ đánh giá và làm khách nhầm."],
    "LBZ-04": ["Tên trên Maps đúng tên thật", "Tên trên Maps đang nhồi từ khóa", "Nhồi từ khóa vi phạm quy định, có thể bị khóa hồ sơ."],
    "SOC-01": ["Mạng xã hội khai báo đều là tài khoản thật đang hoạt động", "Có tài khoản mạng xã hội bỏ hoang hoặc không phải của bạn", "Tài khoản sai làm AI lấy thông tin cũ hoặc của người khác."],
    "SOC-02": ["Thông tin trên mạng xã hội thống nhất", "Thông tin trên mạng xã hội không thống nhất", "Mỗi nơi một kiểu khiến khách và AI không chắc thông tin nào đúng."],
    "SOC-03": ["Website và mạng xã hội liên kết qua lại", "Website và mạng xã hội chưa liên kết qua lại", "Liên kết hai chiều chứng minh các tài khoản đều là của bạn."],
    "REL-01": ["Các trang dùng chung một mã nhận diện doanh nghiệp", "Doanh nghiệp bị khai báo lặp, không dùng chung mã", "Khai báo lặp khiến máy tưởng có nhiều doanh nghiệp."],
    "REL-02": ["Không có quan hệ mâu thuẫn", "Có quan hệ mâu thuẫn (công ty mẹ, người sáng lập…)", "Thông tin mâu thuẫn làm AI trả lời sai."],
    "EXT-01": ["Được nguồn độc lập uy tín nhắc tới", "Chưa có nguồn độc lập uy tín nhắc tới", "Báo chí, hiệp hội nhắc tới là bằng chứng mạnh nhất để AI tin bạn."],
    "EXT-02": ["Có mục Wikidata/Knowledge Panel", "Chưa có mục Wikidata/Knowledge Panel", "Chỉ cần khi doanh nghiệp đủ nổi bật; không tạo chỉ để làm SEO."],
    "AIM-01": ["Đã ghi lại cách AI mô tả thương hiệu", "Chưa ghi lại cách AI mô tả thương hiệu", "Biết AI đang nói gì về bạn mới sửa được thông tin sai."],
    "QLT-01": ["Nội dung nguyên bản, hữu ích", "Có trang mỏng hoặc trùng nội dung", "Trang mỏng, trùng lặp kéo chất lượng cả website xuống."],
    "QLT-02": ["Số liệu quan trọng có nguồn", "Số liệu, tuyên bố thiếu nguồn", "AI và khách tin hơn khi số liệu có nguồn kiểm chứng."],
    "QLT-03": ["Ngày đăng, ngày cập nhật hiển thị đúng", "Ngày đăng hoặc cập nhật thiếu, sai", "Ngày rõ ràng giúp AI biết thông tin còn mới hay đã cũ."],
    "QLT-04": ["Thông tin sản phẩm, dịch vụ đầy đủ và thống nhất", "Thông tin sản phẩm, dịch vụ thiếu hoặc lệch nhau", "Thông tin lệch giữa các trang làm khách và AI không biết tin trang nào."],
    "QLT-05": ["Có dữ liệu, nội dung riêng không ai có", "Chưa có dữ liệu, nội dung riêng", "Dữ liệu riêng là lý do để AI trích dẫn bạn thay vì đối thủ."],
    "EEA-01": ["Chính sách bảo hành, đổi trả… công khai, dễ tìm", "Thiếu hoặc khó tìm trang chính sách", "Chính sách rõ ràng là tín hiệu tin cậy cho khách và Google."],
    "EEA-02": ["Nội dung có kinh nghiệm thực tế", "Nội dung chung chung, thiếu kinh nghiệm thật", "Ảnh thật, dự án thật cho thấy bạn thật sự làm nghề."],
    "EEA-03": ["Nội dung nhạy cảm có chuyên gia duyệt", "Nội dung nhạy cảm chưa có chuyên gia duyệt", "Nội dung về sức khỏe, tài chính, an toàn cần người có chuyên môn chịu trách nhiệm."],
    "EEA-04": ["Giải thưởng, chứng nhận đều có bằng chứng", "Giải thưởng, chứng nhận thiếu bằng chứng", "Tuyên bố không kiểm chứng được làm giảm độ tin cậy."],
    "EEA-05": ["Không có kết quả tiêu cực nổi bật khi tìm tên thương hiệu", "Có kết quả tiêu cực khi tìm tên thương hiệu", "AI có thể nhắc lại thông tin tiêu cực khi khách hỏi về bạn."],
    "INT-01": ["Mỗi nhóm câu hỏi quan trọng đều có trang đáp ứng", "Còn nhóm câu hỏi chưa có trang đáp ứng", "Không có trang phù hợp thì khách tìm sẽ gặp đối thủ."],
    "INT-02": ["Có nội dung trả lời câu hỏi thật của khách", "Thiếu nội dung trả lời câu hỏi thường gặp", "AI hay trích đoạn hỏi – đáp để trả lời khách."],
    "INT-03": ["Có nội dung giúp khách so sánh, chọn mua", "Thiếu nội dung so sánh, hướng dẫn chọn", "Khách đang cân nhắc thường hỏi AI “nên chọn loại nào”."],
    "INT-04": ["Có trang cho từng khu vực phục vụ", "Thiếu trang cho khu vực phục vụ", "Khách tìm theo địa phương cần thấy bạn phục vụ khu vực của họ."],
    "SD-01": ["Khai báo dữ liệu cấu trúc không có lỗi", "Khai báo dữ liệu cấu trúc bị lỗi", "Khai báo lỗi thì máy bỏ qua toàn bộ khối đó."],
    "SD-02": ["Dữ liệu khai báo khớp nội dung hiển thị", "Dữ liệu khai báo lệch nội dung hiển thị", "Khai báo sai sự thật có thể bị Google phạt."],
    "SD-03": ["Mỗi loại trang dùng đúng kiểu khai báo", "Trang thiếu kiểu khai báo phù hợp", "Đúng kiểu (sản phẩm, bài viết…) giúp máy hiểu trang là gì."],
    "SD-04": ["Trang có khai báo đường dẫn phân cấp", "Thiếu khai báo đường dẫn phân cấp (breadcrumb)", "Breadcrumb giúp Google hiển thị vị trí trang trong website."],
    "SD-05": ["Đã ghi nhận ảnh hưởng của dữ liệu cấu trúc tới AI", "Chưa ghi nhận ảnh hưởng của dữ liệu cấu trúc tới AI", "Chỉ là quan sát, không kết luận nhân quả."],
    "LNK-01": ["Trang quan trọng đều được liên kết tới", "Có trang quan trọng không được liên kết tới", "Trang không ai trỏ tới thì bot khó tìm thấy và đánh giá thấp."],
    "LNK-02": ["Chữ liên kết mô tả rõ trang đích", "Còn chữ liên kết chung chung (“xem thêm”, “tại đây”)", "Chữ liên kết rõ nghĩa giúp máy hiểu trang đích nói về gì."],
    "LNK-03": ["Liên kết dùng thẻ chuẩn, bot đi theo được", "Có liên kết bot không đi theo được", "Liên kết chỉ chạy bằng JavaScript thì bot không đi tiếp được."],
    "LNK-04": ["Không có liên kết nội bộ hỏng", "Có liên kết nội bộ hỏng hoặc vòng vèo", "Link hỏng làm khách bực và lãng phí lượt thu thập của bot."],
    "LNK-05": ["Menu phản ánh đúng cấu trúc chủ đề", "Menu chưa phản ánh cấu trúc chủ đề", "Menu rõ giúp khách và bot hiểu website có những mảng nào."],
    "LNK-06": ["Link quảng cáo gắn nhãn đúng", "Link quảng cáo chưa gắn nhãn", "Không gắn nhãn link quảng cáo là vi phạm quy định của Google."],
    "PRF-01": ["Trang hiển thị nội dung chính nhanh", "Trang hiển thị nội dung chính chậm", "Trang chậm làm khách bỏ đi và bị Google đánh giá thấp."],
    "PRF-02": ["Trang phản hồi nhanh khi bấm, chạm", "Trang phản hồi chậm khi bấm, chạm", "Bấm mà trang chậm phản ứng làm khách khó chịu."],
    "PRF-03": ["Bố cục trang ổn định, không nhảy", "Bố cục trang bị nhảy khi tải", "Bố cục nhảy làm khách bấm nhầm, bị Google trừ điểm."],
    "PRF-04": ["Máy chủ ổn định khi bot truy cập", "Máy chủ lỗi hoặc chậm khi bot truy cập", "Máy chủ lỗi thì bot bỏ qua trang, trang chậm được cập nhật."]
  };
  var PLAIN = {}; Object.keys(P).forEach(function (k) { PLAIN[k] = { ok: P[k][0], bad: P[k][1], why: P[k][2] }; });

  /* Từ điển thuật ngữ: [biểu thức tìm, giải thích] */
  var GL = [
    ["noindex", "Thẻ báo Google đừng đưa trang này lên kết quả tìm kiếm."],
    ["X-Robots-Tag", "Lệnh chặn lập chỉ mục gửi kèm phản hồi máy chủ, tác dụng như noindex."],
    ["canonical", "Địa chỉ “chính thống” của một nội dung, khi cùng nội dung có nhiều địa chỉ."],
    ["sitemap", "Danh mục các trang của website, gửi cho Google để tìm trang nhanh hơn."],
    ["robots\\.txt", "File “biển chỉ dẫn” cho bot: được vào đâu, không được vào đâu."],
    ["snippet", "Đoạn trích nội dung hiện dưới tiêu đề trên Google hoặc trong câu trả lời AI."],
    ["trích đoạn", "Đoạn nội dung Google hoặc AI lấy ra để hiển thị, trả lời."],
    ["schema", "Khai báo dữ liệu theo chuẩn chung để máy hiểu trang (sản phẩm, doanh nghiệp…)."],
    ["JSON-LD", "Cách viết khai báo schema phổ biến nhất, nằm ẩn trong mã trang."],
    ["sameAs", "Danh sách link hồ sơ chính chủ của bạn ở nơi khác (Facebook, YouTube…)."],
    ["@id", "Mã nhận diện cố định cho một thực thể, dùng chung giữa các trang."],
    ["Crawl-delay", "Yêu cầu bot nghỉ giữa hai lần tải trang."],
    ["Deep Crawl", "Quét sâu: đọc cả nội dung, schema, cấu trúc; chạy JavaScript khi cần."],
    ["Fast Crawl", "Quét nhanh: chỉ kiểm tra kỹ thuật (mã trạng thái, chỉ mục, liên kết)."],
    ["breadcrumb", "Dòng đường dẫn “Trang chủ › Danh mục › Trang” cho biết vị trí trang."],
    ["anchor", "Chữ bấm được của một liên kết."],
    ["alt", "Mô tả bằng chữ của ảnh, để máy và người khiếm thị hiểu ảnh."],
    ["HTTPS", "Kết nối mã hóa, an toàn; trình duyệt hiện biểu tượng ổ khóa."],
    ["LCP", "Thời gian hiện phần nội dung lớn nhất của trang (nên ≤ 2,5 giây)."],
    ["INP", "Độ trễ khi bấm, chạm trên trang (nên ≤ 200 ms)."],
    ["CLS", "Mức bố cục bị nhảy khi tải (nên ≤ 0,1)."],
    ["NAP", "Tên, địa chỉ, số điện thoại của doanh nghiệp."],
    ["Search Console", "Công cụ của Google để xem website trên Google Tìm kiếm."],
    ["H1", "Tiêu đề chính của trang; mỗi trang nên có đúng một."]
  ];
  var GLRE = GL.map(function (g) { return [new RegExp("(^|[^\\w@-])(" + g[0] + ")(?![\\w-])", "gi"), g[1]]; });
  /* Gắn chú thích cho lần xuất hiện ĐẦU TIÊN của mỗi thuật ngữ trong đoạn đã escape (không chạm vào thẻ HTML) */
  function gloss(html) {
    var parts = String(html || "").split(/(<[^>]+>)/), used = {};
    return parts.map(function (p) {
      if (!p || p.charAt(0) === "<") return p;
      GLRE.forEach(function (g, i) { if (used[i]) return; p = p.replace(g[0], function (m, pre, term) { if (used[i]) return m; used[i] = 1; return pre + "\u0001" + i + "\u0002" + term + "\u0003"; }); });
      return p.replace(/\u0001(\d+)\u0002([^\u0003]*)\u0003/g, function (m, i, term) { return '<abbr class="gl" tabindex="0" title="' + GL[+i][1].replace(/"/g, "&quot;") + '">' + term + "</abbr>"; });
    }).join("");
  }
  GEO.PLAIN = PLAIN; GEO.GLOSS = GL; GEO.gloss = gloss;
})();
