import type { VisionEvent } from '../contracts/vision'
import { logStore } from './logStore'

type Listener = (event: VisionEvent) => void

const listeners = new Set<Listener>()
let lastEvent: VisionEvent | null = null

export const appEvents = {
  emit(event: VisionEvent) {
    lastEvent = event
    logStore.event('appEvents', event.type, event)
    listeners.forEach((listener) => listener(event))
  },
  subscribe(listener: Listener) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
  getLastEvent() {
    return lastEvent
  },
}
