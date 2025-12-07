#!/bin/bash
# UMKM Copilot Backend - Start Script

# Check if virtual environment exists
if [ ! -d "venv" ]; then
    echo "❌ Virtual environment not found!"
    echo "Run setup.sh first to create virtual environment"
    exit 1
fi

# Activate virtual environment
source venv/bin/activate

# Check if .env exists
if [ ! -f ".env" ]; then
    echo "⚠️  .env file not found!"
    echo "Creating .env from .env.example..."
    cp .env.example .env
    echo "⚠️  Please edit .env and add your configuration (DATABASE_URL, GROQ_API_KEY, etc.)"
    echo "Then run this script again."
    exit 1
fi

# Check if dependencies are installed
pip list | grep -q fastapi || {
    echo "Installing dependencies..."
    pip install -r requirements.txt
}

# Create uploads and logs directory
mkdir -p uploads logs static

# Show awesome ASCII banner
python ascii_art.py

# Run with uvicorn
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000