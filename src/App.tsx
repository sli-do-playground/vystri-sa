import './App.css'
import { EyesDebugPanel, EyesProvider } from './features/eyes'
import { Frame, Stage } from './features/frame'
import { CameraDetection } from './features/camera'
import { usePersonTracking } from './features/camera/usePersonTracking'

const getControlsMode = () => {
  if (typeof window === 'undefined') {
    return true
  }
  return !new URLSearchParams(window.location.search).has('no-controls')
}

/**
 * Main application content component.
 * Integrates camera person detection with animated multi-person eyes tracking.
 *
 * Flow:
 * 1. CameraDetection captures video and detects people with COCO-SSD
 * 2. usePersonTracking maintains stable IDs and colors for each detected person
 * 3. PersonEyesContainer renders colored eyes for each tracked person at top of frame
 * 4. Original Eyes component remains for global behaviors
 */
function AppContent() {
  const showControls = getControlsMode()
  const [trackedPeople, handleDetection] = usePersonTracking()

  return (
    <div className="app">
      <Frame trackedPeople={trackedPeople}>
        <Stage>
          <CameraDetection onDetection={handleDetection} trackedPeople={trackedPeople} />
        </Stage>
      </Frame>
      {showControls ? <EyesDebugPanel trackedPeople={trackedPeople} /> : null}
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
