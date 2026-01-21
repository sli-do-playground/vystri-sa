import { useEffect, useState } from 'react'
import type { VisionEvent } from '../contracts/vision'
import { appEvents } from './events'

export const useLastEvent = () => {
  const [lastEvent, setLastEvent] = useState<VisionEvent | null>(() =>
    appEvents.getLastEvent(),
  )

  useEffect(() => {
    return appEvents.subscribe((event) => {
      setLastEvent(event)
    })
  }, [])

  return lastEvent
}
