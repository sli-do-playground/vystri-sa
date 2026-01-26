import { useEffect, useRef, useState } from 'react'
import * as poseDetection from '@tensorflow-models/pose-detection'
import * as tf from '@tensorflow/tfjs'
import './pose.css'

const MIN_KEYPOINT_SCORE = 0.35
const MODEL_LABEL = 'MoveNet MultiPose Lightning'
const KEYPOINT_INDEX = poseDetection.util.getKeypointIndexByName(
  poseDetection.SupportedModels.MoveNet
)

const LEFT_ELBOW = KEYPOINT_INDEX['left_elbow']
const RIGHT_ELBOW = KEYPOINT_INDEX['right_elbow']
const LEFT_WRIST = KEYPOINT_INDEX['left_wrist']
const RIGHT_WRIST = KEYPOINT_INDEX['right_wrist']
const LEFT_SHOULDER = KEYPOINT_INDEX['left_shoulder']
const RIGHT_SHOULDER = KEYPOINT_INDEX['right_shoulder']
const LEFT_HIP = KEYPOINT_INDEX['left_hip']
const RIGHT_HIP = KEYPOINT_INDEX['right_hip']
const NOSE = KEYPOINT_INDEX['nose']

const GAME_CONFIG = {
  hitCooldownMs: 70,
  minScale: 0.6,
  maxScale: 1.4,
  basePuckRadius: 22,
  basePaddleThickness: 16,
  baseSpeed: 300,
  maxSpeed: 620,
  speedBoost: 1.03,
}

const FLIP_HORIZONTAL = true

type PlayerSide = 'left' | 'right'

type Point = {
  x: number
  y: number
}

type HandSegment = {
  a: Point
  b: Point
  side: PlayerSide
  velocity: Point
}

type HandHistoryEntry = {
  mid: Point
  ts: number
  lastSeenAt: number
}

type GameState = {
  puck: {
    x: number
    y: number
    vx: number
    vy: number
  }
  lastHitAt: number
  score: {
    left: number
    right: number
  }
}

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

const clamp = (value: number, min: number, max: number) => {
  return Math.min(max, Math.max(min, value))
}

const toDisplayX = (x: number, width: number) => {
  return FLIP_HORIZONTAL ? width - x : x
}

const getGameScale = (width: number, height: number) => {
  const scale = Math.min(width, height) / 720
  return clamp(scale, GAME_CONFIG.minScale, GAME_CONFIG.maxScale)
}

const getPoseAnchor = (pose: poseDetection.Pose) => {
  const preferred = [LEFT_SHOULDER, RIGHT_SHOULDER, LEFT_HIP, RIGHT_HIP, NOSE]
  const candidates = preferred
    .map((index) => pose.keypoints[index])
    .filter((keypoint) => (keypoint?.score ?? 0) >= MIN_KEYPOINT_SCORE)
  if (candidates.length === 0) {
    const fallback = pose.keypoints.filter(
      (keypoint) => (keypoint.score ?? 0) >= MIN_KEYPOINT_SCORE
    )
    if (fallback.length === 0) {
      return null
    }
    const avg = fallback.reduce(
      (acc, keypoint) => ({
        x: acc.x + keypoint.x,
        y: acc.y + keypoint.y,
      }),
      { x: 0, y: 0 }
    )
    return { x: avg.x / fallback.length, y: avg.y / fallback.length }
  }
  const avg = candidates.reduce(
    (acc, keypoint) => ({
      x: acc.x + keypoint.x,
      y: acc.y + keypoint.y,
    }),
    { x: 0, y: 0 }
  )
  return { x: avg.x / candidates.length, y: avg.y / candidates.length }
}

