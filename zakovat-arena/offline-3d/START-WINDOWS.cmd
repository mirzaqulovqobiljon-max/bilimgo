@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Node.js o'rnatilishi kerak.
 pause
 exit /b 1
)
echo Brauzerda http://127.0.0.1:3080/ manzilini oching.
node scripts\serve-3d.mjs
pause
