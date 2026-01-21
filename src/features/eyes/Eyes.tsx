import { useEffect, useMemo, useState, type CSSProperties, type RefObject } from 'react'
import { useEyes } from './EyesProvider'
import type { EyesPoint } from './types'

type Size = {
  width: number
  height: number
}

type EyesProps = {
  frameRef: RefObject<HTMLDivElement | null>
}

// Keep this aligned with --frame-thickness in App.css.
const EDGE_PADDING = 36
const PUPIL_RANGE = 8

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

const clampPoint = (point: EyesPoint) => ({
  x: clamp(point.x, 0, 1),
  y: clamp(point.y, 0, 1),
})

const projectToBorder = (target: EyesPoint, size: Size) => {
  const safeTarget = clampPoint(target)
  const x = safeTarget.x * size.width
  const y = safeTarget.y * size.height

  const distances = {
    top: y,
    bottom: size.height - y,
    left: x,
    right: size.width - x,
  }

  const nearestEdge = (Object.keys(distances) as Array<keyof typeof distances>).reduce(
    (closest, edge) => (distances[edge] < distances[closest] ? edge : closest),
    'top',
  )

  switch (nearestEdge) {
    case 'top':
      return {
        x: clamp(x, EDGE_PADDING, size.width - EDGE_PADDING),
        y: EDGE_PADDING,
      }
    case 'bottom':
      return {
        x: clamp(x, EDGE_PADDING, size.width - EDGE_PADDING),
        y: size.height - EDGE_PADDING,
      }
    case 'left':
      return {
        x: EDGE_PADDING,
        y: clamp(y, EDGE_PADDING, size.height - EDGE_PADDING),
      }
    case 'right':
      return {
        x: size.width - EDGE_PADDING,
        y: clamp(y, EDGE_PADDING, size.height - EDGE_PADDING),
      }
    default:
      return { x: EDGE_PADDING, y: EDGE_PADDING }
  }
}

const getPupilOffset = (gaze: EyesPoint, anchor: { x: number; y: number }, size: Size) => {
  const target = clampPoint(gaze)
  const targetX = target.x * size.width
  const targetY = target.y * size.height
  const dx = targetX - anchor.x
  const dy = targetY - anchor.y
  const distance = Math.hypot(dx, dy) || 1
  const strength = Math.min(1, PUPIL_RANGE / distance)

  return {
    x: dx * strength,
    y: dy * strength,
  }
}

export const Eyes = ({ frameRef }: EyesProps) => {
  const { state } = useEyes()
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
      return { x: EDGE_PADDING, y: EDGE_PADDING }
    }
    return projectToBorder(state.track, size)
  }, [state.track, size])

  const gazePoint = state.lookAt ?? state.track

  const pupil = useMemo(() => {
    if (!size.width || !size.height) {
      return { x: 0, y: 0 }
    }
    return getPupilOffset(gazePoint, anchor, size)
  }, [anchor, gazePoint, size])

  const style =
    {
      left: `${anchor.x}px`,
      top: `${anchor.y}px`,
      '--pupil-x': `${pupil.x}px`,
      '--pupil-y': `${pupil.y}px`,
    } as CSSProperties

  return (
    <div className="eyes" style={style} data-mood={state.mood} aria-hidden="true">
      <div className="eye">
        <div className="eye__lid" />
        <div className="eye__white">
          <div className="eye__pupil" />
          <div className="eye__shine" />
        </div>
      </div>
      <div className="eye eye--right">
        <div className="eye__lid" />
        <div className="eye__white">
          <div className="eye__pupil" />
          <div className="eye__shine" />
        </div>
      </div>
    </div>
  )
}
