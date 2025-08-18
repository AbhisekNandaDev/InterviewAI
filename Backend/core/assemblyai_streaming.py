# file: core/assemblyai_streaming.py

import os
import json
import asyncio
import logging
import websockets
import base64
import requests
from typing import Optional
from dotenv import load_dotenv

load_dotenv()

class AssemblyAIStreaming:
    """AssemblyAI Streaming STT following official documentation"""
    
    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or os.getenv("ASSEMBLYAI_API_KEY")
        if not self.api_key:
            raise ValueError("AssemblyAI API key is required")
        
        self.websocket = None
        self.assemblyai_ws = None
        self.is_active = False
        self.logger = logging.getLogger(__name__)
        self.streaming_token = None
        
        # AssemblyAI API endpoints
        self.token_url = "https://api.assemblyai.com/v2/realtime/token"
        self.streaming_url = "wss://api.assemblyai.com/v2/realtime/ws"
    
    def setup_for_websocket(self, websocket, interview_id: int):
        """Setup for WebSocket communication"""
        self.websocket = websocket
        self.interview_id = interview_id
        self.logger.info(f"AssemblyAI Streaming setup for interview {interview_id}")
    
    def generate_streaming_token(self):
        """Generate streaming token using AssemblyAI API"""
        try:
            headers = {
                "Authorization": self.api_key,  # Try without Bearer prefix first
                "Content-Type": "application/json"
            }
            
            data = {
                "expires_in": 3600  # Token expires in 1 hour
            }
            
            response = requests.post(self.token_url, headers=headers, json=data)
            
            if response.status_code == 200:
                token_data = response.json()
                self.streaming_token = token_data.get("token")
                self.logger.info("✅ Generated streaming token")
                return True
            elif response.status_code == 401:
                # Try with Bearer prefix
                self.logger.info("Retrying with Bearer prefix...")
                headers["Authorization"] = f"Bearer {self.api_key}"
                response = requests.post(self.token_url, headers=headers, json=data)
                
                if response.status_code == 200:
                    token_data = response.json()
                    self.streaming_token = token_data.get("token")
                    self.logger.info("✅ Generated streaming token with Bearer")
                    return True
                else:
                    self.logger.error(f"Failed to generate token (retry): {response.status_code} - {response.text}")
                    return False
            else:
                self.logger.error(f"Failed to generate token: {response.status_code} - {response.text}")
                return False
                
        except Exception as e:
            self.logger.error(f"Error generating streaming token: {e}")
            return False
    
    async def send_websocket_message(self, message_data):
        """Safely send WebSocket message"""
        if self.websocket:
            try:
                await self.websocket.send_text(json.dumps(message_data))
            except Exception as e:
                self.logger.error(f"Failed to send WebSocket message: {e}")
    
    async def start_service(self):
        """Start the AssemblyAI streaming service"""
        try:
            self.logger.info("Starting AssemblyAI streaming...")
            
            # Try token-based approach first
            streaming_url = None
            
            if self.generate_streaming_token():
                # Use generated token
                streaming_url = f"{self.streaming_url}?sample_rate=16000&token={self.streaming_token}"
                self.logger.info("Using generated streaming token")
            else:
                # Fallback: Try using API key directly (some endpoints support this)
                self.logger.info("Token generation failed, trying API key directly...")
                streaming_url = f"{self.streaming_url}?sample_rate=16000&token={self.api_key}"
            
            self.logger.info("Connecting to AssemblyAI streaming WebSocket...")
            self.assemblyai_ws = await websockets.connect(
                streaming_url,
                ping_interval=30,
                ping_timeout=10
            )
            
            self.is_active = True
            
            # Start message listener
            asyncio.create_task(self.listen_for_messages())
            
            self.logger.info("✅ AssemblyAI streaming started")
            
            await self.send_websocket_message({
                "type": "stt_ready",
                "message": "AssemblyAI streaming active",
                "mode": "assemblyai_streaming"
            })
            
        except Exception as e:
            self.logger.error(f"Failed to start AssemblyAI streaming: {e}")
            await self.send_websocket_message({
                "type": "stt_error",
                "error": f"AssemblyAI streaming failed: {str(e)}"
            })
    


    async def listen_for_messages(self):
        """Listen for messages from AssemblyAI"""
        try:
            async for message in self.assemblyai_ws:
                try:
                    data = json.loads(message)
                    self.logger.debug(f"Received: {data.get('message_type', 'unknown')}")
                    await self.process_message(data)
                except json.JSONDecodeError as e:
                    self.logger.error(f"Failed to parse message: {e}")
                    
        except websockets.exceptions.ConnectionClosed as e:
            self.logger.warning(f"AssemblyAI connection closed: {e}")
            self.is_active = False
            await self.send_websocket_message({
                "type": "stt_error",
                "error": "AssemblyAI connection lost - falling back to browser STT"
            })
        except Exception as e:
            self.logger.error(f"Error in message listener: {e}")
            self.is_active = False
    
    async def process_message(self, data):
        """Process messages from AssemblyAI"""
        try:
            message_type = data.get("message_type")
            
            if message_type == "SessionBegins":
                self.logger.info("AssemblyAI session began")
                
            elif message_type == "PartialTranscript":
                text = data.get("text", "")
                if text:
                    await self.send_websocket_message({
                        "type": "speech_partial",
                        "text": text,
                        "is_final": False
                    })
                    
            elif message_type == "FinalTranscript":
                text = data.get("text", "")
                confidence = data.get("confidence", 0.9)
                
                if text:
                    self.logger.info(f"Final transcript: {text}")
                    await self.send_websocket_message({
                        "type": "speech",
                        "text": text,
                        "confidence": confidence,
                        "is_final": True
                    })
                    
            elif message_type == "SessionTerminated":
                self.logger.info("AssemblyAI session terminated")
                self.is_active = False
                
        except Exception as e:
            self.logger.error(f"Error processing AssemblyAI message: {e}")
    
    async def send_audio_data(self, audio_data: bytes):
        """Send audio data to AssemblyAI"""
        if self.assemblyai_ws and self.is_active:
            try:
                # Convert to base64 as required by AssemblyAI
                audio_base64 = base64.b64encode(audio_data).decode('utf-8')
                
                message = {
                    "audio_data": audio_base64
                }
                
                await self.assemblyai_ws.send(json.dumps(message))
                
            except Exception as e:
                self.logger.error(f"Error sending audio data: {e}")
    
    async def stop_service(self):
        """Stop the AssemblyAI streaming service"""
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
                "message": "AssemblyAI streaming stopped"
            })
            
            self.logger.info("AssemblyAI streaming stopped")
            
        except Exception as e:
            self.logger.error(f"Error stopping AssemblyAI streaming: {e}")


def test_assemblyai_streaming():
    """Test AssemblyAI streaming service"""
    try:
        api_key = os.getenv("ASSEMBLYAI_API_KEY")
        if not api_key:
            return False, "No API key found"
        
        # Test by creating the service
        streaming_stt = AssemblyAIStreaming(api_key)
        
        return True, "AssemblyAI streaming service ready"
        
    except Exception as e:
        return False, f"AssemblyAI streaming test failed: {str(e)}"

if __name__ == "__main__":
    success, message = test_assemblyai_streaming()
    print(f"AssemblyAI Streaming Test: {message}")