import React, { useState, useEffect, useRef } from 'react';

// --- CodeMirror Imports for the DSA Code Editor ---
import CodeMirror from 'codemirror';
import 'codemirror/lib/codemirror.css';
import 'codemirror/theme/monokai.css';
import 'codemirror/mode/python/python';
import 'codemirror/mode/javascript/javascript';

// --- Helper Components for UI ---
const Card = ({ children, className = '' }) => (
  <div className={`bg-gray-800/80 backdrop-blur-sm border border-gray-700 rounded-2xl shadow-2xl p-8 w-full ${className}`}>
    {children}
  </div>
);

const Button = ({ children, onClick, disabled = false, className = '' }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className={`px-8 py-3 font-bold text-white rounded-full transition-all duration-300 focus:outline-none focus:ring-4 focus:ring-indigo-400 disabled:bg-gray-600 disabled:cursor-not-allowed ${className}`}
  >
    {children}
  </button>
);

// --- Animated Background Component ---
const AnimatedBackground = () => (
  <div className="fixed inset-0 overflow-hidden pointer-events-none">
    <div className="absolute inset-0 bg-gradient-to-br from-gray-900 via-indigo-900 to-purple-900"></div>

    {/* Floating particles */}
    <div className="absolute inset-0">
      {[...Array(20)].map((_, i) => (
        <div
          key={i}
          className="absolute w-2 h-2 bg-white/20 rounded-full animate-pulse"
          style={{
            left: `${Math.random() * 100}%`,
            top: `${Math.random() * 100}%`,
            animationDelay: `${Math.random() * 3}s`,
            animationDuration: `${3 + Math.random() * 2}s`
          }}
        />
      ))}
    </div>

    {/* Gradient orbs */}
    <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-gradient-to-r from-indigo-500/30 to-purple-500/30 rounded-full blur-3xl animate-pulse"></div>
    <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-gradient-to-r from-blue-500/30 to-cyan-500/30 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }}></div>
  </div>
);

// --- MediaPipe Body Language Analysis Hook ---
const useBodyLanguageAnalysis = () => {
  const [poseLandmarker, setPoseLandmarker] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [lastAnalysis, setLastAnalysis] = useState(null);
  const videoRef = useRef(null);
  const animationFrameRef = useRef(null);
  const previousLandmarksRef = useRef(null);

  // Initialize MediaPipe Pose Landmarker
  useEffect(() => {
    const initializePoseDetection = async () => {
      try {
        console.log('🔄 Initializing MediaPipe Pose Landmarker...');

        const { PoseLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
        console.log('✅ MediaPipe modules imported successfully');

        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
        );
        console.log('✅ MediaPipe vision tasks loaded');

        const landmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
            delegate: "GPU"
          },
          runningMode: "VIDEO",
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5
        });

        setPoseLandmarker(landmarker);
        console.log('✅ MediaPipe Pose Landmarker initialized successfully');
      } catch (error) {
        console.error('❌ Failed to initialize MediaPipe:', error);
        console.error('Error details:', error.message);

        // Fallback: Try with CPU delegate if GPU fails
        try {
          console.log('🔄 Retrying with CPU delegate...');
          const { PoseLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');

          const vision = await FilesetResolver.forVisionTasks(
            "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
          );

          const landmarker = await PoseLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
              delegate: "CPU"
            },
            runningMode: "VIDEO",
            numPoses: 1,
            minPoseDetectionConfidence: 0.3,
            minPosePresenceConfidence: 0.3,
            minTrackingConfidence: 0.3
          });

          setPoseLandmarker(landmarker);
          console.log('✅ MediaPipe Pose Landmarker initialized with CPU delegate');
        } catch (fallbackError) {
          console.error('❌ Failed to initialize MediaPipe with CPU fallback:', fallbackError);
        }
      }
    };

    initializePoseDetection();
  }, []);

  // Calculate posture score based on pose landmarks
  const calculatePostureScore = (landmarks) => {
    if (!landmarks || landmarks.length === 0) return 0.5;

    const pose = landmarks[0];

    // Key landmarks for posture analysis
    const leftShoulder = pose[11];   // Left shoulder
    const rightShoulder = pose[12];  // Right shoulder
    const nose = pose[0];            // Nose
    const leftEar = pose[7];         // Left ear
    const rightEar = pose[8];        // Right ear

    let score = 1.0;

    // Check shoulder alignment (should be level)
    const shoulderDiff = Math.abs(leftShoulder.y - rightShoulder.y);
    if (shoulderDiff > 0.05) score -= 0.3; // Penalize tilted shoulders

    // Check head position relative to shoulders
    const shoulderMidY = (leftShoulder.y + rightShoulder.y) / 2;
    const headForwardness = nose.y - shoulderMidY;
    if (headForwardness > 0.1) score -= 0.4; // Penalize forward head posture

    // Check if person is leaning too much
    const shoulderMidX = (leftShoulder.x + rightShoulder.x) / 2;
    const noseLean = Math.abs(nose.x - shoulderMidX);
    if (noseLean > 0.1) score -= 0.2; // Penalize excessive leaning

    return Math.max(0, Math.min(1, score));
  };

  // Calculate eye contact score based on head orientation
  const calculateEyeContact = (landmarks) => {
    if (!landmarks || landmarks.length === 0) return 0.5;

    const pose = landmarks[0];
    const nose = pose[0];
    const leftEye = pose[1];
    const rightEye = pose[2];
    const leftEar = pose[7];
    const rightEar = pose[8];

    // Calculate head orientation
    const eyeMidX = (leftEye.x + rightEye.x) / 2;
    const eyeMidY = (leftEye.y + rightEye.y) / 2;

    // Good eye contact means looking roughly towards camera
    // Center of screen is around 0.5, 0.5 in normalized coordinates
    const distanceFromCenter = Math.sqrt(
      Math.pow(eyeMidX - 0.5, 2) + Math.pow(eyeMidY - 0.4, 2)
    );

    // Convert distance to score (closer to center = better eye contact)
    const eyeContactScore = Math.max(0, 1 - (distanceFromCenter * 3));

    return Math.max(0, Math.min(1, eyeContactScore));
  };

  // Calculate confidence based on body openness and stability
  const calculateConfidence = (landmarks) => {
    if (!landmarks || landmarks.length === 0) return 0.5;

    const pose = landmarks[0];
    const leftShoulder = pose[11];
    const rightShoulder = pose[12];
    const leftElbow = pose[13];
    const rightElbow = pose[14];

    let confidenceScore = 0.7; // Base confidence

    // Open posture (shoulders wide) indicates confidence
    const shoulderWidth = Math.abs(leftShoulder.x - rightShoulder.x);
    if (shoulderWidth > 0.2) confidenceScore += 0.2;
    else if (shoulderWidth < 0.15) confidenceScore -= 0.2;

    // Arms position - crossed arms or very close to body reduces confidence
    const leftArmOpenness = Math.abs(leftElbow.x - leftShoulder.x);
    const rightArmOpenness = Math.abs(rightElbow.x - rightShoulder.x);
    const avgArmOpenness = (leftArmOpenness + rightArmOpenness) / 2;

    if (avgArmOpenness < 0.1) confidenceScore -= 0.3; // Arms too close to body
    else if (avgArmOpenness > 0.15) confidenceScore += 0.1; // Open arm position

    return Math.max(0, Math.min(1, confidenceScore));
  };

  // Detect fidgeting based on movement between frames
  const detectFidgeting = (currentLandmarks, previousLandmarks) => {
    if (!currentLandmarks || !previousLandmarks ||
      currentLandmarks.length === 0 || previousLandmarks.length === 0) {
      return false;
    }

    const current = currentLandmarks[0];
    const previous = previousLandmarks[0];

    // Calculate movement of key points (hands, shoulders)
    const keyPoints = [13, 14, 15, 16]; // Elbows and wrists
    let totalMovement = 0;

    keyPoints.forEach(pointIndex => {
      if (current[pointIndex] && previous[pointIndex]) {
        const movement = Math.sqrt(
          Math.pow(current[pointIndex].x - previous[pointIndex].x, 2) +
          Math.pow(current[pointIndex].y - previous[pointIndex].y, 2)
        );
        totalMovement += movement;
      }
    });

    // If average movement per point is above threshold, consider it fidgeting
    const avgMovement = totalMovement / keyPoints.length;
    return avgMovement > 0.02; // Threshold for fidgeting detection
  };

  // Main analysis function
  const analyzeFrame = (videoElement) => {
    if (!poseLandmarker || !videoElement || videoElement.videoWidth === 0) {
      return null;
    }

    try {
      const results = poseLandmarker.detectForVideo(videoElement, performance.now());

      if (results.landmarks && results.landmarks.length > 0) {
        const metrics = {
          eyeContact: {
            percentage: calculateEyeContact(results.landmarks)
          },
          posture: {
            score: calculatePostureScore(results.landmarks)
          },
          confidence: {
            level: calculateConfidence(results.landmarks)
          },
          gestures: {
            fidgetingDetected: detectFidgeting(results.landmarks, previousLandmarksRef.current)
          }
        };

        // Store current landmarks for next frame comparison
        previousLandmarksRef.current = results.landmarks;

        return metrics;
      }
    } catch (error) {
      console.error('Error analyzing frame:', error);
    }

    return null;
  };

  // Start continuous analysis
  const startAnalysis = (videoElement) => {
    if (!poseLandmarker || isAnalyzing) return;

    setIsAnalyzing(true);
    videoRef.current = videoElement;

    const analyze = () => {
      if (videoRef.current && isAnalyzing) {
        const metrics = analyzeFrame(videoRef.current);
        if (metrics) {
          setLastAnalysis(metrics);
        }
        animationFrameRef.current = requestAnimationFrame(analyze);
      }
    };

    analyze();
  };

  // Stop analysis
  const stopAnalysis = () => {
    setIsAnalyzing(false);
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
  };

  // Cleanup
  useEffect(() => {
    return () => {
      stopAnalysis();
    };
  }, []);

  return {
    isAnalyzing,
    lastAnalysis,
    startAnalysis,
    stopAnalysis,
    isReady: !!poseLandmarker
  };
};

