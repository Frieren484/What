param(
  [switch]$OpenVSCode,
  [switch]$FromVSCode,
  [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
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
  Write-Host "`n==> $Message" -ForegroundColor Green
}

function Write-Info([string]$Message) {
  Write-Host "    $Message" -ForegroundColor Gray
}

function Write-Warn([string]$Message) {
  Write-Host "    [!] $Message" -ForegroundColor Yellow
}

function Get-NodeMajorVersion([string]$NodeExe) {
  try {
    $ver = (& $NodeExe -v 2>$null).Trim()
    if ($ver -match '^v(\d+)\.') {
      return [int]$Matches[1]
    }
  } catch {
    return 0
  }
  return 0
}

function Resolve-NodeBinDir {
  # 1. Проверяем локальную portable-копию Node.js в .tools\node
  $localNodeExe = Join-Path $LocalNodeDir 'node.exe'
  if (Test-Path -LiteralPath $localNodeExe) {
    $major = Get-NodeMajorVersion $localNodeExe
    if ($major -ge $MinNodeMajor) {
      Write-Info "Найден локальный Node.js v$major ($LocalNodeDir)"
      return $LocalNodeDir
    }
  }

  # 2. Проверяем системный Node.js в PATH
  $globalNode = Get-Command node.exe -ErrorAction SilentlyContinue
  if ($globalNode) {
    $major = Get-NodeMajorVersion $globalNode.Source
    if ($major -ge $MinNodeMajor) {
      Write-Info "Найден системный Node.js v$major ($($globalNode.Source))"
      return (Split-Path -Parent $globalNode.Source)
    } else {
      Write-Warn "Найден устаревший системный Node.js (v$major). Для Vite требуется Node.js $MinNodeMajor+."
    }
  }

  # 3. Автоматическая загрузка портативного Node.js LTS без прав администратора
  Write-Step "Скачивание портативного Node.js v$NodeVersion LTS (права администратора не требуются)..."
  New-Item -ItemType Directory -Force -Path $ToolsDir | Out-Null

  $arch = if ([Environment]::Is64BitOperatingSystem) { 'x64' } else { 'x86' }
  $zipName = "node-v$NodeVersion-win-$arch.zip"
  $downloadUrl = "https://nodejs.org/dist/v$NodeVersion/$zipName"
  $zipPath = Join-Path $ToolsDir $zipName
  $extractTemp = Join-Path $ToolsDir "extract-$NodeVersion"

  try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Write-Info "Загрузка: $downloadUrl"
    Invoke-WebRequest -Uri $downloadUrl -OutFile $zipPath -UseBasicParsing

    if (Test-Path -LiteralPath $extractTemp) {
      Remove-Item -LiteralPath $extractTemp -Recurse -Force
    }
    if (Test-Path -LiteralPath $LocalNodeDir) {
      Remove-Item -LiteralPath $LocalNodeDir -Recurse -Force
    }

    Write-Info 'Распаковка архива Node.js...'
    Expand-Archive -LiteralPath $zipPath -DestinationPath $extractTemp -Force

    $extractedFolder = Join-Path $extractTemp "node-v$NodeVersion-win-$arch"
    Move-Item -LiteralPath $extractedFolder -Destination $LocalNodeDir -Force

    Remove-Item -LiteralPath $extractTemp -Recurse -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $zipPath -Force -ErrorAction SilentlyContinue

    if (-not (Test-Path -LiteralPath $localNodeExe)) {
      throw 'Не удалось найти node.exe после распаковки.'
    }
    Write-Info "Node.js v$NodeVersion успешно установлен в $LocalNodeDir"
    return $LocalNodeDir
  } catch {
    throw "Не удалось скачать Node.js v$NodeVersion. Проверьте подключение к интернету. Детали: $($_.Exception.Message)"
  }
}

function Find-VSCodeCommand {
  $cmd = Get-Command code.cmd -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }

  $cmdAlt = Get-Command code -ErrorAction SilentlyContinue
  if ($cmdAlt) { return $cmdAlt.Source }

  $candidates = @(
    (Join-Path $env:LOCALAPPDATA 'Programs\Microsoft VS Code\bin\code.cmd'),
    (Join-Path $env:ProgramFiles 'Microsoft VS Code\bin\code.cmd'),
    (Join-Path ${env:ProgramFiles(x86)} 'Microsoft VS Code\bin\code.cmd')
  )
  foreach ($path in $candidates) {
    if ($path -and (Test-Path -LiteralPath $path)) {
      return $path
    }
  }
  return $null
}

