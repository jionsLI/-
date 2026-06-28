@echo off
chcp 65001 >nul
title ????????? - ?????

echo ========================================
echo   ????????? - ?????
echo ========================================
echo.

cd /d "%~dp0"

:: ==========================================
:: [??????] ????????????
:: ==========================================
:: set CSC_LINK=file://C:\path\to\your-cert.pfx
:: set CSC_KEY_PASSWORD=your_password
:: set CSC_INSTALLER_LINK=%CSC_LINK%
:: set CSC_INSTALLER_KEY_PASSWORD=%CSC_KEY_PASSWORD%
::
:: ????: ?? / ???? OV???? ?200-500/?
:: ????????????????
:: ==========================================

:: Step 1: ????
echo [1/3] ??????...
call node build-obfuscate.js
if %ERRORLEVEL% NEQ 0 (
  echo [??] ????
  pause
  exit /b 1
)

:: Step 2: ?????
echo [2/3] ??????...
if not exist src-backup mkdir src-backup
xcopy /E /I /Y src\collectors src-backup\collectors >nul 2>&1
copy /Y src\license.js src-backup\license.js >nul 2>&1
copy /Y src\engine.js src-backup\engine.js >nul 2>&1
copy /Y src\config.js src-backup\config.js >nul 2>&1

xcopy /E /I /Y dist-obfuscated\collectors src\collectors >nul 2>&1
copy /Y dist-obfuscated\license.js src\license.js >nul 2>&1
copy /Y dist-obfuscated\engine.js src\engine.js >nul 2>&1
copy /Y dist-obfuscated\config.js src\config.js >nul 2>&1

:: Step 3: ?????
echo [3/3] ???????...

set ELECTRON_MIRROR=https://cdn.npmmirror.com/binaries/electron/
call npx electron-builder build --win
set BUILD_RESULT=%ERRORLEVEL%

:: ????
xcopy /E /I /Y src-backup\collectors src\collectors >nul 2>&1
copy /Y src-backup\license.js src\license.js >nul 2>&1
copy /Y src-backup\engine.js src\engine.js >nul 2>&1
copy /Y src-backup\config.js src\config.js >nul 2>&1
rmdir /S /Q src-backup >nul 2>&1

if %BUILD_RESULT% NEQ 0 (
  echo.
  echo [??] ?????
  pause
  exit /b 1
)

echo.
echo ========================================
echo   ? ?????
echo.
echo   ???: dist\????????? Setup 1.0.0.exe
echo   ???: dist\win-unpacked\?????????.exe
echo.
echo   ????: ????????????
echo ========================================
echo.
pause