// --- AssemblyAI Integration Hook ---
const useAssemblyAI = () => {
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [partialTranscript, setPartialTranscript] = useState('');
  const [error, setError] = useState(null);
  const [isConfigured, setIsConfigured] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const wsRef = useRef(null);
  const audioContextRef = useRef(null);
  const processorRef = useRef(null);
  const streamRef = useRef(null);
  const configRef = useRef(null);

  // Initialize AssemblyAI configuration
  useEffect(() => {
    const initializeConfig = async () => {
      try {
        const response = await fetch('/api/stt/config');
        if (!response.ok) {
          throw new Error('STT service not available');
        }

        const config = await response.json();
        configRef.current = config;
        setIsConfigured(true);
        setIsLoading(false);
      } catch (err) {
        setError(err.message);
        setIsLoading(false);
      }
    };

    initializeConfig();
  }, []);

  const startRecording = async () => {
    if (!configRef.current) {
      setError('STT service not configured');
      return;
    }

    try {
      // Get microphone access
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: 16000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: false
        }
      });

      streamRef.current = stream;

      // Setup WebSocket
      const params = new URLSearchParams({
        sample_rate: configRef.current.sample_rate,
        format_turns: configRef.current.format_turns,
        token: configRef.current.api_key
      });

      const endpoint = `${configRef.current.endpoint}?${params}`;
      const ws = new WebSocket(endpoint);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('✅ AssemblyAI connected');
        startAudioStreaming();
        setIsRecording(true);
        setError(null);
      };

      ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        handleMessage(data);
      };

      ws.onerror = (error) => {
        console.error('AssemblyAI error:', error);
        setError('Connection error');
        stopRecording();
      };

      ws.onclose = () => {
        console.log('AssemblyAI disconnected');
        setIsRecording(false);
      };

    } catch (err) {
      setError('Microphone access denied');
      console.error('Error starting AssemblyAI:', err);
    }
  };

  const startAudioStreaming = () => {
    // Web Audio API for raw PCM
    audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)({
      sampleRate: 16000
    });

    const source = audioContextRef.current.createMediaStreamSource(streamRef.current);
    processorRef.current = audioContextRef.current.createScriptProcessor(4096, 1, 1);

    processorRef.current.onaudioprocess = (event) => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        const inputData = event.inputBuffer.getChannelData(0);
        const int16Data = new Int16Array(inputData.length);

        for (let i = 0; i < inputData.length; i++) {
          const sample = Math.max(-1, Math.min(1, inputData[i]));
          int16Data[i] = sample * 32767;
        }

        wsRef.current.send(int16Data.buffer);
      }
    };

    source.connect(processorRef.current);
    processorRef.current.connect(audioContextRef.current.destination);
  };

  const handleMessage = (data) => {
    if (data.type === 'PartialTranscript' && data.text) {
      setPartialTranscript(data.text);
    } else if (data.type === 'FinalTranscript' && data.text) {
      setTranscript(prev => prev + ' ' + data.text);
      setPartialTranscript('');
    } else if (data.type === 'Turn' && data.turn_is_formatted && data.transcript) {
      setTranscript(data.transcript);
      setPartialTranscript('');
    }
  };

  const stopRecording = () => {
    setIsRecording(false);

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'Terminate' }));
      wsRef.current.close();
    }

    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }

    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  };

  const clearTranscript = () => {
    setTranscript('');
    setPartialTranscript('');
  };

  return {
    isRecording,
    transcript,
    partialTranscript,
    error,
    isConfigured,
    isLoading,
    startRecording,
    stopRecording,
    clearTranscript
  };
};

// --- Main App Component ---
export default function App() {
  const [page, setPage] = useState('landing');
  const [interviewType, setInterviewType] = useState(null);

  // State for Tech Interview
  const [techInterviewId, setTechInterviewId] = useState(null);

  // State for DSA Interview
  const [dsaInterviewId, setDsaInterviewId] = useState(null);
  const [dsaQuestion, setDsaQuestion] = useState(null);
  const [dsaCodeSubmission, setDsaCodeSubmission] = useState('');
  const [finalReport, setFinalReport] = useState(null);

  // --- State Navigation Functions ---
  const handleStart = (type) => {
    setInterviewType(type);
    if (type === 'tech') {
      setPage('tech_setup');
    } else if (type === 'dsa') {
      setPage('dsa_setup');
    }
  };

  const handleTechSetupSuccess = (id) => {
    setTechInterviewId(id);
    setPage('permissions');
  };

  const handleDsaSetupSuccess = (id, question) => {
    setDsaInterviewId(id);
    setDsaQuestion(question);
    setPage('dsa_coding');
  };

  const handleDsaCodeSubmit = (code) => {
    setDsaCodeSubmission(code);
    setPage('permissions');
  };

  const handlePermissionsGranted = () => {
    if (interviewType === 'tech') {
      setPage('tech_interview');
    } else {
      setPage('dsa_interview');
    }
  };

  const handleInterviewComplete = (report) => {
    setFinalReport(report);
    setPage('score');
  };

  const handleRestart = () => {
    setPage('landing');
    setInterviewType(null);
    setTechInterviewId(null);
    setDsaInterviewId(null);
    setDsaQuestion(null);
    setDsaCodeSubmission('');
    setFinalReport(null);
  };

  // --- Page Renderer ---
  const renderPage = () => {
    switch (page) {
      case 'tech_setup': return <TechUploadPage onUploadSuccess={handleTechSetupSuccess} />;
      case 'dsa_setup': return <DsaSetupPage onSetupSuccess={handleDsaSetupSuccess} />;
      case 'dsa_coding': return <DsaCodingPage question={dsaQuestion} onSubmit={handleDsaCodeSubmit} />;
      case 'permissions': return <PermissionsPage onPermissionsGranted={handlePermissionsGranted} />;
      case 'tech_interview': return <InterviewPage interviewId={techInterviewId} onInterviewComplete={handleInterviewComplete} onEndInterview={handleRestart} />;
      case 'dsa_interview': return <InterviewPage interviewType="dsa" dsaInterviewId={dsaInterviewId} codeSubmission={dsaCodeSubmission} onInterviewComplete={handleInterviewComplete} onEndInterview={handleRestart} />;
      case 'score': return <ScorePage report={finalReport} onRestart={handleRestart} />;
      default: return <LandingPage onStart={handleStart} />;
    }
  };

  return (
    <div className="relative min-h-screen">
      <AnimatedBackground />
      <div className="relative z-10">
        {renderPage()}
      </div>
    </div>
  );
}

