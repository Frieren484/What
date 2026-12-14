param(
  [switch]$OpenVSCode,
  [switch]$FromVSCode,
  [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
try {
  [Console]::InputEncoding = [System.Text.Encoding]::UTF8
  [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
} catch {}
$OutputEncoding = [System.Text.Encoding]::UTF8

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$ToolsDir = Join-Path $ProjectRoot '.tools'
$LocalNodeDir = Join-Path $ToolsDir 'node'
$NodeVersion = '22.14.0'
$MinNodeMajor = 20
$Port = 3000
$AppUrl = "http://localhost:$Port"

Set-Location -LiteralPath $ProjectRoot

function Write-Step([string]$Message) {
  Write-Host "==> $Message" -ForegroundColor Green
}

function Write-Info([string]$Message) {
  Write-Host "    $Message" -ForegroundColor Gray
}

function Get-NodeMajorVersion([string]$NodeExe) {
  try {
    $prev = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    $ver = (& $NodeExe -v 2>$null)
    $ErrorActionPreference = $prev
    if ($ver -and ($ver.Trim() -match '^v(\d+)\.')) {
      return [int]$Matches[1]
    }
  } catch {
    return 0
  }
  return 0
}

function Resolve-NodeBinDir {
  # 1. Локальный portable Node.js в .tools\node
  $localNodeExe = Join-Path $LocalNodeDir 'node.exe'
  if (Test-Path -LiteralPath $localNodeExe) {
    if ((Get-NodeMajorVersion $localNodeExe) -ge $MinNodeMajor) {
      return $LocalNodeDir
    }
  }

  # 2. Системный Node.js в PATH
  $globalNode = Get-Command node.exe -ErrorAction SilentlyContinue
  if ($globalNode) {
    if ((Get-NodeMajorVersion $globalNode.Source) -ge $MinNodeMajor) {
      return (Split-Path -Parent $globalNode.Source)
    }
  }

  # 3. Стандартные папки установки Node.js на Windows (если PATH не обновлён)
  $stdPaths = @(
    (Join-Path $env:ProgramFiles 'nodejs'),
    (Join-Path $env:LOCALAPPDATA 'Programs\nodejs')
  )
  foreach ($dir in $stdPaths) {
    $exe = Join-Path $dir 'node.exe'
    if ($dir -and (Test-Path -LiteralPath $exe)) {
      if ((Get-NodeMajorVersion $exe) -ge $MinNodeMajor) {
        return $dir
      }
    }
  }

  # 4. Автоматическая загрузка портативного Node.js LTS без прав администратора
  Write-Step "Скачивание портативного Node.js v$NodeVersion LTS..."
  New-Item -ItemType Directory -Force -Path $ToolsDir | Out-Null

  $arch = if ([Environment]::Is64BitOperatingSystem) { 'x64' } else { 'x86' }
  $zipName = "node-v$NodeVersion-win-$arch.zip"
  $downloadUrl = "https://nodejs.org/dist/v$NodeVersion/$zipName"
  $zipPath = Join-Path $ToolsDir $zipName
  $extractTemp = Join-Path $ToolsDir "extract-$NodeVersion"

  try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -Uri $downloadUrl -OutFile $zipPath -UseBasicParsing

    if (Test-Path -LiteralPath $extractTemp) { Remove-Item -LiteralPath $extractTemp -Recurse -Force }
    if (Test-Path -LiteralPath $LocalNodeDir) { Remove-Item -LiteralPath $LocalNodeDir -Recurse -Force }

    Expand-Archive -LiteralPath $zipPath -DestinationPath $extractTemp -Force
    Move-Item -LiteralPath (Join-Path $extractTemp "node-v$NodeVersion-win-$arch") -Destination $LocalNodeDir -Force

    Remove-Item -LiteralPath $extractTemp -Recurse -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $zipPath -Force -ErrorAction SilentlyContinue

    if (-not (Test-Path -LiteralPath $localNodeExe)) {
      throw 'Не удалось найти node.exe после распаковки.'
    }
    return $LocalNodeDir
  } catch {
    throw "Не удалось скачать Node.js v$NodeVersion. Проверьте интернет. Детали: $($_.Exception.Message)"
  }
}

function Find-VSCodeCommand {
  $cmd = Get-Command code.cmd -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }

  $candidates = @(
    (Join-Path $env:LOCALAPPDATA 'Programs\Microsoft VS Code\bin\code.cmd'),
    (Join-Path $env:ProgramFiles 'Microsoft VS Code\bin\code.cmd'),
    (Join-Path ${env:ProgramFiles(x86)} 'Microsoft VS Code\bin\code.cmd')
  )
  foreach ($p in $candidates) {
    if ($p -and (Test-Path -LiteralPath $p)) { return $p }
  }
  return $null
}

function Test-PortListening([int]$CheckPort) {
  try {
    $client = New-Object System.Net.Sockets.TcpClient
    $async = $client.BeginConnect('127.0.0.1', $CheckPort, $null, $null)
    $connected = $async.AsyncWaitHandle.WaitOne(200, $false)
    if ($connected -and $client.Connected) {
      $client.EndConnect($async)
      $client.Close()
      return $true
    }
    $client.Close()
  } catch {
    return $false
  }
  return $false
}

function Start-BrowserWhenReady([string]$Url, [int]$CheckPort) {
  if ($NoBrowser) { return }
  $script = "for (`$i = 0; `$i -lt 80; `$i++) { try { `$c = New-Object System.Net.Sockets.TcpClient; `$a = `$c.BeginConnect('127.0.0.1', $CheckPort, `$null, `$null); if (`$a.AsyncWaitHandle.WaitOne(200, `$false) -and `$c.Connected) { `$c.EndConnect(`$a); `$c.Close(); Start-Process '$Url'; break }; `$c.Close() } catch {}; Start-Sleep -Milliseconds 300 }"
  Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoLogo', '-NoProfile', '-WindowStyle', 'Hidden', '-Command', $script) -WindowStyle Hidden | Out-Null
}

Write-Step 'Подготовка и запуск портала БТМСХ...'

# 1. Node.js
$nodeBinDir = Resolve-NodeBinDir
$env:PATH = "$nodeBinDir;$env:PATH"

$npmCmd = Join-Path $nodeBinDir 'npm.cmd'
if (-not (Test-Path -LiteralPath $npmCmd)) {
  $npmFound = Get-Command npm.cmd -ErrorAction SilentlyContinue
  if ($npmFound) { $npmCmd = $npmFound.Source } else { $npmCmd = 'npm' }
}

# 2. Зависимости npm (только если ещё не установлены)
$viteBin = Join-Path $ProjectRoot 'node_modules\.bin\vite.cmd'
if (-not (Test-Path -LiteralPath $viteBin)) {
  Write-Step 'Установка библиотек проекта (npm install)...'
  $ErrorActionPreference = 'Continue'
  & $npmCmd install --no-audit --no-fund
  $code = $LASTEXITCODE
  $ErrorActionPreference = 'Stop'
  if ($code -ne 0) {
    throw "Ошибка npm install (код $code)."
  }
}

# 3. Открыть проект в VS Code (только при запуске через start-btmsx.bat)
if ($OpenVSCode -and -not $FromVSCode) {
  $codeCmd = Find-VSCodeCommand
  if ($codeCmd) {
    Start-Process -FilePath $codeCmd -ArgumentList "`"$ProjectRoot`"" -WindowStyle Normal
  }
}

# 4. Если сервер уже работает на порту 3000 — сразу открываем
if (Test-PortListening $Port) {
  Write-Info 'Сервер уже запущен.'
  Write-Host 'READY_ON_PORT_3000'
  if (-not $NoBrowser) {
    Start-Process $AppUrl
  }
  exit 0
}

# 5. Запуск Vite (ErrorActionPreference=Continue, чтобы предупреждения stderr не прерывали запуск)
Start-BrowserWhenReady -Url $AppUrl -CheckPort $Port
$ErrorActionPreference = 'Continue'
& $npmCmd run dev
exit $LASTEXITCODE
