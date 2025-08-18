// React AssemblyAI STT Component
// Based on your working Node.js code

class AssemblyAISTT {
    constructor(apiKey, onTranscript, onError) {
        this.apiKey = apiKey;
        this.onTranscript = onTranscript;
        this.onError = onError;

        this.ws = null;
        this.mediaRecorder = null;
        this.audioStream = null;
        this.isRecording = false;
        this.recordedFrames = [];

        // Configuration (matching your working code)
        this.connectionParams = {
            sample_rate: 16000,
            format_turns: true,
            token: this.apiKey  // Include token in URL for browser compatibility
        };

        this.apiEndpoint = `wss://streaming.assemblyai.com/v3/ws?${new URLSearchParams(this.connectionParams)}`;
    }

    async startRecording() {
        try {
            console.log('🎤 Starting AssemblyAI real-time transcription...');

            // Get microphone access
            this.audioStream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    sampleRate: 16000,
                    channelCount: 1,
                    echoCancellation: true,
                    noiseSuppression: true
                }
            });

            // Setup WebSocket connection (token in URL for browser compatibility)
            console.log('Connecting to:', this.apiEndpoint);
            this.ws = new WebSocket(this.apiEndpoint);

            this.ws.onopen = () => {
                console.log('✅ AssemblyAI WebSocket connected');
                console.log(`Connected to: ${this.apiEndpoint}`);

                this.startAudioStreaming();
            };

            this.ws.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    this.handleMessage(data);
                } catch (error) {
                    console.error('Error parsing message:', error);
                }
            };

            this.ws.onerror = (error) => {
                console.error('AssemblyAI WebSocket error:', error);
                this.onError && this.onError(error);
            };

            this.ws.onclose = (event) => {
                console.log(`AssemblyAI WebSocket closed: ${event.code} - ${event.reason}`);
                this.isRecording = false;
            };

        } catch (error) {
            console.error('Error starting AssemblyAI recording:', error);
            this.onError && this.onError(error);
        }
    }

    startAudioStreaming() {
        try {
            // Setup MediaRecorder for audio streaming
            this.mediaRecorder = new MediaRecorder(this.audioStream, {
                mimeType: 'audio/webm;codecs=opus'
            });

            this.mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0 && this.ws && this.ws.readyState === WebSocket.OPEN) {
                    // Convert to ArrayBuffer and send as binary (like your working code)
                    const reader = new FileReader();
                    reader.onload = () => {
                        const arrayBuffer = reader.result;
                        this.ws.send(arrayBuffer);

                        // Store for potential WAV export
                        this.recordedFrames.push(new Uint8Array(arrayBuffer));
                    };
                    reader.readAsArrayBuffer(event.data);
                }
            };

            this.mediaRecorder.onerror = (event) => {
                console.error('MediaRecorder error:', event.error);
                this.onError && this.onError(event.error);
            };

            // Start recording with proper chunk duration for AssemblyAI (50-1000ms required)
            this.mediaRecorder.start(200); // 200ms chunks to ensure >50ms requirement
            this.isRecording = true;

            console.log('🎙️ Audio streaming started - speak into your microphone');

        } catch (error) {
            console.error('Error starting audio streaming:', error);
            this.onError && this.onError(error);
        }
    }

    handleMessage(data) {
        const msgType = data.type;

        if (msgType === 'Begin') {
            const sessionId = data.id;
            const expiresAt = data.expires_at;
            console.log('🎯 AssemblyAI Session began:', sessionId);
            console.log('📊 Full Begin Response:', data);

        } else if (msgType === 'Turn') {
            const transcript = data.transcript || '';
            const formatted = data.turn_is_formatted;

            if (formatted) {
                // Final transcript
                console.log('📝 AssemblyAI FINAL TRANSCRIPT:', transcript);
                console.log('📊 Full Turn Response:', data);
                this.onTranscript && this.onTranscript({
                    text: transcript,
                    isFinal: true,
                    confidence: 0.95
                });
            } else {
                // Partial transcript
                console.log('📝 AssemblyAI PARTIAL TRANSCRIPT:', transcript);
                this.onTranscript && this.onTranscript({
                    text: transcript,
                    isFinal: false,
                    confidence: 0.8
                });
            }

        } else if (msgType === 'Termination') {
            const audioDuration = data.audio_duration_seconds;
            const sessionDuration = data.session_duration_seconds;
            console.log('🏁 AssemblyAI Session terminated:', data);
            console.log(`📊 Audio Duration: ${audioDuration}s, Session Duration: ${sessionDuration}s`);
            this.isRecording = false;
        }
    }

    stopRecording() {
        console.log('🛑 Stopping AssemblyAI recording...');
        this.isRecording = false;

        // Send termination message (like your working code)
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            const terminateMessage = { type: 'Terminate' };
            console.log('Sending termination message:', JSON.stringify(terminateMessage));
            this.ws.send(JSON.stringify(terminateMessage));
        }

        // Stop MediaRecorder
        if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
            this.mediaRecorder.stop();
        }

        // Close WebSocket
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }

        // Stop audio stream
        if (this.audioStream) {
            this.audioStream.getTracks().forEach(track => track.stop());
            this.audioStream = null;
        }

        console.log('✅ AssemblyAI recording stopped');
    }

    isActive() {
        return this.isRecording && this.ws && this.ws.readyState === WebSocket.OPEN;
    }
}