// --- Landing Page with Enhanced Animations ---
const LandingPage = ({ onStart }) => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    setIsVisible(true);
  }, []);

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center text-white text-center p-4 relative">
      {/* Hero Section */}
      <div className={`transition-all duration-1000 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
        {/* Logo Animation */}
        <div className="mb-8 relative">
          <div className="w-32 h-32 mx-auto mb-6 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center shadow-2xl transform hover:scale-110 transition-all duration-300 animate-pulse">
            <span className="text-6xl">🤖</span>
          </div>

          {/* Floating rings around logo */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-40 h-40 border-2 border-indigo-400/30 rounded-full animate-spin" style={{ animationDuration: '8s' }}></div>
            <div className="absolute w-48 h-48 border border-purple-400/20 rounded-full animate-spin" style={{ animationDuration: '12s', animationDirection: 'reverse' }}></div>
          </div>
        </div>

        {/* Title with Gradient Animation */}
        <h1 className="text-6xl md:text-8xl font-extrabold mb-6 bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent animate-pulse">
          InterviewAI
        </h1>

        {/* Subtitle with Typewriter Effect */}
        <div className="text-xl md:text-2xl text-gray-300 max-w-3xl mb-8 leading-relaxed">
          <p className="mb-4">Practice for your next interview with <span className="text-indigo-400 font-bold">Akshay</span>, our advanced AI interviewer</p>
          <p className="text-lg text-gray-400">Powered by AssemblyAI speech recognition & intelligent feedback</p>
        </div>
      </div>

      {/* Interview Type Cards */}
      <div className={`flex flex-col lg:flex-row gap-8 mb-12 transition-all duration-1000 delay-300 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
        {/* Tech Interview Card */}
        <div className="group relative">
          <div className="absolute -inset-1 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-2xl blur opacity-25 group-hover:opacity-75 transition duration-1000 group-hover:duration-200"></div>
          <div className="relative bg-gray-800/90 backdrop-blur-sm border border-gray-700 rounded-2xl p-8 hover:border-indigo-500 transition-all duration-300 transform hover:scale-105 cursor-pointer"
            onClick={() => onStart('tech')}>
            <div className="text-center">
              <div className="w-20 h-20 mx-auto mb-6 bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-full flex items-center justify-center shadow-lg">
                <span className="text-3xl">📋</span>
              </div>
              <h3 className="text-2xl font-bold text-white mb-4">Technical Interview</h3>
              <p className="text-gray-400 mb-6 leading-relaxed">
                Upload your resume and get personalized technical questions based on your experience and target role
              </p>
              <div className="flex flex-wrap justify-center gap-2 mb-6">
                <span className="px-3 py-1 bg-indigo-600/20 text-indigo-300 rounded-full text-sm">Resume Analysis</span>
                <span className="px-3 py-1 bg-indigo-600/20 text-indigo-300 rounded-full text-sm">Behavioral Questions</span>
                <span className="px-3 py-1 bg-indigo-600/20 text-indigo-300 rounded-full text-sm">Technical Deep-dive</span>
              </div>
              <Button className="w-full bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 shadow-lg">
                🎯 Start Tech Interview
              </Button>
            </div>
          </div>
        </div>

        {/* DSA Interview Card */}
        <div className="group relative">
          <div className="absolute -inset-1 bg-gradient-to-r from-green-600 to-blue-600 rounded-2xl blur opacity-25 group-hover:opacity-75 transition duration-1000 group-hover:duration-200"></div>
          <div className="relative bg-gray-800/90 backdrop-blur-sm border border-gray-700 rounded-2xl p-8 hover:border-green-500 transition-all duration-300 transform hover:scale-105 cursor-pointer"
            onClick={() => onStart('dsa')}>
            <div className="text-center">
              <div className="w-20 h-20 mx-auto mb-6 bg-gradient-to-br from-green-500 to-blue-600 rounded-full flex items-center justify-center shadow-lg">
                <span className="text-3xl">💻</span>
              </div>
              <h3 className="text-2xl font-bold text-white mb-4">DSA Interview</h3>
              <p className="text-gray-400 mb-6 leading-relaxed">
                Get company-specific coding challenges with a LeetCode-style editor and live coding interview experience
              </p>
              <div className="flex flex-wrap justify-center gap-2 mb-6">
                <span className="px-3 py-1 bg-green-600/20 text-green-300 rounded-full text-sm">Live Coding</span>
                <span className="px-3 py-1 bg-green-600/20 text-green-300 rounded-full text-sm">Algorithm Design</span>
                <span className="px-3 py-1 bg-green-600/20 text-green-300 rounded-full text-sm">Code Review</span>
              </div>
              <Button className="w-full bg-gradient-to-r from-green-600 to-blue-600 hover:from-green-500 hover:to-blue-500 shadow-lg">
                💻 Start DSA Interview
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className={`grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mb-12 transition-all duration-1000 delay-500 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
        <div className="text-center p-6 bg-gray-800/30 backdrop-blur-sm rounded-xl border border-gray-700">
          <div className="w-12 h-12 mx-auto mb-4 bg-gradient-to-br from-yellow-500 to-orange-500 rounded-full flex items-center justify-center">
            <span className="text-xl">✨</span>
          </div>
          <h4 className="text-lg font-semibold text-white mb-2">AI-Powered</h4>
          <p className="text-gray-400 text-sm">Advanced AI interviewer with natural conversation flow</p>
        </div>

        <div className="text-center p-6 bg-gray-800/30 backdrop-blur-sm rounded-xl border border-gray-700">
          <div className="w-12 h-12 mx-auto mb-4 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-full flex items-center justify-center">
            <span className="text-xl">🎤</span>
          </div>
          <h4 className="text-lg font-semibold text-white mb-2">Voice Recognition</h4>
          <p className="text-gray-400 text-sm">Powered by AssemblyAI for accurate speech-to-text</p>
        </div>

        <div className="text-center p-6 bg-gray-800/30 backdrop-blur-sm rounded-xl border border-gray-700">
          <div className="w-12 h-12 mx-auto mb-4 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full flex items-center justify-center">
            <span className="text-xl">📊</span>
          </div>
          <h4 className="text-lg font-semibold text-white mb-2">Detailed Reports</h4>
          <p className="text-gray-400 text-sm">Comprehensive feedback and improvement suggestions</p>
        </div>
      </div>

      {/* Footer */}
      <div className={`text-center transition-all duration-1000 delay-700 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
        <p className="text-gray-500 text-sm">
          Built with ❤️ using React, FastAPI, and AssemblyAI
        </p>
      </div>
    </div>
  );
};

