import type { EyesPoint } from './types'
import { eyesSceneMachine } from './sceneMachine'

const DEFAULT_POINT: EyesPoint = { x: 0.5, y: 0.5 }

export const eyesScenes = {
  postureWarning: (point: EyesPoint = DEFAULT_POINT) =>
    eyesSceneMachine.triggerScene('postureWarning', {
      point,
      source: 'eyesScenes',
    }),
  posturePraise: (point: EyesPoint = DEFAULT_POINT) =>
    eyesSceneMachine.triggerScene('posturePraise', {
      point,
      source: 'eyesScenes',
    }),
  movementWatch: (point: EyesPoint = DEFAULT_POINT) =>
    eyesSceneMachine.triggerScene('movementWatch', {
      point,
      source: 'eyesScenes',
    }),
  cleanupRage: (point: EyesPoint = DEFAULT_POINT) =>
    eyesSceneMachine.triggerScene('cleanupRage', {
      point,
      source: 'eyesScenes',
    }),
  calmDown: () => eyesSceneMachine.triggerScene('calmDown', { source: 'eyesScenes' }),
}
