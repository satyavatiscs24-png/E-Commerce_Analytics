param(
    [string]$VercelOrigin = "",
    [bool]$ReadOnly = $true,
    [string]$SupabaseUrl = "",
    [string]$AdminEmails = ""
)

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$dataDir = Join-Path $root "data"
$dbFile = Join-Path $dataDir "analytics.duckdb"

if (-not (Test-Path $dbFile)) {
    Write-Warning "Existing DuckDB not found at $dbFile. Backend will initialize from CSV if present."
} else {
    Write-Host "Using existing local DuckDB database: $dbFile" -ForegroundColor Green
}

# Build strict CORS origin list (exact Vercel domain + local Vite dev)
$origins = @("http://localhost:5173", "http://127.0.0.1:5173")
if ($VercelOrigin.Trim() -ne "") {
    $origins = @($VercelOrigin.Trim().TrimEnd("/")) + $origins
}

$env:DATA_DIR = $dataDir
$env:ALLOWED_ORIGINS = ($origins -join ",")
$env:ALLOWED_ORIGIN_REGEX = ""
$env:DUCKDB_THREADS = "4"
$env:STUDIO_READONLY = if ($ReadOnly) { "true" } else { "false" }
$env:SUPABASE_URL = $SupabaseUrl.Trim().TrimEnd("/")
$env:ADMIN_EMAILS = $AdminEmails.Trim()

Write-Host ""
Write-Host "=== Amazon E-Commerce 1M Demo Backend ===" -ForegroundColor Cyan
Write-Host "Bind Address     : http://127.0.0.1:8000 (localhost-only; tunnel required for public access)"
Write-Host "ALLOWED_ORIGINS  : $($env:ALLOWED_ORIGINS)"
Write-Host "STUDIO_READONLY  : $($env:STUDIO_READONLY)"
Write-Host "SUPABASE_URL     : $(if ($env:SUPABASE_URL) { $env:SUPABASE_URL } else { '<not set - writes fail closed>' })"
Write-Host "ADMIN_EMAILS     : $(if ($env:ADMIN_EMAILS) { '<configured>' } else { '<not set - writes fail closed>' })"
Write-Host ""
Write-Host "Next steps in a SECOND PowerShell terminal:" -ForegroundColor Yellow
Write-Host "  1. Run: cloudflared tunnel --url http://127.0.0.1:8000"
Write-Host "  2. Copy the https://*.trycloudflare.com URL into Vercel -> VITE_API_BASE_URL and Redeploy."
Write-Host "  3. After your demo, press Ctrl+C in BOTH terminals to close public access and flush DuckDB."
Write-Host ""

Set-Location $root
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --workers 1
