@echo off
setlocal
echo ============================================
echo   Building MATRAYAN BOARD Windows Installer
echo ============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Please install Node.js LTS from https://nodejs.org and re-run this script.
  pause
  exit /b 1
)

set CSC_IDENTITY_AUTO_DISCOVERY=false

echo [1/5] Installing Windows project dependencies...
if exist package-lock.json del /f /q package-lock.json
call npm install --include=optional --legacy-peer-deps
if errorlevel 1 goto :err

echo [2/5] Building app bundle...
call npm run build
if errorlevel 1 goto :err

echo [3/5] Installing Electron packager...
call npm install --no-save --legacy-peer-deps electron@33.4.5 electron-builder@25.1.8
if errorlevel 1 goto :err

echo [4/5] Preparing rcedit for Windows icon embedding...
set "RCEDIT_PATH=%TEMP%\rcedit-x64.exe"
if not exist "%RCEDIT_PATH%" (
  powershell -NoProfile -Command "Invoke-WebRequest -Uri 'https://github.com/electron/rcedit/releases/download/v2.0.0/rcedit-x64.exe' -OutFile '%RCEDIT_PATH%'"
  if errorlevel 1 goto :err
)

echo [5/5] Packaging Windows app and installer (supports 3 GB+ books)...
call npx electron-builder --win dir --x64 --publish never
if errorlevel 1 goto :err

set "ISCC=C:\Program Files (x86)\Inno Setup 6\ISCC.exe"
if exist "%ISCC%" (
  if not exist "release\installer" mkdir "release\installer"
  "%ISCC%" "electron\installer.iss"
  if errorlevel 1 goto :err
  echo.
  echo Done! Your installer is inside "release\installer".
  echo Keep the Setup .exe and all .bin files in the same folder when installing.
  start "" "release\installer"
) else (
  echo.
  echo App built inside "release\win-unpacked".
  echo Install Inno Setup 6 (https://jrsoftware.org/isdl.php) and re-run to generate Setup.exe.
  start "" "release\win-unpacked"
)
pause
exit /b 0

:err
echo.
echo Build failed. Please check the error above.
pause
exit /b 1
