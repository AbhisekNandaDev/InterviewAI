# Deployment and Operations Guide

This guide explains how to deploy and run the InterviewAI application using Docker and Docker Compose. This is the recommended way to run the application in a production-like environment.

## Overview

The application is containerized into two separate services:

- **`backend`**: A Docker container running the FastAPI backend.
- **`frontend`**: A Docker container running an Nginx server to serve the React frontend.

**Docker Compose** is used to orchestrate these services, making it easy to build, run, and manage the entire application with a single command.

## Prerequisites

Before you begin, ensure you have the following installed on your system:

- **Docker**: The containerization platform.
- **Docker Compose**: The tool for defining and running multi-container Docker applications.

## Docker Compose Configuration

The `docker-compose.yml` file in the root of the project defines the services:

```yaml
version: '3.8'

services:
  backend:
    build: ./Backend
    container_name: interviewai_backend
    env_file:
      - ./Backend/.env
    ports:
      - "8000:8000"
    volumes:
      - ./Backend/interview_ai.db:/app/interview_ai.db

  frontend:
    build: ./Frontend
    container_name: interviewai_frontend
    ports:
      - "5173:80"
    depends_on:
      - backend
```

### Service Details

- **`backend`**:
  - **`build: ./Backend`**: Builds the Docker image from the `Dockerfile` in the `Backend` directory.
  - **`env_file`**: Loads environment variables from a `.env` file located in the `Backend` directory.
  - **`ports: - "8000:8000"`**: Maps port 8000 of the container to port 8000 on the host machine.
  - **`volumes`**: Mounts the `interview_ai.db` file from the host into the container to persist database data.

- **`frontend`**:
  - **`build: ./Frontend`**: Builds the Docker image from the `Dockerfile` in the `Frontend` directory. This image contains the built React app served by Nginx.
  - **`ports: - "5173:80"`**: Maps port 80 of the container (Nginx's default port) to port 5173 on the host machine.
  - **`depends_on: - backend`**: Ensures that the `backend` service is started before the `frontend` service.

## Running the Application

1.  **Configure Environment Variables**:
    - Create a file named `.env` inside the `Backend` directory.
    - Add the following environment variables to the file, replacing the placeholder values with your actual keys:
      ```
      ASSEMBLYAI_API_KEY=your_assemblyai_api_key
      GEMINI_API_KEY=your_gemini_api_key
      ```

2.  **Start the Application**:
    - Open a terminal in the root directory of the project.
    - Run the following command to build and start the services in detached mode:
      ```bash
      docker-compose up --build -d
      ```

3.  **Access the Application**:
    - **Frontend**: Open your web browser and navigate to `http://localhost:5173`.
    - **Backend API**: The backend API will be available at `http://localhost:8000`.

4.  **Stopping the Application**:
    - To stop the running services, run the following command in the root directory:
      ```bash
      docker-compose down
      ```
