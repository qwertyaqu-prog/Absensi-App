@echo off
title Stop Server - Aplikasi Absensi
color 0C

echo ===============================================
echo     STOP SERVER - APLIKASI ABSENSI
echo ===============================================
echo.

:: Mencari proses Node.js yang berjalan pada port 3000
echo [INFO] Mencari proses pada port 3000...
echo.

set "found=0"

for /f "tokens=5" %%a in ('netstat -aon ^| find ":3000" ^| find "LISTENING" 2^>nul') do (
    echo [INFO] Menemukan proses dengan PID: %%a
    echo [INFO] Menghentikan proses...
    taskkill /F /PID %%a >nul 2>nul
    if %errorlevel% equ 0 (
        echo [SUCCESS] Proses dengan PID %%a telah dihentikan.
        set "found=1"
    ) else (
        echo [ERROR] Gagal menghentikan proses PID %%a
    )
)

:: Cari juga proses node.exe yang mungkin terkait
echo.
echo [INFO] Mencari proses Node.js lainnya...
for /f "tokens=2" %%a in ('tasklist /FI "IMAGENAME eq node.exe" /NH 2^>nul') do (
    echo [INFO] Menemukan Node.js process dengan PID: %%a
    taskkill /F /PID %%a >nul 2>nul
    if %errorlevel% equ 0 (
        echo [INFO] Proses Node.js PID %%a dihentikan.
        set "found=1"
    )
)

:: Cari proses npm yang mungkin masih berjalan
for /f "tokens=2" %%a in ('tasklist /FI "IMAGENAME eq npm.exe" /NH 2^>nul') do (
    echo [INFO] Menemukan npm process dengan PID: %%a
    taskkill /F /PID %%a >nul 2>nul
    if %errorlevel% equ 0 (
        echo [INFO] Proses npm PID %%a dihentikan.
    )
)

echo.
if "%found%"=="1" (
    echo ===============================================
    echo [SUCCESS] Server berhasil dihentikan!
    echo ===============================================
) else (
    echo ===============================================
    echo [INFO] Tidak ada server yang berjalan pada port 3000
    echo ===============================================
)

echo.
pause