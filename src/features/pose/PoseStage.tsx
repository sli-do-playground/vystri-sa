import { useEffect, useRef, useState } from 'react'
import * as poseDetection from '@tensorflow-models/pose-detection'
import * as tf from '@tensorflow/tfjs'
import './pose.css'

const MIN_KEYPOINT_SCORE = 0.35
const POSE_POINT_RADIUS = 4
const POSE_LINE_WIDTH = 2
const ADJACENT_PAIRS = poseDetection.util.getAdjacentPairs(
  poseDetection.SupportedModels.MoveNet
)

const waitForVideoReady = (video: HTMLVideoElement) => {
  return new Promise<void>((resolve) => {
    if (video.readyState >= 2) {
      resolve()
      return
    }
    const handleLoaded = () => {
      video.removeEventListener('loadedmetadata', handleLoaded)
      resolve()
    }
    video.addEventListener('loadedmetadata', handleLoaded)
  })
}

const resizeCanvasToVideo = (
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement
) => {
  if (video.videoWidth === 0 || video.videoHeight === 0) {
    return
  }
  if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
  }
}

const drawPoses = (
  poses: poseDetection.Pose[],
  canvas: HTMLCanvasElement
) => {
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.lineWidth = POSE_LINE_WIDTH
  ctx.strokeStyle = 'rgba(255, 214, 160, 0.95)'
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)'

  poses.forEach((pose) => {
    ADJACENT_PAIRS.forEach(([startIndex, endIndex]) => {
      const start = pose.keypoints[startIndex]
      const end = pose.keypoints[endIndex]
      if (!start || !end) {
        return
      }
      const startScore = start.score ?? 0
      const endScore = end.score ?? 0
      if (startScore < MIN_KEYPOINT_SCORE || endScore < MIN_KEYPOINT_SCORE) {
        return
      }
      ctx.beginPath()
      ctx.moveTo(start.x, start.y)
      ctx.lineTo(end.x, end.y)
      ctx.stroke()
    })

    pose.keypoints.forEach((keypoint) => {
      const score = keypoint.score ?? 0
      if (score < MIN_KEYPOINT_SCORE) {
        return
      }
      ctx.beginPath()
      ctx.arc(keypoint.x, keypoint.y, POSE_POINT_RADIUS, 0, Math.PI * 2)
      ctx.fill()
    })
  })
}

export const PoseStage = () => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [status, setStatus] = useState('Initializing')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    let detector: poseDetection.PoseDetector | null = null
    let rafId: number | null = null
    let stream: MediaStream | null = null

    const setup = async () => {
      const video = videoRef.current
      const canvas = canvasRef.current
      if (!video || !canvas) {
        return
      }

      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setError('Camera access is not available in this browser.')
          setStatus('Camera unavailable')
          return
        }

        setStatus('Requesting camera access')
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: false,
        })

        if (!active) {
          return
        }

        video.srcObject = stream
        await waitForVideoReady(video)
        await video.play()
        resizeCanvasToVideo(video, canvas)

        setStatus('Loading MoveNet')
        try {
          await tf.setBackend('webgl')
        } catch {
          await tf.setBackend('cpu')
        }
        await tf.ready()
        const backend = tf.getBackend()

        detector = await poseDetection.createDetector(
          poseDetection.SupportedModels.MoveNet,
          {
            modelType: poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING,
          }
        )

        if (!active) {
          return
        }

        setStatus(`Detecting (${backend})`)

        const render = async () => {
          if (!active || !detector) {
            return
          }
          if (video.readyState < 2) {
            rafId = requestAnimationFrame(render)
            return
          }
          resizeCanvasToVideo(video, canvas)
          const poses = await detector.estimatePoses(video)
          drawPoses(poses, canvas)
          rafId = requestAnimationFrame(render)
        }

        render()
      } catch (err) {
        if (!active) {
          return
        }
        const message = err instanceof Error ? err.message : 'Camera access failed.'
        setError(message)
        setStatus('Camera error')
      }
    }

    setup()

    return () => {
      active = false
      if (rafId) {
        cancelAnimationFrame(rafId)
      }
      if (detector) {
        detector.dispose()
      }
      if (stream) {
        stream.getTracks().forEach((track) => track.stop())
      }
      const video = videoRef.current
      if (video) {
        video.srcObject = null
      }
    }
  }, [])

  return (
    <div className="pose-stage">
      <div className="pose-stage__viewport">
        <video
          ref={videoRef}
          className="pose-stage__video"
          autoPlay
          playsInline
          muted
        />
        <canvas ref={canvasRef} className="pose-stage__overlay" />
        <div className="pose-stage__hud">
          <span className="pose-stage__label">MoveNet Lightning</span>
          <span className="pose-stage__status">{status}</span>
          {error ? <span className="pose-stage__error">{error}</span> : null}
        </div>
        {error ? (
          <div className="pose-stage__fallback">
            Allow camera permissions and refresh to start pose detection.
          </div>
        ) : null}
      </div>
    </div>
  )
}
