import { useRef } from 'react'
import type { PersonDetection, TrackedPerson } from './types'
import { PERSON_COLORS } from './types'

const DISTANCE_THRESHOLD = 0.15 // 15% of screen distance for matching
const STALE_FRAMES = 30 // Remove IDs not seen for 30 frames

/**
 * Calculates normalized distance between two points
 */
const calculateDistance = (
  a: { x: number; y: number },
  b: { x: number; y: number }
): number => {
  const dx = a.x - b.x
  const dy = a.y - b.y
  return Math.sqrt(dx * dx + dy * dy)
}

/**
 * Hook that maintains stable person IDs across frames using spatial tracking.
 * Uses nearest-neighbor matching to associate detections with existing tracked people.
 */
export const usePersonIdentity = () => {
  const trackedPeopleRef = useRef<Map<number, TrackedPerson>>(new Map())
  const nextIdRef = useRef(0)
  const frameCountRef = useRef(0)

  const updateTracking = (detections: PersonDetection[]): TrackedPerson[] => {
    frameCountRef.current += 1
    const currentFrame = frameCountRef.current

    const matched = new Set<number>()
    const newTrackedPeople: TrackedPerson[] = []

    // Try to match each detection to existing tracked people
    detections.forEach(detection => {
      let bestMatch: { id: number; distance: number } | null = null

      // Find closest existing tracked person
      for (const [id, tracked] of trackedPeopleRef.current.entries()) {
        if (matched.has(id)) continue

        const distance = calculateDistance(detection.center, tracked.detection.center)

        if (distance < DISTANCE_THRESHOLD) {
          if (!bestMatch || distance < bestMatch.distance) {
            bestMatch = { id, distance }
          }
        }
      }

      if (bestMatch) {
        // Update existing tracked person
        const existingPerson = trackedPeopleRef.current.get(bestMatch.id)!
        const updatedPerson: TrackedPerson = {
          id: bestMatch.id,
          detection,
          color: existingPerson.color,
          lastSeen: currentFrame,
        }
        trackedPeopleRef.current.set(bestMatch.id, updatedPerson)
        matched.add(bestMatch.id)
        newTrackedPeople.push(updatedPerson)
      } else {
        // Create new tracked person
        const id = nextIdRef.current++
        const color = PERSON_COLORS[id % PERSON_COLORS.length]
        const newPerson: TrackedPerson = {
          id,
          detection,
          color,
          lastSeen: currentFrame,
        }
        trackedPeopleRef.current.set(id, newPerson)
        newTrackedPeople.push(newPerson)
      }
    })

    // Remove stale tracked people (not seen for STALE_FRAMES)
    for (const [id, tracked] of trackedPeopleRef.current.entries()) {
      if (currentFrame - tracked.lastSeen > STALE_FRAMES) {
        trackedPeopleRef.current.delete(id)
      }
    }

    return newTrackedPeople
  }

  return { updateTracking }
}
