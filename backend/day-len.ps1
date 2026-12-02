# =============================================================
# ĐẨY CODE BACKEND LÊN GOOGLE APPS SCRIPT (không cần copy dán tay)
#   .\day-len.ps1 test    → đẩy lên Google Sheet BẢN TEST
#   .\day-len.ps1 chinh   → đẩy lên Google Sheet BẢN CHÍNH (web cho khách)
# Cần cài 1 lần: Node.js, rồi  npm install -g @google/clasp  và  clasp login
# =============================================================
param(
  [Parameter(Mandatory = $true)]
  [ValidateSet("test", "chinh")]
  [string]$Ban
)
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

$cauHinh = "clasp-$Ban.json"
if ((Get-Content $cauHinh -Raw) -match "DAN-SCRIPT-ID") { throw "Chưa điền Script ID trong $cauHinh (xem backend\README.md)." }
$ma = (Get-Content "trien-khai.json" -Raw | ConvertFrom-Json).$Ban
if ($ma -match "DAN-DEPLOYMENT-ID") { throw "Chưa điền Deployment ID bản '$Ban' trong trien-khai.json (xem backend\README.md)." }

if ($Ban -eq "chinh") {
  $xacNhan = Read-Host "Đẩy lên BẢN CHÍNH (khách đang dùng)? Gõ 'co' để tiếp tục"
  if ($xacNhan -ne "co") { Write-Host "Đã hủy."; exit 1 }
}

Copy-Item $cauHinh ".clasp.json" -Force
try {
  Write-Host "1/2 Đẩy code lên Apps Script ($Ban)..." -ForegroundColor Cyan
  clasp push --force
  if ($LASTEXITCODE -ne 0) { throw "clasp push lỗi" }

  Write-Host "2/2 Tạo phiên bản mới cho Ứng dụng web (giữ nguyên link)..." -ForegroundColor Cyan
  $moTa = "Ban $Ban " + (Get-Date -Format "yyyy-MM-dd HH:mm")
  clasp deploy -i $ma -d $moTa
  if ($LASTEXITCODE -ne 0) { throw "clasp deploy lỗi" }

  Write-Host "Xong! Backend '$Ban' đã chạy bản mới." -ForegroundColor Green
}
finally {
  Remove-Item ".clasp.json" -ErrorAction SilentlyContinue   # tránh lần sau đẩy nhầm bản
}
