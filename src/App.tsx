import './App.css'
import { EyesDebugPanel, EyesProvider, EyesReactor } from './features/eyes'
import { Frame, Stage } from './features/frame'
import { CameraDetection } from './features/camera'
import { usePersonTracking } from './features/camera/usePersonTracking'
import { PoseStage } from './features/pose'

const getControlsMode = () => {
  if (typeof window === 'undefined') {
    return true
  }
  return !new URLSearchParams(window.location.search).has('no-controls')
}

const getStageMode = () => {
  if (typeof window === 'undefined') {
    return 'default'
  }
  const params = new URLSearchParams(window.location.search)
  if (params.get('app') === 'pose' || params.has('pose')) {
    return 'pose'
  }
  if (params.get('app') === 'camera' || params.has('camera')) {
    return 'camera'
  }
  return 'default'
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
      <Frame trackedPeople={stageMode === 'camera' ? trackedPeople : []}>
        <Stage>
          {stageMode === 'pose' ? (
            <PoseStage />
          ) : stageMode === 'camera' ? (
            <CameraDetection onDetection={handleDetection} trackedPeople={trackedPeople} />
          ) : (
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
          )}
        </Stage>
      </Frame>
      {showControls ? (
        <EyesDebugPanel trackedPeople={stageMode === 'camera' ? trackedPeople : []} />
      ) : null}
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
