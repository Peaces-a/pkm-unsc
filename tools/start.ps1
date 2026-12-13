param([switch]$DryRun)

$ErrorActionPreference = 'Stop'
try {
  [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
  $OutputEncoding = [System.Text.Encoding]::UTF8
} catch {}
$ProgressPreference = 'SilentlyContinue'
try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 } catch {}

# ---------- 镜像配置（阿里云 / npmmirror） ----------
$REGISTRY_MIRROR = 'https://registry.npmmirror.com'
$REGISTRY_OFFICIAL = 'https://registry.npmjs.org'
$NODE_MIRROR = 'https://registry.npmmirror.com/-/binary/node'
$NODE_OFFICIAL = 'https://nodejs.org/dist'

$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root

# 优先使用项目内置的便携版 Node，其次使用系统安装的 Node
$portableNode = Join-Path $PSScriptRoot 'node'
$portableNodeExe = Join-Path $portableNode 'node.exe'
$env:PATH = "$env:PATH;C:\Program Files\nodejs"
if (Test-Path -LiteralPath $portableNodeExe) {
  $env:PATH = "$portableNode;$env:PATH"
}

Write-Host "============================================================" -ForegroundColor DarkGray
Write-Host "  PKMUN 通用会议主持系统" -ForegroundColor White
Write-Host "  安理会模式 / 通用模式 二合一" -ForegroundColor DarkGray
Write-Host "============================================================" -ForegroundColor DarkGray
Write-Host ""

function Test-Node {
  return [bool](Get-Command node -ErrorAction SilentlyContinue)
}

# ---------- 1/3 环境准备 ----------
if (-not (Test-Node)) {
  if ($DryRun) {
    Write-Host "[DRY-RUN] 未检测到 Node.js，将从阿里云镜像下载便携版到 tools\node" -ForegroundColor DarkGray
  } else {
    Write-Host "[0/3] 未检测到 Node.js，正在从阿里云镜像下载便携版（无需管理员权限）..." -ForegroundColor Yellow
    try {
      $arch = switch ($env:PROCESSOR_ARCHITECTURE) {
        'ARM64' { 'win-arm64' }
        'x86'   { 'win-x86' }
        default { 'win-x64' }
      }

      # 版本列表：优先镜像，失败回退官方
      $version = 'v22.14.0'
      foreach ($src in @("$NODE_MIRROR/index.json", "$NODE_OFFICIAL/index.json")) {
        try {
          $index = Invoke-RestMethod -Uri $src -UseBasicParsing -TimeoutSec 30
          $lts = $index | Where-Object { $_.lts } | Select-Object -First 1
          if ($lts -and $lts.version) { $version = $lts.version; break }
        } catch {}
      }

      $file = "node-$version-$arch"
      $zipPath = Join-Path $PSScriptRoot "$file.zip"
      $tmpDir = Join-Path $PSScriptRoot 'node-tmp'

      # 下载：优先阿里云镜像，失败回退官方
      $urls = @("$NODE_MIRROR/$version/$file.zip", "$NODE_OFFICIAL/$version/$file.zip")
      $downloaded = $false
      foreach ($u in $urls) {
        try {
          Write-Host "  下载：$u" -ForegroundColor DarkGray
          Invoke-WebRequest -Uri $u -OutFile $zipPath -UseBasicParsing -TimeoutSec 600
          $downloaded = $true
          break
        } catch {
          Write-Host "  该源不可用：$($_.Exception.Message)" -ForegroundColor DarkGray
        }
      }
      if (-not $downloaded) { throw '所有下载源均不可用' }

      if (Test-Path -LiteralPath $tmpDir) { Remove-Item -LiteralPath $tmpDir -Recurse -Force }
      Expand-Archive -LiteralPath $zipPath -DestinationPath $tmpDir -Force
      $extracted = Join-Path $tmpDir $file
      if (-not (Test-Path -LiteralPath $extracted)) { throw "解压结果不完整：$extracted" }

      if (Test-Path -LiteralPath $portableNode) { Remove-Item -LiteralPath $portableNode -Recurse -Force }
      Move-Item -LiteralPath $extracted -Destination $portableNode
      Remove-Item -LiteralPath $zipPath -Force -ErrorAction SilentlyContinue
      Remove-Item -LiteralPath $tmpDir -Recurse -Force -ErrorAction SilentlyContinue

      $env:PATH = "$portableNode;$env:PATH"
      Write-Host "  已安装 Node.js $version 到 tools\node" -ForegroundColor Green
    } catch {
      Write-Host ""
      Write-Host "[错误] 自动安装 Node.js 失败：$($_.Exception.Message)" -ForegroundColor Red
      Write-Host "        请手动安装 Node.js（https://nodejs.org/）后重新运行。" -ForegroundColor DarkGray
      [void](Read-Host "按回车键退出")
      exit 1
    }
  }
}

if (-not (Test-Node) -and -not $DryRun) {
  Write-Host "[错误] Node.js 仍不可用，请手动安装后重试。" -ForegroundColor Red
  [void](Read-Host "按回车键退出")
  exit 1
}

if (Test-Node) {
  Write-Host ("  Node.js: " + (& node -v)) -ForegroundColor DarkGray
}

# ---------- 2/3 依赖 ----------
if (-not (Test-Path -LiteralPath (Join-Path $root 'node_modules'))) {
  Write-Host "[2/3] 首次运行，正在安装依赖（阿里云镜像加速）..." -ForegroundColor Yellow
  if ($DryRun) {
    Write-Host "[DRY-RUN] 将执行: npm install --registry $REGISTRY_MIRROR" -ForegroundColor DarkGray
  } else {
    & npm install --no-audit --no-fund --registry $REGISTRY_MIRROR
    if ($LASTEXITCODE -ne 0) {
      Write-Host "  镜像源安装失败，尝试官方源..." -ForegroundColor Yellow
      & npm install --no-audit --no-fund --registry $REGISTRY_OFFICIAL
    }
    if ($LASTEXITCODE -ne 0) {
      Write-Host ""
      Write-Host "[错误] 依赖安装失败，请检查网络后重试。" -ForegroundColor Red
      [void](Read-Host "按回车键退出")
      exit 1
    }
  }
  Write-Host ""
}

# ---------- 3/3 启动 ----------
Write-Host "[3/3] 正在启动服务，浏览器将自动打开..." -ForegroundColor Green
Write-Host ""
Write-Host "  控制台地址: http://localhost:5173" -ForegroundColor Cyan
Write-Host "  其他电脑/平板: 使用下方 Network 地址（同一局域网）" -ForegroundColor Cyan
Write-Host "  关闭本窗口即可停止服务。" -ForegroundColor DarkGray
Write-Host "------------------------------------------------------------" -ForegroundColor DarkGray
Write-Host ""

if ($DryRun) {
  Write-Host "[DRY-RUN] 将执行: npm run dev -- --open --host" -ForegroundColor DarkGray
  exit 0
}

& npm run dev -- --open --host

Write-Host ""
Write-Host "服务已停止。" -ForegroundColor DarkGray
[void](Read-Host "按回车键退出")

