import './App.css'
import eyesReferenceUrl from '../docs/assets/eyes.png?url'
import { EyesDebugPanel, EyesProvider, EyesReactor } from './features/eyes'
import { Frame, Stage } from './features/frame'
import { CameraDetection } from './features/camera'
import { usePersonTracking } from './features/camera/usePersonTracking'
import { PoseStage } from './features/pose'
import { PostureStage, PostureSideStage } from './features/posture'

const getControlsMode = () => {
  if (typeof window === 'undefined') {
    return true
  }
  return !new URLSearchParams(window.location.search).has('no-controls')
}

const getReferenceMode = () => {
  if (typeof window === 'undefined') {
    return false
  }
  return new URLSearchParams(window.location.search).has('eyes-ref')
}

const getStageMode = () => {
  if (typeof window === 'undefined') {
    return 'camera'
  }
  const params = new URLSearchParams(window.location.search)
  if (params.get('app') === 'pose' || params.has('pose')) {
    return 'pose'
  }
  if (params.get('app') === 'posture-side' || params.has('posture-side')) {
    return 'posture-side'
  }
  if (params.get('app') === 'posture' || params.has('posture')) {
    return 'posture'
  }
  if (params.get('app') === 'default' || params.has('default')) {
    return 'default'
  }
  // Camera is the default mode
  return 'camera'
}

/**
 * Main application content component.
 * Integrates camera person detection with animated multi-person eyes tracking.
 */
function AppContent() {
  const showControls = getControlsMode()
  const stageMode = getStageMode()
  const [trackedPeople, handleDetection] = usePersonTracking()

  return (
    <div className="app">
      <EyesReactor />
      <Frame trackedPeople={trackedPeople}>
        <Stage>
          {stageMode === 'pose' ? (
            <PoseStage />
          ) : stageMode === 'posture-side' ? (
            <PostureSideStage />
          ) : stageMode === 'posture' ? (
            <PostureStage />
          ) : stageMode === 'default' ? (
            <div className="stage__placeholder">
              <span className="stage__eyebrow">meeting room stage</span>
              <h1 className="stage__title">Drop the main content here</h1>
              <p className="stage__subtitle">
                Slides, video, or live meeting visuals should render inside
                this area. The frame and eyes stay around it.
              </p>
              <div className="stage__callout">
                <div>Replace this block with your real content.</div>
                <div>
                  Call <code>appEvents.emit()</code> or{' '}
                  <code>eyesScenes.*</code> when vision events happen.
                </div>
              </div>
            </div>
          ) : (
            <CameraDetection onDetection={handleDetection} trackedPeople={trackedPeople} />
          )}
        </Stage>
      </Frame>
      {showControls ? (
        <EyesDebugPanel trackedPeople={trackedPeople} />
      ) : null}
    </div>
  )
}

function App() {
  const showReference = getReferenceMode()

  return (
    <EyesProvider>
      <AppContent />
      {showReference ? (
        <div className="reference-overlay" aria-hidden="true">
          <img src={eyesReferenceUrl} alt="" />
        </div>
      ) : null}
    </EyesProvider>
  )
}

export default App
