import { useCallback, useEffect, useRef, useState } from 'react'
import type { DetectionData } from './types'
import type { EyesPoint } from '../eyes/types'

interface TrackingResult {
  trackingPoint: EyesPoint | null
  peopleCount: number
  isTracking: boolean
}

/**
 * Calculates the optimal tracking point from detected people.
 * Uses center of mass when multiple people are detected,
 * or tracks the single person if only one is present.
 */
export const usePersonTracking = (): [
  TrackingResult,
  (data: DetectionData) => void
] => {
  const [result, setResult] = useState<TrackingResult>({
    trackingPoint: null,
    peopleCount: 0,
    isTracking: false,
  })

  const lastUpdateRef = useRef<number>(0)
  const smoothingRef = useRef<EyesPoint | null>(null)

  const handleDetection = useCallback((data: DetectionData) => {
    const now = Date.now()
    lastUpdateRef.current = now

    if (data.people.length === 0) {
      setResult({
        trackingPoint: null,
        peopleCount: 0,
        isTracking: false,
      })
      smoothingRef.current = null
      return
    }

    // Calculate center of mass of all detected people
    const centerOfMass = data.people.reduce(
      (acc, person) => ({
        x: acc.x + person.center.x / data.people.length,
        y: acc.y + person.center.y / data.people.length,
      }),
      { x: 0, y: 0 }
    )

    // Apply smoothing for natural movement
    if (smoothingRef.current) {
      const smoothingFactor = 0.3 // Lower = smoother but more lag
      centerOfMass.x =
        smoothingRef.current.x +
        (centerOfMass.x - smoothingRef.current.x) * smoothingFactor
      centerOfMass.y =
        smoothingRef.current.y +
        (centerOfMass.y - smoothingRef.current.y) * smoothingFactor
    }

    smoothingRef.current = centerOfMass

    setResult({
      trackingPoint: centerOfMass,
      peopleCount: data.people.length,
      isTracking: true,
    })
  }, [])

  // Reset tracking if no updates for 2 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      const timeSinceLastUpdate = Date.now() - lastUpdateRef.current
      if (timeSinceLastUpdate > 2000 && result.isTracking) {
        setResult({
          trackingPoint: null,
          peopleCount: 0,
          isTracking: false,
        })
        smoothingRef.current = null
      }
    }, 500)

    return () => clearInterval(interval)
  }, [result.isTracking])

  return [result, handleDetection]
}
