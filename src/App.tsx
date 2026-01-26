import { Suspense, lazy, useEffect, useState } from 'react'
import './App.css'
import eyesReferenceUrl from '../docs/assets/eyes.png?url'
import { EyesDebugPanel, EyesProvider, EyesReactor } from './features/eyes'
import { Frame, Stage } from './features/frame'
import { CameraDetection } from './features/camera'
import { usePersonTracking } from './features/camera/usePersonTracking'

const PoseStage = lazy(() =>
  import('./features/pose').then((mod) => ({ default: mod.PoseStage }))
)
const MirrorMatchStage = lazy(() =>
  import('./features/mirror-match').then((mod) => ({
    default: mod.MirrorMatchStage,
  }))
)
const PostureStage = lazy(() =>
  import('./features/posture').then((mod) => ({ default: mod.PostureStage }))
)
const PostureSideStage = lazy(() =>
  import('./features/posture').then((mod) => ({ default: mod.PostureSideStage }))
)

const APP_OPTIONS = [
  { id: 'camera', label: 'Camera' },
  { id: 'default', label: 'Stage' },
  { id: 'air-hockey', label: 'Air Hockey' },
  { id: 'mirror-match', label: 'Mirror Match' },
  { id: 'posture', label: 'Posture' },
  { id: 'posture-side', label: 'Posture Side' },
] as const

type StageMode = (typeof APP_OPTIONS)[number]['id']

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

const resolveStageParam = (param: string | null): StageMode | null => {
  if (!param) {
    return null
  }
  if (APP_OPTIONS.some((app) => app.id === param)) {
    return param as StageMode
  }
  if (param === 'pose') {
    return 'air-hockey'
  }
  return null
}

const getStageMode = (): StageMode => {
  if (typeof window === 'undefined') {
    return 'camera'
  }
  const params = new URLSearchParams(window.location.search)
  const param = resolveStageParam(params.get('app'))
  if (param) {
    return param
  }
  if (params.has('air-hockey') || params.has('pose')) {
    return 'air-hockey'
  }
  if (params.has('mirror-match')) {
    return 'mirror-match'
  }
  if (params.has('posture-side')) {
    return 'posture-side'
  }
  if (params.has('posture')) {
    return 'posture'
  }
  if (params.has('default')) {
    return 'default'
  }
  if (params.has('camera')) {
    return 'camera'
  }
  return 'camera'
}

/**
 * Main application content component.
 * Integrates camera person detection with animated multi-person eyes tracking.
 */
function AppContent() {
  const showControls = getControlsMode()
  const [stageMode, setStageMode] = useState<StageMode>(() => getStageMode())
  const [trackedPeople, handleDetection] = usePersonTracking()

  useEffect(() => {
    const handlePopState = () => setStageMode(getStageMode())
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  const handleStageSelect = (mode: StageMode) => {
    setStageMode(mode)
    if (typeof window === 'undefined') {
      return
    }
    const url = new URL(window.location.href)
    if (mode === 'camera') {
      url.searchParams.delete('app')
    } else {
      url.searchParams.set('app', mode)
    }
    url.searchParams.delete('air-hockey')
    url.searchParams.delete('mirror-match')
    url.searchParams.delete('posture')
    url.searchParams.delete('posture-side')
    url.searchParams.delete('pose')
    url.searchParams.delete('default')
    url.searchParams.delete('camera')
    window.history.replaceState({}, '', url)
  }

  return (
    <div className="app">
      <EyesReactor />
      <Frame
        trackedPeople={trackedPeople}
        useTrackedEyes={stageMode !== 'camera'}
        menu={
          <div className="frame__menu-inner" role="navigation" aria-label="Apps">
            <span className="frame__menu-label">Apps</span>
            <div className="frame__menu-options">
              {APP_OPTIONS.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  className={stageMode === app.id ? 'is-active' : ''}
                  aria-pressed={stageMode === app.id}
                  onClick={() => handleStageSelect(app.id)}
                >
                  {app.label}
                </button>
              ))}
            </div>
          </div>
        }
      >
        <Stage>
          {stageMode === 'camera' ? (
            <CameraDetection
              onDetection={handleDetection}
              trackedPeople={trackedPeople}
            />
          ) : stageMode === 'air-hockey' ? (
            <Suspense
              fallback={
                <div className="stage__placeholder">
                  <span className="stage__eyebrow">Loading</span>
                  <h1 className="stage__title">Spooling up Air Hockey…</h1>
                </div>
              }
            >
              <PoseStage />
            </Suspense>
          ) : stageMode === 'mirror-match' ? (
            <Suspense
              fallback={
                <div className="stage__placeholder">
                  <span className="stage__eyebrow">Loading</span>
                  <h1 className="stage__title">Spooling up Mirror Match…</h1>
                </div>
              }
            >
              <MirrorMatchStage />
            </Suspense>
          ) : stageMode === 'posture' ? (
            <Suspense
              fallback={
                <div className="stage__placeholder">
                  <span className="stage__eyebrow">Loading</span>
                  <h1 className="stage__title">Spooling up Posture Coach…</h1>
                </div>
              }
            >
              <PostureStage />
            </Suspense>
          ) : stageMode === 'posture-side' ? (
            <Suspense
              fallback={
                <div className="stage__placeholder">
                  <span className="stage__eyebrow">Loading</span>
                  <h1 className="stage__title">Spooling up Posture Coach (Side View)…</h1>
                </div>
              }
            >
              <PostureSideStage />
            </Suspense>
          ) : (
            <div className="stage__placeholder">
              <span className="stage__eyebrow">meeting room stage</span>
              <h1 className="stage__title">Drop the main content here</h1>
              <p className="stage__subtitle">
                Slides, video, or live meeting visuals should render inside this
                area. The frame and eyes stay around it.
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
      {showControls ? <EyesDebugPanel trackedPeople={trackedPeople} /> : null}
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
