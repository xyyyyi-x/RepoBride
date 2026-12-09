param(
    [int]$BackendPort = 8000,
    [int]$FrontendPort = 3000
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $root "backend"
$frontend = Join-Path $root "frontend"
$data = Join-Path $root ".data"
$python = Join-Path $backend ".venv\Scripts\python.exe"
$hfHome = Join-Path $data "hf"

if (-not (Test-Path $python)) {
    throw "未找到 backend/.venv。请先安装 backend/requirements.txt 与 requirements-local-embedding.txt。"
}
if (-not (Test-Path (Join-Path $frontend "node_modules"))) {
    throw "未找到 frontend/node_modules。请先在 frontend 目录执行 npm install。"
}

New-Item -ItemType Directory -Path $data -Force | Out-Null

$env:HF_HOME = $hfHome
$env:HF_HUB_OFFLINE = "1"
$env:TRANSFORMERS_OFFLINE = "1"
$env:TOKENIZERS_PARALLELISM = "false"
$env:NEXT_PUBLIC_API_BASE_URL = "http://localhost:$BackendPort"

$backendProcess = Start-Process -FilePath $python `
    -ArgumentList @("-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "$BackendPort") `
    -WorkingDirectory $backend `
    -RedirectStandardOutput (Join-Path $data "repobride-backend.out.log") `
    -RedirectStandardError (Join-Path $data "repobride-backend.err.log") `
    -WindowStyle Hidden -PassThru

for ($i = 0; $i -lt 60; $i++) {
    try {
        Invoke-RestMethod -Uri "http://127.0.0.1:$BackendPort/health" -TimeoutSec 2 | Out-Null
        break
    } catch {
        Start-Sleep -Milliseconds 500
    }
}

$frontendProcess = Start-Process -FilePath "npm.cmd" `
    -ArgumentList @("run", "dev", "--", "-p", "$FrontendPort") `
    -WorkingDirectory $frontend `
    -RedirectStandardOutput (Join-Path $data "repobride-frontend.out.log") `
    -RedirectStandardError (Join-Path $data "repobride-frontend.err.log") `
    -WindowStyle Hidden -PassThru

Write-Host "RepoBride backend:  http://localhost:$BackendPort"
Write-Host "RepoBride frontend: http://localhost:$FrontendPort"
Write-Host "Backend PID: $($backendProcess.Id)  Frontend PID: $($frontendProcess.Id)"
