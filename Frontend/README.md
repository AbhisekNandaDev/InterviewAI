# InterviewAI Frontend 🎨

A modern, React-based frontend for InterviewAI featuring real-time speech processing, interactive interviews, and advanced UI animations.

## 🌟 Core Features

### 1. User Interface
- **Animated Landing Page** with floating particles and gradient effects
- **Smooth Transitions** between pages with fade-in animations
- **Glass Morphism** design elements with backdrop blur effects
- **Responsive Design** that works on all screen sizes
- **Custom Animations** including pulse, float, and gradient shifts

### 2. Interview Interface
#### Technical Interview Mode
- Resume upload with drag & drop
- Company and job description input
- Real-time speech recognition display
- AI response visualization
- Body language feedback panel

#### DSA Interview Mode
- Interactive code editor with syntax highlighting
- Problem description display
- Test case execution
- Real-time performance feedback
- Multiple language support
   - Resume upload with drag & drop
   - Company and job description input
   - AI-powered personalized questions
   - Real-time speech recognition via AssemblyAI

2. **DSA Interview**
   - Company-specific coding challenges
   - LeetCode-style code editor with syntax highlighting
   - Multiple programming language support (Python, JavaScript)
   - Live coding environment with video feeds

### 🎤 Speech Recognition
- **AssemblyAI Integration** for high-accuracy speech-to-text
- **Real-time Transcription** with partial results
- **Voice Activity Detection** with visual feedback
- **Error Handling** with user-friendly messages

### 📹 Video Features
- **Dual Video Feeds** (AI interviewer + candidate)
- **Camera Permissions** handling with status indicators
- **Body Language Analysis** integration ready
- **Professional Interview Layout**

### 📊 Detailed Reports
- **Comprehensive Scoring** with visual progress indicators
- **Question-by-Question Breakdown** with feedback
- **Body Language Analysis** metrics
- **Improvement Suggestions** with actionable insights
- **Print-Friendly Reports**

## Technology Stack

- **React 19** - Latest React with modern hooks
- **Tailwind CSS** - Utility-first CSS framework
- **CodeMirror 5** - Code editor with syntax highlighting
- **AssemblyAI** - Real-time speech recognition
- **Vite** - Fast build tool and dev server

## Project Structure

```
Frontend/
├── src/
│   ├── App.jsx          # Main application with all components
│   ├── index.css        # Custom styles and animations
│   ├── main.jsx         # Application entry point
│   └── assets/          # Static assets
├── package.json         # Dependencies and scripts
└── README.md           # This file
```

## Key Components

### 1. LandingPage
- Animated hero section with floating particles
- Interactive interview type selection cards
- Feature highlights with icons and descriptions

### 2. TechUploadPage
- Drag & drop file upload with visual feedback
- Form validation and error handling
- Progress indicators during upload

### 3. DsaSetupPage
- Company selection with autocomplete
- Experience level selection with visual cards
- Question generation with loading states

### 4. DsaCodingPage
- Split-screen layout (problem + editor)
- Syntax highlighting for multiple languages
- Video feeds for interview simulation
- Code submission with confirmation

### 5. PermissionsPage
- Camera and microphone permission requests
- Real-time permission status indicators
- User-friendly error messages and instructions

### 6. InterviewPage
- Dual video layout with AI interviewer
- Real-time speech recognition controls
- Live transcript display with AssemblyAI
- Interview controls (record, stop, end)

### 7. ScorePage
- Animated score reveal with visual effects
- Detailed question breakdown with feedback
- Body language analysis metrics
- Improvement suggestions and next steps

## Animation Features

- **Staggered Animations** - Elements appear with delays for smooth flow
- **Hover Effects** - Interactive elements with scale and glow effects
- **Loading States** - Spinners and progress indicators
- **Particle Effects** - Floating background elements
- **Gradient Animations** - Dynamic color transitions
- **Breathing Effects** - Subtle pulsing for active elements

## AssemblyAI Integration

The frontend integrates directly with AssemblyAI's real-time streaming API:

- **WebSocket Connection** to AssemblyAI streaming endpoint
- **Audio Processing** using Web Audio API
- **Real-time Transcription** with partial and final results
- **Error Handling** with automatic reconnection
- **Configuration Management** via backend API

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```

2. Start development server:
   ```bash
   npm run dev
   ```

3. Build for production:
   ```bash
   npm run build
   ```

## Browser Compatibility

- Chrome 80+ (recommended)
- Firefox 75+
- Safari 13+
- Edge 80+

## Performance Optimizations

- **Lazy Loading** for heavy components
- **Memoized Components** to prevent unnecessary re-renders
- **Optimized Animations** using CSS transforms
- **Efficient State Management** with minimal re-renders
- **Code Splitting** for faster initial load

## Accessibility Features

- **Keyboard Navigation** support
- **Screen Reader** compatible
- **High Contrast** mode support
- **Focus Indicators** for all interactive elements
- **ARIA Labels** for complex components

## Future Enhancements

- [ ] Dark/Light theme toggle
- [ ] Multiple language support
- [ ] Advanced body language analysis visualization
- [ ] Interview recording and playback
- [ ] Social sharing of achievements
- [ ] Mobile app version