const getHandSegments = (
  poses: poseDetection.Pose[],
  width: number,
  now: number,
  history: Map<string, HandHistoryEntry>
) => {
  const segments: HandSegment[] = []
  const midX = width / 2
  const seenKeys = new Set<string>()
  poses.forEach((pose) => {
    const anchor = getPoseAnchor(pose)
    if (!anchor) {
      return
    }
    const anchorX = toDisplayX(anchor.x, width)
    const side: PlayerSide = anchorX < midX ? 'left' : 'right'
    const leftElbow = pose.keypoints[LEFT_ELBOW]
    const leftWrist = pose.keypoints[LEFT_WRIST]
    const rightElbow = pose.keypoints[RIGHT_ELBOW]
    const rightWrist = pose.keypoints[RIGHT_WRIST]

    const leftScore = Math.min(leftElbow?.score ?? 0, leftWrist?.score ?? 0)
    const rightScore = Math.min(rightElbow?.score ?? 0, rightWrist?.score ?? 0)

    const hasLeft = leftScore >= MIN_KEYPOINT_SCORE
    const hasRight = rightScore >= MIN_KEYPOINT_SCORE

    if (!hasLeft && !hasRight) {
      return
    }

    let elbow: typeof leftElbow | typeof rightElbow | undefined
    let wrist: typeof leftWrist | typeof rightWrist | undefined
    if (hasLeft && hasRight) {
      if (!leftWrist || !rightWrist || !leftElbow || !rightElbow) {
        return
      }
      const leftWristX = toDisplayX(leftWrist.x, width)
      const rightWristX = toDisplayX(rightWrist.x, width)
      const leftDistance = side === 'left' ? leftWristX : width - leftWristX
      const rightDistance = side === 'left' ? rightWristX : width - rightWristX
      if (leftDistance <= rightDistance) {
        elbow = leftElbow
        wrist = leftWrist
      } else {
        elbow = rightElbow
        wrist = rightWrist
      }
    } else if (hasRight) {
      if (!rightElbow || !rightWrist) {
        return
      }
      elbow = rightElbow
      wrist = rightWrist
    } else {
      if (!leftElbow || !leftWrist) {
        return
      }
      elbow = leftElbow
      wrist = leftWrist
    }

    if (!elbow || !wrist) {
      return
    }

    const mid = { x: (elbow.x + wrist.x) / 2, y: (elbow.y + wrist.y) / 2 }
    const key = pose.id != null ? String(pose.id) : side
    seenKeys.add(key)
    const prev = history.get(key)
    let velocity = { x: 0, y: 0 }
    if (prev) {
      const dt = Math.max((now - prev.ts) / 1000, 1 / 120)
      velocity = { x: (mid.x - prev.mid.x) / dt, y: (mid.y - prev.mid.y) / dt }
    }
    history.set(key, { mid, ts: now, lastSeenAt: now })

    segments.push({
      a: { x: elbow.x, y: elbow.y },
      b: { x: wrist.x, y: wrist.y },
      side,
      velocity,
    })
  })

  for (const [key, entry] of history.entries()) {
    if (!seenKeys.has(key) && now - entry.lastSeenAt > 1200) {
      history.delete(key)
    }
  }

  return segments
}

const closestPointOnSegment = (p: Point, a: Point, b: Point) => {
  const abx = b.x - a.x
  const aby = b.y - a.y
  const abLenSq = abx * abx + aby * aby
  if (abLenSq === 0) {
    return { x: a.x, y: a.y }
  }
  const t = clamp(((p.x - a.x) * abx + (p.y - a.y) * aby) / abLenSq, 0, 1)
  return { x: a.x + abx * t, y: a.y + aby * t }
}

const resetPuck = (state: GameState, width: number, height: number) => {
  const scale = getGameScale(width, height)
  const speed = GAME_CONFIG.baseSpeed * scale
  const angle = (Math.random() * 0.5 - 0.25) * Math.PI
  const chooseToward = Math.random() > 0.5 ? 'right' : 'left'
  const direction = chooseToward === 'left' ? Math.PI + angle : angle
  state.puck.x = width / 2
  state.puck.y = height / 2
  state.puck.vx = Math.cos(direction) * speed
  state.puck.vy = Math.sin(direction) * speed
}

const updatePuck = (
  state: GameState,
  dt: number,
  width: number,
  height: number,
  segments: HandSegment[],
  now: number
) => {
  const scale = getGameScale(width, height)
  const radius = GAME_CONFIG.basePuckRadius * scale
  const paddleThickness = GAME_CONFIG.basePaddleThickness * scale

  state.puck.x += state.puck.vx * dt
  state.puck.y += state.puck.vy * dt

  if (state.puck.y - radius <= 0) {
    state.puck.y = radius
    state.puck.vy = Math.abs(state.puck.vy)
  }
  if (state.puck.y + radius >= height) {
    state.puck.y = height - radius
    state.puck.vy = -Math.abs(state.puck.vy)
  }

  const puckDisplayX = toDisplayX(state.puck.x, width)
  if (puckDisplayX + radius < 0) {
    state.score.right += 1
    resetPuck(state, width, height)
    return 'score'
  }
  if (puckDisplayX - radius > width) {
    state.score.left += 1
    resetPuck(state, width, height)
    return 'score'
  }

  if (now - state.lastHitAt < GAME_CONFIG.hitCooldownMs) {
    return 'move'
  }

  for (const segment of segments) {
    const segDx = segment.b.x - segment.a.x
    const segDy = segment.b.y - segment.a.y
    const segLen = Math.hypot(segDx, segDy)
    if (segLen < 1) {
      continue
    }
    const closest = closestPointOnSegment(state.puck, segment.a, segment.b)
    const dx = state.puck.x - closest.x
    const dy = state.puck.y - closest.y
    const dist = Math.hypot(dx, dy)
    const minDistance = radius + paddleThickness
    if (dist > minDistance) {
      continue
    }

    let nx = -segDy / segLen
    let ny = segDx / segLen
    if (dx * nx + dy * ny < 0) {
      nx = -nx
      ny = -ny
    }

    const relativeVx = state.puck.vx - segment.velocity.x
    const relativeVy = state.puck.vy - segment.velocity.y
    const relativeDot = relativeVx * nx + relativeVy * ny
    if (relativeDot >= 0) {
      continue
    }

    const bouncedVx = relativeVx - 2 * relativeDot * nx
    const bouncedVy = relativeVy - 2 * relativeDot * ny
    state.puck.vx = bouncedVx + segment.velocity.x
    state.puck.vy = bouncedVy + segment.velocity.y

    const speed = Math.hypot(state.puck.vx, state.puck.vy)
    const maxSpeed = GAME_CONFIG.maxSpeed * scale
    const boosted = Math.min(speed * GAME_CONFIG.speedBoost, maxSpeed)
    if (speed > 0) {
      const factor = boosted / speed
      state.puck.vx *= factor
      state.puck.vy *= factor
    }

    const pushX = dist === 0 ? nx : dx / dist
    const pushY = dist === 0 ? ny : dy / dist
    const pushLen = Math.hypot(pushX, pushY) || 1
    state.puck.x = closest.x + (pushX / pushLen) * (minDistance + 1)
    state.puck.y = closest.y + (pushY / pushLen) * (minDistance + 1)
    state.lastHitAt = now
    break
  }

  return 'move'
}

