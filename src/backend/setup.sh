#!/bin/bash
# UMKM Copilot Backend - Setup Script

echo "🔧 UMKM Copilot Backend Setup"
echo "=============================="
echo ""

# Check Python version
echo "Checking Python version..."
python3 --version || {
    echo "❌ Python 3 not found!"
    echo "Please install Python 3.11+ first"
    exit 1
}

# Create virtual environment
if [ -d "venv" ]; then
    echo "⚠️  Virtual environment already exists"
    read -p "Delete and recreate? (y/n) " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        rm -rf venv
        echo "Creating new virtual environment..."
        python3 -m venv venv
    fi
else
    echo "Creating virtual environment..."
    python3 -m venv venv
fi

# Activate virtual environment
echo "Activating virtual environment..."
source venv/bin/activate

# Upgrade pip
echo "Upgrading pip..."
pip install --upgrade pip

# Install dependencies
echo "Installing dependencies..."
echo "This may take a few minutes..."
pip install -r requirements.txt

# Create .env file
if [ ! -f ".env" ]; then
    echo "Creating .env file..."
    cp .env.example .env
    echo "✅ .env file created"
    echo "⚠️  Please edit .env and configure:"
    echo "   - DATABASE_URL (PostgreSQL connection)"
    echo "   - SECRET_KEY (random string min 32 chars)"
    echo "   - GROQ_API_KEY (from console.groq.com)"
else
    echo "✅ .env file already exists"
fi

# Create directories
mkdir -p uploads logs

echo ""
echo "=============================="
echo "✅ Setup completed!"
echo "=============================="
echo ""
echo "Next steps:"
echo "1. Edit .env file with your configuration"
echo "2. Setup PostgreSQL database"
echo "3. Run: ./start.sh to start the server"
echo ""
echo "Get Groq API key (FREE): https://console.groq.com"
echo ""
