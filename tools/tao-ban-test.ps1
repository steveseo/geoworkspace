# Tạo bản test một file, có mật khẩu: gộp index.html + assets + src vào một file, mã hóa AES-256 (PBKDF2-SHA256).
# Dùng:  .\tools\tao-ban-test.ps1 -MatKhau "matkhaumoi"
# Kết quả: dist-test\index.html (ghi đè).
# Mặc định (không tham số): gói ĐẦY ĐỦ để gửi test — dist-test\geo-workspace-mvp\ (index.html, assets, src, extension, scanner, README)
#   và dist-test\geo-workspace-mvp.zip. Không kèm HANDOFF.md, checklist, .claude, tools.
# -MotFile: chỉ một file index.html gộp sẵn (thêm -MatKhau "..." để khóa bằng mật khẩu).
param([string]$MatKhau = "", [switch]$MotFile)
$ErrorActionPreference = 'Stop'
if ($MatKhau -and $MatKhau.Length -lt 6) { throw "Mật khẩu nên dài ít nhất 6 ký tự." }
$root = Split-Path -Parent $PSScriptRoot
# Bản test: bỏ kết nối API GA4/GSC (src/gsc.js), thêm src/edition.js (tools/edition-test.js), bỏ accounts.google.com khỏi CSP
function Convert-TestIndex([string]$h, [string]$editionTag) {
  $h = [regex]::Replace($h, '<script src="src/gsc\.js[^"]*"></script>\r?\n?', '')
  $h = [regex]::Replace($h, '(<script src="src/projects\.js)', $editionTag + "`n" + '$1')
  $h = $h.Replace(" https://accounts.google.com/gsi/client", "").Replace(" https://accounts.google.com/gsi/style", "").Replace("frame-src https://accounts.google.com; ", "")
  if ($h.Contains('gsc.js') -or -not $h.Contains($editionTag)) { throw "Không sửa được index.html cho bản test." }
  return $h
}
if (-not $MotFile -and -not $MatKhau) {
  $dist = Join-Path $root 'dist-test'
  if (Test-Path $dist) { Get-ChildItem $dist | Remove-Item -Recurse -Force }
  $pkg = Join-Path $dist 'geo-workspace-mvp'
  New-Item -ItemType Directory -Force $pkg | Out-Null
  foreach ($x in 'index.html', 'manifest.json', 'sw.js', 'changelog.json', 'README.txt', 'assets', 'src', 'extension', 'scanner') { Copy-Item -Recurse (Join-Path $root $x) $pkg }
  Remove-Item (Join-Path $pkg 'src\gsc.js')
  Copy-Item (Join-Path $root 'tools\edition-test.js') (Join-Path $pkg 'src\edition.js')
  $ix = Join-Path $pkg 'index.html'
  $h0 = Convert-TestIndex ([IO.File]::ReadAllText($ix, [Text.Encoding]::UTF8)) '<script src="src/edition.js"></script>'
  [IO.File]::WriteAllText($ix, $h0, (New-Object System.Text.UTF8Encoding($false)))
  $zip = Join-Path $dist 'geo-workspace-mvp.zip'
  Compress-Archive -Path (Join-Path $pkg '*') -DestinationPath $zip
  Remove-Item -Recurse -Force $pkg
  Write-Host ("Đã tạo gói đầy đủ: " + $zip + " (" + [math]::Round((Get-Item $zip).Length / 1MB, 1) + " MB)")
  return
}
$utf8 = New-Object System.Text.UTF8Encoding($false)
function Read-Text($rel) { [IO.File]::ReadAllText((Join-Path $root $rel), [Text.Encoding]::UTF8) }

# 1) Gộp thành một file HTML
$h = Convert-TestIndex (Read-Text 'index.html') '<script src="tools/edition-test.js"></script>'
# ExcelJS được tải khi cần (không có trong index.html); bản một file phải gộp sẵn
$h = $h.Replace('<script src="src/excel.js"></script>', '<script src="src/vendor/exceljs.min.js"></script>' + "`n" + '<script src="src/excel.js"></script>')
$h = [regex]::Replace($h, '<script src="([^"]+)"></script>', [Text.RegularExpressions.MatchEvaluator] {
    param($m) '<script>' + (Read-Text $m.Groups[1].Value).Replace('</script', '<\/script') + "`n</script>" })
