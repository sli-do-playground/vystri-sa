import { useEffect } from 'react'
import type { VisionEvent } from '../../contracts/vision'
import { appEvents } from '../../services/events'
import { logStore } from '../../services/logStore'
import { eyesSceneMachine } from './sceneMachine'

const toPoint = (event: VisionEvent) => {
  if ('point' in event && event.point) {
    return event.point
  }
  return { x: 0.5, y: 0.5 }
}

const triggerScene = (scene: Parameters<typeof eyesSceneMachine.triggerScene>[0], event: VisionEvent) =>
  eyesSceneMachine.triggerScene(scene, {
    point: toPoint(event),
    source: 'eyesReactor',
    event,
  })

const handleEvent = (event: VisionEvent) => {
  switch (event.type) {
    case 'posture.bad':
      triggerScene('postureWarning', event)
      return
    case 'posture.good':
      triggerScene('posturePraise', event)
      return
    case 'movement.activity':
      triggerScene('movementWatch', event)
      return
    case 'movement.enter':
      triggerScene('movementWatch', event)
      return
    case 'movement.exit':
      triggerScene('cleanupRage', event)
      return
    case 'cleanup.needed':
      triggerScene('cleanupRage', event)
      return
    case 'cleanup.ok':
      eyesSceneMachine.triggerScene('calmDown', {
        source: 'eyesReactor',
        event,
      })
      return
    case 'debug.note':
      logStore.info('eyesReactor', event.message, event.data)
      return
    default:
      logStore.warn('eyesReactor', 'unmapped event', event)
  }
}

export const EyesReactor = () => {
  useEffect(() => {
    return appEvents.subscribe(handleEvent)
  }, [])

  return null
}
