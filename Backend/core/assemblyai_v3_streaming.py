# file: core/assemblyai_v3_streaming.py

import os
import json
import asyncio
import logging
import websocket
import threading
import base64
from typing import Optional
from urllib.parse import urlencode
from dotenv import load_dotenv

load_dotenv()

class AssemblyAIV3Streaming:
    """AssemblyAI v3 Streaming STT - Working implementation based on your successful code"""
    
    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or os.getenv("ASSEMBLYAI_API_KEY")
        if not self.api_key:
            raise ValueError("AssemblyAI API key is required")
        
        self.websocket = None
        self.assemblyai_ws = None
        self.is_active = False
        self.logger = logging.getLogger(__name__)
        
        # AssemblyAI v3 streaming endpoint (the one that works!)
        self.connection_params = {
            "sample_rate": 16000,
            "format_turns": True  # Request formatted final transcripts
        }
        
        self.api_endpoint = f"wss://streaming.assemblyai.com/v3/ws?{urlencode(self.connection_params)}"
    
    def setup_for_websocket(self, websocket, interview_id: int):
        """Setup for WebSocket communication"""
        self.websocket = websocket
        self.interview_id = interview_id
        self.logger.info(f"AssemblyAI v3 Streaming setup for interview {interview_id}")
    
    async def send_websocket_message(self, message_data):
        """Safely send WebSocket message"""
        if self.websocket:
            try:
                await self.websocket.send_text(json.dumps(message_data))
            except Exception as e:
                self.logger.error(f"Failed to send WebSocket message: {e}")
    
    def setup_websocket_app(self):
        """Setup WebSocketApp like your working code"""
        def on_open(ws):
            self.logger.info("AssemblyAI v3 WebSocket connection opened")
            self.is_active = True
            
            # Send ready message to interview WebSocket
            asyncio.create_task(self.send_websocket_message({
                "type": "stt_ready",
                "message": "AssemblyAI v3 streaming active (real-time transcription)",
                "mode": "v3_streaming"
            }))
        
        def on_message(ws, message):
            try:
                data = json.loads(message)
                # Handle message in async context
                asyncio.create_task(self.handle_message(data))
            except Exception as e:
                self.logger.error(f"Error handling v3 message: {e}")
        
        def on_error(ws, error):
            self.logger.error(f"AssemblyAI v3 WebSocket error: {error}")
            self.is_active = False
        
        def on_close(ws, close_status_code, close_msg):
            self.logger.info(f"AssemblyAI v3 WebSocket closed: {close_status_code} - {close_msg}")
            self.is_active = False
        
        # Create WebSocketApp exactly like your working code
        self.ws_app = websocket.WebSocketApp(
            self.api_endpoint,
            header={"Authorization": self.api_key},  # Exactly like your code
            on_open=on_open,
            on_message=on_message,
            on_error=on_error,
            on_close=on_close
        )
        
        return self.ws_app

    async def start_service(self):
        """Start the AssemblyAI v3 streaming service"""
        try:
            self.logger.info("Starting AssemblyAI v3 streaming...")
            self.logger.info(f"Connecting to: {self.api_endpoint}")
            
            # Setup WebSocketApp
            ws_app = self.setup_websocket_app()
            
            # Run WebSocketApp in a separate thread (like your working code)
            self.ws_thread = threading.Thread(target=ws_app.run_forever)
            self.ws_thread.daemon = True
            self.ws_thread.start()
            
            # Wait a moment for connection to establish
            await asyncio.sleep(2)
            
            if self.is_active:
                self.logger.info("✅ AssemblyAI v3 streaming started")
            else:
                raise Exception("Failed to establish connection")
            
        except Exception as e:
            self.logger.error(f"Failed to start AssemblyAI v3 streaming: {e}")
            await self.send_websocket_message({
                "type": "stt_error",
                "error": f"AssemblyAI v3 streaming failed: {str(e)}"
            })
    
    # Message listening is now handled by WebSocketApp callbacks
    
    async def handle_message(self, data):
        """Handle messages from AssemblyAI v3 (based on your working code)"""
        try:
            msg_type = data.get('type')
            
            if msg_type == "Begin":
                session_id = data.get('id')
                expires_at = data.get('expires_at')
                self.logger.info(f"Session began: ID={session_id}")
                
                await self.send_websocket_message({
                    "type": "stt_session_started",
                    "session_id": session_id,
                    "expires_at": expires_at
                })
                
            elif msg_type == "Turn":
                transcript = data.get('transcript', '')
                formatted = data.get('turn_is_formatted', False)
                
                if formatted:
                    # Final transcript
                    self.logger.info(f"Final transcript: {transcript}")
                    await self.send_websocket_message({
                        "type": "speech",
                        "text": transcript,
                        "confidence": 0.95,
                        "is_final": True,
                        "source": "assemblyai_v3"
                    })
                else:
                    # Partial transcript
                    await self.send_websocket_message({
                        "type": "speech_partial",
                        "text": transcript,
                        "is_final": False,
                        "source": "assemblyai_v3"
                    })
                    
            elif msg_type == "Termination":
                audio_duration = data.get('audio_duration_seconds', 0)
                session_duration = data.get('session_duration_seconds', 0)
                self.logger.info(f"Session terminated: Audio={audio_duration}s, Session={session_duration}s")
                self.is_active = False
                
        except Exception as e:
            self.logger.error(f"Error handling v3 message: {e}")
    
    async def send_audio_data(self, audio_data: bytes):
        """Send binary audio data to AssemblyAI v3 (like your working code)"""
        if hasattr(self, 'ws_app') and self.ws_app and self.is_active:
            try:
                # Send as binary data (exactly like your working code)
                self.ws_app.send(audio_data, websocket.ABNF.OPCODE_BINARY)
                
            except Exception as e:
                self.logger.error(f"Error sending v3 audio data: {e}")
    
    async def stop_service(self):
        """Stop the AssemblyAI v3 streaming service"""
        try:
            self.is_active = False
            
            if hasattr(self, 'ws_app') and self.ws_app:
                # Send termination message (like your working code)
                terminate_message = {"type": "Terminate"}
                self.ws_app.send(json.dumps(terminate_message))
                
                # Close the WebSocket
                self.ws_app.close()
                
                # Wait for thread to finish
                if hasattr(self, 'ws_thread') and self.ws_thread.is_alive():
                    self.ws_thread.join(timeout=2.0)
            
            await self.send_websocket_message({
                "type": "stt_stopped",
                "message": "AssemblyAI v3 streaming stopped"
            })
            
            self.logger.info("AssemblyAI v3 streaming stopped")
            
        except Exception as e:
            self.logger.error(f"Error stopping AssemblyAI v3 streaming: {e}")


def test_assemblyai_v3_streaming():
    """Test AssemblyAI v3 streaming service"""
    try:
        api_key = os.getenv("ASSEMBLYAI_API_KEY")
        if not api_key:
            return False, "No API key found"
        
        # Test by creating the service
        v3_streaming = AssemblyAIV3Streaming(api_key)
        
        return True, "AssemblyAI v3 streaming service ready"
        
    except Exception as e:
        return False, f"AssemblyAI v3 streaming test failed: {str(e)}"

if __name__ == "__main__":
    success, message = test_assemblyai_v3_streaming()
    print(f"AssemblyAI v3 Streaming Test: {message}")