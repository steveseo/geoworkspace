/* 22/12/2026: sao lưu lên Google Drive của người dùng (docs/SAO-LUU-DRIVE.md). Quyền drive.file: chỉ thấy file do app tạo. Không tự xóa file. */
(function () {
  var GEO = window.GEO = window.GEO || {}, API = "https://www.googleapis.com/drive/v3/files", UP = "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name";
  var FOLDER = "GEO Workspace", DIR = "application/vnd.google-apps.folder";
  function json(r) { return r.json(); }
  function list(q, more) { return GEO.GSC.raw("drive", API + "?spaces=drive&q=" + encodeURIComponent(q) + "&fields=" + encodeURIComponent("files(id,name,createdTime,size,appProperties)") + "&orderBy=createdTime%20desc&pageSize=" + (more || 1)).then(json).then(function (j) { return j.files || []; }); }
  function folder() {
    return list("mimeType='" + DIR + "' and name='" + FOLDER + "' and trashed=false").then(function (f) {
      if (f.length) return f[0].id;
      return GEO.GSC.raw("drive", API + "?fields=id", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: FOLDER, mimeType: DIR }) }).then(json).then(function (j) { return j.id; });
    });
  }
  /* appProperties: tối đa 124 byte mỗi mục (khóa + giá trị) nên cắt tên dự án */
  function cut(s, max) { s = String(s || ""); while (new TextEncoder().encode(s).length > max) s = s.slice(0, -1); return s; }
  function form(b, dir, sep) {
    var p = (b.manifest && b.manifest.project_name) || "";
    return "--" + sep + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" + JSON.stringify({ name: b.name, parents: [dir], mimeType: "application/json", appProperties: { geo: "1", pj: cut(p, 110) } }) +
      "\r\n--" + sep + "\r\nContent-Type: application/json\r\n\r\n" + b.text + "\r\n--" + sep + "--";
  }
  function upload(b) {
    var sep = "geo" + Math.random().toString(36).slice(2) + Date.now().toString(36);
    return folder().then(function (dir) { return GEO.GSC.raw("drive", UP, { method: "POST", headers: { "Content-Type": "multipart/related; boundary=" + sep }, body: new Blob([form(b, dir, sep)]) }); }).then(json);
  }
  function backups() { return list("appProperties has { key='geo' and value='1' } and trashed=false", 50); }
  function read(id) { return GEO.GSC.raw("drive", API + "/" + encodeURIComponent(id) + "?alt=media").then(function (r) { return r.text(); }); }
  /* Đến hạn tự sao lưu: đã bật, và chưa có bản nào hoặc đủ số ngày kèm có thay đổi */
  function due(c, changes, now) {
    if (!c || !c.on) return false; if (!c.at) return true;
    return (now || Date.now()) - Date.parse(c.at) >= (c.days || 7) * 864e5 && changes > 0;
  }
  function why(e) {
    var s = String((e && e.message) || e || "");
    if (/has not been used|is disabled|accessNotConfigured|SERVICE_DISABLED/i.test(s)) return "Google Cloud chưa bật Google Drive API. Bật xong chờ vài phút rồi thử lại.";
    if (/insufficient|scope|access_denied/i.test(s)) return "Chưa có quyền lưu file lên Drive. Bấm lại và đánh dấu ô cho phép khi Google hỏi.";
    if (/quota|storage/i.test(s)) return "Drive của bạn đã đầy. Dọn bớt rồi thử lại.";
    if (/popup_failed|popup.*block/i.test(s)) return "Trình duyệt chặn cửa sổ đăng nhập. Cho phép cửa sổ bật lên rồi bấm lại.";
    if (/Failed to fetch|NetworkError/i.test(s)) return "Mất kết nối mạng. Thử lại sau.";
    return s || "Không rõ lỗi.";
  }
  GEO.Drive = { upload: upload, backups: backups, read: read, due: due, why: why, form: form, cut: cut, FOLDER: FOLDER };
})();