$h = $h.Replace('<link rel="stylesheet" href="assets/styles.css">', '<style>' + (Read-Text 'assets/styles.css') + '</style>')
$logo = 'data:image/svg+xml;base64,' + [Convert]::ToBase64String([IO.File]::ReadAllBytes((Join-Path $root 'assets/logo.svg')))
$h = $h.Replace('href="assets/logo.svg"', 'href="' + $logo + '"')

$outDir = Join-Path $root 'dist-test'
New-Item -ItemType Directory -Force $outDir | Out-Null
$out = Join-Path $outDir 'index.html'
if (-not $MatKhau) {
  [IO.File]::WriteAllText($out, $h, $utf8)
  Write-Host ("Đã tạo (không mật khẩu): " + $out + " (" + [math]::Round((Get-Item $out).Length / 1MB, 1) + " MB)")
  return
}

# 2) Mã hóa
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
$salt = New-Object byte[] 16; $rng.GetBytes($salt)
$iv = New-Object byte[] 16; $rng.GetBytes($iv)
$iter = 200000
$kdf = New-Object Security.Cryptography.Rfc2898DeriveBytes($MatKhau, $salt, $iter, [Security.Cryptography.HashAlgorithmName]::SHA256)
$aes = New-Object Security.Cryptography.AesCryptoServiceProvider
$aes.Mode = 'CBC'; $aes.Padding = 'PKCS7'; $aes.Key = $kdf.GetBytes(32); $aes.IV = $iv
$plain = $utf8.GetBytes($h)
$ct = $aes.CreateEncryptor().TransformFinalBlock($plain, 0, $plain.Length)

# 3) Trang nhập mật khẩu
$page = @'
<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>GEO Intelligence Workspace</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f1f5f9;font:16px/1.5 Arial,sans-serif;color:#0f172a}
form{background:#fff;padding:28px 32px;border-radius:14px;box-shadow:0 8px 30px rgba(15,23,42,.12);width:min(360px,calc(100vw - 32px));box-sizing:border-box}
h1{font-size:20px;margin:0 0 14px}input{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;font-size:16px}
button{margin-top:12px;width:100%;padding:10px;border:0;border-radius:8px;background:#0f766e;color:#fff;font-size:16px;cursor:pointer}
#e{color:#b91c1c;font-size:14px;min-height:20px;margin:8px 0 0}</style></head><body>
<form id="f"><h1>GEO Intelligence Workspace</h1><input id="p" type="password" placeholder="Mật khẩu" autofocus autocomplete="current-password"><button>Mở</button><p id="e"></p></form>
<script>
var D="@@D@@",S="@@S@@",V="@@V@@",N=@@N@@;
function b(x){return Uint8Array.from(atob(x),function(c){return c.charCodeAt(0)})}
document.getElementById("f").onsubmit=async function(ev){ev.preventDefault();var e=document.getElementById("e");e.textContent="Đang mở…";
try{var k=await crypto.subtle.importKey("raw",new TextEncoder().encode(document.getElementById("p").value),"PBKDF2",false,["deriveKey"]);
k=await crypto.subtle.deriveKey({name:"PBKDF2",salt:b(S),iterations:N,hash:"SHA-256"},k,{name:"AES-CBC",length:256},false,["decrypt"]);
var t=new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-CBC",iv:b(V)},k,b(D)));
document.open();document.write(t);document.close();}catch(x){e.textContent="Sai mật khẩu.";}};
</script></body></html>
'@
$page = $page.Replace('@@D@@', [Convert]::ToBase64String($ct)).Replace('@@S@@', [Convert]::ToBase64String($salt)).Replace('@@V@@', [Convert]::ToBase64String($iv)).Replace('@@N@@', "$iter")
[IO.File]::WriteAllText($out, $page, $utf8)
Write-Host ("Đã tạo: " + $out + " (" + [math]::Round((Get-Item $out).Length / 1MB, 1) + " MB)")