// --- Tech Interview Setup Page ---
const TechUploadPage = ({ onUploadSuccess }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [dragActive, setDragActive] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);

    if (!formData.get('file').name) {
      setMessage('Please select a resume file.');
      return;
    }

    setIsLoading(true);
    setMessage('🔍 Analyzing your resume and generating personalized questions...');

    try {
      const response = await fetch('/pdf/upload_pdf', { method: 'POST', body: formData });
      const result = await response.json();

      if (!response.ok) throw new Error(result.detail || 'Upload failed.');

      setMessage(`✅ Success! Your personalized interview is ready. Preparing session...`);
      setTimeout(() => onUploadSuccess(result.interview_id), 2000);
    } catch (error) {
      setMessage(`❌ Error: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.type === 'application/pdf') {
        document.getElementById('resume_file').files = e.dataTransfer.files;
      }
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4">
      <Card className="max-w-4xl mx-auto">
        <div className="text-center mb-8">
          <div className="w-20 h-20 mx-auto mb-4 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center animate-pulse">
            <span className="text-3xl">📋</span>
          </div>
          <h1 className="text-4xl font-bold text-white mb-4 bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
            Technical Interview Setup
          </h1>
          <p className="text-gray-400 text-lg">Upload your resume and provide job details for a personalized interview experience</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Company Information */}
          <div className="space-y-2">
            <label htmlFor="company_info" className="block text-lg font-medium text-gray-300 text-left flex items-center">
              <span className="mr-2">🏢</span>
              Company Information
            </label>
            <textarea
              id="company_info"
              name="company_info"
              className="w-full bg-gray-700/50 border border-gray-600 rounded-xl p-4 text-white placeholder-gray-400 focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all resize-none"
              placeholder="e.g., Google - Leading technology company focused on AI, cloud services, and innovative solutions. Known for technical excellence and challenging interview processes..."
              rows="4"
              required
            />
          </div>

          {/* Job Description */}
          <div className="space-y-2">
            <label htmlFor="job_description" className="block text-lg font-medium text-gray-300 text-left flex items-center">
              <span className="mr-2">📋</span>
              Job Description
            </label>
            <textarea
              id="job_description"
              name="job_description"
              className="w-full bg-gray-700/50 border border-gray-600 rounded-xl p-4 text-white placeholder-gray-400 focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all resize-none"
              placeholder="e.g., Senior Software Engineer - Python, React, AWS, 5+ years experience. Responsibilities include designing scalable systems, mentoring junior developers, and leading technical initiatives..."
              rows="5"
              required
            />
          </div>

          {/* Resume Upload with Drag & Drop */}
          <div className="space-y-2">
            <label htmlFor="resume_file" className="block text-lg font-medium text-gray-300 text-left flex items-center">
              <span className="mr-2">📄</span>
              Resume (PDF only)
            </label>
            <div
              className={`relative border-2 border-dashed rounded-xl p-8 text-center transition-all ${dragActive
                ? 'border-indigo-500 bg-indigo-500/10'
                : 'border-gray-600 hover:border-gray-500'
                }`}
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
            >
              <div className="space-y-4">
                <div className="w-16 h-16 mx-auto bg-gray-700 rounded-full flex items-center justify-center">
                  <span className="text-3xl">📄</span>
                </div>
                <div>
                  <p className="text-gray-300 text-lg mb-2">Drag and drop your resume here</p>
                  <p className="text-gray-500 mb-4">or</p>
                  <input
                    type="file"
                    id="resume_file"
                    name="file"
                    accept=".pdf"
                    className="hidden"
                    required
                  />
                  <label
                    htmlFor="resume_file"
                    className="inline-block px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg cursor-pointer transition-all"
                  >
                    Choose File
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <Button
            type="submit"
            disabled={isLoading}
            className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 shadow-lg text-lg py-4"
          >
            {isLoading ? (
              <span className="flex items-center justify-center">
                <span className="animate-spin mr-3 text-2xl">⏳</span>
                Analyzing Resume...
              </span>
            ) : (
              '🚀 Upload and Continue'
            )}
          </Button>
        </form>

        {/* Status Message */}
        {message && (
          <div className={`mt-8 p-6 rounded-xl text-center font-semibold transition-all ${message.includes('Error') || message.includes('❌')
            ? 'bg-red-900/50 text-red-300 border border-red-700'
            : 'bg-green-900/50 text-green-300 border border-green-700'
            }`}>
            <p className="text-lg">{message}</p>
          </div>
        )}
      </Card>
    </div>
  );
};

// --- DSA Interview Setup Page ---
const DsaSetupPage = ({ onSetupSuccess }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);

    setIsLoading(true);
    setMessage('🧠 Generating your personalized DSA question based on company and experience level...');

    try {
      const response = await fetch('/dsa/generate_question', { method: 'POST', body: formData });

      if (!response.ok) {
        const errorResult = await response.json().catch(() => null);
        if (errorResult && errorResult.detail) {
          throw new Error(errorResult.detail);
        }
        throw new Error(`Server responded with status: ${response.status}`);
      }

      const result = await response.json();
      setMessage('✅ Perfect! Your coding challenge is ready. Loading the coding environment...');
      setTimeout(() => onSetupSuccess(result.dsa_interview_id, result.question), 2000);
    } catch (error) {
      setMessage(`❌ Error: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const companies = [
    'Google', 'Meta', 'Amazon', 'Apple', 'Microsoft', 'Netflix', 'Tesla', 'Uber', 'Airbnb', 'Spotify',
    'LinkedIn', 'Twitter', 'Snapchat', 'Adobe', 'Salesforce', 'Oracle', 'IBM', 'Intel', 'NVIDIA'
  ];

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4">
      <Card className="max-w-4xl mx-auto">
        <div className="text-center mb-8">
          <div className="w-20 h-20 mx-auto mb-4 bg-gradient-to-br from-green-500 to-blue-600 rounded-full flex items-center justify-center animate-pulse">
            <span className="text-3xl">💻</span>
          </div>
          <h1 className="text-4xl font-bold text-white mb-4 bg-gradient-to-r from-green-400 to-blue-400 bg-clip-text text-transparent">
            DSA Interview Setup
          </h1>
          <p className="text-gray-400 text-lg">Get a tailored data structures and algorithms question based on your target role</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Target Company */}
          <div className="space-y-2">
            <label htmlFor="company_name" className="block text-lg font-medium text-gray-300 text-left flex items-center">
              <span className="mr-2">🏢</span>
              Target Company
            </label>
            <div className="relative">
              <input
                id="company_name"
                name="company_name"
                type="text"
                list="companies"
                className="w-full bg-gray-700/50 border border-gray-600 rounded-xl p-4 text-white placeholder-gray-400 focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all"
                placeholder="e.g., Google, Amazon, Microsoft..."
                required
              />
              <datalist id="companies">
                {companies.map(company => (
                  <option key={company} value={company} />
                ))}
              </datalist>
              <div className="absolute right-4 top-1/2 transform -translate-y-1/2">
                <span className="text-gray-400">▼</span>
              </div>
            </div>
          </div>

          {/* Experience Level */}
          <div className="space-y-2">
            <label htmlFor="experience_level" className="block text-lg font-medium text-gray-300 text-left flex items-center">
              <span className="mr-2">📊</span>
              Your Experience Level
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { value: 'Intern', icon: '🎓', desc: 'Student or recent graduate' },
                { value: 'New Grad / Junior', icon: '🌱', desc: '0-2 years experience' },
                { value: 'Mid-level', icon: '⚡', desc: '3-5 years experience' },
                { value: 'Senior', icon: '🚀', desc: '5+ years experience' }
              ].map((level) => (
                <label key={level.value} className="relative">
                  <input
                    type="radio"
                    name="experience_level"
                    value={level.value}
                    className="sr-only peer"
                    required
                  />
                  <div className="p-4 bg-gray-700/50 border border-gray-600 rounded-xl cursor-pointer transition-all peer-checked:border-green-500 peer-checked:bg-green-500/10 hover:border-gray-500">
                    <div className="flex items-center">
                      <span className="text-2xl mr-3">{level.icon}</span>
                      <div>
                        <p className="text-white font-semibold">{level.value}</p>
                        <p className="text-gray-400 text-sm">{level.desc}</p>
                      </div>
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Submit Button */}
          <Button
            type="submit"
            disabled={isLoading}
            className="w-full bg-gradient-to-r from-green-600 to-blue-600 hover:from-green-500 hover:to-blue-500 shadow-lg text-lg py-4"
          >
            {isLoading ? (
              <span className="flex items-center justify-center">
                <span className="animate-spin mr-3 text-2xl">⏳</span>
                Generating Question...
              </span>
            ) : (
              '🎯 Get My Coding Challenge'
            )}
          </Button>
        </form>

        {/* Status Message */}
        {message && (
          <div className={`mt-8 p-6 rounded-xl text-center font-semibold transition-all ${message.includes('Error') || message.includes('❌')
            ? 'bg-red-900/50 text-red-300 border border-red-700'
            : 'bg-green-900/50 text-green-300 border border-green-700'
            }`}>
            <p className="text-lg">{message}</p>
          </div>
        )}
      </Card>
    </div>
  );
};

