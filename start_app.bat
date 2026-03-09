@echo off
echo ===================================================
echo 🚀 Starting LMS - Lead Management System
echo ===================================================

:: 1. Start Backend Server (Port 3000)
echo Starting Backend Server...
start "LMS Backend" /D "e:\TRIUNFOX\AppLinkedin" cmd /k "npm run app"

:: 2. Start Frontend Dashboard (Port 5173)
echo Starting Dashboard...
start "LMS Frontend" /D "e:\TRIUNFOX\AppLinkedin\dashboard" cmd /k "npm run dev"

:: 3. Open Browser
echo Opening Browser in 5 seconds...
timeout /t 5
start http://localhost:5173

echo.
echo ✅ System Started! 
echo ⚠️  Please KEEP the two new black windows OPEN.
echo ===================================================
pause
