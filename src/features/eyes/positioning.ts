import type { EyesPoint } from './types'

type Size = {
  width: number
  height: number
}

type Position = {
  x: number
  y: number
}

// Keep aligned with --frame-thickness in App.css
const EDGE_PADDING = 36

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

const clampPoint = (point: EyesPoint): EyesPoint => ({
  x: clamp(point.x, 0, 1),
  y: clamp(point.y, 0, 1),
})

/**
 * Projects a target point to the top border of the frame.
 * All eyes are positioned along the top edge only, with X position
 * matching the person's horizontal position.
 * Note: X is flipped to match the mirrored video display.
 */
export const projectToTopBorder = (target: EyesPoint, size: Size): Position => {
  const safeTarget = clampPoint(target)
  // Flip X coordinate to match mirrored video
  const x = (1 - safeTarget.x) * size.width

  // Always position at top edge
  return {
    x: clamp(x, EDGE_PADDING, size.width - EDGE_PADDING),
    y: EDGE_PADDING,
  }
}

/**
 * Calculates pupil offset based on gaze direction.
 * Used to make pupils look toward the tracked person.
 * Note: X is flipped to match the mirrored video display.
 */
export const getPupilOffset = (
  gaze: EyesPoint,
  anchor: Position,
  size: Size,
  pupilRange: number = 8
): Position => {
  const target = clampPoint(gaze)
  // Flip X coordinate to match mirrored video
  const targetX = (1 - target.x) * size.width
  const targetY = target.y * size.height
  const dx = targetX - anchor.x
  const dy = targetY - anchor.y
  const distance = Math.hypot(dx, dy) || 1
  const strength = Math.min(1, pupilRange / distance)

  return {
    x: dx * strength,
    y: dy * strength,
  }
}
