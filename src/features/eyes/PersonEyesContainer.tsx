import type { RefObject } from 'react'
import { Eyes } from './Eyes'
import { PersonEyes } from './PersonEyes'
import type { TrackedPerson } from '../camera/types'

interface PersonEyesContainerProps {
  trackedPeople: TrackedPerson[]
  frameRef: RefObject<HTMLDivElement | null>
}

/**
 * Container that renders PersonEyes components for each tracked person.
 * Shares a single frameRef across all instances for efficient rendering.
 */
export const PersonEyesContainer = ({ trackedPeople, frameRef }: PersonEyesContainerProps) => {
  if (trackedPeople.length === 0) {
    return <Eyes frameRef={frameRef} />
  }

  return (
    <>
      {trackedPeople.map((person) => (
        <PersonEyes
          key={person.id}
          trackPoint={person.detection.center}
          color={person.color}
          frameRef={frameRef}
          personId={person.id}
        />
      ))}
    </>
  )
}
