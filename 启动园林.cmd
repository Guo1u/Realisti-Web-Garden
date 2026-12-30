@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if not errorlevel 1 goto systemnode
if exist "%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" goto bundlednode
echo 未找到 Node.js。请安装 Node.js 后重新打开本文件。
pause
exit /b 1
:systemnode
start "" "http://127.0.0.1:4173"
node serve.cjs
goto end
:bundlednode
start "" "http://127.0.0.1:4173"
"%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" serve.cjs
:end
