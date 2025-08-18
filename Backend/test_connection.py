# Test AssemblyAI connection using official token-based approach

import asyncio
import websockets
import json
import os
import requests
from dotenv import load_dotenv

load_dotenv()

def generate_streaming_token(api_key):
    """Generate streaming token using AssemblyAI API"""
    try:
        # Try without Bearer prefix first
        headers = {
            "Authorization": api_key,
            "Content-Type": "application/json"
        }
        
        data = {
            "expires_in": 3600  # Token expires in 1 hour
        }
        
        response = requests.post("https://api.assemblyai.com/v2/realtime/token", headers=headers, json=data)
        
        if response.status_code == 200:
            token_data = response.json()
            return token_data.get("token")
        elif response.status_code == 401:
            # Try with Bearer prefix
            print("🔄 Retrying with Bearer prefix...")
            headers["Authorization"] = f"Bearer {api_key}"
            response = requests.post("https://api.assemblyai.com/v2/realtime/token", headers=headers, json=data)
            
            if response.status_code == 200:
                token_data = response.json()
                return token_data.get("token")
            else:
                print(f"❌ Failed to generate token (retry): {response.status_code} - {response.text}")
                return None
        else:
            print(f"❌ Failed to generate token: {response.status_code} - {response.text}")
            return None
            
    except Exception as e:
        print(f"❌ Error generating streaming token: {e}")
        return None

async def test_assemblyai_connection():
    """Test direct connection to AssemblyAI using multiple approaches"""
    api_key = os.getenv("ASSEMBLYAI_API_KEY")
    if not api_key:
        print("❌ No API key found")
        return
    
    print("🔄 Generating streaming token...")
    streaming_token = generate_streaming_token(api_key)
    
    # Try token-based approach first
    if streaming_token:
        print("✅ Streaming token generated")
        url = f"wss://api.assemblyai.com/v2/realtime/ws?sample_rate=16000&token={streaming_token}"
        success = await try_connection(url, "token-based")
        if success:
            return
    
    # Fallback: Try API key directly
    print("🔄 Trying API key directly...")
    url = f"wss://api.assemblyai.com/v2/realtime/ws?sample_rate=16000&token={api_key}"
    success = await try_connection(url, "API key direct")
    
    if not success:
        print("❌ All connection methods failed")

async def try_connection(url, method_name):
    """Try connecting with a specific URL"""
    try:
        print(f"🔄 Connecting to AssemblyAI streaming ({method_name})...")
        
        async with websockets.connect(url) as websocket:
            print(f"✅ Connected successfully using {method_name}!")
            
            # Listen for initial messages
            try:
                message = await asyncio.wait_for(websocket.recv(), timeout=10.0)
                data = json.loads(message)
                print(f"📨 Received: {data}")
                
                if data.get("message_type") == "SessionBegins":
                    print("✅ Session started successfully")
                    
                    # Send a test audio message
                    test_message = {"audio_data": ""}
                    await websocket.send(json.dumps(test_message))
                    print("📤 Sent test message")
                    
                    # Wait for more messages
                    await asyncio.sleep(3)
                    print("✅ Connection stable")
                    return True
                    
            except asyncio.TimeoutError:
                print("⚠️ No initial message received (timeout)")
                return False
            except Exception as e:
                print(f"❌ Error during communication: {e}")
                return False
                
    except Exception as e:
        print(f"❌ Connection failed ({method_name}): {e}")
        return False

if __name__ == "__main__":
    asyncio.run(test_assemblyai_connection())