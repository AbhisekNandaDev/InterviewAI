# Frontend Documentation

The frontend of InterviewAI is a modern React application built with Vite. It provides a rich, interactive user experience for the interview practice sessions, complete with real-time feedback and animations.

## Technology Stack

- **Framework**: React 19
- **Build Tool**: Vite
- **Styling**: Tailwind CSS, with custom CSS for animations
- **Real-time Communication**: WebSocket API
- **Speech Recognition**: Integration with AssemblyAI's real-time streaming API
- **Code Editor**: CodeMirror 5

## Project Structure

The frontend source code is located in the `Frontend/src` directory:

```
src/
├── App.jsx             # Main application component with routing
├── main.jsx            # Entry point of the React application
├── index.css           # Global styles and TailwindCSS imports
├── components/         # Reusable React components
├── hooks/              # Custom React hooks for state and logic
└── assets/             # Static assets like images and SVGs
```

## Key Components

The application is built from a set of reusable React components.

- **`App.jsx`**: The root component that sets up the application's routing and renders the different pages.
- **`AssemblyAITranscription.jsx`**: A key component that handles the real-time transcription functionality. It connects to the AssemblyAI service via a WebSocket and displays the transcribed text.
- **Interview Pages**: A set of components that create the user interface for the different interview modes (e.g., `TechUploadPage`, `DsaCodingPage`, `InterviewPage`).
- **UI Components**: Various smaller components for UI elements like buttons, cards, and modals.

## State Management

The frontend uses a combination of React's built-in state management (`useState`, `useContext`) and custom hooks to manage application state.

- **`useAssemblyAI.js`**: A custom hook that encapsulates the logic for interacting with the AssemblyAI WebSocket API. This hook manages the WebSocket connection, handles incoming messages, and provides the transcribed text to the components.

## External Service Integration

The frontend communicates directly with the AssemblyAI service for real-time speech-to-text. It uses a temporary token fetched from the backend to authenticate with the service.

## Styling

The application is styled using **Tailwind CSS**, a utility-first CSS framework. This allows for rapid UI development and a consistent design language. Custom animations and some global styles are defined in `src/index.css`.

## Build Process

The application is built using Vite.

- **Development**: Run `npm run dev` in the `Frontend` directory to start the Vite development server.
- **Production**: Run `npm run build` to create an optimized production build in the `Frontend/dist` directory.
