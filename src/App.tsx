import './App.css'
import eyesReferenceUrl from '../docs/assets/eyes.png?url'
import { EyesDebugPanel, EyesProvider, EyesReactor } from './features/eyes'
import { Frame, Stage } from './features/frame'
import { PoseStage } from './features/pose'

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
    return 'default'
  }
  const params = new URLSearchParams(window.location.search)
  return params.get('app') === 'pose' || params.has('pose') ? 'pose' : 'default'
}

function App() {
  const showControls = getControlsMode()
  const showReference = getReferenceMode()
  const stageMode = getStageMode()
  const showReference = getReferenceMode()

  return (
    <EyesProvider>
      <div className="app">
        <EyesReactor />
        <Frame>
          <Stage>
            {stageMode === 'pose' ? (
              <PoseStage />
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
        {showReference ? (
          <div className="reference-overlay" aria-hidden="true">
            <img src={eyesReferenceUrl} alt="" />
          </div>
        ) : null}
        {showControls ? <EyesDebugPanel /> : null}
      </div>
    </EyesProvider>
  )
}

export default App
