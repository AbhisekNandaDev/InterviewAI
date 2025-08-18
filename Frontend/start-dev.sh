#!/bin/bash

# InterviewAI Frontend Development Startup Script

echo "🚀 Starting InterviewAI Frontend Development Server..."
echo "=================================================="

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
fi

# Check if backend is running
echo "🔍 Checking if backend is running on port 8000..."
if ! curl -s http://localhost:8000 > /dev/null; then
    echo "⚠️  Backend not detected on port 8000"
    echo "   Please start the backend server first:"
    echo "   cd ../Backend && python main.py"
    echo ""
fi

# Start the development server
echo "🎨 Starting Vite development server..."
echo "   Frontend will be available at: http://localhost:5173"
echo "   Backend should be running at: http://localhost:8000"
echo ""
echo "✨ Features enabled:"
echo "   - Hot Module Replacement (HMR)"
echo "   - Real-time speech recognition via AssemblyAI"
echo "   - Interactive code editor with syntax highlighting"
echo "   - Animated UI components"
echo ""

npm run dev