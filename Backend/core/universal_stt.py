# file: core/universal_stt.py

import os
import json
import asyncio
import logging
import websockets
import base64
from typing import Optional
from dotenv import load_dotenv

load_dotenv()

class UniversalSTT:
    """Universal Speech-to-Text using AssemblyAI's new Universal Streaming API"""
    
    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or os.getenv("ASSEMBLYAI_API_KEY")
        if not self.api_key:
            raise ValueError("AssemblyAI API key is required")
        
        self.websocket = None
        self.assemblyai_ws = None
        self.is_active = False
        self.logger = logging.getLogger(__name__)
        
        # AssemblyAI Universal Streaming endpoint
        self.assemblyai_url = "wss://api.assemblyai.com/v2/realtime/ws"
    
    def setup_for_websocket(self, websocket, interview_id: int):
        """Setup STT for WebSocket communication"""
        self.websocket = websocket
        self.interview_id = interview_id
        self.logger.info(f"Universal STT setup for interview {interview_id}")
    
    async def send_websocket_message(self, message_data):
        """Safely send WebSocket message"""
        if self.websocket:
            try:
                await self.websocket.send_text(json.dumps(message_data))
            except Exception as e:
                self.logger.error(f"Failed to send WebSocket message: {e}")
    
    async def connect_to_assemblyai(self):
        """Connect to AssemblyAI Universal Streaming WebSocket"""
        try:
            # Build URL with token in query parameter
            url = f"{self.assemblyai_url}?token={self.api_key}"
            
            self.logger.info("Connecting to AssemblyAI Universal Streaming...")
            
            # Connect with proper headers
            extra_headers = {
                "Authorization": f"Bearer {self.api_key}"
            }
            
            self.assemblyai_ws = await websockets.connect(
                url, 
                extra_headers=extra_headers,
                ping_interval=20,
                ping_timeout=10
            )
            
            # Send initial configuration message
            config_message = {
                "sample_rate": 16000,
                "word_boost": ["technical", "programming", "algorithm", "database", "API", "framework"],
                "encoding": "pcm_s16le"
            }
            
            await self.assemblyai_ws.send(json.dumps(config_message))
            
            # Start listening for messages
            asyncio.create_task(self.listen_to_assemblyai())
            
            self.is_active = True
            self.logger.info("✅ Connected to AssemblyAI Universal Streaming")
            
            # Wait a moment to ensure connection is stable
            await asyncio.sleep(1)
            
            return True
            
        except Exception as e:
            self.logger.error(f"Failed to connect to AssemblyAI: {e}")
            return False
    
    async def listen_to_assemblyai(self):
        """Listen for messages from AssemblyAI WebSocket"""
        try:
            async for message in self.assemblyai_ws:
                try:
                    data = json.loads(message)
                    self.logger.debug(f"Received from AssemblyAI: {data}")
                    await self.handle_assemblyai_message(data)
                except json.JSONDecodeError as e:
                    self.logger.error(f"Failed to parse AssemblyAI message: {e}")
                    self.logger.error(f"Raw message: {message}")
                
        except websockets.exceptions.ConnectionClosed as e:
            self.logger.warning(f"AssemblyAI WebSocket connection closed: {e}")
            self.is_active = False
            await self.send_websocket_message({
                "type": "stt_error",
                "error": "AssemblyAI connection lost"
            })
        except Exception as e:
            self.logger.error(f"Error listening to AssemblyAI: {e}")
            self.is_active = False
            await self.send_websocket_message({
                "type": "stt_error", 
                "error": f"AssemblyAI listener error: {str(e)}"
            })
    
    async def handle_assemblyai_message(self, data):
        """Handle messages from AssemblyAI"""
        try:
            message_type = data.get("message_type")
            
            if message_type == "PartialTranscript":
                # Partial transcript
                text = data.get("text", "")
                if text:
                    await self.send_websocket_message({
                        "type": "speech_partial",
                        "text": text,
                        "is_final": False,
                        "interview_id": self.interview_id
                    })
            
            elif message_type == "FinalTranscript":
                # Final transcript
                text = data.get("text", "")
                confidence = data.get("confidence", 0.9)
                
                if text:
                    self.logger.info(f"Final transcript: {text}")
                    await self.send_websocket_message({
                        "type": "speech",
                        "text": text,
                        "confidence": confidence,
                        "is_final": True,
                        "interview_id": self.interview_id
                    })
            
            elif message_type == "SessionBegins":
                self.logger.info("AssemblyAI session began")
                await self.send_websocket_message({
                    "type": "stt_ready",
                    "message": "Universal STT session active"
                })
            
            elif message_type == "SessionTerminated":
                self.logger.info("AssemblyAI session terminated")
                self.is_active = False
                
        except Exception as e:
            self.logger.error(f"Error handling AssemblyAI message: {e}")
    
    async def send_audio_data(self, audio_data: bytes):
        """Send audio data to AssemblyAI"""
        if self.assemblyai_ws and self.is_active:
            try:
                # Convert audio data to base64
                audio_base64 = base64.b64encode(audio_data).decode('utf-8')
                
                # Send audio data
                message = {
                    "audio_data": audio_base64
                }
                
                await self.assemblyai_ws.send(json.dumps(message))
                
            except Exception as e:
                self.logger.error(f"Error sending audio data: {e}")
    
    async def start_service(self):
        """Start the Universal STT service"""
        try:
            success = await self.connect_to_assemblyai()
            
            if success:
                await self.send_websocket_message({
                    "type": "stt_ready",
                    "message": "Universal STT service active",
                    "mode": "universal_streaming"
                })
            else:
                await self.send_websocket_message({
                    "type": "stt_error",
                    "error": "Failed to connect to AssemblyAI Universal Streaming"
                })
                
        except Exception as e:
            self.logger.error(f"Error starting Universal STT: {e}")
            await self.send_websocket_message({
                "type": "stt_error",
                "error": f"Universal STT start failed: {str(e)}"
            })
    
    async def stop_service(self):
        """Stop the Universal STT service"""
        try:
            self.is_active = False
            
            if self.assemblyai_ws:
                # Send terminate message
                terminate_message = {"terminate_session": True}
                await self.assemblyai_ws.send(json.dumps(terminate_message))
                await self.assemblyai_ws.close()
                self.assemblyai_ws = None
            
            await self.send_websocket_message({
                "type": "stt_stopped",
                "message": "Universal STT service stopped"
            })
            
            self.logger.info("Universal STT service stopped")
            
        except Exception as e:
            self.logger.error(f"Error stopping Universal STT: {e}")


def test_universal_stt():
    """Test the Universal STT service"""
    try:
        api_key = os.getenv("ASSEMBLYAI_API_KEY")
        if not api_key:
            return False, "No API key found"
        
        # Test by creating the service
        universal_stt = UniversalSTT(api_key)
        
        return True, "Universal STT service ready"
        
    except Exception as e:
        return False, f"Universal STT test failed: {str(e)}"

if __name__ == "__main__":
    success, message = test_universal_stt()
    print(f"Universal STT Test: {message}")