import { useEffect, useRef, useState } from 'react'
import * as cocoSsd from '@tensorflow-models/coco-ssd'
import type { DetectedObject } from '@tensorflow-models/coco-ssd'
import * as tf from '@tensorflow/tfjs'
import './CameraDetection.css'
import type { DetectionData, TrackedPerson } from './types'
import { BoundingBoxOverlay } from './BoundingBoxOverlay'

interface CameraDetectionProps {
  onDetection?: (data: DetectionData) => void
  trackedPeople: TrackedPerson[]
}

export const CameraDetection = ({ onDetection, trackedPeople }: CameraDetectionProps) => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [model, setModel] = useState<cocoSsd.ObjectDetection | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [videoSize, setVideoSize] = useState({ width: 0, height: 0 })
  const animationFrameRef = useRef<number | undefined>(undefined)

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
        // Wait for TensorFlow.js backend to be ready
        console.log('Initializing TensorFlow.js...')
        await tf.ready()
        console.log('TensorFlow.js backend:', tf.getBackend())
        console.log('Loading COCO-SSD model...')
        const loadedModel = await cocoSsd.load()
        console.log('COCO-SSD model loaded successfully')
        setModel(loadedModel)
        setIsLoading(false)
      } catch (err) {
        setError('Failed to load detection model: ' + (err as Error).message)
        setIsLoading(false)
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
    if (!model || !videoRef.current) {
      return
    }

    const detectFrame = async () => {
      const video = videoRef.current

      if (!video || video.readyState !== 4) {
        animationFrameRef.current = requestAnimationFrame(detectFrame)
        return
      }

      // Update video size when it changes
      if (video.videoWidth !== videoSize.width || video.videoHeight !== videoSize.height) {
        setVideoSize({ width: video.videoWidth, height: video.videoHeight })
      }

      try {
        const predictions: DetectedObject[] = await model.detect(video)

        const personDetections = predictions.filter(
          (pred): pred is DetectedObject => pred.class === 'person'
        )

        // Convert to PersonDetection format with normalized coordinates
        const detectionData: DetectionData = {
          people: personDetections.map((det) => {
            const [x, y, width, height] = det.bbox as [
              number,
              number,
              number,
              number
            ]
            return {
              bbox: det.bbox,
              score: det.score,
              center: {
                x: (x + width / 2) / video.videoWidth,
                y: (y + height / 2) / video.videoHeight,
              },
            }
          }),
          timestamp: Date.now(),
          videoSize: {
            width: video.videoWidth,
            height: video.videoHeight,
          },
        }

        // Call the callback with detection data
        if (onDetection) {
          onDetection(detectionData)
        }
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
  }, [model, onDetection, videoSize])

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
          {trackedPeople.length > 0 ? (
            <>👁️ Tracking {trackedPeople.length} {trackedPeople.length === 1 ? 'person' : 'people'}</>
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
        {videoSize.width > 0 && (
          <BoundingBoxOverlay trackedPeople={trackedPeople} videoSize={videoSize} />
        )}
      </div>
    </div>
  )
}
