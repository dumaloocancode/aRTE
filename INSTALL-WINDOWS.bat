@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title aRTE - setup
echo.
echo  aRTE - one-time setup
echo  -----------------------------

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js was not found on this computer.
  echo  Install the LTS version from https://nodejs.org , then run this file again.
  start "" https://nodejs.org/en/download
  pause
  exit /b 1
)

echo.
echo  [1/3] Installing components (the first time takes a few minutes)...
call npm install --no-audit --no-fund
if errorlevel 1 goto :failed

echo.
echo  [2/3] Building the Windows installer...
if exist dist rmdir /s /q dist
call npx electron-builder --win nsis -c.win.signAndEditExecutable=true -c.win.signExecutable=false
if errorlevel 1 (
  echo.
  echo  Retrying with a simpler build...
  call npx electron-builder --win nsis
)
if errorlevel 1 goto :shortcuts

set "SETUP="
for %%f in ("dist\*Setup*.exe") do set "SETUP=%%~ff"
if not defined SETUP goto :shortcuts

echo.
echo  [3/3] Starting the installer - follow the steps, then open "aRTE" from your Desktop or Start menu.
start "" "%SETUP%"
goto :done

:shortcuts
echo.
echo  The installer could not be built on this machine, so Desktop and Start Menu shortcuts
echo  will be created instead. (Keep this folder where it is - the shortcuts point to it.)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\make-shortcuts.ps1"
if errorlevel 1 goto :failed

:done
echo.
echo  Done.
pause
exit /b 0

:failed
echo.
echo  Something went wrong - scroll up to read the error message.
pause
exit /b 1
