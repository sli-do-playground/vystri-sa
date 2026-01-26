import { useEyes } from './EyesProvider'
import type { EyesPoint } from './types'

const MOODS = ['calm', 'happy', 'alert', 'sleepy', 'angry'] as const

const targets: Array<{ label: string; point: EyesPoint }> = [
  { label: 'Center', point: { x: 0.5, y: 0.5 } },
  { label: 'Left', point: { x: 0.08, y: 0.5 } },
  { label: 'Right', point: { x: 0.92, y: 0.5 } },
  { label: 'Top', point: { x: 0.5, y: 0.08 } },
  { label: 'Bottom', point: { x: 0.5, y: 0.92 } },
  { label: 'Corner', point: { x: 0.9, y: 0.1 } },
]

const phrases = [
  'Clean up, you fools!',
  'Posture check. Sit tall.',
  'Hey! Dont leave a mess.',
]

export const EyesDebugPanel = () => {
  const { actions, state } = useEyes()

  return (
    <div className="debug-panel-drawer">
      <div className="debug-panel__handle">Controls</div>
      <div className="debug-panel">
        <div className="debug-panel__title">Sample controls</div>
        <div className="debug-panel__row">
          {MOODS.map((mood) => (
            <button
              key={mood}
              type="button"
              className={mood === state.mood ? 'is-active' : ''}
              onClick={() => actions.setMood(mood)}
            >
              {mood}
            </button>
          ))}
        </div>
        <div className="debug-panel__row">
          {targets.map((target) => (
            <button
              key={target.label}
              type="button"
              onClick={() => actions.focus(target.point)}
            >
              {target.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => actions.focus({ x: Math.random(), y: Math.random() })}
          >
            Random
          </button>
        </div>
        <div className="debug-panel__row">
          {phrases.map((text) => (
            <button key={text} type="button" onClick={() => actions.speak(text)}>
              "{text}"
            </button>
          ))}
        </div>
        <div className="debug-panel__row">
          <button type="button" onClick={() => actions.reset()}>
            Reset
          </button>
        </div>
      </div>
    </div>
  )
}
