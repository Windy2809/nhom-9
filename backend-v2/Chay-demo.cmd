@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || goto nonode
where npm >nul 2>&1 || goto nonode
if not exist "node_modules\express\package.json" goto install
if not exist "node_modules\mysql2\package.json" goto install
goto start
:install
echo Dang cai cac thu vien cua Nhom 9...
call npm ci --ignore-scripts --no-audit --no-fund
if errorlevel 1 goto fail
:start
set PORT=3001
node server.js
if errorlevel 1 goto fail
exit /b 0
:nonode
echo Can cai Node.js va npm truoc khi chay.
:fail
pause
exit /b 1
