import { useEffect, useRef } from 'react'
import type { TrackedPerson } from './types'

interface BoundingBoxOverlayProps {
  trackedPeople: TrackedPerson[]
  videoSize: { width: number; height: number }
}

/**
 * Renders color-coded bounding boxes for each tracked person.
 * Each person's box matches the color of their eyes.
 */
export const BoundingBoxOverlay = ({ trackedPeople, videoSize }: BoundingBoxOverlayProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Set canvas size to match video
    canvas.width = videoSize.width
    canvas.height = videoSize.height

    // Clear previous frame
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    // Draw each person's bounding box with their unique color
    trackedPeople.forEach((person) => {
      const [x, y, width, height] = person.detection.bbox

      // Draw bounding box
      ctx.strokeStyle = person.color
      ctx.lineWidth = 3
      ctx.strokeRect(x, y, width, height)

      // Draw label background
      ctx.fillStyle = person.color
      ctx.fillRect(x, y - 30, 200, 30)

      // Draw label text
      ctx.fillStyle = '#000000'
      ctx.font = 'bold 14px Arial'
      ctx.fillText(
        `Person ${person.id} (${Math.round(person.detection.score * 100)}%)`,
        x + 5,
        y - 10
      )
    })
  }, [trackedPeople, videoSize])

  return (
    <canvas
      ref={canvasRef}
      className="camera-detection__canvas"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
      }}
    />
  )
}
