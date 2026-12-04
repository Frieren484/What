@echo off
chcp 65001 >nul
setlocal
title Библиотека БТМСХ — Автоустановка и запуск в VS Code

set "ROOT_DIR=%~dp0"
set "PS_SCRIPT=%ROOT_DIR%scripts\setup-and-run.ps1"

if not exist "%PS_SCRIPT%" (
  echo [ОШИБКА] Не найден скрипт запуска: "%PS_SCRIPT%"
  pause
  exit /b 1
)

where powershell.exe >nul 2>&1
if errorlevel 1 (
  echo [ОШИБКА] PowerShell не найден в системе.
  pause
  exit /b 1
)

powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%PS_SCRIPT%" -OpenVSCode
set "EXIT_CODE=%ERRORLEVEL%"

if not "%EXIT_CODE%"=="0" (
  echo.
  echo [ОШИБКА] Запуск завершился с кодом %EXIT_CODE%. Проверьте сообщения выше.
  pause
)

exit /b %EXIT_CODE%
