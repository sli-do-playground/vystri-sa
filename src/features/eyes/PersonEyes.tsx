import React, { useEffect, useMemo, useState, type CSSProperties, type RefObject } from 'react'
import { projectToTopBorder, getPupilOffset } from './positioning'
import type { EyesPoint } from './types'

type Size = {
  width: number
  height: number
}

type PersonEyesProps = {
  trackPoint: EyesPoint
  color: string
  frameRef: RefObject<HTMLDivElement | null>
  personId: number
}

const PUPIL_RANGE = 5

/**
 * Simplified eyes component for individual person tracking.
 * No mood or speech support - just tracks a person with their unique color.
 */
const PersonEyesComponent = ({ trackPoint, color, frameRef, personId }: PersonEyesProps) => {
  const [size, setSize] = useState<Size>({ width: 0, height: 0 })

  useEffect(() => {
    const element = frameRef.current
    if (!element) {
      return undefined
    }

    const update = () => {
      const rect = element.getBoundingClientRect()
      setSize({ width: rect.width, height: rect.height })
    }

    update()

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(update)
      observer.observe(element)
      return () => observer.disconnect()
    }

    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [frameRef])

  const anchor = useMemo(() => {
    if (!size.width || !size.height) {
      return { x: 0, y: 0 }
    }
    return projectToTopBorder(trackPoint, size)
  }, [trackPoint, size])

  const pupil = useMemo(() => {
    if (!size.width || !size.height) {
      return { x: 0, y: 0 }
    }
    return getPupilOffset(trackPoint, anchor, size, PUPIL_RANGE)
  }, [anchor, trackPoint, size])

  const style = {
    left: `${anchor.x}px`,
    top: `${anchor.y}px`,
    '--pupil-x': `${pupil.x}px`,
    '--pupil-y': `${pupil.y}px`,
    '--person-color': color,
  } as CSSProperties

  return (
    <div className="person-eyes" style={style} data-person-id={personId} aria-hidden="true">
      <div className="eye">
        <div className="eye__brow" />
        <div className="eye__iris" />
        <div className="eye__line" />
        <div className="eye__lid" />
      </div>
      <div className="eye eye--right">
        <div className="eye__brow" />
        <div className="eye__iris" />
        <div className="eye__line" />
        <div className="eye__lid" />
      </div>
    </div>
  )
}

// Memoize to prevent unnecessary re-renders
export const PersonEyes = React.memo(PersonEyesComponent)
