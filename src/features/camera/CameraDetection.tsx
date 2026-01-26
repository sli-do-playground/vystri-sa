import { useEffect, useRef, useState } from 'react'
import * as cocoSsd from '@tensorflow-models/coco-ssd'
import '@tensorflow/tfjs'
import './CameraDetection.css'
import type { DetectionData } from './types'

interface Detection {
  bbox: [number, number, number, number]
  class: string
  score: number
}

interface CameraDetectionProps {
  onDetection?: (data: DetectionData) => void
}

export const CameraDetection = ({ onDetection }: CameraDetectionProps) => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [model, setModel] = useState<cocoSsd.ObjectDetection | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [detectionCount, setDetectionCount] = useState(0)
  const animationFrameRef = useRef<number>()

  useEffect(() => {
    let stream: MediaStream | null = null

    const initCamera = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 1280, height: 720 },
          audio: false
        })

        if (videoRef.current) {
          videoRef.current.srcObject = stream
        }
      } catch (err) {
        setError('Failed to access camera: ' + (err as Error).message)
        console.error('Camera error:', err)
      }
    }

    const loadModel = async () => {
      try {
        const loadedModel = await cocoSsd.load()
        setModel(loadedModel)
        setIsLoading(false)
      } catch (err) {
        setError('Failed to load detection model: ' + (err as Error).message)
        console.error('Model loading error:', err)
      }
    }

    initCamera()
    loadModel()

    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop())
      }
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
      }
    }
  }, [])

  useEffect(() => {
    if (!model || !videoRef.current || !canvasRef.current) {
      return
    }

    const detectFrame = async () => {
      const video = videoRef.current
      const canvas = canvasRef.current

      if (!video || !canvas || video.readyState !== 4) {
        animationFrameRef.current = requestAnimationFrame(detectFrame)
        return
      }

      const ctx = canvas.getContext('2d')
      if (!ctx) {
        return
      }

      canvas.width = video.videoWidth
      canvas.height = video.videoHeight

      try {
        const predictions = await model.detect(video)

        ctx.clearRect(0, 0, canvas.width, canvas.height)

        const personDetections = predictions.filter(
          pred => pred.class === 'person'
        ) as Detection[]

        setDetectionCount(personDetections.length)

        // Convert to PersonDetection format with normalized coordinates
        const detectionData: DetectionData = {
          people: personDetections.map(det => {
            const [x, y, width, height] = det.bbox
            return {
              bbox: det.bbox,
              score: det.score,
              center: {
                x: (x + width / 2) / canvas.width,
                y: (y + height / 2) / canvas.height,
              },
            }
          }),
          timestamp: Date.now(),
          videoSize: {
            width: canvas.width,
            height: canvas.height,
          },
        }

        // Call the callback with detection data
        if (onDetection) {
          onDetection(detectionData)
        }

        personDetections.forEach((detection) => {
          const [x, y, width, height] = detection.bbox

          ctx.strokeStyle = '#00FF00'
          ctx.lineWidth = 3
          ctx.strokeRect(x, y, width, height)

          ctx.fillStyle = '#00FF00'
          ctx.font = '16px Arial'
          ctx.fillRect(x, y - 25, 180, 25)

          ctx.fillStyle = '#000000'
          ctx.fillText(
            `Person (${Math.round(detection.score * 100)}%)`,
            x + 5,
            y - 7
          )

          ctx.fillStyle = '#00FF00'
          ctx.fillText(
            `X: ${Math.round(x)}, Y: ${Math.round(y)}`,
            x + 5,
            y + 20
          )
        })
      } catch (err) {
        console.error('Detection error:', err)
      }

      animationFrameRef.current = requestAnimationFrame(detectFrame)
    }

    detectFrame()

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
      }
    }
  }, [model, onDetection])

  return (
    <div className="camera-detection">
      {isLoading && (
        <div className="camera-detection__loading">
          Loading detection model...
        </div>
      )}
      {error && (
        <div className="camera-detection__error">
          {error}
        </div>
      )}
      {!isLoading && !error && (
        <div className="camera-detection__count">
          {detectionCount > 0 ? (
            <>👁️ Tracking {detectionCount} {detectionCount === 1 ? 'person' : 'people'}</>
          ) : (
            <>👀 No people detected</>
          )}
        </div>
      )}
      <div className="camera-detection__container">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="camera-detection__video"
        />
        <canvas
          ref={canvasRef}
          className="camera-detection__canvas"
        />
      </div>
    </div>
  )
}