// --- DSA Coding Page with LeetCode-style Editor ---
const DsaCodingPage = ({ question, onSubmit }) => {
  const editorRef = useRef(null);
  const [editor, setEditor] = useState(null);
  const [language, setLanguage] = useState('python');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const userVideoRef = useRef(null);

  useEffect(() => {
    if (editorRef.current && !editor) {
      const codeEditor = CodeMirror.fromTextArea(editorRef.current, {
        mode: language,
        theme: "monokai",
        lineNumbers: true,
        tabSize: 4,
        indentUnit: 4,
        lineWrapping: true,
        autoCloseBrackets: true,
        matchBrackets: true,
        foldGutter: true,
        gutters: ["CodeMirror-linenumbers", "CodeMirror-foldgutter"]
      });

      // Set initial template based on language
      const template = question?.python_template || `def solution():
    # Write your solution here
    pass

# Test your solution
if __name__ == "__main__":
    result = solution()
    print(result)`;

      codeEditor.setValue(template);
      setEditor(codeEditor);
    }
  }, [editorRef, editor, question, language]);

  useEffect(() => {
    async function setupCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        if (userVideoRef.current) {
          userVideoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.error("Error accessing camera for DSA page:", err);
      }
    }
    setupCamera();
  }, []);

  const handleLanguageChange = (newLanguage) => {
    if (editor) {
      setLanguage(newLanguage);
      editor.setOption('mode', newLanguage);

      // Update template based on language
      let template = '';
      if (newLanguage === 'python') {
        template = question?.python_template || `def solution():
    # Write your solution here
    pass`;
      } else if (newLanguage === 'javascript') {
        template = `function solution() {
    // Write your solution here
    
}

// Test your solution
console.log(solution());`;
      }
      editor.setValue(template);
    }
  };

  const handleSubmit = async () => {
    if (editor) {
      setIsSubmitting(true);
      setTimeout(() => {
        onSubmit(editor.getValue());
      }, 1000);
    }
  };

  if (!question) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-white text-xl flex items-center">
        <span className="animate-spin mr-3 text-2xl">⏳</span>
        Loading Coding Challenge...
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-gray-900 text-white font-mono">
      {/* Left Panel: Problem Statement */}
      <div className="w-1/2 flex flex-col bg-gray-800 border-r border-gray-700">
        {/* Problem Header */}
        <div className="p-6 border-b border-gray-700">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center">
              <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center mr-3">
                <span className="text-sm">💻</span>
              </div>
              <h1 className="text-2xl font-bold">{question.title}</h1>
            </div>
            <div className="flex items-center space-x-2">
              <span className="px-3 py-1 bg-green-600/20 text-green-300 rounded-full text-sm">
                {question.difficulty || 'Medium'}
              </span>
            </div>
          </div>
        </div>

        {/* Problem Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Problem Statement */}
          <div>
            <h2 className="text-lg font-semibold mb-3 text-gray-200">Problem</h2>
            <div
              className="text-gray-300 leading-relaxed prose prose-invert max-w-none"
              dangerouslySetInnerHTML={{ __html: question.statement }}
            />
          </div>

          {/* Examples */}
          {question.examples && (
            <div>
              <h2 className="text-lg font-semibold mb-3 text-gray-200">Examples</h2>
              <div className="bg-gray-900 p-4 rounded-lg border border-gray-600">
                <pre className="text-gray-200 whitespace-pre-wrap text-sm">
                  {question.examples}
                </pre>
              </div>
            </div>
          )}

          {/* Explanation */}
          {question.explanation && (
            <div>
              <h2 className="text-lg font-semibold mb-3 text-gray-200">Explanation</h2>
              <p className="text-gray-300 leading-relaxed">{question.explanation}</p>
            </div>
          )}

          {/* Constraints */}
          {question.constraints && (
            <div>
              <h2 className="text-lg font-semibold mb-3 text-gray-200">Constraints</h2>
              <ul className="text-gray-300 space-y-1">
                {question.constraints.split('\n').map((constraint, index) => (
                  <li key={index} className="flex items-start">
                    <span className="text-green-400 mr-2">•</span>
                    {constraint}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Right Panel: Code Editor and Video */}
      <div className="w-1/2 flex flex-col bg-gray-900">
        {/* Editor Header */}
        <div className="p-4 border-b border-gray-700 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <span className="text-gray-400">Language:</span>
            <select
              value={language}
              onChange={(e) => handleLanguageChange(e.target.value)}
              className="bg-gray-700 border border-gray-600 rounded px-3 py-1 text-white focus:ring-2 focus:ring-green-500"
            >
              <option value="python">Python</option>
              <option value="javascript">JavaScript</option>
            </select>
          </div>
          <div className="text-sm text-gray-400">
            Press Ctrl+Space for autocomplete
          </div>
        </div>

        {/* Code Editor */}
        <div className="flex-1 relative">
          <div className="absolute inset-0">
            <textarea ref={editorRef} className="w-full h-full" />
          </div>
        </div>

        {/* Video Section */}
        <div className="h-48 border-t border-gray-700 p-4">
          <div className="grid grid-cols-2 gap-4 h-full">
            {/* AI Interviewer Placeholder */}
            <div className="bg-gradient-to-br from-green-600 to-blue-600 rounded-lg flex flex-col items-center justify-center border border-gray-600 shadow-lg">
              <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center mb-2">
                <span className="text-xl">🤖</span>
              </div>
              <h3 className="text-lg font-bold text-white">Akshay</h3>
              <p className="text-green-200 text-sm">AI Interviewer</p>
            </div>

            {/* User Video */}
            <div className="bg-black rounded-lg overflow-hidden border border-gray-600 shadow-lg relative">
              <video
                ref={userVideoRef}
                autoPlay
                muted
                className="w-full h-full object-cover transform scaleX-[-1]"
              />
              <div className="absolute top-2 left-2 bg-black/50 backdrop-blur-sm rounded px-2 py-1">
                <p className="text-white text-xs">You</p>
              </div>
            </div>
          </div>
        </div>

        {/* Submit Button */}
        <div className="p-4 border-t border-gray-700">
          <Button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="w-full bg-gradient-to-r from-green-600 to-blue-600 hover:from-green-500 hover:to-blue-500 shadow-lg text-lg py-3"
          >
            {isSubmitting ? (
              <span className="flex items-center justify-center">
                <span className="animate-spin mr-3 text-2xl">⏳</span>
                Submitting Code...
              </span>
            ) : (
              '✅ Submit Code and Start Interview'
            )}
          </Button>
        </div>
      </div>
    </div>
  );
};

// --- Permissions Page ---
const PermissionsPage = ({ onPermissionsGranted }) => {
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState({
    camera: 'unknown',
    microphone: 'unknown'
  });

  useEffect(() => {
    checkPermissions();
  }, []);

  const checkPermissions = async () => {
    try {
      const cameraPermission = await navigator.permissions.query({ name: 'camera' });
      const microphonePermission = await navigator.permissions.query({ name: 'microphone' });

      setPermissionStatus({
        camera: cameraPermission.state,
        microphone: microphonePermission.state
      });
    } catch (err) {
      console.log('Permission API not supported');
    }
  };

  const handleRequestPermissions = async () => {
    setError('');
    setIsLoading(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true
      });

      // Test successful - clean up stream
      stream.getTracks().forEach(track => track.stop());

      setPermissionStatus({
        camera: 'granted',
        microphone: 'granted'
      });

      setTimeout(() => {
        onPermissionsGranted();
      }, 1000);

    } catch (err) {
      setError("Permission denied. Please enable camera and microphone access in your browser settings and refresh the page.");
      setPermissionStatus({
        camera: 'denied',
        microphone: 'denied'
      });
    } finally {
      setIsLoading(false);
    }
  };

  const getPermissionIcon = (status) => {
    switch (status) {
      case 'granted': return '✅';
      case 'denied': return '❌';
      default: return '⏳';
    }
  };

  const getPermissionColor = (status) => {
    switch (status) {
      case 'granted': return 'text-green-400';
      case 'denied': return 'text-red-400';
      default: return 'text-yellow-400';
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4">
      <Card className="text-center max-w-4xl mx-auto">
        <div className="mb-8">
          <div className="w-24 h-24 mx-auto mb-6 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center shadow-2xl animate-pulse">
            <span className="text-4xl">🎤</span>
          </div>
          <h1 className="text-4xl font-bold text-white mb-4 bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
            Ready to Begin Your Interview?
          </h1>
          <p className="text-gray-400 mb-8 text-lg leading-relaxed">
            We need access to your camera and microphone for the best interview experience with our AI-powered speech recognition and video analysis.
          </p>
        </div>

        {/* Permission Status Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <div className="bg-gray-700/30 rounded-xl p-6 border border-gray-600">
            <div className="flex items-center justify-center mb-4">
              <div className="w-16 h-16 bg-indigo-500 rounded-full flex items-center justify-center mr-4">
                <span className="text-2xl">🎤</span>
              </div>
              <div className="text-left">
                <div className="flex items-center">
                  <span className="text-2xl mr-2">{getPermissionIcon(permissionStatus.microphone)}</span>
                  <p className="text-white font-bold text-lg">Microphone</p>
                </div>
                <p className={`text-sm ${getPermissionColor(permissionStatus.microphone)}`}>
                  {permissionStatus.microphone === 'granted' ? 'Access Granted' :
                    permissionStatus.microphone === 'denied' ? 'Access Denied' : 'Pending'}
                </p>
              </div>
            </div>
            <p className="text-gray-400 text-sm">For AssemblyAI speech recognition and natural conversation</p>
          </div>

          <div className="bg-gray-700/30 rounded-xl p-6 border border-gray-600">
            <div className="flex items-center justify-center mb-4">
              <div className="w-16 h-16 bg-purple-500 rounded-full flex items-center justify-center mr-4">
                <span className="text-2xl">🎤</span>
              </div>
              <div className="text-left">
                <div className="flex items-center">
                  <span className="text-2xl mr-2">{getPermissionIcon(permissionStatus.camera)}</span>
                  <p className="text-white font-bold text-lg">Camera</p>
                </div>
                <p className={`text-sm ${getPermissionColor(permissionStatus.camera)}`}>
                  {permissionStatus.camera === 'granted' ? 'Access Granted' :
                    permissionStatus.camera === 'denied' ? 'Access Denied' : 'Pending'}
                </p>
              </div>
            </div>
            <p className="text-gray-400 text-sm">For video interview experience and body language analysis</p>
          </div>
        </div>

        {/* Features List */}
        <div className="bg-gray-700/20 rounded-xl p-6 mb-8">
          <h3 className="text-lg font-semibold text-white mb-4">What you'll get:</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
            <div className="flex items-center">
              <span className="text-green-400 mr-3">✨</span>
              <span className="text-gray-300">Real-time speech recognition</span>
            </div>
            <div className="flex items-center">
              <span className="text-blue-400 mr-3">🎯</span>
              <span className="text-gray-300">Intelligent follow-up questions</span>
            </div>
            <div className="flex items-center">
              <span className="text-purple-400 mr-3">📊</span>
              <span className="text-gray-300">Body language feedback</span>
            </div>
            <div className="flex items-center">
              <span className="text-yellow-400 mr-3">🚀</span>
              <span className="text-gray-300">Detailed performance report</span>
            </div>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-900/50 border border-red-700 text-red-300 p-6 rounded-xl mb-6">
            <div className="flex items-center justify-center">
              <span className="text-xl mr-3">⚠️</span>
              <p className="text-center">{error}</p>
            </div>
          </div>
        )}

        {/* Action Button */}
        <Button
          onClick={permissionStatus.camera === 'granted' && permissionStatus.microphone === 'granted' ? onPermissionsGranted : handleRequestPermissions}
          disabled={isLoading}
          className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 shadow-lg text-lg px-12 py-4"
        >
          {isLoading ? (
            <span className="flex items-center justify-center">
              <span className="animate-spin mr-3 text-2xl">⏳</span>
              Requesting Access...
            </span>
          ) : permissionStatus.camera === 'granted' && permissionStatus.microphone === 'granted' ? (
            <span className="flex items-center justify-center">
              <span className="text-xl mr-2">✅</span>
              Continue to Interview
            </span>
          ) : (
            '🚀 Allow Access & Join Interview'
          )}
        </Button>

        {/* Privacy Note */}
        <div className="mt-6 text-center">
          <p className="text-gray-500 text-sm">
            🔒 Your privacy is protected. Audio and video are processed in real-time and not stored permanently.
          </p>
        </div>
      </Card>
    </div>
  );
};

