@echo off
title RoadGuard AI
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed yet. Double-click 1-SETUP-Windows.bat first.
  pause
  exit /b 1
)
sc query MongoDB 2>nul | find "RUNNING" >nul || net start MongoDB >nul 2>&1
node scripts\setup-start.mjs
echo.
pause
