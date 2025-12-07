#!/usr/bin/env python3
"""
UMKM Copilot ASCII Art
Display awesome branding in terminal
"""

COLORS = {
    'CYAN': '\033[96m',
    'BLUE': '\033[94m',
    'GREEN': '\033[92m',
    'YELLOW': '\033[93m',
    'RED': '\033[91m',
    'BOLD': '\033[1m',
    'END': '\033[0m'
}

LOGO_ASCII = """
{CYAN}{BOLD}
    ██╗   ██╗███╗   ███╗██╗  ██╗███╗   ███╗
    ██║   ██║████╗ ████║██║ ██╔╝████╗ ████║
    ██║   ██║██╔████╔██║█████╔╝ ██╔████╔██║
    ██║   ██║██║╚██╔╝██║██╔═██╗ ██║╚██╔╝██║
    ╚██████╔╝██║ ╚═╝ ██║██║  ██╗██║ ╚═╝ ██║
     ╚═════╝ ╚═╝     ╚═╝╚═╝  ╚═╝╚═╝     ╚═╝
{END}{BLUE}
    ╔═══════════════════════════════════════╗
    ║    {BOLD}COPILOT FOR YOUR BUSINESS{END}{BLUE}      ║
    ╚═══════════════════════════════════════╝
{END}
"""

WELCOME_MSG = """
{GREEN}{BOLD}✨ Welcome to UMKM Copilot API ✨{END}

{CYAN}🚀 AI-Powered Platform for Indonesian SMEs{END}

{YELLOW}Features:{END}
  💰 Finance Management with AI Analysis
  📦 Inventory Tracking & Optimization
  📈 Sales Trend Forecasting
  📱 Social Media Caption Generator
  🤖 AI Assistant Chatbot
  📊 Real-time Dashboard
  
{GREEN}Status: {BOLD}✅ PRODUCTION READY{END}

{CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━{END}
"""

SERVER_INFO = """
{BOLD}{CYAN}📍 Server Information:{END}
  
  🌐 API:        http://localhost:8000
  📖 Docs:       http://localhost:8000/docs
  🏥 Health:     http://localhost:8000/health
  📊 Metrics:    http://localhost:8000/metrics (soon)
  
{BOLD}{YELLOW}🔑 Authentication:{END}
  Register:      POST /api/v1/auth/register
  Login:         POST /api/v1/auth/login
  
{BOLD}{BLUE}💡 Quick Start:{END}
  1. Register via /docs or curl
  2. Login to get JWT token
  3. Use token in Authorization header
  4. Start building your UMKM app!

{CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━{END}
"""

FOOTER = """
{GREEN}Made with ❤️  for UMKM Indonesia{END}
{CYAN}📧 support@umkmcopilot.com{END}
{BLUE}⭐ Star us on GitHub!{END}

{YELLOW}Press CTRL+C to stop the server{END}
"""


def print_colored(text):
    """Print text with colors"""
    for color, code in COLORS.items():
        text = text.replace(f'{{{color}}}', code)
    print(text)


def show_startup_banner():
    """Show awesome startup banner"""
    print_colored(LOGO_ASCII)
    print_colored(WELCOME_MSG)
    print_colored(SERVER_INFO)
    print_colored(FOOTER)


def show_shutdown_banner():
    """Show shutdown message"""
    message = f"""
{YELLOW}{BOLD}
╔═══════════════════════════════════════╗
║     Server Shutting Down... 👋        ║
╚═══════════════════════════════════════╝
{END}

{GREEN}Thank you for using UMKM Copilot!{END}
{CYAN}See you next time! 🚀{END}
"""
    print_colored(message)


if __name__ == "__main__":
    show_startup_banner()
