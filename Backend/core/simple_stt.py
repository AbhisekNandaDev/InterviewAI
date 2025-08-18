# file: core/simple_stt.py

import os
import json
import asyncio
import logging
from typing import Optional
import assemblyai as aai
from dotenv import load_dotenv

load_dotenv()

class SimpleSTT:
    """Simplified Speech-to-Text using AssemblyAI with better error handling"""
    
    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or os.getenv("ASSEMBLYAI_API_KEY")
        if not self.api_key:
            raise ValueError("AssemblyAI API key is required")
        
        aai.settings.api_key = self.api_key
        self.websocket = None
        self.is_active = False
        self.logger = logging.getLogger(__name__)
    
    async def send_websocket_message(self, message_data):
        """Safely send WebSocket message"""
        if self.websocket:
            try:
                await self.websocket.send_text(json.dumps(message_data))
            except Exception as e:
                self.logger.error(f"Failed to send WebSocket message: {e}")
    
    def setup_for_websocket(self, websocket, interview_id: int):
        """Setup STT for WebSocket communication"""
        self.websocket = websocket
        self.interview_id = interview_id
        self.logger.info(f"STT setup for interview {interview_id}")
    
    async def transcribe_audio_file(self, audio_file_path: str) -> str:
        """Transcribe audio file using AssemblyAI"""
        try:
            self.logger.info(f"Transcribing audio file: {audio_file_path}")
            
            # Use the standard transcription API (not real-time)
            transcriber = aai.Transcriber()
            transcript = transcriber.transcribe(audio_file_path)
            
            if transcript.status == aai.TranscriptStatus.error:
                self.logger.error(f"Transcription failed: {transcript.error}")
                return ""
            
            self.logger.info(f"Transcription successful: {transcript.text[:100]}...")
            return transcript.text
            
        except Exception as e:
            self.logger.error(f"Transcription error: {e}")
            return ""
    
    async def handle_audio_chunk(self, audio_data: bytes) -> str:
        """Handle audio chunk - save temporarily and transcribe"""
        try:
            # Save audio chunk to temporary file
            temp_file = f"temp_audio_{self.interview_id}.wav"
            
            with open(temp_file, "wb") as f:
                f.write(audio_data)
            
            # Transcribe the chunk
            text = await self.transcribe_audio_file(temp_file)
            
            # Clean up temp file
            if os.path.exists(temp_file):
                os.remove(temp_file)
            
            return text
            
        except Exception as e:
            self.logger.error(f"Error handling audio chunk: {e}")
            return ""
    
    async def start_service(self):
        """Start the STT service"""
        self.is_active = True
        await self.send_websocket_message({
            "type": "stt_ready",
            "message": "Simple STT service active (file-based transcription)",
            "mode": "chunk_based"
        })
    
    async def stop_service(self):
        """Stop the STT service"""
        self.is_active = False
        await self.send_websocket_message({
            "type": "stt_stopped",
            "message": "STT service stopped"
        })


def test_simple_stt():
    """Test the simple STT service"""
    try:
        api_key = os.getenv("ASSEMBLYAI_API_KEY")
        if not api_key:
            return False, "No API key found"
        
        # Test by creating a simple transcriber
        aai.settings.api_key = api_key
        
        # Test with a simple transcriber instance
        transcriber = aai.Transcriber()
        
        return True, "Simple STT service ready"
        
    except Exception as e:
        return False, f"Simple STT test failed: {str(e)}"

if __name__ == "__main__":
    success, message = test_simple_stt()
    print(f"Simple STT Test: {message}")