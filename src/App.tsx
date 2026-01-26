import './App.css'
import { EyesDebugPanel, EyesProvider } from './features/eyes'
import { Frame, Stage } from './features/frame'
import { PoseStage } from './features/pose'
import { PostureStage } from './features/posture'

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
  const app = params.get('app')
  if (app === 'pose' || params.has('pose')) return 'pose'
  if (app === 'posture' || params.has('posture')) return 'posture'
  return 'default'
}

function App() {
  const showControls = getControlsMode()
  const stageMode = getStageMode()

  return (
    <EyesProvider>
      <div className="app">
        <Frame>
          <Stage>
            {stageMode === 'pose' ? (
              <PoseStage />
            ) : stageMode === 'posture' ? (
              <PostureStage />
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
                    Call <code>eyesBus.emit()</code> when vision events happen.
                  </div>
                </div>
              </div>
            )}
          </Stage>
        </Frame>
        {showControls ? <EyesDebugPanel /> : null}
      </div>
    </EyesProvider>
  )
}

export default App
