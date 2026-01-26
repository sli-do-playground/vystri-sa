import type { EyesExpression, EyesMood, EyesPoint } from './types'
import type { VisionEvent } from '../../contracts/vision'
import { eyesBus } from './eyesBus'
import { logStore } from '../../services/logStore'

type SceneId =
  | 'postureWarning'
  | 'posturePraise'
  | 'movementWatch'
  | 'cleanupRage'
  | 'calmDown'

type SceneStatus = 'active' | 'completed' | 'interrupted' | 'skipped'

type SceneReason = 'cooldown' | 'lower-priority' | 'already-active' | 'preempted'

type ScenePayload = {
  point?: EyesPoint
  source?: string
  event?: VisionEvent
  note?: string
}

type ActiveScene = {
  id: string
  scene: SceneId
  priority: number
  startAt: number
  endAt: number
  payload?: ScenePayload
}

type SceneRecord = {
  id: string
  scene: SceneId
  status: SceneStatus
  priority: number
  startAt: number
  endAt?: number
  reason?: SceneReason
  payload?: ScenePayload
}

type SceneDefinition = {
  id: SceneId
  priority: number
  cooldownMs: number
  durationMs: number
  mood?: EyesMood
  expression?: EyesExpression
  gaze?: 'focus' | 'track' | 'look'
  speech?: string
  reset?: boolean
  onEnd?: 'calm'
}

export type SceneSnapshot = {
  current: ActiveScene | null
  history: SceneRecord[]
  cooldowns: Array<{
    scene: SceneId
    cooldownMs: number
    remainingMs: number
    lastRun: number
  }>
}

const DEFAULT_POINT: EyesPoint = { x: 0.5, y: 0.5 }
const MAX_HISTORY = 50

const sceneDefinitions: Record<SceneId, SceneDefinition> = {
  postureWarning: {
    id: 'postureWarning',
    priority: 3,
    cooldownMs: 9000,
    durationMs: 9000,
    mood: 'alert',
    expression: 'focus',
    gaze: 'focus',
    speech: 'Posture check. Sit tall.',
    onEnd: 'calm',
  },
  posturePraise: {
    id: 'posturePraise',
    priority: 1,
    cooldownMs: 7000,
    durationMs: 7000,
    mood: 'happy',
    expression: 'happy',
    gaze: 'focus',
    speech: 'Nice posture. Keep it up.',
    onEnd: 'calm',
  },
  movementWatch: {
    id: 'movementWatch',
    priority: 2,
    cooldownMs: 4500,
    durationMs: 5000,
    mood: 'alert',
    expression: 'focus',
    gaze: 'track',
    onEnd: 'calm',
  },
  cleanupRage: {
    id: 'cleanupRage',
    priority: 4,
    cooldownMs: 12000,
    durationMs: 12000,
    mood: 'angry',
    expression: 'angry',
    gaze: 'focus',
    speech: 'Clean up, you fools!',
    onEnd: 'calm',
  },
  calmDown: {
    id: 'calmDown',
    priority: 0,
    cooldownMs: 4000,
    durationMs: 1200,
    reset: true,
    onEnd: 'calm',
  },
}

const listeners = new Set<() => void>()
let state: SceneSnapshot = { current: null, history: [], cooldowns: [] }
let endTimer: number | null = null
let counter = 0
const lastRun = new Map<SceneId, number>()

const notify = () => {
  listeners.forEach((listener) => listener())
}

const updateState = (next: Partial<SceneSnapshot>) => {
  state = { ...state, ...next }
  notify()
}

const computeCooldowns = () => {
  const now = Date.now()
  return Object.values(sceneDefinitions).map((definition) => {
    const last = lastRun.get(definition.id) ?? 0
    const remainingMs = Math.max(0, definition.cooldownMs - (now - last))

    return {
      scene: definition.id,
      cooldownMs: definition.cooldownMs,
      remainingMs,
      lastRun: last,
    }
  })
}

const pushHistory = (record: SceneRecord) => {
  const history = [...state.history, record]
  updateState({ history: history.slice(-MAX_HISTORY) })
}

const updateHistory = (id: string, updates: Partial<SceneRecord>) => {
  const history = state.history.map((record) =>
    record.id === id ? { ...record, ...updates } : record,
  )
  updateState({ history })
}

const clearEndTimer = () => {
  if (endTimer) {
    window.clearTimeout(endTimer)
  }
  endTimer = null
}

