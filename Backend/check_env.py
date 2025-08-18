# file: InterviewAI/Backend/check_env.py

import os
from dotenv import load_dotenv

print("--- Starting Environment Check ---")

# Attempt to load the .env file from the current directory
is_loaded = load_dotenv()

if is_loaded:
    print("✅ .env file was found and loaded successfully.")
else:
    print("❌ CRITICAL: .env file was NOT found in this directory.")
    print("   Please ensure a file named exactly '.env' exists here.")

# Attempt to get the specific API key
api_key = os.getenv("ASSEMBLYAI_API_KEY")

if api_key:
    print(f"✅ ASSEMBLYAI_API_KEY was found.")
    print(f"   The key is: '{api_key}'")
else:
    print("❌ CRITICAL: ASSEMBLYAI_API_KEY was NOT found in the environment variables.")
    print("   Please check the spelling and ensure it's in your .env file.")

print("--- Environment Check Complete ---")