const drawGame = (
  canvas: HTMLCanvasElement,
  state: GameState,
  segments: HandSegment[]
) => {
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return
  }
  const width = canvas.width
  const height = canvas.height
  const scale = getGameScale(width, height)
  const radius = GAME_CONFIG.basePuckRadius * scale
  const paddleThickness = GAME_CONFIG.basePaddleThickness * scale

  ctx.clearRect(0, 0, width, height)

  ctx.save()
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)'
  ctx.lineWidth = 2
  ctx.setLineDash([10, 12])
  ctx.beginPath()
  ctx.moveTo(width / 2, 0)
  ctx.lineTo(width / 2, height)
  ctx.stroke()
  ctx.restore()

  segments.forEach((segment) => {
    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineWidth = paddleThickness * 1.4
    ctx.strokeStyle =
      segment.side === 'left'
        ? 'rgba(88, 180, 255, 0.85)'
        : 'rgba(255, 169, 92, 0.85)'
    ctx.beginPath()
    ctx.moveTo(segment.a.x, segment.a.y)
    ctx.lineTo(segment.b.x, segment.b.y)
    ctx.stroke()
    ctx.restore()
  })

  ctx.save()
  ctx.fillStyle = 'rgba(255, 248, 235, 0.95)'
  ctx.strokeStyle = 'rgba(255, 199, 140, 0.85)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(state.puck.x, state.puck.y, radius, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

export const PoseStage = () => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [status, setStatus] = useState('Initializing')
  const [error, setError] = useState<string | null>(null)
  const [score, setScore] = useState({ left: 0, right: 0 })
  const gameRef = useRef<GameState | null>(null)
  const lastTimeRef = useRef(0)
  const handHistoryRef = useRef<Map<string, HandHistoryEntry>>(new Map())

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

        setStatus(`Loading ${MODEL_LABEL}`)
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
            modelType: poseDetection.movenet.modelType.MULTIPOSE_LIGHTNING,
            enableTracking: true,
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

          const width = canvas.width
          const height = canvas.height
          const now = performance.now()
          if (!gameRef.current) {
            const state: GameState = {
              puck: { x: width / 2, y: height / 2, vx: 0, vy: 0 },
              lastHitAt: 0,
              score: { left: 0, right: 0 },
            }
            resetPuck(state, width, height)
            gameRef.current = state
            lastTimeRef.current = now
          }

          const state = gameRef.current
          if (state) {
            const dt = Math.min((now - lastTimeRef.current) / 1000, 0.05)
            lastTimeRef.current = now
            const segments = getHandSegments(
              poses,
              width,
              now,
              handHistoryRef.current
            )
            const result = updatePuck(state, dt, width, height, segments, now)
            drawGame(canvas, state, segments)
            if (result === 'score') {
              setScore({ ...state.score })
            }
          }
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
      <div
        className="pose-stage__viewport"
        data-flip={FLIP_HORIZONTAL ? 'on' : 'off'}
      >
        <video
          ref={videoRef}
          className="pose-stage__video"
          autoPlay
          playsInline
          muted
        />
        <canvas ref={canvasRef} className="pose-stage__overlay" />
        <div className="pose-stage__hud">
          <span className="pose-stage__label">{MODEL_LABEL}</span>
          <span className="pose-stage__status">{status}</span>
          <span className="pose-stage__score">
            Air hockey {score.left} : {score.right}
          </span>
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
