# Test script for Speech-to-Text functionality

import asyncio
import os
from core.speech_to_text import RealTimeSTT, test_assemblyai_connection

async def test_stt_initialization():
    """Test STT initialization"""
    print("Testing STT initialization...")
    
    try:
        # Test AssemblyAI connection
        success, message = test_assemblyai_connection()
        print(f"✅ AssemblyAI Test: {message}")
        
        if success:
            # Test STT class initialization
            stt = RealTimeSTT()
            print("✅ RealTimeSTT class initialized successfully")
            
            # Test transcriber setup (without websocket)
            print("✅ STT service ready for use")
            return True
        else:
            print("❌ AssemblyAI connection failed")
            return False
            
    except Exception as e:
        print(f"❌ STT initialization failed: {e}")
        return False

def check_environment():
    """Check if all required environment variables are set"""
    print("Checking environment variables...")
    
    required_vars = [
        "ASSEMBLYAI_API_KEY",
        "GOOGLE_API_KEY"
    ]
    
    missing_vars = []
    for var in required_vars:
        if not os.getenv(var):
            missing_vars.append(var)
        else:
            print(f"✅ {var}: Set")
    
    if missing_vars:
        print(f"❌ Missing environment variables: {missing_vars}")
        return False
    
    print("✅ All required environment variables are set")
    return True

async def test_assemblyai_v3_streaming():
    """Test AssemblyAI v3 Streaming STT service"""
    print("Testing AssemblyAI v3 Streaming STT service...")
    
    try:
        from core.assemblyai_v3_streaming import AssemblyAIV3Streaming, test_assemblyai_v3_streaming
        
        success, message = test_assemblyai_v3_streaming()
        if success:
            print(f"✅ AssemblyAI v3 Streaming: {message}")
            
            # Test initialization
            v3_streaming_stt = AssemblyAIV3Streaming()
            print("✅ AssemblyAI v3 Streaming class initialized")
            return True
        else:
            print(f"❌ AssemblyAI v3 Streaming failed: {message}")
            return False
            
    except Exception as e:
        print(f"❌ AssemblyAI v3 Streaming error: {e}")
        return False

async def test_simple_stt():
    """Test simple STT service"""
    print("Testing Simple STT service...")
    
    try:
        from core.simple_stt import SimpleSTT, test_simple_stt
        
        success, message = test_simple_stt()
        if success:
            print(f"✅ Simple STT: {message}")
            
            # Test initialization
            simple_stt = SimpleSTT()
            print("✅ Simple STT class initialized")
            return True
        else:
            print(f"❌ Simple STT failed: {message}")
            return False
            
    except Exception as e:
        print(f"❌ Simple STT error: {e}")
        return False

async def main():
    """Main test function"""
    print("=== Enhanced STT System Test ===\n")
    
    # Check environment
    env_ok = check_environment()
    print()
    
    # Test AssemblyAI v3 Streaming (working implementation)
    v3_streaming_ok = await test_assemblyai_v3_streaming()
    print()
    
    # Test Real-time STT (legacy)
    realtime_ok = await test_stt_initialization()
    print()
    
    # Test Simple STT (fallback)
    simple_ok = await test_simple_stt()
    print()
    
    if env_ok and (v3_streaming_ok or realtime_ok or simple_ok):
        print("🎉 STT system is ready!")
        if v3_streaming_ok:
            print("✅ AssemblyAI v3 Streaming available (Working Real-time)")
        if realtime_ok:
            print("✅ Real-time STT available (AssemblyAI Legacy)")
        if simple_ok:
            print("✅ Simple STT available (AssemblyAI File-based)")
        
        print("\nTo use in your interview:")
        print("1. Make sure your .env file has ASSEMBLYAI_API_KEY")
        print("2. Start the FastAPI server")
        print("3. Connect to WebSocket - STT will initialize automatically")
        print("4. System will use the best available STT service")
        print("5. Priority: AssemblyAI v3 Streaming → Simple STT → Browser STT")
    else:
        print("❌ STT system not ready. Will fallback to browser STT.")
        print("Check your ASSEMBLYAI_API_KEY in .env file")

if __name__ == "__main__":
    asyncio.run(main())