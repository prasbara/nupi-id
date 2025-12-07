@echo off
REM UMKM Copilot Backend - Start Script (Windows)

REM Check if virtual environment exists
if not exist "venv" (
    echo ❌ Virtual environment not found!
    echo Run setup.bat first to create virtual environment
    pause
    exit /b 1
)

REM Activate virtual environment
call venv\Scripts\activate

REM Check if .env exists
if not exist ".env" (
    echo ⚠️  .env file not found!
    echo Creating .env from .env.example...
    copy .env.example .env
    echo ⚠️  Please edit .env and add your configuration
    echo Then run this script again.
    pause
    exit /b 1
)

REM Create directories
if not exist "uploads" mkdir uploads
if not exist "logs" mkdir logs
if not exist "static" mkdir static

REM Show awesome ASCII banner
python ascii_art.py

REM Run with uvicorn
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000