function Ensure-VSCodeInstalled {
  $codeCmd = Find-VSCodeCommand
  if ($codeCmd) {
    Write-Info "Найден Visual Studio Code: $codeCmd"
    return $codeCmd
  }

  Write-Step 'Visual Studio Code не найден. Выполняется автоматическая установка (User Setup, без прав администратора)...'

  # Попытка №1: winget (встроен в Windows 10/11)
  $winget = Get-Command winget.exe -ErrorAction SilentlyContinue
  if ($winget) {
    Write-Info 'Установка VS Code через winget...'
    & $winget.Source install -e --id Microsoft.VisualStudioCode --scope user --silent --accept-package-agreements --accept-source-agreements
    $codeCmd = Find-VSCodeCommand
    if ($codeCmd) {
      Write-Info 'Visual Studio Code успешно установлен через winget.'
      return $codeCmd
    }
  }

  # Попытка №2: прямой загрузчик VS Code User Installer
  try {
    New-Item -ItemType Directory -Force -Path $ToolsDir | Out-Null
    $installerPath = Join-Path $ToolsDir 'VSCodeUserSetup-x64.exe'
    $vsUrl = 'https://code.visualstudio.com/sha/download?build=stable&os=win32-x64-user'
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Write-Info "Скачивание установщика VS Code: $vsUrl"
    Invoke-WebRequest -Uri $vsUrl -OutFile $installerPath -UseBasicParsing
    Write-Info 'Тихая установка Visual Studio Code (может занять 30–60 секунд)...'
    Start-Process -FilePath $installerPath -ArgumentList '/VERYSILENT /NORESTART /MERGETASKS=!runcode,addcontextmenufiles,addcontextmenufolders,addtopath' -Wait
    Remove-Item -LiteralPath $installerPath -Force -ErrorAction SilentlyContinue

    $codeCmd = Find-VSCodeCommand
    if ($codeCmd) {
      Write-Info 'Visual Studio Code успешно установлен.'
      return $codeCmd
    }
  } catch {
    Write-Warn "Автоустановка VS Code не удалась ($($_.Exception.Message)). Проект всё равно будет запущен в браузере."
  }

  return $null
}

function Test-PortListening([int]$CheckPort) {
  try {
    $client = New-Object System.Net.Sockets.TcpClient
    $async = $client.BeginConnect('127.0.0.1', $CheckPort, $null, $null)
    $connected = $async.AsyncWaitHandle.WaitOne(250, $false)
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
  Start-Job -ScriptBlock {
    param($TargetUrl, $TargetPort)
    for ($i = 0; $i -lt 60; $i++) {
      try {
        $client = New-Object System.Net.Sockets.TcpClient
        $async = $client.BeginConnect('127.0.0.1', $TargetPort, $null, $null)
        $connected = $async.AsyncWaitHandle.WaitOne(250, $false)
        if ($connected -and $client.Connected) {
          $client.EndConnect($async)
          $client.Close()
          Start-Process $TargetUrl
          break
        }
        $client.Close()
      } catch {}
      Start-Sleep -Milliseconds 500
    }
  } -ArgumentList $Url, $CheckPort | Out-Null
}

Write-Host '================================================================' -ForegroundColor DarkGreen
Write-Host '  Библиотека ГАПОУ СО «БТМСХ» — Автонастройка и запуск проекта' -ForegroundColor White
Write-Host '================================================================' -ForegroundColor DarkGreen

# 1. Проверка / скачивание Node.js
Write-Step 'Шаг 1/4: Проверка среды Node.js и npm'
$nodeBinDir = Resolve-NodeBinDir
$env:PATH = "$nodeBinDir;$env:PATH"

$npmCmd = Join-Path $nodeBinDir 'npm.cmd'
if (-not (Test-Path -LiteralPath $npmCmd)) {
  $npmFound = Get-Command npm.cmd -ErrorAction SilentlyContinue
  if ($npmFound) { $npmCmd = $npmFound.Source } else { $npmCmd = 'npm' }
}

# 2. Установка зависимостей npm
Write-Step 'Шаг 2/4: Проверка библиотек проекта (node_modules)'
$viteBin = Join-Path $ProjectRoot 'node_modules\.bin\vite.cmd'
if (-not (Test-Path -LiteralPath $viteBin)) {
  Write-Info 'Устанавливаются зависимости (npm install)... При первом запуске это займёт 20–60 секунд.'
  & $npmCmd install --no-audit --no-fund
  if ($LASTEXITCODE -ne 0) {
    throw 'Ошибка при установке пакетов npm install.'
  }
  Write-Info 'Все пакеты успешно установлены.'
} else {
  Write-Info 'Зависимости уже установлены — шаг пропущен.'
}

# 3. Открытие проекта в Visual Studio Code (если запущено не изнутри VS Code)
if ($OpenVSCode -and -not $FromVSCode) {
  Write-Step 'Шаг 3/4: Проверка и запуск Visual Studio Code'
  $codeCmd = Ensure-VSCodeInstalled
  if ($codeCmd) {
    Write-Info 'Открываем проект в Visual Studio Code...'
    Start-Process -FilePath $codeCmd -ArgumentList "`"$ProjectRoot`"" -WindowStyle Normal
  } else {
    Write-Warn 'VS Code не обнаружен. Скачать вручную: https://code.visualstudio.com/'
  }
} else {
  Write-Step 'Шаг 3/4: Запуск выполняется внутри Visual Studio Code'
}

# 4. Запуск локального сервера разработки и открытие браузера
Write-Step "Шаг 4/4: Запуск веб-портала на $AppUrl"
if (Test-PortListening $Port) {
  Write-Info "Портал уже запущен на $AppUrl — открываем в браузере."
  if (-not $NoBrowser) {
    Start-Process $AppUrl
  }
  exit 0
}

Write-Info "Локальный сервер запускается... Браузер откроется автоматически на $AppUrl"
Write-Info 'Вход в панель CMS библиотекаря: логин admin / пароль btmsx2026'
Write-Info 'Чтобы остановить сервер, нажмите Ctrl+C в этом окне.'

Start-BrowserWhenReady -Url $AppUrl -CheckPort $Port
& $npmCmd run dev
exit $LASTEXITCODE