// React Hook for AssemblyAI STT
function useAssemblyAISTT(apiKey) {
    const [transcript, setTranscript] = React.useState('');
    const [isRecording, setIsRecording] = React.useState(false);
    const [error, setError] = React.useState(null);
    const sttRef = React.useRef(null);

    const startRecording = React.useCallback(async () => {
        if (!apiKey) {
            setError('AssemblyAI API key is required');
            return;
        }

        try {
            setError(null);

            sttRef.current = new AssemblyAISTT(
                apiKey,
                (transcriptData) => {
                    if (transcriptData.isFinal) {
                        setTranscript(prev => prev + ' ' + transcriptData.text);
                    }
                    // You can also handle partial transcripts here for live feedback
                },
                (error) => {
                    console.error('AssemblyAI error:', error);
                    setError(error.toString());
                    setIsRecording(false);
                }
            );

            await sttRef.current.startRecording();
            setIsRecording(true);

        } catch (error) {
            console.error('Error starting recording:', error);
            setError(error.toString());
        }
    }, [apiKey]);

    const stopRecording = React.useCallback(() => {
        if (sttRef.current) {
            sttRef.current.stopRecording();
            sttRef.current = null;
        }
        setIsRecording(false);
    }, []);

    // Cleanup on unmount
    React.useEffect(() => {
        return () => {
            if (sttRef.current) {
                sttRef.current.stopRecording();
            }
        };
    }, []);

    return {
        transcript,
        isRecording,
        error,
        startRecording,
        stopRecording,
        clearTranscript: () => setTranscript('')
    };
}

// React Component Example
function AssemblyAITranscription({ apiKey, onTranscript }) {
    const { transcript, isRecording, error, startRecording, stopRecording, clearTranscript } = useAssemblyAISTT(apiKey);

    // Send transcript to parent component or WebSocket
    React.useEffect(() => {
        if (transcript && onTranscript) {
            onTranscript(transcript);
        }
    }, [transcript, onTranscript]);

    return React.createElement('div', { className: 'assemblyai-stt' },
        React.createElement('div', { className: 'controls' },
            React.createElement('button', {
                onClick: isRecording ? stopRecording : startRecording,
                disabled: !apiKey,
                className: isRecording ? 'recording' : 'stopped'
            }, isRecording ? '🛑 Stop Recording' : '🎤 Start Recording'),

            React.createElement('button', {
                onClick: clearTranscript,
                disabled: !transcript
            }, '🗑️ Clear')
        ),

        error && React.createElement('div', { className: 'error', style: { color: 'red' } },
            'Error: ', error
        ),

        React.createElement('div', { className: 'status' },
            isRecording ? '🔴 Recording...' : '⚪ Stopped'
        ),

        React.createElement('div', { className: 'transcript' },
            React.createElement('h3', null, 'Transcript:'),
            React.createElement('p', null, transcript || 'No transcript yet...')
        )
    );
}

// Export for use
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { AssemblyAISTT, useAssemblyAISTT, AssemblyAITranscription };
} else {
    window.AssemblyAISTT = AssemblyAISTT;
    window.useAssemblyAISTT = useAssemblyAISTT;
    window.AssemblyAITranscription = AssemblyAITranscription;
}