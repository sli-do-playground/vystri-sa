export type LogLevel = 'info' | 'warn' | 'error' | 'event'

export type LogEntry = {
  id: string
  at: number
  level: LogLevel
  source: string
  message: string
  data?: unknown
}

type LogListener = () => void

type LogInput = {
  level: LogLevel
  source: string
  message: string
  data?: unknown
  at?: number
}

const MAX_ENTRIES = 200
const listeners = new Set<LogListener>()
let entries: LogEntry[] = []
let counter = 0

const notify = () => {
  listeners.forEach((listener) => listener())
}

const pushEntry = (input: LogInput) => {
  const at = input.at ?? Date.now()
  const id = `${at}-${counter}`
  counter += 1

  const entry: LogEntry = {
    id,
    at,
    level: input.level,
    source: input.source,
    message: input.message,
    data: input.data,
  }

  entries = [...entries, entry]
  if (entries.length > MAX_ENTRIES) {
    entries = entries.slice(entries.length - MAX_ENTRIES)
  }

  if (import.meta.env.DEV) {
    const payload = entry.data ? [entry.data] : []
    const prefix = `[${entry.level}] ${entry.source}: ${entry.message}`
    if (entry.level === 'error') {
      console.error(prefix, ...payload)
    } else if (entry.level === 'warn') {
      console.warn(prefix, ...payload)
    } else {
      console.info(prefix, ...payload)
    }
  }

  notify()
  return entry
}

export const logStore = {
  log: (input: LogInput) => pushEntry(input),
  info: (source: string, message: string, data?: unknown) =>
    pushEntry({ level: 'info', source, message, data }),
  warn: (source: string, message: string, data?: unknown) =>
    pushEntry({ level: 'warn', source, message, data }),
  error: (source: string, message: string, data?: unknown) =>
    pushEntry({ level: 'error', source, message, data }),
  event: (source: string, message: string, data?: unknown) =>
    pushEntry({ level: 'event', source, message, data }),
  getSnapshot: (limit = MAX_ENTRIES) => entries.slice(-limit),
  clear: () => {
    entries = []
    notify()
  },
  subscribe: (listener: LogListener) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
}
