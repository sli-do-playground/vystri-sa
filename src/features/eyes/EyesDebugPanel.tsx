import { useEffect, useState } from 'react'
import { useEyes } from './EyesProvider'
import type { EyesPoint } from './types'
import type { TrackedPerson } from '../camera/types'
import { appEvents } from '../../services/events'
import { logStore } from '../../services/logStore'
import { useLogStore } from '../../services/useLogStore'
import { useLastEvent } from '../../services/useLastEvent'
import { useSceneStore } from './useSceneStore'

const MOODS = ['calm', 'happy', 'alert', 'sleepy', 'angry'] as const

const EXPRESSIONS = [
  { key: 'neutral', label: ':|' },
  { key: 'happy', label: ':)' },
  { key: 'sad', label: ':(' },
  { key: 'excited', label: ':D' },
  { key: 'angry', label: '>:(' },
  { key: 'surprised', label: ':O' },
  { key: 'wide', label: 'O_O' },
  { key: 'squint', label: '^^' },
  { key: 'sleepy', label: '-_-' },
  { key: 'curious', label: 'o_O' },
  { key: 'confused', label: '?_?' },
  { key: 'focus', label: '•_•' },
] as const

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

const formatPoint = (point: EyesPoint | null) => {
  if (!point) {
    return 'auto'
  }
  return `${point.x.toFixed(2)}, ${point.y.toFixed(2)}`
}

const formatTime = (value: number) =>
  new Date(value).toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })

const formatDuration = (value: number) => `${(value / 1000).toFixed(1)}s`

const formatJson = (value: unknown) => {
  if (!value) {
    return 'none'
  }

  try {
    return JSON.stringify(value, null, 2)
  } catch (error) {
    return `unserializable (${String(error)})`
  }
}

const useNow = (intervalMs = 1000) => {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])

  return now
}

interface EyesDebugPanelProps {
  trackedPeople?: TrackedPerson[]
}

