// components/AssemblyAITranscription.jsx
import React from 'react';
import { useAssemblyAI } from '../hooks/useAssemblyAI';
import './AssemblyAITranscription.css';

const AssemblyAITranscription = ({ 
    onTranscript, 
    onError,
    className = '',
    showControls = true,
    autoStart = false 
}) => {
    const { 
        transcript, 
        partialTranscript, 
        isRecording, 
        error, 
        isLoading,
        isConfigured,
        startRecording, 
        stopRecording, 
        clearTranscript 
    } = useAssemblyAI();
    
    // Send transcript to parent component
    React.useEffect(() => {
        if (transcript && onTranscript) {
            onTranscript(transcript);
        }
    }, [transcript, onTranscript]);
    
    // Send errors to parent component
    React.useEffect(() => {
        if (error && onError) {
            onError(error);
        }
    }, [error, onError]);
    
    // Auto-start if requested
    React.useEffect(() => {
        if (autoStart && isConfigured && !isRecording && !error) {
            startRecording();
        }
    }, [autoStart, isConfigured, isRecording, error, startRecording]);
    
    if (isLoading) {
        return (
            <div className={`assemblyai-stt loading ${className}`}>
                <div className="loading-spinner">
                    <div className="spinner"></div>
                    <span>Loading speech recognition...</span>
                </div>
            </div>
        );
    }
    
    if (!isConfigured) {
        return (
            <div className={`assemblyai-stt error ${className}`}>
                <div className="error-message">
                    ⚠️ Speech recognition service not available
                </div>
            </div>
        );
    }
    
    return (
        <div className={`assemblyai-stt ${className}`}>
            {showControls && (
                <div className="stt-controls">
                    <button
                        onClick={isRecording ? stopRecording : startRecording}
                        className={`record-btn ${isRecording ? 'recording' : 'stopped'}`}
                        disabled={isLoading}
                    >
                        {isRecording ? (
                            <>
                                <span className="record-icon">🛑</span>
                                Stop Recording
                            </>
                        ) : (
                            <>
                                <span className="record-icon">🎤</span>
                                Start Recording
                            </>
                        )}
                    </button>
                    
                    <button
                        onClick={clearTranscript}
                        className="clear-btn"
                        disabled={!transcript || isRecording}
                    >
                        🗑️ Clear
                    </button>
                </div>
            )}
            
            <div className="stt-status">
                <div className={`status-indicator ${isRecording ? 'recording' : 'stopped'}`}>
                    {isRecording ? '🔴 Recording...' : '⚪ Stopped'}
                </div>
                
                {error && (
                    <div className="error-message">
                        ❌ {error}
                    </div>
                )}
            </div>
            
            <div className="transcript-container">
                <div className="transcript-content">
                    {transcript && (
                        <div className="final-transcript">
                            {transcript}
                        </div>
                    )}
                    
                    {partialTranscript && (
                        <div className="partial-transcript">
                            {partialTranscript}...
                        </div>
                    )}
                    
                    {!transcript && !partialTranscript && (
                        <div className="placeholder">
                            {isRecording ? 'Listening...' : 'No transcript yet'}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AssemblyAITranscription;