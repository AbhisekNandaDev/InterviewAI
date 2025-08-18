# InterviewAI 🤖

InterviewAI is a sophisticated interview practice platform that combines real-time speech recognition, AI-powered conversations, and body language analysis to provide a comprehensive interview preparation experience.

## 🌟 Features

### Speech Recognition & Communication
- Real-time speech-to-text using AssemblyAI integration
- High-accuracy transcription with partial results
- Voice activity detection with visual feedback
- Bi-directional communication through WebSocket

### Interview Types
1. **Technical Interview**
   - Resume upload with drag & drop
   - Company and job description customization
   - AI-powered personalized questions
   - Real-time code evaluation

2. **DSA Interview**
   - Company-specific coding challenges
   - LeetCode-style code editor
   - Multiple programming language support
   - Live coding environment with video feeds

### Body Language Analysis
- Real-time posture analysis using MediaPipe
- Eye contact monitoring
- Confidence level assessment
- Comprehensive feedback on non-verbal communication

### Modern UI/UX
- Animated landing page with particle effects
- Glass morphism design elements
- Responsive design for all screen sizes
- Smooth transitions and custom animations

## 🏗️ Project Structure

```
InterviewAI/
├── Frontend/             # React-based frontend application
│   ├── src/             # Source code
│   ├── components/      # React components
│   └── hooks/          # Custom React hooks
├── Backend/             # Python FastAPI backend
│   ├── core/           # Core functionality
│   ├── models/         # Data models
│   ├── routes/         # API endpoints
│   └── static/         # Static files
```

## 🚀 Getting Started

### Prerequisites
- Python 3.8+
- Node.js 16+
- AssemblyAI API key
- Docker (optional)

### Backend Setup

1. Create a Python virtual environment:
   ```bash
   python -m venv env
   source env/bin/activate  # Linux/Mac
   # or
   .\env\Scripts\activate   # Windows
   ```

2. Install dependencies:
   ```bash
   cd Backend
   pip install -r requirements.txt
   ```

3. Set up environment variables:
   ```bash
   # Create a .env file with:
   ASSEMBLYAI_API_KEY=your_api_key
   ```

4. Run the backend server:
   ```bash
   uvicorn main:app --reload
   ```

### Frontend Setup

1. Install dependencies:
   ```bash
   cd Frontend
   npm install
   ```

2. Start the development server:
   ```bash
   npm run dev
   ```

### Docker Setup (Optional)

Run the entire application using Docker Compose:
```bash
docker-compose up -d
```

## 🔧 Technologies Used

- **Frontend**:
  - React
  - Vite
  - TailwindCSS
  - MediaPipe
  - WebSocket API

- **Backend**:
  - FastAPI
  - SQLite
  - AssemblyAI SDK
  - WebSocket
  - Google Cloud Text-to-Speech

## 📝 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## ⚠️ Note

This project is for educational purposes and interview practice. Please ensure you have the necessary API keys and permissions before deploying in a production environment.
