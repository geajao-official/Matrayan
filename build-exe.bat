@echo off
setlocal
echo ============================================
echo   Building MATRAYAN BOARD Windows .exe
echo ============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Please install Node.js LTS from https://nodejs.org and re-run this script.
  pause
  exit /b 1
)

set CSC_IDENTITY_AUTO_DISCOVERY=false

echo [1/4] Installing Windows project dependencies...
if exist package-lock.json del /f /q package-lock.json
call npm install --include=optional --legacy-peer-deps
if errorlevel 1 goto :err

echo [2/4] Building app bundle...
call npm run build
if errorlevel 1 goto :err

echo [3/4] Installing Electron packager...
call npm install --no-save --legacy-peer-deps electron@33.4.5 electron-builder@25.1.8
if errorlevel 1 goto :err

echo [4/4] Packaging Windows .exe (Installer + Portable)...
call npx electron-builder --win nsis portable --x64 --publish never -c.electronVersion=33.4.5
if errorlevel 1 goto :err

echo.
echo Done! Your .exe files are inside the "release" folder.
start "" "release"
pause
exit /b 0

:err
echo.
echo Build failed. Please check the error above.
pause
exit /b 1
