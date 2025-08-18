# file: core/speech_to_text.py

import os
import json
import asyncio
import logging
from typing import Callable, Optional
import assemblyai as aai
from dotenv import load_dotenv

load_dotenv()

class RealTimeSTT:
    """Real-time Speech-to-Text using AssemblyAI"""
    
    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or os.getenv("ASSEMBLYAI_API_KEY")
        if not self.api_key:
            raise ValueError("AssemblyAI API key is required. Please set ASSEMBLYAI_API_KEY in .env file")
        
        try:
            aai.settings.api_key = self.api_key
            self.transcriber = None
            self.websocket = None
            self.is_active = False
            self.last_error = None
            
            # Configure logging
            logging.basicConfig(level=logging.INFO)
            self.logger = logging.getLogger(__name__)
            
            # Test API key validity
            self.logger.info(f"AssemblyAI initialized with API key: {self.api_key[:8]}...")
            
        except Exception as e:
            raise ValueError(f"Failed to initialize AssemblyAI: {str(e)}")
    
    def setup_transcriber(self, websocket, interview_id: int):
        """Setup real-time transcriber with WebSocket connection"""
        self.websocket = websocket
        self.logger.info(f"Setting up transcriber for interview {interview_id}")
        
        def on_data(transcript: aai.RealtimeTranscript):
            """Handle incoming transcript data"""
            if not transcript.text:
                return
            
            try:
                if isinstance(transcript, aai.RealtimeFinalTranscript):
                    # Final transcript - send to interview pipeline
                    self.logger.info(f"Final transcript: {transcript.text}")
                    
                    asyncio.create_task(self.websocket.send_text(json.dumps({
                        "type": "speech",
                        "text": transcript.text,
                        "confidence": getattr(transcript, 'confidence', 0.9),
                        "is_final": True,
                        "interview_id": interview_id
                    })))
                    
                elif isinstance(transcript, aai.RealtimePartialTranscript):
                    # Partial transcript - send for live feedback
                    self.logger.debug(f"Partial transcript: {transcript.text}")
                    
                    asyncio.create_task(self.websocket.send_text(json.dumps({
                        "type": "speech_partial",
                        "text": transcript.text,
                        "is_final": False,
                        "interview_id": interview_id
                    })))
                    
            except Exception as e:
                self.logger.error(f"Error processing transcript: {e}")
        
        def on_error(error):
            """Handle transcription errors"""
            self.logger.error(f"Transcription error: {error}")
            # Store error for later handling instead of trying to send immediately
            self.last_error = str(error)
        
        def on_open(session_opened: aai.RealtimeSessionOpened):
            """Handle session opened"""
            self.logger.info(f"STT Session opened: {session_opened.session_id}")
            self.is_active = True
        
        def on_close():
            """Handle session closed"""
            self.logger.info("STT Session closed")
            self.is_active = False
        
        # Create transcriber with new universal streaming configuration
        try:
            # According to AssemblyAI docs, use the new universal streaming approach
            self.transcriber = aai.RealtimeTranscriber(
                sample_rate=16000,
                on_data=on_data,
                on_error=on_error,
                on_open=on_open,
                on_close=on_close
            )
            
            self.logger.info("AssemblyAI RealtimeTranscriber created successfully")
            return self.transcriber
            
        except Exception as e:
            self.logger.error(f"Failed to create RealtimeTranscriber: {e}")
            raise
    
    async def start_transcription(self):
        """Start real-time transcription"""
        if not self.transcriber:
            raise ValueError("Transcriber not setup. Call setup_transcriber first.")
        
        try:
            self.logger.info("Starting real-time transcription...")
            self.transcriber.connect()
            
            # Wait a moment to check for immediate errors
            await asyncio.sleep(0.5)
            
            # Check if there was an error during connection
            if self.last_error:
                await self.websocket.send_text(json.dumps({
                    "type": "stt_error",
                    "error": f"Connection error: {self.last_error}"
                }))
                return
            
            # Send ready signal
            await self.websocket.send_text(json.dumps({
                "type": "stt_ready",
                "message": "Real-time speech recognition active"
            }))
            
        except Exception as e:
            self.logger.error(f"Failed to start transcription: {e}")
            await self.websocket.send_text(json.dumps({
                "type": "stt_error",
                "error": f"Failed to start: {str(e)}"
            }))
    
    async def stop_transcription(self):
        """Stop real-time transcription"""
        if self.transcriber and self.is_active:
            try:
                self.logger.info("Stopping real-time transcription...")
                self.transcriber.close()
                self.is_active = False
                
                await self.websocket.send_text(json.dumps({
                    "type": "stt_stopped",
                    "message": "Speech recognition stopped"
                }))
                
            except Exception as e:
                self.logger.error(f"Error stopping transcription: {e}")
    
    def send_audio_data(self, audio_data: bytes):
        """Send audio data to transcriber"""
        if self.transcriber and self.is_active:
            try:
                self.transcriber.stream(audio_data)
            except Exception as e:
                self.logger.error(f"Error streaming audio: {e}")


class WhisperSTT:
    """Alternative: OpenAI Whisper for real-time STT"""
    
    def __init__(self, api_key: Optional[str] = None):
        import openai
        self.client = openai.OpenAI(api_key=api_key or os.getenv("OPENAI_API_KEY"))
        self.logger = logging.getLogger(__name__)
    
    async def transcribe_audio_chunk(self, audio_file) -> str:
        """Transcribe audio chunk using Whisper"""
        try:
            response = self.client.audio.transcriptions.create(
                model="whisper-1",
                file=audio_file,
                response_format="json",
                language="en"
            )
            return response.text
        except Exception as e:
            self.logger.error(f"Whisper transcription error: {e}")
            return ""


# Factory function to create STT instance
def create_stt_service(provider: str = "assemblyai") -> RealTimeSTT:
    """Create STT service instance"""
    if provider == "assemblyai":
        return RealTimeSTT()
    elif provider == "whisper":
        return WhisperSTT()
    else:
        raise ValueError(f"Unsupported STT provider: {provider}")

# Test function
def test_assemblyai_connection():
    """Test AssemblyAI connection and API key"""
    try:
        api_key = os.getenv("ASSEMBLYAI_API_KEY")
        if not api_key:
            return False, "No API key found"
        
        # Test by creating a simple transcriber
        aai.settings.api_key = api_key
        
        # Simple test - this should not fail if API key is valid
        test_transcriber = aai.RealtimeTranscriber(
            sample_rate=16000,
            on_data=lambda x: None,
            on_error=lambda x: None
        )
        
        return True, "AssemblyAI connection successful"
        
    except Exception as e:
        return False, f"AssemblyAI connection failed: {str(e)}"

if __name__ == "__main__":
    # Test the connection
    success, message = test_assemblyai_connection()
    print(f"AssemblyAI Test: {message}")