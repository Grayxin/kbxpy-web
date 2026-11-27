@echo off
setlocal
cd /d "%~dp0"
title Dad n Me - Web Edition (By Gray)
set "PORT=8765"
echo ============================================
echo   Dad n Me - Native HTML5 Web Edition
echo   By Gray
echo ============================================
echo.
echo Starting local server on http://127.0.0.1:%PORT%/ ...
echo Keep this window open while playing.
echo.
start "" /b cmd /c "ping -n 2 127.0.0.1 >nul & start http://127.0.0.1:%PORT%/"

python -c "import sys,http.server; sys.exit(0 if sys.version_info[0]>=3 else 1)" >nul 2>nul
if errorlevel 1 goto :try_py
echo [Engine] Python 3 HTTP Server
pushd web-game
python -m http.server %PORT% --bind 127.0.0.1
popd
if not errorlevel 1 goto :end

:try_py
py -3 -c "import http.server" >nul 2>nul
if errorlevel 1 goto :try_ps
echo [Engine] Python Launcher (py -3)
pushd web-game
py -3 -m http.server %PORT% --bind 127.0.0.1
popd
if not errorlevel 1 goto :end

:try_ps
echo [Engine] Built-in Windows PowerShell HTTP Server (Zero Dependency)
powershell -NoProfile -ExecutionPolicy Bypass -File tools\serve.ps1 -Port %PORT% -Root web-game

:end
echo.
echo Server stopped.
pause
