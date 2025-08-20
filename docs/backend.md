# Backend Documentation

The backend of InterviewAI is a powerful FastAPI application that serves as the core of the platform. It handles everything from real-time communication and AI integration to database management.

## Technology Stack

- **Framework**: FastAPI
- **Web Server**: Uvicorn
- **Database**: SQLite with SQLAlchemy
- **AI Services**:
  - AssemblyAI for Speech-to-Text
  - Google Gemini for Language Model interactions
  - Google Cloud TTS for Text-to-Speech
- **Data Validation**: Pydantic
- **PDF Processing**: PyMuPDF

## Project Structure

The backend code is organized into several directories, each with a specific responsibility:

```
Backend/
├── core/                   # Core functionality (STT, LLM, etc.)
├── models/                 # SQLAlchemy database models
├── routes/                 # API endpoint definitions (routers)
├── schema/                 # Pydantic data schemas for validation
├── static/                 # Static files served by the application
├── main.py                 # FastAPI application entry point
└── requirements.txt        # Python dependencies
```

## API Endpoints

The backend exposes both RESTful and WebSocket endpoints.

### REST Endpoints

- `POST /pdf/upload`: Uploads a resume in PDF format.
- `GET /dsa/problems`: Fetches a list of Data Structures and Algorithms problems.
- `POST /dsa/submit`: Submits a solution for a DSA problem.
- `GET /api/stt/token`: Generates a temporary token for AssemblyAI.

### WebSocket Endpoints

- `/ws/interview/{interview_id}`: Handles real-time, bi-directional communication for technical interviews. This includes streaming audio for transcription and receiving AI-generated responses.
- `/ws/dsa/{session_id}`: Manages the interactive session for DSA interviews, including code execution and real-time feedback.

## Core Components

The `core/` directory contains the main business logic of the application.

- `llm.py`: Integrates with the Google Gemini API to generate interview questions and provide feedback.
- `speech_to_text.py`: Manages the real-time speech-to-text functionality using AssemblyAI. It includes different streaming implementations.
- `database.py`: Sets up the database connection and session management using SQLAlchemy.
- `audio.py`: Contains utility functions for audio processing.

## Database Schema

The application uses a SQLite database to store information about interview sessions and user progress. The primary tables are:

- **interview_sessions**: Stores details about each interview, including its type, start/end times, and the feedback provided.
- **user_progress**: Tracks user performance across different interview sessions.

The database models are defined in `models/models.py` using SQLAlchemy's declarative base.

## Configuration

The backend is configured using environment variables. A `.env` file should be created in the `Backend` directory with the following keys:

- `ASSEMBLYAI_API_KEY`: Your API key for AssemblyAI.
- `GEMINI_API_KEY`: Your API key for Google Gemini.
- `DATABASE_URL`: The connection string for the database (e.g., `sqlite:///./interview_ai.db`).

## Testing

The backend includes a suite of tests to ensure its functionality. To run the tests, use the `pytest` command:

```bash
# Navigate to the Backend directory
cd Backend

# Run unit and integration tests
pytest
```
