@echo off
setlocal EnableDelayedExpansion
title MATRAYAN BOARD - Fast app.asar Updater

echo.
echo ======================================================
echo   MATRAYAN BOARD - Fast Update (keeps all books!)
echo ======================================================
echo.

set "NEW_ASAR=%~dp0app.asar"
if not exist "%NEW_ASAR%" (
  echo [ERROR] app.asar not found next to this script.
  echo Make sure you extracted the zip file before running this updater.
  pause
  exit /b 1
)

rem Detect standard Inno Setup install locations
set "APP_DIR="
if exist "%LOCALAPPDATA%\Programs\MATRAYAN BOARD\resources\app.asar" set "APP_DIR=%LOCALAPPDATA%\Programs\MATRAYAN BOARD"
if not defined APP_DIR if exist "%ProgramFiles%\MATRAYAN BOARD\resources\app.asar" set "APP_DIR=%ProgramFiles%\MATRAYAN BOARD"
if not defined APP_DIR if exist "%ProgramFiles(x86)%\MATRAYAN BOARD\resources\app.asar" set "APP_DIR=%ProgramFiles(x86)%\MATRAYAN BOARD"

if not defined APP_DIR (
  echo Could not auto-detect MATRAYAN BOARD install folder.
  set /p "APP_DIR=Paste your MATRAYAN BOARD folder path (the one with MATRAYAN BOARD.exe): "
  set "APP_DIR=!APP_DIR:"=!"
)

if not exist "!APP_DIR!\resources\app.asar" (
  echo.
  echo [ERROR] Could not find "!APP_DIR!\resources\app.asar".
  pause
  exit /b 1
)

echo Closing MATRAYAN BOARD if it is running...
taskkill /IM "MATRAYAN BOARD.exe" /F >nul 2>&1
timeout /t 1 /nobreak >nul

echo Backing up old app.asar to app.asar.bak...
copy /Y "!APP_DIR!\resources\app.asar" "!APP_DIR!\resources\app.asar.bak" >nul

echo Installing new app.asar...
copy /Y "%NEW_ASAR%" "!APP_DIR!\resources\app.asar" >nul
if errorlevel 1 (
  echo.
  echo [ERROR] Copy failed. Try right-clicking this file and choosing "Run as administrator".
  pause
  exit /b 1
)

echo.
echo [DONE] Updated successfully! All bundled books and songs are untouched.
echo Starting MATRAYAN BOARD...
start "" "!APP_DIR!\MATRAYAN BOARD.exe"
timeout /t 2 /nobreak >nul
exit /b 0
