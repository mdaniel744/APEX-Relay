@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || (echo Please install Node.js 24 or newer from nodejs.org & pause & exit /b 1)
echo Opening Apex Relay on this computer...
node portable.cjs
if errorlevel 1 pause
