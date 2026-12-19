@echo off
setlocal
cd /d "%~dp0" || exit /b 1
if not exist "node_modules\tsx\dist\cli.mjs" (
  echo Local Apex Relay dependencies are missing.
  exit /b 1
)
set "ACTION=--check"
if /I "%~1"=="--plan" set "ACTION=--plan"
if /I "%~1"=="--apply" set "ACTION=--apply"
where.exe node.exe >nul 2>&1
if errorlevel 1 set "PATH=%ProgramFiles%\nodejs;%PATH%"
node.exe node_modules\tsx\dist\cli.mjs scripts\ecom.ts %ACTION%
exit /b %errorlevel%
