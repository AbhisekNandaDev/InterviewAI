// file: InterviewAI/Frontend/vite.config.js

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // --- ADD THIS SERVER CONFIGURATION ---
  server: {
    proxy: {
      // Any request starting with /pdf, /dsa, /api, or /ws will be proxied
      '/pdf': 'http://localhost:8000',
      '/dsa': 'http://localhost:8000',
      '/api': 'http://localhost:8000',
      '/ws': {
        target: 'ws://localhost:8000',
        ws: true,
      },
    }
  }
})