import './App.css'
import { EyesDebugPanel, EyesProvider, useEyes } from './features/eyes'
import { Frame, Stage } from './features/frame'
import { CameraDetection } from './features/camera'
import { usePersonTracking } from './features/camera/usePersonTracking'
import { useEffect } from 'react'

const getControlsMode = () => {
  if (typeof window === 'undefined') {
    return true
  }
  return !new URLSearchParams(window.location.search).has('no-controls')
}

/**
 * Main application content component.
 * Integrates camera person detection with animated eyes tracking.
 *
 * Flow:
 * 1. CameraDetection captures video and detects people with COCO-SSD
 * 2. usePersonTracking calculates optimal tracking point from detections
 * 3. Eyes track the calculated point automatically
 * 4. Falls back to auto mode when no people detected
 */
function AppContent() {
  const showControls = getControlsMode()
  const { actions } = useEyes()
  const [trackingResult, handleDetection] = usePersonTracking()

  // Update eyes tracking when people are detected
  useEffect(() => {
    if (trackingResult.isTracking && trackingResult.trackingPoint) {
      actions.track(trackingResult.trackingPoint)
    }
  }, [trackingResult.isTracking, trackingResult.trackingPoint, actions])

  return (
    <div className="app">
      <Frame>
        <Stage>
          <CameraDetection onDetection={handleDetection} />
        </Stage>
      </Frame>
      {showControls ? <EyesDebugPanel /> : null}
    </div>
  )
}

function App() {
  return (
    <EyesProvider>
      <AppContent />
    </EyesProvider>
  )
}

export default App
