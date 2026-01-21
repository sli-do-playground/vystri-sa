import type { EyesCommand } from './types'

type Listener = (command: EyesCommand) => void

const listeners = new Set<Listener>()

export const eyesBus = {
  emit(command: EyesCommand) {
    listeners.forEach((listener) => listener(command))
  },
  subscribe(listener: Listener) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
}
