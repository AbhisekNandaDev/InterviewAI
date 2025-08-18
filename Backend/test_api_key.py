# Test AssemblyAI API key validity

import os
import requests
from dotenv import load_dotenv

load_dotenv()

def test_api_key():
    """Test if the AssemblyAI API key is valid"""
    api_key = os.getenv("ASSEMBLYAI_API_KEY")
    if not api_key:
        print("❌ No API key found in .env file")
        return False
    
    print(f"🔍 Testing API key: {api_key[:8]}...")
    
    # Test with a simple transcription endpoint
    headers = {
        "Authorization": api_key,
        "Content-Type": "application/json"
    }
    
    # Try to get account info or make a simple API call
    test_url = "https://api.assemblyai.com/v2/transcript"
    
    try:
        response = requests.get(test_url, headers=headers)
        print(f"📊 Response status: {response.status_code}")
        
        if response.status_code == 200:
            print("✅ API key is valid!")
            return True
        elif response.status_code == 401:
            print("❌ API key is invalid or unauthorized")
            
            # Try with Bearer prefix
            print("🔄 Trying with Bearer prefix...")
            headers["Authorization"] = f"Bearer {api_key}"
            response = requests.get(test_url, headers=headers)
            
            if response.status_code == 200:
                print("✅ API key is valid with Bearer prefix!")
                return True
            else:
                print(f"❌ Still unauthorized with Bearer: {response.status_code}")
                return False
        else:
            print(f"⚠️ Unexpected response: {response.status_code} - {response.text}")
            return False
            
    except Exception as e:
        print(f"❌ Error testing API key: {e}")
        return False

if __name__ == "__main__":
    test_api_key()