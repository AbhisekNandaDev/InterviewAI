import React from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';

// By removing the <StrictMode> wrapper, we ensure that components
// only mount once during development, preventing multiple WebSocket
// connections and stabilizing the camera feed.
createRoot(document.getElementById('root')).render(
    <App />
);