export const EyesDebugPanel = ({ trackedPeople = [] }: EyesDebugPanelProps) => {
  const { actions, state } = useEyes()
  const logs = useLogStore(40)
  const lastEvent = useLastEvent()
  const sceneSnapshot = useSceneStore()
  const now = useNow(1000)

  const emitEvent = (event: Parameters<typeof appEvents.emit>[0]) => {
    appEvents.emit({ ...event, source: 'debug-panel' })
  }

  const activeScene = sceneSnapshot.current
  const timeRemaining = activeScene ? Math.max(0, activeScene.endAt - now) : 0
  const timeline = sceneSnapshot.history.slice(-8).reverse()

  return (
    <div className="debug-panel-drawer">
      <div className="debug-panel__handle">Controls</div>
      <div className="debug-panel">
        <div className="debug-panel__title">Sample controls</div>
        <div className="debug-panel__section">
          <div className="debug-panel__label">Eyes state</div>
          <div className="debug-panel__state">
            <div>
              <span>Mood:</span>
              <strong>{state.mood}</strong>
            </div>
            <div>
              <span>Expression:</span>
              <strong>{state.expression}</strong>
            </div>
            <div>
              <span>Auto:</span>
              <strong>{state.auto ? 'on' : 'off'}</strong>
            </div>
            <div>
              <span>Track:</span>
              <strong>{formatPoint(state.track)}</strong>
            </div>
            <div>
              <span>Look:</span>
              <strong>{formatPoint(state.lookAt)}</strong>
            </div>
            <div>
              <span>Speech:</span>
              <strong>{state.speech?.text ?? 'none'}</strong>
            </div>
          </div>
        </div>
        {trackedPeople.length > 0 && (
          <div className="debug-panel__section">
            <div className="debug-panel__label">Tracked People ({trackedPeople.length})</div>
            {trackedPeople.map((person) => (
              <div key={person.id} className="debug-panel__person">
                <span
                  style={{
                    display: 'inline-block',
                    width: '12px',
                    height: '12px',
                    borderRadius: '50%',
                    backgroundColor: person.color,
                    marginRight: '8px',
                  }}
                />
                Person {person.id} - ({Math.round(person.detection.center.x * 100)}%, {Math.round(person.detection.center.y * 100)}%)
              </div>
            ))}
          </div>
        )}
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
          {EXPRESSIONS.map((expression) => (
            <button
              key={expression.key}
              type="button"
              className={expression.key === state.expression ? 'is-active' : ''}
              onClick={() => actions.setExpression(expression.key)}
            >
              {expression.label}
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
        <div className="debug-panel__section">
          <div className="debug-panel__label">Inspect</div>
          <div className="debug-panel__inspect">
            <div className="debug-panel__inspect-item">
              <div className="debug-panel__inspect-line">
                <span>Active scene</span>
                <strong>{activeScene?.scene ?? 'none'}</strong>
                {activeScene ? (
                  <span>{formatDuration(timeRemaining)} left</span>
                ) : null}
              </div>
              <pre className="debug-panel__code">
                {formatJson(activeScene?.payload)}
              </pre>
            </div>
            <div className="debug-panel__inspect-item">
              <div className="debug-panel__inspect-line">
                <span>Last event</span>
                <strong>{lastEvent?.type ?? 'none'}</strong>
              </div>
              <pre className="debug-panel__code">{formatJson(lastEvent)}</pre>
            </div>
          </div>
        </div>
        <div className="debug-panel__section">
          <div className="debug-panel__label">Scene timeline</div>
          <div className="debug-panel__timeline">
            {timeline.length === 0 ? (
              <div className="debug-panel__empty">No scene activity yet.</div>
            ) : (
              timeline.map((record) => {
                const durationMs = (record.endAt ?? now) - record.startAt
                const statusLabel = record.reason
                  ? `${record.status}:${record.reason}`
                  : record.status

                return (
                  <div
                    key={record.id}
                    className={`debug-panel__timeline-item is-${record.status}`}
                  >
                    <span>{formatTime(record.startAt)}</span>
                    <span>{record.scene}</span>
                    <span>{statusLabel}</span>
                    <span>{formatDuration(durationMs)}</span>
                  </div>
                )
              })
            )}
          </div>
        </div>
        <div className="debug-panel__section">
          <div className="debug-panel__label">Simulate vision</div>
          <div className="debug-panel__row">
            <button
              type="button"
              onClick={() =>
                emitEvent({
                  type: 'posture.bad',
                  point: { x: 0.25, y: 0.6 },
                  severity: 0.8,
                })
              }
            >
              Posture bad
            </button>
            <button
              type="button"
              onClick={() =>
                emitEvent({ type: 'posture.good', point: { x: 0.5, y: 0.4 } })
              }
            >
              Posture good
            </button>
            <button
              type="button"
              onClick={() =>
                emitEvent({
                  type: 'movement.activity',
                  point: { x: 0.8, y: 0.25 },
                  intensity: 0.6,
                })
              }
            >
              Movement activity
            </button>
          </div>
          <div className="debug-panel__row">
            <button
              type="button"
              onClick={() =>
                emitEvent({ type: 'movement.exit', point: { x: 0.9, y: 0.8 } })
              }
            >
              Movement exit
            </button>
            <button
              type="button"
              onClick={() => emitEvent({ type: 'cleanup.needed' })}
            >
              Cleanup needed
            </button>
            <button
              type="button"
              onClick={() => emitEvent({ type: 'cleanup.ok' })}
            >
              Cleanup ok
            </button>
          </div>
        </div>
        <div className="debug-panel__section">
          <div className="debug-panel__label">Debug log</div>
          <div className="debug-panel__log">
            {logs.length === 0 ? (
              <div className="debug-panel__empty">No logs yet.</div>
            ) : (
              logs
                .slice()
                .reverse()
                .map((entry) => (
                  <div
                    key={entry.id}
                    className={`debug-panel__log-item is-${entry.level}`}
                  >
                    <span>{formatTime(entry.at)}</span>
                    <span>{entry.source}</span>
                    <span>{entry.message}</span>
                  </div>
                ))
            )}
          </div>
          <div className="debug-panel__row">
            <button type="button" onClick={() => logStore.clear()}>
              Clear logs
            </button>
            <button
              type="button"
              onClick={() =>
                emitEvent({
                  type: 'debug.note',
                  message: 'Manual note from debug panel',
                })
              }
            >
              Add note
            </button>
          </div>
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
