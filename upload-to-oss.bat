@echo off
chcp 65001 >nul
title 数据管家 - 上传更新到阿里云 OSS

echo ========================================
echo   数据管家 - 上传更新到阿里云 OSS
echo ========================================
echo.

cd /d "%~dp0"

:: 检查 ossutil
where ossutil >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [!!] 未找到 ossutil，请先安装:
    echo   下载: https://gosspublic.alicdn.com/ossutil/1.7.19/ossutil-v1.7.19-windows-amd64.zip
    echo   解压后把 ossutil.exe 放到 PATH 或当前目录
    echo.
    pause
    exit /b 1
)

:: 检查 ossutil 是否已配置
ossutil ls >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [!!] ossutil 未配置，请先运行:
    echo   ossutil config
    echo.
    pause
    exit /b 1
)

:: 读取配置
if not exist aliyun-oss-config.json (
    echo [!!] 缺少 aliyun-oss-config.json
    echo   请复制 aliyun-oss-config.example.json 并修改参数
    echo.
    pause
    exit /b 1
)

echo [1/2] 读取配置...
for /f "tokens=2 delims=:," %%a in ('findstr "remotePath" aliyun-oss-config.json') do set REMOTE_PATH=%%a
set REMOTE_PATH=%REMOTE_PATH:"=%
set REMOTE_PATH=%REMOTE_PATH: =%
echo   远程路径: %REMOTE_PATH%

echo.
echo [2/2] 上传文件到 OSS...
echo.

set DIST_DIR=dist

:: 上传安装包
for %%f in ("%DIST_DIR%\拼多多商家数据管家 Setup *.exe") do (
    echo   上传: %%~nxf
    ossutil cp "%%f" "oss://%REMOTE_PATH%%%~nxf" --acl public-read
)

:: 上传 latest.yml
if exist "%DIST_DIR%\latest.yml" (
    echo   上传: latest.yml
    ossutil cp "%DIST_DIR%\latest.yml" "oss://%REMOTE_PATH%latest.yml" --acl public-read
)

:: 上传 blockmap
for %%f in ("%DIST_DIR%\拼多多商家数据管家 Setup *.exe.blockmap") do (
    echo   上传: %%~nxf
    ossutil cp "%%f" "oss://%REMOTE_PATH%%%~nxf" --acl public-read
)

echo.
echo ========================================
echo   上传完成！
echo.
echo   用户端自动更新地址:
echo   https://<你的Bucket名>.oss-cn-<区域>.aliyuncs.com/%REMOTE_PATH%latest.yml
echo ========================================
echo.
pause