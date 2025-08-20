# Getting Started Guide

This guide provides step-by-step instructions for setting up the InterviewAI project for local development. By following these steps, you will have both the backend and frontend services running on your machine.

## Prerequisites

Before you begin, make sure you have the following installed:

- **Git**: For cloning the repository.
- **Python 3.8+**: For running the backend server.
- **Node.js 16+**: For running the frontend development server.
- **npm**: Node Package Manager, which comes with Node.js.

You will also need API keys for **AssemblyAI** and **Google Gemini**.

## 1. Clone the Repository

First, clone the project repository to your local machine:

```bash
git clone <repository-url>
cd InterviewAI
```

## 2. Backend Setup

Follow these steps to get the FastAPI backend running.

### a. Create a Virtual Environment

From the `Backend` directory, create and activate a Python virtual environment.

**On macOS/Linux:**
```bash
cd Backend
python3 -m venv env
source env/bin/activate
```

**On Windows:**
```bash
cd Backend
python -m venv env
.\env\Scripts\activate
```

### b. Install Dependencies

Install the required Python packages using `pip`:

```bash
pip install -r requirements.txt
```

### c. Configure Environment Variables

Create a file named `.env` in the `Backend` directory. Add your API keys to this file:

```
ASSEMBLYAI_API_KEY=your_assemblyai_api_key
GEMINI_API_KEY=your_gemini_api_key
```

### d. Run the Backend Server

Start the FastAPI development server using `uvicorn`:

```bash
uvicorn main:app --reload
```

The backend API should now be running at `http://localhost:8000`.

## 3. Frontend Setup

Now, set up and run the React frontend. Open a **new terminal window** for this process.

### a. Navigate to the Frontend Directory

```bash
cd Frontend
```

### b. Install Dependencies

Install the required Node.js packages using `npm`:

```bash
npm install
```

### c. Run the Frontend Development Server

Start the Vite development server:

```bash
npm run dev
```

The frontend application should now be accessible at `http://localhost:5173` (or another port if 5173 is in use).

## Conclusion

You should now have both the backend and frontend services running locally. You can access the application in your browser and start practicing for your interviews!
