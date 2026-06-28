@echo off
chcp 65001 >nul
title 数据管家 - 构建并发布

echo ========================================
echo   数据管家 - 构建 + 自动发布
echo ========================================
echo.

cd /d "%~dp0"

:: 可选：签名（如果需要）
:: set CSC_LINK=file://C:\path\to\cert.pfx
:: set CSC_KEY_PASSWORD=your_password

:: 构建并发布
echo [1/2] 构建安装包...
call npm run build

echo.
echo [2/2] 生成发布文件...
echo.
echo 发布步骤：
echo   Step 1: 将 dist\ 下的以下文件上传到你的更新服务器：
echo     - 拼多多商家数据管家 Setup X.X.X.exe
echo     - latest.yml
echo.
echo   Step 2: 将 update-config.json 发给用户，
echo           让他们放到 %%APPDATA%%\拼多多商家数据管家\ 目录下
echo.
echo   或者使用 GitHub Releases：
echo     1. 在 GitHub 创建 Release，上传上述文件
echo     2. 修改 package.json 的 publish.url 为你的 GitHub 地址
echo.

echo 构建完成！
pause