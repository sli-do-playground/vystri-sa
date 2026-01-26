import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { eyesBus } from './eyesBus'
import type {
  EyesCommand,
  EyesExpression,
  EyesMood,
  EyesPoint,
  EyesState,
} from './types'
import { preloadVoices, speak } from '../../services/voice'

type EyesActions = {
  setMood: (mood: EyesMood) => void
  setExpression: (expression: EyesExpression) => void
  lookAt: (point: EyesPoint) => void
  track: (point: EyesPoint) => void
  focus: (point: EyesPoint) => void
  speak: (text: string) => void
  reset: () => void
}

type EyesContextValue = {
  state: EyesState
  actions: EyesActions
  dispatch: (command: EyesCommand) => void
}

const EyesContext = createContext<EyesContextValue | null>(null)

const AUTO_MOVE_MS = 4200
const AUTO_RESUME_MS = 9000
const SPEECH_TTL_MS = 5200

const clamp = (value: number) => Math.min(1, Math.max(0, value))
const clampPoint = (point: EyesPoint): EyesPoint => ({
  x: clamp(point.x),
  y: clamp(point.y),
})

const randomPoint = (): EyesPoint => ({
  x: 0.2 + Math.random() * 0.6,
  y: 0.25 + Math.random() * 0.6,
})

const createDefaultState = (): EyesState => ({
  mood: 'calm',
  expression: 'neutral',
  track: { x: 0.5, y: 0.7 },
  lookAt: null,
  speech: null,
  auto: true,
})

export const EyesProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState<EyesState>(() => createDefaultState())
  const autoTimerRef = useRef<number | null>(null)
  const speechTimerRef = useRef<number | null>(null)

  const scheduleAutoResume = useCallback(() => {
    if (autoTimerRef.current) {
      window.clearTimeout(autoTimerRef.current)
    }
    autoTimerRef.current = window.setTimeout(() => {
      setState((prev) => ({ ...prev, auto: true }))
    }, AUTO_RESUME_MS)
  }, [])

  const scheduleSpeechClear = useCallback(() => {
    if (speechTimerRef.current) {
      window.clearTimeout(speechTimerRef.current)
    }
    speechTimerRef.current = window.setTimeout(() => {
      setState((prev) => ({ ...prev, speech: null }))
    }, SPEECH_TTL_MS)
  }, [])

  const dispatch = useCallback(
    (command: EyesCommand) => {
      const disableAuto =
        command.type === 'look' ||
        command.type === 'track' ||
        command.type === 'focus'

      if (disableAuto) {
        scheduleAutoResume()
      }

      setState((prev) => {
        const next: EyesState = { ...prev }

        if (disableAuto) {
          next.auto = false
        }

        switch (command.type) {
          case 'mood':
            next.mood = command.mood
            return next
          case 'expression':
            next.expression = command.expression
            return next
          case 'look':
            next.lookAt = clampPoint(command.point)
            return next
          case 'track':
            next.track = clampPoint(command.point)
            return next
          case 'focus': {
            const point = clampPoint(command.point)
            next.track = point
            next.lookAt = point
            return next
          }
          case 'speak':
            next.speech = { text: command.text, at: Date.now() }
            return next
          case 'reset':
            return createDefaultState()
          default:
            return next
        }
      })

      if (command.type === 'speak') {
        speak(command.text)
        scheduleSpeechClear()
      }
    },
    [scheduleAutoResume, scheduleSpeechClear],
  )

  useEffect(() => {
    const unsubscribe = eyesBus.subscribe(dispatch)
    return () => {
      unsubscribe()
    }
  }, [dispatch])

  useEffect(() => {
    preloadVoices()
  }, [])

  useEffect(() => {
    if (!state.auto) {
      return undefined
    }

    const interval = window.setInterval(() => {
      setState((prev) => ({
        ...prev,
        track: randomPoint(),
        lookAt: Math.random() > 0.3 ? randomPoint() : prev.lookAt,
      }))
    }, AUTO_MOVE_MS)

    return () => window.clearInterval(interval)
  }, [state.auto])

  useEffect(() => {
    return () => {
      if (autoTimerRef.current) {
        window.clearTimeout(autoTimerRef.current)
      }
      if (speechTimerRef.current) {
        window.clearTimeout(speechTimerRef.current)
      }
    }
  }, [])

  const actions = useMemo<EyesActions>(
    () => ({
      setMood: (mood) => eyesBus.emit({ type: 'mood', mood }),
      setExpression: (expression) =>
        eyesBus.emit({ type: 'expression', expression }),
      lookAt: (point) => eyesBus.emit({ type: 'look', point }),
      track: (point) => eyesBus.emit({ type: 'track', point }),
      focus: (point) => eyesBus.emit({ type: 'focus', point }),
      speak: (text) => eyesBus.emit({ type: 'speak', text }),
      reset: () => eyesBus.emit({ type: 'reset' }),
    }),
    [],
  )

  const value = useMemo(
    () => ({ state, actions, dispatch }),
    [actions, dispatch, state],
  )

  return <EyesContext.Provider value={value}>{children}</EyesContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useEyes = () => {
  const context = EyesContext
  const value = useContext(context)
  if (!value) {
    throw new Error('useEyes must be used within EyesProvider')
  }
  return value
}
