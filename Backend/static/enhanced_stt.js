// Enhanced Speech-to-Text Integration
class EnhancedSTT {
    constructor(websocket) {
        this.websocket = websocket;
        this.isRecording = false;
        this.mediaRecorder = null;
        this.audioStream = null;
        this.useRealTimeSTT = false;
        
        // Check if real-time STT is available
        this.websocket.addEventListener('message', (event) => {
            const data = JSON.parse(event.data);
            if (data.type === 'ai_response' && data.stt_available) {
                this.useRealTimeSTT = true;
                console.log('Real-time STT available via AssemblyAI');
            }
        });
    }
    
    async startRecording() {
        try {
            // Get audio stream
            this.audioStream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    sampleRate: 16000,
                    channelCount: 1,
                    echoCancellation: true,
                    noiseSuppression: true
                }
            });
            
            if (this.useRealTimeSTT) {
                await this.startRealTimeSTT();
            } else {
                await this.startBrowserSTT();
            }
            
            this.isRecording = true;
            
        } catch (error) {
            console.error('Error starting recording:', error);
            // Fallback to browser STT
            await this.startBrowserSTT();
        }
    }
    
    async startRealTimeSTT() {
        console.log('Starting AssemblyAI real-time STT...');
        
        // Start STT service
        this.websocket.send(JSON.stringify({
            type: 'stt_control',
            action: 'start'
        }));
        
        // Setup audio streaming with PCM format for better compatibility
        this.mediaRecorder = new MediaRecorder(this.audioStream, {
            mimeType: 'audio/webm;codecs=opus'
        });
        
        this.mediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0 && this.isRecording) {
                // Convert to base64 and send to backend
                const reader = new FileReader();
                reader.onload = () => {
                    const audioData = reader.result.split(',')[1]; // Remove data:audio/webm;base64,
                    
                    // Only send if we have actual audio data
                    if (audioData && audioData.length > 100) {
                        this.websocket.send(JSON.stringify({
                            type: 'stt_control',
                            action: 'audio_data',
                            data: audioData
                        }));
                    }
                };
                reader.readAsDataURL(event.data);
            }
        };
        
        this.mediaRecorder.onerror = (event) => {
            console.error('MediaRecorder error:', event.error);
        };
        
        // Start recording in larger chunks for better stability
        this.mediaRecorder.start(1000); // 1 second chunks for better stability
        
        // Send keep-alive messages
        this.keepAliveInterval = setInterval(() => {
            if (this.isRecording && this.useRealTimeSTT) {
                this.websocket.send(JSON.stringify({
                    type: 'stt_control',
                    action: 'keep_alive'
                }));
            }
        }, 30000); // Every 30 seconds
    }
    
    async startBrowserSTT() {
        console.log('Starting browser Web Speech API...');
        
        if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
            throw new Error('Speech recognition not supported');
        }
        
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        this.recognition = new SpeechRecognition();
        
        this.recognition.continuous = true;
        this.recognition.interimResults = true;
        this.recognition.lang = 'en-US';
        
        this.recognition.onresult = (event) => {
            let finalTranscript = '';
            let interimTranscript = '';
            
            for (let i = event.resultIndex; i < event.results.length; i++) {
                const transcript = event.results[i][0].transcript;
                if (event.results[i].isFinal) {
                    finalTranscript += transcript;
                } else {
                    interimTranscript += transcript;
                }
            }
            
            if (finalTranscript) {
                this.websocket.send(JSON.stringify({
                    type: 'speech',
                    text: finalTranscript,
                    confidence: event.results[event.results.length - 1][0].confidence || 0.8
                }));
            }
            
            // Show live transcription
            if (interimTranscript) {
                this.showLiveTranscription(interimTranscript);
            }
        };
        
        this.recognition.onerror = (event) => {
            console.error('Speech recognition error:', event.error);
        };
        
        this.recognition.start();
    }
    
    stopRecording() {
        this.isRecording = false;
        
        // Clear keep-alive interval
        if (this.keepAliveInterval) {
            clearInterval(this.keepAliveInterval);
            this.keepAliveInterval = null;
        }
        
        if (this.useRealTimeSTT) {
            if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
                this.mediaRecorder.stop();
            }
            
            this.websocket.send(JSON.stringify({
                type: 'stt_control',
                action: 'stop'
            }));
        } else if (this.recognition) {
            this.recognition.stop();
        }
        
        if (this.audioStream) {
            this.audioStream.getTracks().forEach(track => track.stop());
        }
    }
    
    showLiveTranscription(text) {
        // Update UI with live transcription
        const liveElement = document.getElementById('live-transcription');
        if (liveElement) {
            liveElement.textContent = text;
            liveElement.style.opacity = '0.7';
        }
    }
    
    clearLiveTranscription() {
        const liveElement = document.getElementById('live-transcription');
        if (liveElement) {
            liveElement.textContent = '';
        }
    }
}

// Usage example
const websocket = new WebSocket('ws://localhost:8000/ws/interview/123');
const enhancedSTT = new EnhancedSTT(websocket);

// Listen for enhanced STT messages
websocket.addEventListener('message', (event) => {
    const data = JSON.parse(event.data);
    
    switch (data.type) {
        case 'stt_ready':
            console.log('Real-time STT ready');
            break;
            
        case 'live_transcription':
            enhancedSTT.showLiveTranscription(data.text);
            break;
            
        case 'speech':
            if (data.is_final) {
                enhancedSTT.clearLiveTranscription();
                console.log('Final transcript:', data.text);
            }
            break;
            
        case 'stt_error':
            console.error('STT Error:', data.error);
            break;
    }
});

// Export for use
window.EnhancedSTT = EnhancedSTT;