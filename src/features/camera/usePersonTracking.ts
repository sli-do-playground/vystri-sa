import { useCallback, useEffect, useRef, useState } from 'react'
import type { DetectionData, TrackedPerson } from './types'
import { usePersonIdentity } from './usePersonIdentity'

/**
 * Tracks multiple people with stable IDs and colors.
 * Returns an array of TrackedPerson objects, each with a unique color.
 */
export const usePersonTracking = (): [
  TrackedPerson[],
  (data: DetectionData) => void
] => {
  const [trackedPeople, setTrackedPeople] = useState<TrackedPerson[]>([])
  const lastUpdateRef = useRef<number>(0)
  const { updateTracking } = usePersonIdentity()

  const handleDetection = useCallback((data: DetectionData) => {
    const now = Date.now()
    lastUpdateRef.current = now

    if (data.people.length === 0) {
      setTrackedPeople([])
      return
    }

    // Update tracking with new detections
    const updated = updateTracking(data.people)
    setTrackedPeople(updated)
  }, [updateTracking])

  // Reset tracking if no updates for 2 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      const timeSinceLastUpdate = Date.now() - lastUpdateRef.current
      if (timeSinceLastUpdate > 2000 && trackedPeople.length > 0) {
        setTrackedPeople([])
      }
    }, 500)

    return () => clearInterval(interval)
  }, [trackedPeople.length])

  return [trackedPeople, handleDetection]
}
