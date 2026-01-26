import { useEffect, useMemo, useRef, useState } from 'react'
import * as poseDetection from '@tensorflow-models/pose-detection'
import './mirror-match.css'
import { TARGET_POSES } from './poses'
import {
  MIRROR_MATCH_CONFIG,
  applyPoseOffset,
  advanceRoundState,
  clamp,
  computeSimilarity,
  createInitialRoundState,
  getDifficultyConfig,
  getPoseAnchor,
  isPointInFrame,
  mirrorTargetPose,
  normalizeKeypoints,
  normalizeToTargetScale,
  pickPoseIndex,
  smoothValue,
  type KeypointLike,
  type LivePose,
  type PoseKeypointName,
  type PosePoint,
  type PoseOffset,
} from './mirrorMatchUtils'
import {
  MODEL_LABEL,
  createMoveNetDetector,
  ensureTfBackend,
} from '../../services/poseDetector'

const FLIP_HORIZONTAL = true
const MIN_KEYPOINT_SCORE = MIRROR_MATCH_CONFIG.minKeypointScore

const KEYPOINT_INDEX = poseDetection.util.getKeypointIndexByName(
  poseDetection.SupportedModels.MoveNet
)

const KEYPOINT_NAME_BY_INDEX: Record<number, PoseKeypointName> = {}
Object.entries(KEYPOINT_INDEX).forEach(([name, index]) => {
  KEYPOINT_NAME_BY_INDEX[index] = name as PoseKeypointName
})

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

const getPoseConfidence = (pose: poseDetection.Pose) => {
  if (!pose.keypoints.length) {
    return 0
  }
  const sum = pose.keypoints.reduce(
    (acc, keypoint) => acc + (keypoint.score ?? 0),
    0
  )
  return sum / pose.keypoints.length
}

const pickPrimaryPose = (poses: poseDetection.Pose[]) => {
  if (poses.length === 0) {
    return null
  }
  return poses.reduce((best, pose) => {
    if (!best) {
      return pose
    }
    return getPoseConfidence(pose) > getPoseConfidence(best) ? pose : best
  }, null as poseDetection.Pose | null)
}

const toKeypointLikes = (pose: poseDetection.Pose) => {
  const keypoints: KeypointLike[] = []
  pose.keypoints.forEach((keypoint, index) => {
    const name =
      (keypoint.name as PoseKeypointName | undefined) ??
      KEYPOINT_NAME_BY_INDEX[index]
    if (!name) {
      return
    }
    keypoints.push({
      name,
      x: keypoint.x,
      y: keypoint.y,
      score: keypoint.score ?? 0,
    })
  })
  return keypoints
}

const getVisibleKeypoints = (pose: LivePose) => {
  return Object.values(pose).filter(
    (keypoint) =>
      keypoint &&
      keypoint.score >= MIN_KEYPOINT_SCORE &&
      isPointInFrame(keypoint)
  ).length
}

const toCanvasPoint = (
  point: PosePoint,
  width: number,
  height: number
): PosePoint => {
  const x = (FLIP_HORIZONTAL ? 1 - point.x : point.x) * width
  const y = point.y * height
  return { x, y }
}

const drawPose = (
  ctx: CanvasRenderingContext2D,
  pose: LivePose | Record<PoseKeypointName, PosePoint>,
  {
    width,
    height,
    strokeStyle,
    lineWidth,
    pointRadius,
    minScore,
    alpha,
  }: {
    width: number
    height: number
    strokeStyle: string
    lineWidth: number
    pointRadius: number
    minScore: number
    alpha: number
  }
) => {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.strokeStyle = strokeStyle
  ctx.lineWidth = lineWidth
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  ADJACENT_PAIRS.forEach(([a, b]) => {
    const nameA = KEYPOINT_NAME_BY_INDEX[a]
    const nameB = KEYPOINT_NAME_BY_INDEX[b]
    if (!nameA || !nameB) {
      return
    }
    const pointA = pose[nameA]
    const pointB = pose[nameB]
    if (!pointA || !pointB) {
      return
    }
    if (!isPointInFrame(pointA) || !isPointInFrame(pointB)) {
      return
    }
    const scoreA = 'score' in pointA ? pointA.score : 1
    const scoreB = 'score' in pointB ? pointB.score : 1
    if (scoreA < minScore || scoreB < minScore) {
      return
    }
    const canvasA = toCanvasPoint(pointA, width, height)
    const canvasB = toCanvasPoint(pointB, width, height)
    ctx.beginPath()
    ctx.moveTo(canvasA.x, canvasA.y)
    ctx.lineTo(canvasB.x, canvasB.y)
    ctx.stroke()
  })

  ctx.fillStyle = strokeStyle
  const entries = Object.entries(pose) as [
    PoseKeypointName,
    PosePoint | LivePose[PoseKeypointName] | undefined,
  ][]
  entries.forEach(([, point]) => {
    if (!point) {
      return
    }
    if (!isPointInFrame(point)) {
      return
    }
    const score = 'score' in point ? point.score : 1
    if (score < minScore) {
      return
    }
    const canvasPoint = toCanvasPoint(point, width, height)
    ctx.beginPath()
    ctx.arc(canvasPoint.x, canvasPoint.y, pointRadius, 0, Math.PI * 2)
    ctx.fill()
  })

  ctx.restore()
}

