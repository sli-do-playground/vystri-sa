import { useEffect, useState } from 'react'
import { logStore, type LogEntry } from './logStore'

export const useLogStore = (limit = 80) => {
  const [entries, setEntries] = useState<LogEntry[]>(() =>
    logStore.getSnapshot(limit),
  )

  useEffect(() => {
    return logStore.subscribe(() => {
      setEntries(logStore.getSnapshot(limit))
    })
  }, [limit])

  return entries
}
