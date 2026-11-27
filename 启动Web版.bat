@echo off
chcp 65001 >nul
echo 正在启动《狂扁小朋友》原生 HTML5 Web 版...
start "" http://localhost:8765
python -m http.server 8765 --directory "%~dp0web-game"
pause
