#!/usr/bin/env bash
set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TOOLS_DIR="$PROJECT_ROOT/.tools"
LOCAL_NODE_DIR="$TOOLS_DIR/node"
NODE_VERSION="22.14.0"
MIN_NODE_MAJOR=20
PORT=3000
APP_URL="http://localhost:$PORT"

OPEN_VSCODE=true
OPEN_BROWSER=true

for arg in "$@"; do
  case "$arg" in
    --from-vscode) OPEN_VSCODE=false ;;
    --no-browser) OPEN_BROWSER=false ;;
  esac
done

cd "$PROJECT_ROOT"

get_node_major() {
  local node_bin="$1"
  local ver
  ver="$("$node_bin" -v 2>/dev/null || true)"
  if [[ "$ver" =~ ^v([0-9]+)\. ]]; then
    echo "${BASH_REMATCH[1]}"
  else
    echo "0"
  fi
}

ensure_node() {
  if [[ -x "$LOCAL_NODE_DIR/bin/node" ]] && (( $(get_node_major "$LOCAL_NODE_DIR/bin/node") >= MIN_NODE_MAJOR )); then
    export PATH="$LOCAL_NODE_DIR/bin:$PATH"
    echo "    Найден локальный Node.js ($LOCAL_NODE_DIR)"
    return
  fi

  if command -v node >/dev/null 2>&1 && (( $(get_node_major "$(command -v node)") >= MIN_NODE_MAJOR )); then
    echo "    Найден системный Node.js ($(node -v))"
    return
  fi

  echo "==> Скачивание портативного Node.js v$NODE_VERSION LTS..."
  mkdir -p "$TOOLS_DIR"

  local os_name arch_name platform archive_ext url tmp_archive tmp_extract
  os_name="$(uname -s)"
  arch_name="$(uname -m)"

  case "$os_name" in
    Linux) platform="linux" ; archive_ext="tar.xz" ;;
    Darwin) platform="darwin" ; archive_ext="tar.gz" ;;
    *) echo "Неподдерживаемая ОС: $os_name" >&2 ; exit 1 ;;
  esac

  case "$arch_name" in
    x86_64|amd64) arch_name="x64" ;;
    arm64|aarch64) arch_name="arm64" ;;
    *) echo "Неподдерживаемая архитектура: $arch_name" >&2 ; exit 1 ;;
  esac

  local folder_name="node-v${NODE_VERSION}-${platform}-${arch_name}"
  url="https://nodejs.org/dist/v${NODE_VERSION}/${folder_name}.${archive_ext}"
  tmp_archive="$TOOLS_DIR/${folder_name}.${archive_ext}"
  tmp_extract="$TOOLS_DIR/extract-${NODE_VERSION}"

  if command -v curl >/dev/null 2>&1; then
    curl -fsSL "$url" -o "$tmp_archive"
  elif command -v wget >/dev/null 2>&1; then
    wget -qO "$tmp_archive" "$url"
  else
    echo "Ошибка: для загрузки Node.js требуется curl или wget." >&2
    exit 1
  fi

  rm -rf "$tmp_extract" "$LOCAL_NODE_DIR"
  mkdir -p "$tmp_extract"
  tar -xf "$tmp_archive" -C "$tmp_extract"
  mv "$tmp_extract/$folder_name" "$LOCAL_NODE_DIR"
  rm -rf "$tmp_extract" "$tmp_archive"

  export PATH="$LOCAL_NODE_DIR/bin:$PATH"
  echo "    Node.js $(node -v) установлен в $LOCAL_NODE_DIR"
}

open_url() {
  local url="$1"
  if [[ "$OPEN_BROWSER" != true ]]; then
    return
  fi
  if command -v xdg-open >/dev/null 2>&1; then
    xdg-open "$url" >/dev/null 2>&1 || true
  elif command -v open >/dev/null 2>&1; then
    open "$url" >/dev/null 2>&1 || true
  fi
}

port_is_open() {
  if command -v curl >/dev/null 2>&1; then
    curl -sSf "$APP_URL" >/dev/null 2>&1 && return 0
  fi
  return 1
}

echo "================================================================"
echo "  Библиотека ГАПОУ СО «БТМСХ» — Автонастройка и запуск проекта"
echo "================================================================"

echo "==> Шаг 1/4: Проверка среды Node.js и npm"
ensure_node

echo "==> Шаг 2/4: Проверка библиотек проекта (node_modules)"
if [[ ! -x "$PROJECT_ROOT/node_modules/.bin/vite" ]]; then
  echo "    Устанавливаются зависимости (npm install)..."
  npm install --no-audit --no-fund
else
  echo "    Зависимости уже установлены — шаг пропущен."
fi

if [[ "$OPEN_VSCODE" == true ]]; then
  echo "==> Шаг 3/4: Открытие проекта в Visual Studio Code"
  if command -v code >/dev/null 2>&1; then
    code "$PROJECT_ROOT" >/dev/null 2>&1 || true
  else
    echo "    [!] Команда 'code' не найдена в PATH. Установите VS Code: https://code.visualstudio.com/"
  fi
fi

echo "==> Шаг 4/4: Запуск веб-портала на $APP_URL"
if port_is_open; then
  echo "    Портал уже запущен на $APP_URL — открываем браузер."
  open_url "$APP_URL"
  exit 0
fi

if [[ "$OPEN_BROWSER" == true ]]; then
  (
    for _ in $(seq 1 60); do
      if port_is_open; then
        open_url "$APP_URL"
        break
      fi
      sleep 0.5
    done
  ) &
fi

echo "    Вход в панель CMS библиотекаря: логин admin / пароль btmsx2026"
exec npm run dev
