# Camera Person Detection & Eye Tracking Implementation

## Overview
This implementation adds camera-based person detection with animated eye tracking to the meeting room persona app.

## Features Implemented

### 1. Camera Capture ✅
- Captures device camera using `getUserMedia` API
- Displays live video feed at 1280x720 resolution
- Handles camera access errors gracefully

### 2. Person Detection ✅
- Uses **COCO-SSD** TensorFlow.js model for lightweight, local person detection
- Detects multiple people in real-time
- No external API calls - runs entirely in the browser

### 3. Bounding Boxes ✅
- Green bounding boxes drawn around detected people
- Shows confidence score percentage
- Displays X, Y coordinates for each detection

### 4. Eye Tracking ✅
- Eyes automatically track detected people
- Calculates center of mass when multiple people present
- Smooth motion with interpolation (30% smoothing factor)
- Falls back to auto-roaming mode when no people detected
- Status indicator shows "🤖 Auto" or "🎯 Tracking" mode

## Architecture

### Data Flow
```
CameraDetection
  ├─> Captures video
  ├─> Runs COCO-SSD model
  ├─> Calculates normalized person positions (0-1 coordinates)
  └─> Calls onDetection callback
       ↓
usePersonTracking hook
  ├─> Receives detection data
  ├─> Calculates center of mass
  ├─> Applies smoothing
  └─> Returns tracking point
       ↓
EyesProvider
  ├─> Receives tracking point
  ├─> Updates eyes state
  └─> Disables auto mode during tracking
       ↓
Eyes component
  └─> Renders eyes at tracked position
```

### Key Components

**CameraDetection.tsx**
- Manages camera stream and video element
- Loads and runs COCO-SSD model
- Renders bounding boxes on canvas overlay
- Emits detection events with normalized coordinates

**usePersonTracking.ts**
- Custom hook for processing detection data
- Calculates optimal tracking point from multiple people
- Implements smooth motion via interpolation
- Handles timeout/reset when people leave frame

**EyesProvider.tsx**
- Global state management for eyes
- Handles track/look/focus commands
- Auto mode toggle
- Timing for auto-resume after manual control

**Eyes.tsx**
- Renders animated eyes at frame borders
- Projects tracking point to nearest edge
- Calculates pupil offset for gaze direction

## Model Details

**COCO-SSD (Common Objects in Context - Single Shot Detector)**
- Pre-trained on COCO dataset
- Can detect 90 object classes including "person"
- Lightweight model (~5MB)
- Runs at ~30 FPS on modern hardware
- Works entirely offline after initial download

## Testing

### Headless Browser Testing
```bash
npm run dev
agent-browser open http://localhost:5173/
agent-browser snapshot
agent-browser screenshot test.png
```

### Real Device Testing
1. Start dev server: `npm run dev`
2. Open http://localhost:5173/ in browser
3. Grant camera permission when prompted
4. Position yourself in front of camera
5. Eyes should track your movement
6. Debug panel shows tracking status

## Configuration

### Tracking Parameters
- **Smoothing Factor**: 0.3 (in usePersonTracking.ts)
  - Lower = smoother but more lag
  - Higher = more responsive but jittery
- **Timeout**: 2000ms without detection resets tracking
- **Auto Resume**: 9000ms after manual control

### Camera Settings
- Resolution: 1280x720
- Frame rate: Browser default (usually 30fps)
- Audio: Disabled

## Browser Compatibility
- ✅ Chrome/Edge (best performance)
- ✅ Firefox
- ✅ Safari (requires camera permissions)
- ❌ Headless browsers (no camera access)

## Performance Optimization
- Detection runs on requestAnimationFrame for smooth 60fps UI
- Canvas overlay for bounding boxes (no DOM manipulation)
- Normalized coordinates reduce calculation overhead
- Smoothing reduces unnecessary eye movements

## Future Enhancements
- [ ] Add face detection for more precise tracking
- [ ] Multiple tracking modes (closest person, all people, etc.)
- [ ] Mood changes based on number of people
- [ ] Speech triggers when new people enter
- [ ] Configurable sensitivity settings
