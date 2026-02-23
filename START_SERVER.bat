@echo off
echo ======================================
echo   Sindhi Songs Music Player Launcher
echo ======================================
echo.
echo Starting local web server...
echo.
echo Please wait...
echo.

REM Try Python 3 first
python --version >nul 2>&1
if %errorlevel% == 0 (
    echo Starting server with Python 3...
    echo.
    echo Open your browser and go to: http://localhost:3000/Index.html
    echo.
    echo Press Ctrl+C to stop the server
    echo.
    python -m http.server 3000
    goto END
)

REM Try Python 2
python --version >nul 2>&1
if %errorlevel% == 0 (
    echo Starting server with Python 2...
    echo.
    echo Open your browser and go to: http://localhost:3000/Index.html
    echo.
    echo Press Ctrl+C to stop the server
    echo.
    python -m SimpleHTTPServer 3000
    goto END
)

REM Try Node.js
node --version >nul 2>&1
if %errorlevel% == 0 (
    echo Python not found. Trying Node.js...
    echo.
    npx http-server -p 3000
    goto END
)

REM Try PHP
php --version >nul 2>&1
if %errorlevel% == 0 (
    echo Python and Node.js not found. Trying PHP...
    echo.
    echo Open your browser and go to: http://localhost:3000/Index.html
    echo.
    echo Press Ctrl+C to stop the server
    echo.
    php -S localhost:3000
    goto END
)

REM No server found
echo ERROR: No web server found!
echo.
echo Please install one of the following:
echo   - Python (recommended): https://www.python.org/downloads/
echo   - Node.js: https://nodejs.org/
echo   - PHP: https://www.php.net/downloads
echo.
echo Then run this file again.
echo.
pause
goto END

:END
