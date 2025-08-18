# InterviewAI Backend 🖥️

## Overview
The backend of InterviewAI is built with FastAPI, providing a robust, high-performance server for handling real-time speech processing, AI-powered interviews, and body language analysis.

## 🌟 Key Features

### 1. Speech Processing
- **Real-time Speech-to-Text**
  - AssemblyAI WebSocket integration
  - Continuous audio streaming
  - High-accuracy transcription
  - Multi-user session management

### 2. AI Interview Engine
- **Technical Interview Module**
  - Dynamic question generation
  - Context-aware responses
  - Resume analysis
  - Experience level adaptation

- **DSA Interview Module**
  - Algorithm problem generation
  - Test case validation
  - Performance analysis
  - Multiple language support

### 3. Body Language Analysis
- Real-time posture analysis
- Eye contact monitoring
- Confidence scoring
- Session statistics generation

## 📁 Project Structure

```
Backend/
├── core/                   # Core functionality
│   ├── assemblyai_streaming.py    # Speech-to-text
│   ├── audio.py           # Audio processing
│   ├── database.py        # Database operations
│   ├── llm.py            # Language model integration
│   └── speech_to_text.py  # STT abstractions
├── models/                # Data models
│   └── models.py         # Database models
├── routes/               # API endpoints
│   ├── dsa_interview.py  # DSA interview routes
│   ├── interview_page.py # Main interview routes
│   ├── pdf.py           # PDF processing
│   └── tech_interview.py # Technical interview routes
├── schema/              # Data schemas
└── static/             # Static files
```

## 🔧 Technology Stack

- **Core Framework**:
  - FastAPI
  - Uvicorn
  - SQLite

- **AI Services**:
  - AssemblyAI API
  - Gemini API
  - Google Cloud TTS

- **Data Processing**:
  - Pydantic
  - SQLAlchemy
  - PyMuPDF

## 🚀 Getting Started

1. **Set Up Virtual Environment**:
   ```bash
   python -m venv env
   source env/bin/activate  # Linux/Mac
   # or
   .\env\Scripts\activate   # Windows
   ```

2. **Install Dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

3. **Configure Environment**:
   Create a `.env` file with:
   ```env
   ASSEMBLYAI_API_KEY=your_key_here
   GEMINI_API_KEY=your_key_here
   DATABASE_URL=sqlite:///interview_ai.db
   ```

4. **Start the Server**:
   ```bash
   uvicorn main:app --reload
   ```

## 📝 API Documentation

### WebSocket Endpoints

#### /ws/interview/{interview_id}
- Real-time interview communication
- Speech-to-text streaming
- AI response generation

#### /ws/dsa/{session_id}
- Code execution
- Test case validation
- Real-time feedback

### REST Endpoints

#### Interview Management
- `POST /interview/create`
- `GET /interview/{id}`
- `POST /interview/{id}/feedback`

#### DSA Problems
- `GET /dsa/problems`
- `POST /dsa/submit`
- `GET /dsa/testcases/{id}`

#### User Management
- `POST /users/create`
- `GET /users/{id}/history`

## ⚙️ Configuration

### Speech-to-Text Settings
```python
STT_CONFIG = {
    "sample_rate": 16000,
    "format_turns": True,
    "channels": 1
}
```

### Interview Settings
```python
INTERVIEW_CONFIG = {
    "duration_seconds": 600,
    "max_questions": 10,
    "feedback_interval": 60
}
```

## 🔒 Security

- API key validation
- Rate limiting
- CORS configuration
- Input validation
- Session management

## 📊 Database Schema

### Interview Sessions
```sql
CREATE TABLE interview_sessions (
    id INTEGER PRIMARY KEY,
    type TEXT,
    start_time TIMESTAMP,
    end_time TIMESTAMP,
    feedback JSON
);
```

### User Progress
```sql
CREATE TABLE user_progress (
    id INTEGER PRIMARY KEY,
    user_id INTEGER,
    session_id INTEGER,
    metrics JSON
);
```

## 🧪 Testing

```bash
# Run unit tests
pytest tests/unit

# Run integration tests
pytest tests/integration

# Generate coverage report
pytest --cov=app tests/
```

## 📚 Additional Resources

- [API Documentation](./docs/api.md)
- [Database Schema](./docs/schema.md)
- [WebSocket Protocol](./docs/websocket.md)
- [Testing Guide](./docs/testing.md)

## 🤝 Contributing

1. Follow PEP 8 style guide
2. Write docstrings for all functions
3. Include unit tests
4. Update API documentation
