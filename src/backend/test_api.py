#!/usr/bin/env python3
"""
Quick test script untuk UMKM Copilot API
Test basic endpoints dan functionality
"""

import requests
import json
from datetime import datetime

BASE_URL = "http://localhost:8000"
API_V1 = f"{BASE_URL}/api/v1"

# Test data
TEST_USER = {
    "email": "test@umkm.com",
    "password": "testpassword123",
    "full_name": "Test User",
    "business_name": "Warung Test",
    "business_type": "kuliner",
    "phone": "081234567890"
}

def print_section(title):
    """Print section header"""
    print("\n" + "=" * 60)
    print(f"🧪 {title}")
    print("=" * 60)

def test_health():
    """Test health endpoint"""
    print_section("Testing Health Check")
    
    response = requests.get(f"{BASE_URL}/health")
    print(f"Status: {response.status_code}")
    print(f"Response: {json.dumps(response.json(), indent=2)}")
    
    return response.status_code == 200

def test_register():
    """Test registration"""
    print_section("Testing Registration")
    
    response = requests.post(
        f"{API_V1}/auth/register",
        json=TEST_USER
    )
    
    print(f"Status: {response.status_code}")
    if response.status_code == 200:
        data = response.json()
        print(f"✅ Registration successful!")
        print(f"Access Token: {data['access_token'][:50]}...")
        return data['access_token']
    else:
        print(f"❌ Registration failed: {response.text}")
        return None

def test_login():
    """Test login"""
    print_section("Testing Login")
    
    response = requests.post(
        f"{API_V1}/auth/login",
        data={
            "username": TEST_USER["email"],
            "password": TEST_USER["password"]
        }
    )
    
    print(f"Status: {response.status_code}")
    if response.status_code == 200:
        data = response.json()
        print(f"✅ Login successful!")
        print(f"Access Token: {data['access_token'][:50]}...")
        return data['access_token']
    else:
        print(f"❌ Login failed: {response.text}")
        return None

def test_dashboard(token):
    """Test dashboard"""
    print_section("Testing Dashboard")
    
    headers = {"Authorization": f"Bearer {token}"}
    response = requests.get(f"{API_V1}/dashboard", headers=headers)
    
    print(f"Status: {response.status_code}")
    if response.status_code == 200:
        data = response.json()
        print(f"✅ Dashboard loaded!")
        print(json.dumps(data, indent=2))
        return True
    else:
        print(f"❌ Dashboard failed: {response.text}")
        return False

def test_create_transaction(token):
    """Test create transaction"""
    print_section("Testing Create Transaction")
    
    headers = {"Authorization": f"Bearer {token}"}
    transaction = {
        "date": datetime.now().isoformat(),
        "type": "pemasukan",
        "category": "Penjualan",
        "amount": 500000,
        "description": "Penjualan hari ini",
        "payment_method": "cash"
    }
    
    response = requests.post(
        f"{API_V1}/finance/transactions",
        json=transaction,
        headers=headers
    )
    
    print(f"Status: {response.status_code}")
    if response.status_code == 201:
        data = response.json()
        print(f"✅ Transaction created!")
        print(json.dumps(data, indent=2))
        return data['id']
    else:
        print(f"❌ Create transaction failed: {response.text}")
        return None

def test_get_transactions(token):
    """Test get transactions"""
    print_section("Testing Get Transactions")
    
    headers = {"Authorization": f"Bearer {token}"}
    response = requests.get(f"{API_V1}/finance/transactions", headers=headers)
    
    print(f"Status: {response.status_code}")
    if response.status_code == 200:
        data = response.json()
        print(f"✅ Transactions retrieved!")
        print(f"Total: {len(data)} transactions")
        if data:
            print(f"First transaction: {json.dumps(data[0], indent=2)}")
        return True
    else:
        print(f"❌ Get transactions failed: {response.text}")
        return False

def test_create_inventory_item(token):
    """Test create inventory item"""
    print_section("Testing Create Inventory Item")
    
    headers = {"Authorization": f"Bearer {token}"}
    item = {
        "name": "Beras Premium",
        "category": "Bahan Baku",
        "unit": "kg",
        "current_stock": 50,
        "minimum_stock": 10,
        "purchase_price": 12000,
        "selling_price": 15000,
        "description": "Beras kualitas premium"
    }
    
    response = requests.post(
        f"{API_V1}/inventory/items",
        json=item,
        headers=headers
    )
    
    print(f"Status: {response.status_code}")
    if response.status_code == 201:
        data = response.json()
        print(f"✅ Inventory item created!")
        print(json.dumps(data, indent=2))
        return data['id']
    else:
        print(f"❌ Create item failed: {response.text}")
        return None

def test_ai_chat(token):
    """Test AI chat"""
    print_section("Testing AI Chat")
    
    headers = {"Authorization": f"Bearer {token}"}
    chat_request = {
        "message": "Halo! Bagaimana kondisi keuangan bisnis saya?",
        "conversation_history": []
    }
    
    response = requests.post(
        f"{API_V1}/ai/chat",
        json=chat_request,
        headers=headers
    )
    
    print(f"Status: {response.status_code}")
    if response.status_code == 200:
        data = response.json()
        print(f"✅ AI Chat response!")
        print(f"Response: {data.get('response', 'No response')}")
        return True
    elif response.status_code == 503:
        print(f"⚠️  AI service not available (GROQ_API_KEY not set)")
        return True  # Not a failure, just not configured
    else:
        print(f"❌ AI chat failed: {response.text}")
        return False

def test_ai_health(token):
    """Test AI health"""
    print_section("Testing AI Health")
    
    headers = {"Authorization": f"Bearer {token}"}
    response = requests.get(f"{API_V1}/ai/health", headers=headers)
    
    print(f"Status: {response.status_code}")
    if response.status_code == 200:
        data = response.json()
        print(f"AI Status: {json.dumps(data, indent=2)}")
        return True
    else:
        print(f"❌ AI health check failed: {response.text}")
        return False

def main():
    """Run all tests"""
    print("\n" + "=" * 60)
    print("🚀 UMKM Copilot API - Quick Test")
    print("=" * 60)
    print(f"Base URL: {BASE_URL}")
    print(f"Make sure the server is running at {BASE_URL}")
    print("=" * 60)
    
    # Test health
    if not test_health():
        print("\n❌ Server is not running! Please start the server first.")
        return
    
    # Register or login
    token = test_register()
    if not token:
        # Try login if registration failed (user might exist)
        token = test_login()
    
    if not token:
        print("\n❌ Authentication failed! Cannot continue tests.")
        return
    
    # Test authenticated endpoints
    test_dashboard(token)
    
    # Test finance
    test_create_transaction(token)
    test_get_transactions(token)
    
    # Test inventory
    test_create_inventory_item(token)
    
    # Test AI
    test_ai_health(token)
    test_ai_chat(token)
    
    # Summary
    print_section("Test Summary")
    print("✅ All basic tests completed!")
    print("\nNext steps:")
    print("1. Open http://localhost:8000/docs for interactive API docs")
    print("2. Test more endpoints manually")
    print("3. Add Groq API key to .env for AI features")
    print("4. Connect your frontend to the API")

if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\n\n❌ Tests interrupted by user")
    except Exception as e:
        print(f"\n\n❌ Test error: {e}")
        import traceback
        traceback.print_exc()