// --- Enhanced Interview Page ---
const InterviewPage = ({ interviewType = 'tech', interviewId, dsaInterviewId, codeSubmission, onInterviewComplete, onEndInterview }) => {
  const [status, setStatus] = useState('Initializing...');

  // Debug logging
  useEffect(() => {
    console.log('🎯 InterviewPage mounted with:', {
      interviewType,
      interviewId,
      dsaInterviewId,
      hasCodeSubmission: !!codeSubmission
    });
  }, [interviewType, interviewId, dsaInterviewId, codeSubmission]);
  const [aiResponse, setAiResponse] = useState('');
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [bodyLanguageFeedback, setBodyLanguageFeedback] = useState(null);
  const websocketRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  // AssemblyAI Integration
  const {
    isRecording,
    transcript,
    partialTranscript,
    error: sttError,
    isConfigured,
    isLoading: sttLoading,
    startRecording,
    stopRecording,
    clearTranscript
  } = useAssemblyAI();

  // Body Language Analysis Integration
  const {
    isAnalyzing,
    lastAnalysis,
    startAnalysis,
    stopAnalysis,
    isReady: bodyAnalysisReady
  } = useBodyLanguageAnalysis();

  useEffect(() => {
    async function setupMedia() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;

          // Start body language analysis when video is ready
          videoRef.current.onloadedmetadata = () => {
            if (bodyAnalysisReady) {
              startAnalysis(videoRef.current);
              console.log('✅ Body language analysis started');
            }
          };
        }
      } catch (err) {
        setStatus("Error: Webcam or Microphone access denied.");
      }
    }
    setupMedia();

    // Setup WebSocket connection
    const wsUrl = interviewType === 'tech'
      ? `ws://localhost:8000/ws/interview/${interviewId}`
      : `ws://localhost:8000/dsa/ws/interview/${dsaInterviewId}`;

    // Validate interview ID before connecting
    const currentInterviewId = interviewType === 'tech' ? interviewId : dsaInterviewId;
    if (!currentInterviewId) {
      setStatus("❌ Error: No interview ID found. Please restart the interview process.");
      console.error('❌ Missing interview ID:', { interviewType, interviewId, dsaInterviewId });
      return;
    }

    console.log('🔗 Attempting WebSocket connection to:', wsUrl);
    console.log('📋 Interview details:', { interviewType, interviewId, dsaInterviewId, currentInterviewId });

    // Temporary: Show WebSocket URL in alert for debugging
    alert(`WebSocket URL: ${wsUrl}\nInterview ID: ${currentInterviewId}\nType: ${interviewType}`);

    const ws = new WebSocket(wsUrl);
    websocketRef.current = ws;

    ws.onopen = () => {
      setStatus("🤖 Connected! Akshay is preparing your first question...");
      if (interviewType === 'dsa') {
        ws.send(codeSubmission);
      }
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      console.log('📨 WebSocket message received:', data);

      if (data.type === 'connection_success') {
        setStatus("✅ Connected! " + data.message);
        console.log('✅ Connection success:', data.message);
      } else if (data.type === 'ai_response') {
        setAiResponse(data.text);
        speak(data.text);
      } else if (data.type === 'final_report') {
        onInterviewComplete(data.data);
      } else if (data.type === 'body_language_feedback') {
        setBodyLanguageFeedback(data);
        console.log('📊 Body language feedback received:', data);
      } else if (data.type === 'error') {
        setStatus("❌ Error: " + data.message);
        console.error('❌ WebSocket error message:', data.message);
      }
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      setStatus("❌ Connection Error. Please refresh and try again.");
    };

    ws.onclose = (event) => {
      console.error('WebSocket closed:', event.code, event.reason);
      if (event.code !== 1000) {
        setStatus(`❌ Connection closed unexpectedly (Code: ${event.code})`);
      }
    };

    return () => {
      if (streamRef.current) streamRef.current.getTracks().forEach(track => track.stop());
      if (websocketRef.current) websocketRef.current.close();
      stopAnalysis(); // Stop body language analysis
    };
  }, [interviewId, dsaInterviewId, interviewType, codeSubmission, onInterviewComplete, bodyAnalysisReady, startAnalysis, stopAnalysis]);

  // Send transcript to backend when it updates
  useEffect(() => {
    if (transcript && websocketRef.current && websocketRef.current.readyState === WebSocket.OPEN) {
      websocketRef.current.send(JSON.stringify({
        type: 'speech',
        text: transcript.trim()
      }));
      clearTranscript(); // Clear after sending
    }
  }, [transcript, clearTranscript]);

  // Send body language analysis to backend
  useEffect(() => {
    if (lastAnalysis && websocketRef.current && websocketRef.current.readyState === WebSocket.OPEN) {
      websocketRef.current.send(JSON.stringify({
        type: 'body_language',
        metrics: lastAnalysis
      }));
    }
  }, [lastAnalysis]);

  const speak = (text) => {
    const synth = window.speechSynthesis;
    if (synth.speaking) synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.9;
    utterance.pitch = 1.0;
    utterance.volume = 0.8;

    setIsAiSpeaking(true);
    setStatus("🤖 Akshay is speaking...");

    utterance.onend = () => {
      setIsAiSpeaking(false);
      setStatus("🎤 Your turn to speak. Click the microphone when ready.");
    };

    utterance.onerror = () => {
      setIsAiSpeaking(false);
      setStatus("🎤 Your turn to speak. Click the microphone when ready.");
    };

    synth.speak(utterance);
  };

  const getDisplayTranscript = () => {
    if (partialTranscript) return `${transcript} ${partialTranscript}...`;
    if (transcript) return `You said: "${transcript}"`;
    if (isRecording) return "🎤 Listening... Speak clearly into your microphone";
    return "Click the microphone button below to start speaking";
  };

  const getStatusColor = () => {
    if (sttError) return "text-red-400";
    if (isRecording) return "text-green-400";
    if (isAiSpeaking) return "text-blue-400";
    return "text-yellow-400";
  };

  const handleEndInterview = () => {
    if (window.confirm('Are you sure you want to end the interview? You will receive a final report.')) {
      onEndInterview();
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col p-4">
      {/* Header */}
      <div className="text-center mb-6">
        <h1 className="text-3xl font-bold text-white mb-2 bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
          {interviewType === 'tech' ? 'Technical Interview' : 'DSA Interview'} Session
        </h1>
        <p className="text-gray-400">Powered by AssemblyAI Speech Recognition</p>
      </div>

      {/* Main Content */}
      <div className="flex-1 max-w-7xl mx-auto w-full">
        <Card className="h-full">
          {/* Video Section */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8" style={{ height: '400px' }}>
            {/* AI Interviewer */}
            <div className="relative bg-gradient-to-br from-indigo-600 to-purple-600 rounded-2xl flex flex-col items-center justify-center border border-gray-600 shadow-2xl overflow-hidden">
              {/* Animated background */}
              <div className="absolute inset-0 bg-black/20"></div>
              <div className="absolute inset-0">
                {isAiSpeaking && (
                  <div className="absolute inset-0 bg-gradient-to-r from-blue-500/30 to-purple-500/30 animate-pulse"></div>
                )}
              </div>

              <div className="relative z-10 text-center">
                <div className={`w-32 h-32 bg-white/20 rounded-full flex items-center justify-center mb-6 mx-auto backdrop-blur-sm transition-all duration-300 ${isAiSpeaking ? 'animate-pulse scale-110' : ''
                  }`}>
                  <span className="text-5xl">🤖</span>
                </div>
                <h2 className="text-3xl font-bold text-white mb-2">Akshay</h2>
                <p className="text-indigo-200 text-lg mb-4">AI Interviewer</p>
                <div className="flex items-center justify-center space-x-2">
                  <div className={`w-3 h-3 rounded-full ${isAiSpeaking ? 'bg-green-400 animate-pulse' : 'bg-gray-400'}`}></div>
                  <span className="text-white text-sm">
                    {isAiSpeaking ? 'Speaking...' : 'Listening'}
                  </span>
                </div>
              </div>
            </div>

            {/* User Video */}
            <div className="relative bg-black rounded-2xl overflow-hidden border border-gray-600 shadow-2xl">
              <video ref={videoRef} autoPlay muted className="w-full h-full object-cover transform scaleX-[-1]"></video>

              {/* Recording Status */}
              <div className="absolute top-4 left-4 bg-black/70 backdrop-blur-sm rounded-lg px-3 py-2">
                <p className="text-white font-semibold">You</p>
              </div>

              {/* Recording Indicator */}
              <div className="absolute top-4 right-4 bg-black/70 backdrop-blur-sm rounded-lg px-3 py-2">
                <div className="flex items-center space-x-2">
                  <div className={`w-2 h-2 rounded-full ${isRecording ? 'bg-red-500 animate-pulse' : 'bg-gray-500'}`}></div>
                  <span className="text-white text-sm">
                    {isRecording ? 'Recording' : 'Standby'}
                  </span>
                </div>
              </div>

              {/* Body Language Analysis Indicator */}
              <div className="absolute bottom-4 left-4 bg-black/70 backdrop-blur-sm rounded-lg px-3 py-2">
                <div className="flex items-center space-x-2">
                  <div className={`w-2 h-2 rounded-full ${isAnalyzing ? 'bg-blue-500 animate-pulse' : 'bg-gray-500'}`}></div>
                  <span className="text-white text-sm">
                    {isAnalyzing ? 'Analyzing' : 'Standby'}
                  </span>
                </div>
              </div>

              {/* Real-time Body Language Metrics */}
              {lastAnalysis && isAnalyzing && (
                <div className="absolute bottom-4 right-4 bg-black/80 backdrop-blur-sm rounded-lg p-3 min-w-[200px]">
                  <div className="text-white text-xs space-y-1">
                    <div className="flex justify-between">
                      <span>👁️ Eye Contact:</span>
                      <span className={`font-bold ${lastAnalysis.eyeContact.percentage > 0.7 ? 'text-green-400' : lastAnalysis.eyeContact.percentage > 0.4 ? 'text-yellow-400' : 'text-red-400'}`}>
                        {Math.round(lastAnalysis.eyeContact.percentage * 100)}%
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>🏃 Posture:</span>
                      <span className={`font-bold ${lastAnalysis.posture.score > 0.7 ? 'text-green-400' : lastAnalysis.posture.score > 0.4 ? 'text-yellow-400' : 'text-red-400'}`}>
                        {Math.round(lastAnalysis.posture.score * 100)}%
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>💪 Confidence:</span>
                      <span className={`font-bold ${lastAnalysis.confidence.level > 0.7 ? 'text-green-400' : lastAnalysis.confidence.level > 0.4 ? 'text-yellow-400' : 'text-red-400'}`}>
                        {Math.round(lastAnalysis.confidence.level * 100)}%
                      </span>
                    </div>
                    {lastAnalysis.gestures.fidgetingDetected && (
                      <div className="text-orange-400 text-xs mt-1">
                        ⚠️ Fidgeting detected
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* AI Response Display */}
          {aiResponse && (
            <div className="mb-8 p-6 bg-gradient-to-r from-indigo-600/20 to-purple-600/20 rounded-xl border border-indigo-500/30">
              <div className="flex items-start">
                <div className="w-10 h-10 bg-indigo-500 rounded-full flex items-center justify-center mr-4 mt-1">
                  <span className="text-white text-lg">🤖</span>
                </div>
                <div className="flex-1">
                  <div className="flex items-center mb-2">
                    <p className="text-indigo-300 font-semibold mr-2">Akshay:</p>
                    {isAiSpeaking && (
                      <div className="flex space-x-1">
                        <div className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce"></div>
                        <div className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                        <div className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                      </div>
                    )}
                  </div>
                  <p className="text-white text-lg leading-relaxed">{aiResponse}</p>
                </div>
              </div>
            </div>
          )}

          {/* Body Language Feedback Display */}
          {bodyLanguageFeedback && bodyLanguageFeedback.suggestions && bodyLanguageFeedback.suggestions.length > 0 && (
            <div className="mb-8 p-6 bg-gradient-to-r from-blue-600/20 to-purple-600/20 rounded-xl border border-blue-500/30">
              <div className="flex items-start">
                <div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center mr-4 mt-1">
                  <span className="text-white text-lg">📊</span>
                </div>
                <div className="flex-1">
                  <div className="flex items-center mb-2">
                    <p className="text-blue-300 font-semibold mr-2">Body Language Coach:</p>
                    <div className="px-2 py-1 bg-blue-500/20 rounded-full text-xs text-blue-300">
                      Score: {Math.round((bodyLanguageFeedback.overall_score || 0) * 100)}%
                    </div>
                  </div>
                  <div className="space-y-2">
                    {bodyLanguageFeedback.suggestions.map((suggestion, index) => (
                      <p key={index} className="text-white leading-relaxed flex items-start">
                        <span className="text-yellow-400 mr-2 mt-1">💡</span>
                        {suggestion}
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Transcript Display */}
          <div className="mb-8 p-6 bg-gray-800/50 rounded-xl border border-gray-700 min-h-[100px] flex items-center justify-center">
            <div className="text-center">
              <p className="text-lg text-gray-300 mb-2">
                {getDisplayTranscript()}
              </p>
              {(transcript || partialTranscript) && (
                <div className="flex items-center justify-center space-x-2 text-sm text-gray-500">
                  <span className="text-sm">🎤</span>
                  <span>Powered by AssemblyAI</span>
                </div>
              )}
            </div>
          </div>

          {/* Status */}
          <div className="text-center mb-8">
            <p className={`text-xl font-medium ${getStatusColor()}`}>
              {sttError ? `❌ ${sttError}` : status}
            </p>
            {bodyAnalysisReady && (
              <div className="mt-2 flex items-center justify-center space-x-4 text-sm">
                <div className="flex items-center space-x-2">
                  <div className={`w-2 h-2 rounded-full ${isAnalyzing ? 'bg-blue-500 animate-pulse' : 'bg-gray-500'}`}></div>
                  <span className="text-gray-400">
                    Body Language Analysis: {isAnalyzing ? 'Active' : 'Standby'}
                  </span>
                </div>
                {lastAnalysis && (
                  <div className="text-gray-400">
                    Overall Score: <span className={`font-bold ${((lastAnalysis.eyeContact.percentage + lastAnalysis.posture.score + lastAnalysis.confidence.level) / 3) > 0.7
                      ? 'text-green-400'
                      : ((lastAnalysis.eyeContact.percentage + lastAnalysis.posture.score + lastAnalysis.confidence.level) / 3) > 0.4
                        ? 'text-yellow-400'
                        : 'text-red-400'
                      }`}>
                      {Math.round(((lastAnalysis.eyeContact.percentage + lastAnalysis.posture.score + lastAnalysis.confidence.level) / 3) * 100)}%
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Controls */}
          <div className="flex items-center justify-center space-x-6">
            {/* Recording Button */}
            <button
              onClick={isRecording ? stopRecording : startRecording}
              disabled={!isConfigured || sttLoading || isAiSpeaking}
              className={`relative w-20 h-20 rounded-full flex items-center justify-center transition-all duration-300 shadow-2xl ${isRecording
                ? 'bg-gradient-to-r from-red-500 to-red-600 animate-pulse scale-110'
                : 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:scale-105'
                } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {sttLoading ? (
                <span className="animate-spin mr-3 text-2xl">⏳</span>
              ) : (
                <span className="text-3xl">📋</span>
              )}
            </button>

            {/* End Interview Button */}
            <Button
              onClick={handleEndInterview}
              className="bg-gradient-to-r from-gray-600 to-gray-700 hover:from-red-600 hover:to-red-700 px-6 py-3"
            >
              🔚 End Interview
            </Button>

            {/* Clear Transcript Button */}
            {(transcript || partialTranscript) && (
              <Button
                onClick={clearTranscript}
                className="bg-gradient-to-r from-gray-600 to-gray-700 hover:from-gray-500 hover:to-gray-600 px-6 py-3"
              >
                🗑️ Clear
              </Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};

// --- Enhanced Score Page ---
const ScorePage = ({ report, onRestart }) => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    setIsVisible(true);
  }, []);

  if (!report) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-white text-xl flex items-center">
        <span className="animate-spin mr-3 text-2xl">⏳</span>
        Generating your detailed report...
      </div>
    </div>
  );

  const getScoreColor = (score) => {
    if (score >= 80) return 'from-green-500 to-emerald-500';
    if (score >= 60) return 'from-yellow-500 to-orange-500';
    return 'from-red-500 to-pink-500';
  };

  const getScoreEmoji = (score) => {
    if (score >= 90) return '🏆';
    if (score >= 80) return '🎉';
    if (score >= 70) return '👏';
    if (score >= 60) return '👍';
    return '💪';
  };

  return (
    <div className="min-h-screen w-full p-4 sm:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className={`text-center mb-12 transition-all duration-1000 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
          <div className="w-24 h-24 mx-auto mb-6 bg-gradient-to-br from-green-500 to-blue-600 rounded-full flex items-center justify-center shadow-2xl animate-bounce">
            <span className="text-4xl">🎤</span>
          </div>
          <h1 className="text-5xl md:text-6xl font-bold mb-6 bg-gradient-to-r from-green-400 to-blue-400 bg-clip-text text-transparent">
            Interview Complete!
          </h1>
          <p className="text-gray-400 text-xl max-w-3xl mx-auto leading-relaxed">
            {report.overall_summary || "Great job completing your interview! Here's your detailed performance analysis."}
          </p>
        </div>

        {/* Score Overview - Only for Tech interviews */}
        {report.final_score && (
          <div className={`grid grid-cols-1 md:grid-cols-3 gap-8 mb-12 transition-all duration-1000 delay-300 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
            <Card className="text-center bg-gradient-to-br from-gray-800/90 to-gray-900/90 border-2 border-green-500/30">
              <div className="relative">
                <div className={`w-24 h-24 mx-auto mb-4 bg-gradient-to-r ${getScoreColor(report.final_score)} rounded-full flex items-center justify-center shadow-2xl`}>
                  <span className="text-3xl">{getScoreEmoji(report.final_score)}</span>
                </div>
                <div className="absolute -top-2 -right-2 w-8 h-8 bg-green-500 rounded-full flex items-center justify-center">
                  <span className="text-white text-sm font-bold">★</span>
                </div>
              </div>
              <p className="text-lg text-green-400 mb-2 font-semibold">Final Score</p>
              <p className="text-6xl font-bold text-white mb-2">{report.final_score}</p>
              <p className="text-2xl text-gray-400">/100</p>
            </Card>

            <Card className="text-center bg-gradient-to-br from-gray-800/90 to-gray-900/90 border-2 border-blue-500/30">
              <div className="w-24 h-24 mx-auto mb-4 bg-gradient-to-r from-blue-500 to-blue-600 rounded-full flex items-center justify-center shadow-2xl">
                <span className="text-3xl">❓</span>
              </div>
              <p className="text-lg text-blue-400 mb-2 font-semibold">Questions Asked</p>
              <p className="text-6xl font-bold text-white">{report.total_questions_asked}</p>
            </Card>

            <Card className="text-center bg-gradient-to-br from-gray-800/90 to-gray-900/90 border-2 border-purple-500/30">
              <div className="w-24 h-24 mx-auto mb-4 bg-gradient-to-r from-purple-500 to-purple-600 rounded-full flex items-center justify-center shadow-2xl">
                <span className="text-3xl">✅</span>
              </div>
              <p className="text-lg text-purple-400 mb-2 font-semibold">Correct Answers</p>
              <p className="text-6xl font-bold text-white">{report.total_correct_answers}</p>
            </Card>
          </div>
        )}

        {/* Detailed Feedback - Only for Tech interviews */}
        {report.detailed_feedback && (
          <div className={`mb-12 transition-all duration-1000 delay-500 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
            <Card>
              <h2 className="text-3xl font-bold mb-8 text-left flex items-center">
                <span className="mr-4">📋</span>
                Question-by-Question Breakdown
              </h2>
              <div className="space-y-8">
                {report.detailed_feedback.map((item, index) => (
                  <div key={index} className="bg-gray-800/50 p-6 rounded-xl border border-gray-600 hover:border-gray-500 transition-all">
                    <div className="mb-6">
                      <div className="flex items-start justify-between mb-4">
                        <h3 className="font-bold text-xl text-white flex items-center">
                          <span className="mr-3 text-2xl">Q{index + 1}</span>
                          {item.question}
                        </h3>
                        <div className={`px-4 py-2 rounded-full text-sm font-bold ${item.is_correct
                          ? 'bg-green-600/20 text-green-300 border border-green-600/50'
                          : 'bg-red-600/20 text-red-300 border border-red-600/50'
                          }`}>
                          {item.is_correct ? '✅ Correct' : '❌ Incorrect'}
                        </div>
                      </div>

                      <div className="bg-gray-700/50 p-4 rounded-lg border-l-4 border-indigo-500 mb-4">
                        <p className="text-gray-300 italic">
                          <span className="font-semibold text-indigo-300">Your answer:</span> "{item.answer}"
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className={`p-4 rounded-lg border ${item.is_correct
                        ? 'bg-green-800/20 border-green-600/50'
                        : 'bg-red-800/20 border-red-600/50'
                        }`}>
                        <h4 className={`font-semibold mb-2 flex items-center ${item.is_correct ? 'text-green-300' : 'text-red-300'
                          }`}>
                          <span className="mr-2">{item.is_correct ? '✅' : '❌'}</span>
                          Analysis
                        </h4>
                        <p className="text-gray-300">{item.explanation}</p>
                      </div>

                      <div className="bg-yellow-800/20 p-4 rounded-lg border border-yellow-600/50">
                        <h4 className="font-semibold mb-2 text-yellow-300 flex items-center">
                          <span className="mr-2">💡</span>
                          Feedback
                        </h4>
                        <p className="text-gray-300">{item.feedback}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}

        {/* Improvement Points */}
        {report.points_for_improvement && (
          <div className={`mb-12 transition-all duration-1000 delay-700 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
            <Card>
              <h2 className="text-3xl font-bold mb-8 text-left flex items-center">
                <span className="mr-4">🚀</span>
                Areas for Improvement
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {report.points_for_improvement.map((point, index) => (
                  <div key={index} className="bg-indigo-800/20 p-6 rounded-xl border border-indigo-500/30 hover:border-indigo-400/50 transition-all">
                    <div className="flex items-start">
                      <div className="w-8 h-8 bg-indigo-500 rounded-full flex items-center justify-center mr-4 mt-1 flex-shrink-0">
                        <span className="text-white font-bold text-sm">{index + 1}</span>
                      </div>
                      <p className="text-gray-300 leading-relaxed">{point}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}

        {/* Body Language Analysis */}
        {report.body_language_analysis && (
          <div className={`mb-12 transition-all duration-1000 delay-900 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
            <Card>
              <h2 className="text-3xl font-bold mb-8 text-left flex items-center">
                <span className="mr-4">👤</span>
                Body Language Analysis
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="text-center p-6 bg-blue-800/20 rounded-xl border border-blue-500/30">
                  <div className="w-16 h-16 mx-auto mb-4 bg-blue-500 rounded-full flex items-center justify-center">
                    <span className="text-2xl">👁️</span>
                  </div>
                  <h3 className="text-lg font-semibold text-blue-300 mb-2">Eye Contact</h3>
                  <p className="text-3xl font-bold text-white">{report.body_language_analysis.eye_contact_avg}%</p>
                </div>

                <div className="text-center p-6 bg-green-800/20 rounded-xl border border-green-500/30">
                  <div className="w-16 h-16 mx-auto mb-4 bg-green-500 rounded-full flex items-center justify-center">
                    <span className="text-2xl">🏃</span>
                  </div>
                  <h3 className="text-lg font-semibold text-green-300 mb-2">Posture</h3>
                  <p className="text-3xl font-bold text-white">{report.body_language_analysis.posture_avg}%</p>
                </div>

                <div className="text-center p-6 bg-purple-800/20 rounded-xl border border-purple-500/30">
                  <div className="w-16 h-16 mx-auto mb-4 bg-purple-500 rounded-full flex items-center justify-center">
                    <span className="text-2xl">💪</span>
                  </div>
                  <h3 className="text-lg font-semibold text-purple-300 mb-2">Confidence</h3>
                  <p className="text-3xl font-bold text-white">{report.body_language_analysis.confidence_avg}%</p>
                </div>
              </div>
            </Card>
          </div>
        )}

        {/* Action Buttons */}
        <div className={`text-center transition-all duration-1000 delay-1000 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
          <Card className="bg-gradient-to-r from-gray-800/50 to-gray-900/50">
            <div className="flex flex-col sm:flex-row items-center justify-center space-y-4 sm:space-y-0 sm:space-x-6">
              <Button
                onClick={onRestart}
                className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 shadow-lg text-lg px-12 py-4"
              >
                🔄 Start New Interview
              </Button>

              <Button
                onClick={() => window.print()}
                className="bg-gradient-to-r from-gray-600 to-gray-700 hover:from-gray-500 hover:to-gray-600 shadow-lg text-lg px-12 py-4"
              >
                🖨️ Print Report
              </Button>
            </div>

            <div className="mt-6 text-center">
              <p className="text-gray-500">
                Thank you for using InterviewAI! Keep practicing to improve your interview skills.
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};