const applyScene = (sceneId: SceneId, payload?: ScenePayload) => {
  const definition = sceneDefinitions[sceneId]
  const point = payload?.point ?? DEFAULT_POINT

  if (definition.reset) {
    eyesBus.emit({ type: 'reset' })
    return
  }

  if (definition.mood) {
    eyesBus.emit({ type: 'mood', mood: definition.mood })
  }

  if (definition.expression) {
    eyesBus.emit({ type: 'expression', expression: definition.expression })
  }

  if (definition.gaze === 'focus') {
    eyesBus.emit({ type: 'focus', point })
  } else if (definition.gaze === 'track') {
    eyesBus.emit({ type: 'track', point })
  } else if (definition.gaze === 'look') {
    eyesBus.emit({ type: 'look', point })
  }

  if (definition.speech) {
    eyesBus.emit({ type: 'speak', text: definition.speech })
  }
}

const endScene = (sceneId: SceneId) => {
  if (sceneDefinitions[sceneId].onEnd === 'calm') {
    eyesBus.emit({ type: 'mood', mood: 'calm' })
    eyesBus.emit({ type: 'expression', expression: 'neutral' })
  }
}

const interruptCurrent = (reason: SceneReason, now: number) => {
  const current = state.current
  if (!current) {
    return
  }

  updateHistory(current.id, { status: 'interrupted', endAt: now, reason })
  logStore.warn('eyesSceneMachine', 'interrupt', {
    previous: current.scene,
    reason,
  })

  clearEndTimer()
  updateState({ current: null })
}

export const eyesSceneMachine = {
  triggerScene(sceneId: SceneId, payload?: ScenePayload) {
    const definition = sceneDefinitions[sceneId]
    const now = Date.now()
    const last = lastRun.get(sceneId) ?? 0
    const cooldownRemaining = definition.cooldownMs - (now - last)

    if (cooldownRemaining > 0) {
      pushHistory({
        id: `scene-${now}-${counter++}`,
        scene: sceneId,
        status: 'skipped',
        priority: definition.priority,
        startAt: now,
        endAt: now,
        reason: 'cooldown',
        payload,
      })
      logStore.info('eyesSceneMachine', 'skip:cooldown', {
        scene: sceneId,
        remainingMs: cooldownRemaining,
      })
      return { accepted: false, reason: 'cooldown' as const }
    }

    const current = state.current
    if (current && now < current.endAt) {
      if (definition.priority < current.priority) {
        pushHistory({
          id: `scene-${now}-${counter++}`,
          scene: sceneId,
          status: 'skipped',
          priority: definition.priority,
          startAt: now,
          endAt: now,
          reason: 'lower-priority',
          payload,
        })
        logStore.info('eyesSceneMachine', 'skip:lower-priority', {
          scene: sceneId,
          active: current.scene,
        })
        return { accepted: false, reason: 'lower-priority' as const }
      }

      if (current.scene === sceneId) {
        pushHistory({
          id: `scene-${now}-${counter++}`,
          scene: sceneId,
          status: 'skipped',
          priority: definition.priority,
          startAt: now,
          endAt: now,
          reason: 'already-active',
          payload,
        })
        logStore.info('eyesSceneMachine', 'skip:already-active', {
          scene: sceneId,
        })
        return { accepted: false, reason: 'already-active' as const }
      }

      interruptCurrent('preempted', now)
    }

    lastRun.set(sceneId, now)

    const recordId = `scene-${now}-${counter++}`
    const endAt = now + definition.durationMs

    updateState({
      current: {
        id: recordId,
        scene: sceneId,
        priority: definition.priority,
        startAt: now,
        endAt,
        payload,
      },
    })

    pushHistory({
      id: recordId,
      scene: sceneId,
      status: 'active',
      priority: definition.priority,
      startAt: now,
      payload,
    })

    logStore.event('eyesSceneMachine', 'start', {
      scene: sceneId,
      payload,
      endAt,
    })

    applyScene(sceneId, payload)

    clearEndTimer()
    endTimer = window.setTimeout(() => {
      if (!state.current || state.current.id !== recordId) {
        return
      }

      updateHistory(recordId, { status: 'completed', endAt: Date.now() })
      updateState({ current: null })
      endScene(sceneId)
      logStore.event('eyesSceneMachine', 'end', { scene: sceneId })
    }, definition.durationMs)

    updateState({ cooldowns: computeCooldowns() })

    return { accepted: true, recordId }
  },
  getSnapshot() {
    return { ...state, cooldowns: computeCooldowns() }
  },
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
  definitions: sceneDefinitions,
}
