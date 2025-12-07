@echo off
REM UMKM Copilot Backend - Setup Script (Windows)

echo 🔧 UMKM Copilot Backend Setup
echo ==============================
echo.

REM Check Python version
echo Checking Python version...
python --version >nul 2>&1 || (
    echo ❌ Python not found!
    echo Please install Python 3.11+ first
    pause
    exit /b 1
)

REM Create virtual environment
if exist "venv" (
    echo ⚠️  Virtual environment already exists
    set /p recreate="Delete and recreate? (y/n): "
    if /i "%recreate%"=="y" (
        rmdir /s /q venv
        echo Creating new virtual environment...
        python -m venv venv
    )
) else (
    echo Creating virtual environment...
    python -m venv venv
)

REM Activate virtual environment
echo Activating virtual environment...
call venv\Scripts\activate

REM Upgrade pip
echo Upgrading pip...
python -m pip install --upgrade pip

REM Install dependencies
echo Installing dependencies...
echo This may take a few minutes...
pip install -r requirements.txt

REM Create .env file
if not exist ".env" (
    echo Creating .env file...
    copy .env.example .env
    echo ✅ .env file created
    echo ⚠️  Please edit .env and configure:
    echo    - DATABASE_URL
    echo    - SECRET_KEY
    echo    - GROQ_API_KEY
) else (
    echo ✅ .env file already exists
)

REM Create directories
if not exist "uploads" mkdir uploads
if not exist "logs" mkdir logs

echo.
echo ==============================
echo ✅ Setup completed!
echo ==============================
echo.
echo Next steps:
echo 1. Edit .env file with your configuration
echo 2. Setup PostgreSQL database
echo 3. Run: start.bat to start the server
echo.
echo Get Groq API key (FREE): https://console.groq.com
echo.
pause
