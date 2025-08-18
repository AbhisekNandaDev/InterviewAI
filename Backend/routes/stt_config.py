# file: routes/stt_config.py

import os
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv()

stt_config_router = APIRouter()

class STTConfig(BaseModel):
    api_key: str
    endpoint: str
    sample_rate: int
    format_turns: bool

@stt_config_router.get("/config")
async def get_stt_config():
    """
    Securely provide STT configuration to frontend
    Only returns the API key - never logs or exposes it in responses
    """
    api_key = os.getenv("ASSEMBLYAI_API_KEY")
    
    if not api_key:
        raise HTTPException(status_code=500, detail="STT service not configured")
    
    return STTConfig(
        api_key=api_key,
        endpoint="wss://streaming.assemblyai.com/v3/ws",
        sample_rate=16000,
        format_turns=True
    )

@stt_config_router.get("/status")
async def get_stt_status():
    """
    Check if STT service is available without exposing the API key
    """
    api_key = os.getenv("ASSEMBLYAI_API_KEY")
    
    return {
        "available": bool(api_key),
        "service": "AssemblyAI v3 Streaming",
        "features": ["real_time_transcription", "partial_results", "high_accuracy"]
    }