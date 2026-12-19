@echo off
setlocal
title Apex Relay - Local Store
set "STORE=%~dp0"
if not exist "%STORE%scripts\start.mjs" set "STORE=%USERPROFILE%\OneDrive\Documents\ChatGPT\Jackets\Apex-Relay\"
if not exist "%STORE%scripts\start.mjs" goto missing
cd /d "%STORE%" || goto missing
if not exist "package.json" goto missing
if not exist "scripts\setup.mjs" goto missing
where.exe node.exe >nul 2>&1
if errorlevel 1 set "PATH=%ProgramFiles%\nodejs;%PATH%"
where.exe node.exe >nul 2>&1
if errorlevel 1 goto node
node.exe -e "process.exit(Number(process.versions.node.split('.')[0]) >= 24 ? 0 : 1)"
if errorlevel 1 goto node
set "MODE="
if /I "%~1"=="--background" set "MODE=--background"
if /I "%~1"=="--stop" set "MODE=--stop"
if /I "%~1"=="--restart" set "MODE=--restart"
if not defined MODE echo Starting the Apex Relay store. Keep this window open.
node.exe scripts\start.mjs %MODE%
if errorlevel 1 goto failed
exit /b 0

:missing
echo The Apex Relay project is missing. Extract the full ZIP first.
echo Start this file in the same folder as package.json and the scripts folder.
goto failed

:node
echo Apex Relay needs Node.js 24 or later. Install it from https://nodejs.org/
:failed
echo.
echo Apex Relay could not start. Please keep the error above for troubleshooting.
pause
exit /b 1
