@echo off
title Aplikasi Absensi - Auto Start
color 0A

echo ===============================================
echo     APLIKASI ABSENSI - AUTO START
echo ===============================================
echo.

:: Cek Node.js
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js tidak ditemukan!
    echo.
    echo Silakan install Node.js dari: https://nodejs.org/
    echo.
    pause
    exit /b 1
)

:: Buat folder database jika belum ada
if not exist "database" (
    mkdir database
    echo [INFO] Folder database dibuat
)

:: Install dependencies jika belum ada
if not exist "node_modules" (
    echo [INFO] Menginstall dependencies...
    call npm install
    if %errorlevel% neq 0 (
        echo [ERROR] Gagal install dependencies!
        pause
        exit /b 1
    )
)

:: Hentikan proses lama di port 3000
for /f "tokens=5" %%a in ('netstat -aon ^| find ":3000" ^| find "LISTENING" 2^>nul') do (
    taskkill /F /PID %%a >nul 2>nul
)

echo.
echo [INFO] Menjalankan server...
echo.

:: Buka browser setelah 2 detik
start /B "" cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:3000"

:: Jalankan server
call npm start

pause