export const MirrorMatchStage = () => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [status, setStatus] = useState('Initializing')
  const [error, setError] = useState<string | null>(null)
  const [hud, setHud] = useState({
    phase: 'idle',
    score: 0,
    streak: 0,
    round: 1,
    target: TARGET_POSES[0].name,
    match: 0,
    hold: 0,
    timeLeft: 0,
    countdown: 0,
    difficulty: 1,
    posePresent: false,
    mirrorMode: true,
    calibrated: false,
  })

  const mirrorModeRef = useRef(true)
  const calibrationOffsetRef = useRef<PoseOffset>({ x: 0, y: 0 })
  const lastAnchorRef = useRef<PosePoint | null>(null)
  const gameRef = useRef({
    state: createInitialRoundState(),
    targetIndex: 0,
    smoothedMatch: 0,
    lastUiUpdate: 0,
    posePresent: false,
  })

  useEffect(() => {
    mirrorModeRef.current = hud.mirrorMode
  }, [hud.mirrorMode])

  useEffect(() => {
    let active = true
    let detector: poseDetection.PoseDetector | null = null
    let rafId: number | null = null
    let stream: MediaStream | null = null
    let videoElement: HTMLVideoElement | null = null

    const setup = async () => {
      const video = videoRef.current
      const canvas = canvasRef.current
      if (!video || !canvas) {
        return
      }
      videoElement = video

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
        const backend = await ensureTfBackend()
        detector = await createMoveNetDetector()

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
          const primaryPose = pickPrimaryPose(poses)

          const width = canvas.width
          const height = canvas.height
          const now = performance.now()
          const game = gameRef.current
          const state = game.state

          let livePose: LivePose | null = null
          let posePresent = false
          let anchor: PosePoint | null = null

          if (primaryPose) {
            const keypoints = toKeypointLikes(primaryPose)
            livePose = normalizeKeypoints(
              keypoints,
              width,
              height,
              FLIP_HORIZONTAL
            )
            const visibleCount = getVisibleKeypoints(livePose)
            posePresent = visibleCount >= MIRROR_MATCH_CONFIG.minKeypointsRequired
            anchor = getPoseAnchor(livePose, MIN_KEYPOINT_SCORE)
          }

          game.posePresent = posePresent
          if (anchor) {
            lastAnchorRef.current = anchor
          }

          const difficulty = getDifficultyConfig(state.score)
          const roundConfig = {
            countdownMs: MIRROR_MATCH_CONFIG.countdownMs,
            holdDurationMs: MIRROR_MATCH_CONFIG.holdDurationMs,
            roundTimeMs: difficulty.roundTimeMs,
            intermissionMs: MIRROR_MATCH_CONFIG.intermissionMs,
            poseLostMs: MIRROR_MATCH_CONFIG.poseLostMs,
          }

          let similarity = 0
          if (livePose && posePresent) {
            const offsetPose = applyPoseOffset(
              livePose,
              calibrationOffsetRef.current
            )
            const baseTarget = TARGET_POSES[game.targetIndex]
            const targetPose = mirrorModeRef.current
              ? mirrorTargetPose(baseTarget)
              : baseTarget
            const scaledPose = normalizeToTargetScale(
              offsetPose,
              targetPose,
              MIN_KEYPOINT_SCORE
            )
            const result = computeSimilarity(targetPose, scaledPose, {
              minScore: MIN_KEYPOINT_SCORE,
            })
            similarity = result.similarity
            game.smoothedMatch = smoothValue(
              game.smoothedMatch,
              similarity,
              MIRROR_MATCH_CONFIG.smoothing
            )
          } else {
            game.smoothedMatch = smoothValue(
              game.smoothedMatch,
              0,
              MIRROR_MATCH_CONFIG.smoothing
            )
          }

          const prevPhase = state.phase
          game.state = advanceRoundState(
            state,
            {
              now,
              posePresent,
              similarity: game.smoothedMatch,
              threshold: difficulty.threshold,
            },
            roundConfig
          )

          if (game.state.phase === 'countdown' && prevPhase !== 'countdown') {
            const nextIndex = pickPoseIndex(
              TARGET_POSES,
              game.targetIndex,
              difficulty.level
            )
            game.targetIndex = nextIndex
          }

          const activeTarget = mirrorModeRef.current
            ? mirrorTargetPose(TARGET_POSES[game.targetIndex])
            : TARGET_POSES[game.targetIndex]

          const ctx = canvas.getContext('2d')
          if (ctx) {
            ctx.clearRect(0, 0, width, height)

            drawPose(ctx, activeTarget.keypoints as Record<PoseKeypointName, PosePoint>, {
              width,
              height,
              strokeStyle: 'rgba(255, 255, 255, 0.45)',
              lineWidth: 4,
              pointRadius: 5,
              minScore: 0,
              alpha: 0.8,
            })

            if (livePose) {
              const highlight = game.state.phase === 'success'
              drawPose(ctx, livePose, {
                width,
                height,
                strokeStyle: highlight
                  ? 'rgba(110, 255, 210, 0.95)'
                  : 'rgba(96, 214, 255, 0.9)',
                lineWidth: 4,
                pointRadius: 5,
                minScore: MIN_KEYPOINT_SCORE,
                alpha: 1,
              })
            }
          }

          if (now - game.lastUiUpdate >= MIRROR_MATCH_CONFIG.uiUpdateMs) {
            const nextState = game.state
            const phase = nextState.phase
            const matchScore = clamp(game.smoothedMatch, 0, 1)
            const countdown =
              phase === 'countdown'
                ? Math.max(
                    0,
                    Math.ceil(
                      (roundConfig.countdownMs -
                        (now - nextState.countdownStartedAt)) /
                        1000
                    )
                  )
                : 0
            const timeLeft =
              phase === 'matching'
                ? Math.max(
                    0,
                    (roundConfig.roundTimeMs -
                      (now - nextState.matchStartedAt)) /
                      1000
                  )
                : 0
            setHud((prev) => ({
              ...prev,
              phase,
              score: nextState.score,
              streak: nextState.streak,
              round: nextState.round,
              target: activeTarget.name,
              match: matchScore,
              hold: nextState.holdProgress,
              timeLeft,
              countdown,
              difficulty: difficulty.level,
              posePresent,
              calibrated: prev.calibrated,
            }))
            game.lastUiUpdate = now
          }

          rafId = requestAnimationFrame(render)
        }

        render()
      } catch (err) {
        if (!active) {
          return
        }
        const message =
          err instanceof Error ? err.message : 'Camera access failed.'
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
      if (videoElement) {
        videoElement.srcObject = null
      }
    }
  }, [])

  const statusLabel = useMemo(() => {
    if (error) {
      return 'Camera error'
    }
    if (!hud.posePresent) {
      return 'Step into frame'
    }
    if (hud.phase === 'countdown') {
      return `Get ready (${hud.countdown})`
    }
    if (hud.phase === 'matching') {
      return `Match now (${hud.timeLeft.toFixed(1)}s)`
    }
    if (hud.phase === 'success') {
      return 'Matched!'
    }
    if (hud.phase === 'fail') {
      return 'Time up'
    }
    return 'Waiting'
  }, [error, hud])

  const handleToggleMirror = () => {
    setHud((prev) => ({ ...prev, mirrorMode: !prev.mirrorMode }))
  }

  const handleCalibrate = () => {
    const anchor = lastAnchorRef.current
    if (!anchor) {
      return
    }
    calibrationOffsetRef.current = {
      x: 0.5 - anchor.x,
      y: 0.5 - anchor.y,
    }
    setHud((prev) => ({ ...prev, calibrated: true }))
  }

  const handleResetCalibration = () => {
    calibrationOffsetRef.current = { x: 0, y: 0 }
    setHud((prev) => ({ ...prev, calibrated: false }))
  }

  return (
    <div className="mirror-match">
      <div
        className="mirror-match__viewport"
        data-flip={FLIP_HORIZONTAL ? 'on' : 'off'}
        data-phase={hud.phase}
      >
        <video
          ref={videoRef}
          className="mirror-match__video"
          autoPlay
          playsInline
          muted
        />
        <canvas ref={canvasRef} className="mirror-match__overlay" />
        <div className="mirror-match__hud">
          <span className="mirror-match__label">{MODEL_LABEL}</span>
          <span className="mirror-match__engine">{status}</span>
          <span className="mirror-match__status">{statusLabel}</span>
          <div className="mirror-match__stats">
            <span>Score {hud.score}</span>
            <span>Streak {hud.streak}</span>
            <span>Round {hud.round}</span>
          </div>
          <div className="mirror-match__target">
            Target: <strong>{hud.target}</strong>
          </div>
          <div className="mirror-match__difficulty">
            Difficulty {hud.difficulty}
          </div>
          <div className="mirror-match__meter">
            <div
              className="mirror-match__meter-fill"
              style={{ width: `${Math.round(hud.match * 100)}%` }}
            />
            <span className="mirror-match__meter-label">
              Match {Math.round(hud.match * 100)}%
            </span>
          </div>
          <div className="mirror-match__hold">
            Hold {Math.round(hud.hold * 100)}%
          </div>
          <div className="mirror-match__controls">
            <button type="button" onClick={handleToggleMirror}>
              Mirror {hud.mirrorMode ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={handleCalibrate}
              disabled={!hud.posePresent}
            >
              Calibrate
            </button>
            <button
              type="button"
              onClick={handleResetCalibration}
              disabled={!hud.calibrated}
            >
              Reset
            </button>
          </div>
          {hud.calibrated ? (
            <span className="mirror-match__calibrated">Calibrated</span>
          ) : null}
          {error ? <span className="mirror-match__error">{error}</span> : null}
        </div>
        {error ? (
          <div className="mirror-match__fallback">
            Allow camera permissions and refresh to start pose detection.
          </div>
        ) : null}
      </div>
    </div>
  )
}
