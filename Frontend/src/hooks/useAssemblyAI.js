// hooks/useAssemblyAI.js
import { useState, useRef, useCallback, useEffect } from 'react';

class AssemblyAISTT {
    constructor(config, onTranscript, onError) {
        this.config = config;
        this.onTranscript = onTranscript;
        this.onError = onError;
        
        this.ws = null;
        this.audioContext = null;
        this.processor = null;
        this.audioStream = null;
        this.isRecording = false;
        
        // Build endpoint URL
        const params = new URLSearchParams({
            sample_rate: config.sample_rate,
            format_turns: config.format_turns,
            token: config.api_key
        });
        
        this.apiEndpoint = `${config.endpoint}?${params}`;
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
                    noiseSuppression: true,
                    autoGainControl: false
                }
            });
            
            // Setup WebSocket connection
            console.log('Connecting to:', this.apiEndpoint);
            this.ws = new WebSocket(this.apiEndpoint);
            
            this.ws.onopen = () => {
                console.log('✅ AssemblyAI WebSocket connected');
                this.startAudioStreaming();
            };
            
            this.ws.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    this.handleMessage(data);
                } catch (error) {
                    console.error('Error parsing AssemblyAI message:', error);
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
            // Use Web Audio API to get raw PCM data
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)({
                sampleRate: 16000
            });
            
            const source = this.audioContext.createMediaStreamSource(this.audioStream);
            this.processor = this.audioContext.createScriptProcessor(4096, 1, 1);
            
            this.processor.onaudioprocess = (event) => {
                if (this.ws && this.ws.readyState === WebSocket.OPEN) {
                    const inputData = event.inputBuffer.getChannelData(0);
                    
                    // Convert float32 to int16 PCM
                    const int16Data = new Int16Array(inputData.length);
                    for (let i = 0; i < inputData.length; i++) {
                        const sample = Math.max(-1, Math.min(1, inputData[i]));
                        int16Data[i] = sample * 32767;
                    }
                    
                    // Send raw PCM data as binary
                    this.ws.send(int16Data.buffer);
                }
            };
            
            source.connect(this.processor);
            this.processor.connect(this.audioContext.destination);
            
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
            console.log('🎯 AssemblyAI Session began:', data.id);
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
                    confidence: data.end_of_turn_confidence || 0.95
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
            console.log('🏁 AssemblyAI Session terminated:', data);
            this.isRecording = false;
        }
    }
    
    stopRecording() {
        console.log('🛑 Stopping AssemblyAI recording...');
        this.isRecording = false;
        
        // Send termination message
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ type: 'Terminate' }));
        }
        
        // Cleanup Web Audio API
        if (this.processor) {
            this.processor.disconnect();
            this.processor = null;
        }
        
        if (this.audioContext) {
            this.audioContext.close();
            this.audioContext = null;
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

// React Hook for AssemblyAI STT with enhanced security and error handling
export const useAssemblyAI = () => {
    const [transcript, setTranscript] = useState('');
    const [partialTranscript, setPartialTranscript] = useState('');
    const [isRecording, setIsRecording] = useState(false);
    const [error, setError] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [config, setConfig] = useState(null);
    const [connectionStatus, setConnectionStatus] = useState('disconnected');
    const [sessionId, setSessionId] = useState(null);
    const sttRef = useRef(null);
    const retryTimeoutRef = useRef(null);
    
    // Fetch STT configuration securely from backend with retry logic
    const fetchConfig = useCallback(async (retryCount = 0) => {
        try {
            setIsLoading(true);
            setError(null);
            
            const response = await fetch('/api/stt/config', {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                },
                // Add timeout
                signal: AbortSignal.timeout(10000) // 10 second timeout
            });
            
            if (response.status === 429) {
                throw new Error('Rate limit exceeded. Please wait before trying again.');
            }
            
            if (!response.ok) {
                throw new Error(`STT service error: ${response.status}`);
            }
            
            const sttConfig = await response.json();
            setConfig(sttConfig);
            setSessionId(sttConfig.session_id);
            setConnectionStatus('configured');
            console.log('✅ STT configuration loaded successfully');
            return sttConfig;
            
        } catch (error) {
            console.error('Error fetching STT config:', error);
            
            // Retry logic for network errors
            if (retryCount < 3 && (error.name === 'TypeError' || error.name === 'AbortError')) {
                console.log(`Retrying STT config fetch... (${retryCount + 1}/3)`);
                retryTimeoutRef.current = setTimeout(() => {
                    fetchConfig(retryCount + 1);
                }, 2000 * (retryCount + 1)); // Exponential backoff
                return null;
            }
            
            setError(error.message);
            setConnectionStatus('error');
            return null;
        } finally {
            setIsLoading(false);
        }
    }, []);
    
    // Initialize config on mount
    useEffect(() => {
        fetchConfig();
        
        // Cleanup retry timeout on unmount
        return () => {
            if (retryTimeoutRef.current) {
                clearTimeout(retryTimeoutRef.current);
            }
        };
    }, [fetchConfig]);
    
    const startRecording = useCallback(async () => {
        try {
            setError(null);
            
            // Get config if not already loaded
            const currentConfig = config || await fetchConfig();
            if (!currentConfig) {
                throw new Error('STT configuration not available');
            }
            
            sttRef.current = new AssemblyAISTT(
                currentConfig,
                (transcriptData) => {
                    if (transcriptData.isFinal) {
                        const finalText = transcriptData.text.trim();
                        if (finalText) {
                            setTranscript(prev => prev + ' ' + finalText);
                            setPartialTranscript('');
                        }
                    } else {
                        setPartialTranscript(transcriptData.text);
                    }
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
    }, [config, fetchConfig]);
    
    const stopRecording = useCallback(() => {
        if (sttRef.current) {
            sttRef.current.stopRecording();
            sttRef.current = null;
        }
        setIsRecording(false);
        setPartialTranscript('');
    }, []);
    
    const clearTranscript = useCallback(() => {
        setTranscript('');
        setPartialTranscript('');
    }, []);
    
    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (sttRef.current) {
                sttRef.current.stopRecording();
            }
        };
    }, []);
    
    return {
        transcript,
        partialTranscript,
        isRecording,
        error,
        isLoading,
        isConfigured: !!config,
        startRecording,
        stopRecording,
        clearTranscript
    };
};