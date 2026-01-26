export const POSE_KEYPOINT_NAMES = [
  'nose',
  'left_eye',
  'right_eye',
  'left_ear',
  'right_ear',
  'left_shoulder',
  'right_shoulder',
  'left_elbow',
  'right_elbow',
  'left_wrist',
  'right_wrist',
  'left_hip',
  'right_hip',
  'left_knee',
  'right_knee',
  'left_ankle',
  'right_ankle',
] as const

export type PoseKeypointName = (typeof POSE_KEYPOINT_NAMES)[number]

export type PosePoint = {
  x: number
  y: number
}

export type KeypointLike = {
  name: PoseKeypointName
  x: number
  y: number
  score?: number | null
}

export type LiveKeypoint = PosePoint & {
  score: number
}

export type LivePose = Partial<Record<PoseKeypointName, LiveKeypoint>>

export type TargetPose = {
  name: string
  keypoints: Partial<Record<PoseKeypointName, PosePoint>>
  weights?: Partial<Record<PoseKeypointName, number>>
  difficulty?: 1 | 2 | 3
}

export type PoseOffset = {
  x: number
  y: number
}

export const MIRROR_MATCH_CONFIG = {
  minKeypointScore: 0.35,
  minKeypointsRequired: 5,
  matchThreshold: 0.78,
  maxDistance: 0.38,
  holdDurationMs: 400,
  countdownMs: 2000,
  roundTimeMs: 8000,
  intermissionMs: 900,
  poseLostMs: 2000,
  smoothing: 0.35,
  uiUpdateMs: 120,
} as const

export const DEFAULT_WEIGHTS: Partial<Record<PoseKeypointName, number>> = {
  left_shoulder: 1.2,
  right_shoulder: 1.2,
  left_hip: 1.1,
  right_hip: 1.1,
  left_wrist: 1.15,
  right_wrist: 1.15,
  left_elbow: 1.05,
  right_elbow: 1.05,
  left_knee: 1,
  right_knee: 1,
  left_ankle: 0.9,
  right_ankle: 0.9,
  nose: 0.9,
}

const LEFT_RIGHT_SWAP: Partial<Record<PoseKeypointName, PoseKeypointName>> = {
  left_eye: 'right_eye',
  right_eye: 'left_eye',
  left_ear: 'right_ear',
  right_ear: 'left_ear',
  left_shoulder: 'right_shoulder',
  right_shoulder: 'left_shoulder',
  left_elbow: 'right_elbow',
  right_elbow: 'left_elbow',
  left_wrist: 'right_wrist',
  right_wrist: 'left_wrist',
  left_hip: 'right_hip',
  right_hip: 'left_hip',
  left_knee: 'right_knee',
  right_knee: 'left_knee',
  left_ankle: 'right_ankle',
  right_ankle: 'left_ankle',
}

export const clamp = (value: number, min: number, max: number) => {
  return Math.min(max, Math.max(min, value))
}

export const isPointInFrame = (point: PosePoint) => {
  return point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1
}

export const smoothValue = (prev: number, next: number, alpha: number) => {
  return prev + (next - prev) * clamp(alpha, 0, 1)
}

export const normalizeKeypoints = (
  keypoints: KeypointLike[],
  width: number,
  height: number,
  flipHorizontal: boolean
): LivePose => {
  const result: LivePose = {}
  const safeWidth = width === 0 ? 1 : width
  const safeHeight = height === 0 ? 1 : height

  keypoints.forEach((keypoint) => {
    const xNorm = keypoint.x / safeWidth
    const yNorm = keypoint.y / safeHeight
    const xDisplay = flipHorizontal ? 1 - xNorm : xNorm
    const inFrame = xNorm >= 0 && xNorm <= 1 && yNorm >= 0 && yNorm <= 1
    const score = inFrame ? (keypoint.score ?? 0) : 0
    result[keypoint.name] = {
      x: xDisplay,
      y: yNorm,
      score,
    }
  })

  return result
}

export const applyPoseOffset = (pose: LivePose, offset: PoseOffset) => {
  const adjusted: LivePose = {}
  Object.entries(pose).forEach(([name, keypoint]) => {
    if (!keypoint) {
      return
    }
    adjusted[name as PoseKeypointName] = {
      x: keypoint.x + offset.x,
      y: keypoint.y + offset.y,
      score: keypoint.score,
    }
  })
  return adjusted
}

export const getPoseAnchor = (pose: LivePose, minScore = 0): PosePoint | null => {
  const preferred: PoseKeypointName[] = [
    'left_shoulder',
    'right_shoulder',
    'left_hip',
    'right_hip',
    'nose',
  ]
  const points: PosePoint[] = []
  preferred.forEach((name) => {
    const keypoint = pose[name]
    if (!keypoint) {
      return
    }
    if (keypoint.score < minScore) {
      return
    }
    if (!isPointInFrame(keypoint)) {
      return
    }
    points.push({ x: keypoint.x, y: keypoint.y })
  })
  if (points.length === 0) {
    const fallback = Object.values(pose).filter(
      (keypoint) =>
        keypoint &&
        keypoint.score >= minScore &&
        isPointInFrame(keypoint)
    )
    if (fallback.length === 0) {
      return null
    }
    const totalFallback = fallback.reduce(
      (acc, point) => ({ x: acc.x + point.x, y: acc.y + point.y }),
      { x: 0, y: 0 }
    )
    return {
      x: totalFallback.x / fallback.length,
      y: totalFallback.y / fallback.length,
    }
  }
  const total = points.reduce(
    (acc, point) => ({ x: acc.x + point.x, y: acc.y + point.y }),
    { x: 0, y: 0 }
  )
  return { x: total.x / points.length, y: total.y / points.length }
}

export const mirrorTargetPose = (pose: TargetPose): TargetPose => {
  const mirrored: TargetPose = {
    ...pose,
    keypoints: {},
  }
  Object.entries(pose.keypoints).forEach(([name, point]) => {
    if (!point) {
      return
    }
    const swap = LEFT_RIGHT_SWAP[name as PoseKeypointName]
    const targetName = (swap ?? name) as PoseKeypointName
    mirrored.keypoints[targetName] = {
      x: clamp(1 - point.x, 0, 1),
      y: point.y,
    }
  })
  if (pose.weights) {
    const mirroredWeights: Partial<Record<PoseKeypointName, number>> = {}
    Object.entries(pose.weights).forEach(([name, weight]) => {
      if (weight == null) {
        return
      }
      const swap = LEFT_RIGHT_SWAP[name as PoseKeypointName]
      const targetName = (swap ?? name) as PoseKeypointName
      mirroredWeights[targetName] = weight
    })
    mirrored.weights = mirroredWeights
  }
  return mirrored
}

export type SimilarityResult = {
  similarity: number
  matchedKeypoints: number
  averageDistance: number
}

const getPointIfValid = (
  pose: LivePose,
  name: PoseKeypointName,
  minScore: number
) => {
  const point = pose[name]
  if (!point || point.score < minScore) {
    return null
  }
  if (!isPointInFrame(point)) {
    return null
  }
  return point
}

const getTargetPoint = (pose: TargetPose, name: PoseKeypointName) => {
  return pose.keypoints[name] ?? null
}

const getDistance = (a: PosePoint, b: PosePoint) => {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

const getLivePoseScale = (pose: LivePose, minScore: number) => {
  const distances: number[] = []
  const leftShoulder = getPointIfValid(pose, 'left_shoulder', minScore)
  const rightShoulder = getPointIfValid(pose, 'right_shoulder', minScore)
  const leftHip = getPointIfValid(pose, 'left_hip', minScore)
  const rightHip = getPointIfValid(pose, 'right_hip', minScore)

  if (leftShoulder && rightShoulder) {
    return getDistance(leftShoulder, rightShoulder)
  }
  if (leftHip && rightHip) {
    return getDistance(leftHip, rightHip)
  }
  if (leftShoulder && leftHip) {
    distances.push(getDistance(leftShoulder, leftHip))
  }
  if (rightShoulder && rightHip) {
    distances.push(getDistance(rightShoulder, rightHip))
  }

  if (distances.length === 0) {
    return null
  }

  const total = distances.reduce((acc, value) => acc + value, 0)
  return total / distances.length
}

const getTargetPoseScale = (pose: TargetPose) => {
  const distances: number[] = []
  const leftShoulder = getTargetPoint(pose, 'left_shoulder')
  const rightShoulder = getTargetPoint(pose, 'right_shoulder')
  const leftHip = getTargetPoint(pose, 'left_hip')
  const rightHip = getTargetPoint(pose, 'right_hip')

  if (leftShoulder && rightShoulder) {
    return getDistance(leftShoulder, rightShoulder)
  }
  if (leftHip && rightHip) {
    return getDistance(leftHip, rightHip)
  }
  if (leftShoulder && leftHip) {
    distances.push(getDistance(leftShoulder, leftHip))
  }
  if (rightShoulder && rightHip) {
    distances.push(getDistance(rightShoulder, rightHip))
  }

  if (distances.length === 0) {
    return null
  }

  const total = distances.reduce((acc, value) => acc + value, 0)
  return total / distances.length
}

export const normalizeToTargetScale = (
  live: LivePose,
  target: TargetPose,
  minScore: number
) => {
  const liveScale = getLivePoseScale(live, minScore)
  const targetScale = getTargetPoseScale(target)
  if (!liveScale || !targetScale || liveScale === 0) {
    return live
  }

  const ratio = targetScale / liveScale
  if (!Number.isFinite(ratio) || Math.abs(ratio - 1) < 0.001) {
    return live
  }

  const anchor = getPoseAnchor(live, minScore) ?? { x: 0.5, y: 0.5 }
  const scaled: LivePose = {}
  Object.entries(live).forEach(([name, point]) => {
    if (!point) {
      return
    }
    scaled[name as PoseKeypointName] = {
      x: anchor.x + (point.x - anchor.x) * ratio,
      y: anchor.y + (point.y - anchor.y) * ratio,
      score: point.score,
    }
  })
  return scaled
}

export const computeSimilarity = (
  target: TargetPose,
  live: LivePose,
  {
    minScore = MIRROR_MATCH_CONFIG.minKeypointScore,
    minKeypoints = MIRROR_MATCH_CONFIG.minKeypointsRequired,
    maxDistance = MIRROR_MATCH_CONFIG.maxDistance,
  }: {
    minScore?: number
    minKeypoints?: number
    maxDistance?: number
  } = {}
): SimilarityResult => {
  let totalWeight = 0
  let scoreSum = 0
  let distanceSum = 0
  let matched = 0

  Object.entries(target.keypoints).forEach(([name, point]) => {
    if (!point) {
      return
    }
    const livePoint = live[name as PoseKeypointName]
    if (!livePoint || livePoint.score < minScore) {
      return
    }
    if (!isPointInFrame(livePoint)) {
      return
    }
    const weight = target.weights?.[name as PoseKeypointName] ?? 1
    const dx = livePoint.x - point.x
    const dy = livePoint.y - point.y
    const distance = Math.hypot(dx, dy)
    const normalized = clamp(1 - distance / maxDistance, 0, 1)

    matched += 1
    totalWeight += weight
    scoreSum += normalized * weight
    distanceSum += distance
  })

  if (matched < minKeypoints || totalWeight === 0) {
    return { similarity: 0, matchedKeypoints: matched, averageDistance: 1 }
  }

  return {
    similarity: scoreSum / totalWeight,
    matchedKeypoints: matched,
    averageDistance: distanceSum / matched,
  }
}

export const pickPoseIndex = (
  poses: TargetPose[],
  lastIndex: number,
  difficulty: number,
  rng: () => number = Math.random
) => {
  const allowed = poses
    .map((pose, index) => ({ pose, index }))
    .filter((entry) => (entry.pose.difficulty ?? 1) <= difficulty)
  if (allowed.length === 0) {
    return Math.max(0, Math.min(poses.length - 1, lastIndex))
  }
  let next = allowed[Math.floor(rng() * allowed.length)].index
  if (allowed.length > 1 && next === lastIndex) {
    const currentIndex = allowed.findIndex((item) => item.index === next)
    const nextIndex = (currentIndex + 1) % allowed.length
    next = allowed[nextIndex].index
  }
  return next
}

export const getDifficultyConfig = (score: number) => {
  const base = MIRROR_MATCH_CONFIG
  const level = score < 3 ? 1 : score < 6 ? 2 : score < 10 ? 3 : 4
  const threshold = clamp(
    base.matchThreshold + (level - 1) * 0.03,
    0.74,
    0.92
  )
  const roundTimeMs = clamp(
    base.roundTimeMs - (level - 1) * 900,
    5200,
    base.roundTimeMs
  )
  return {
    level,
    threshold,
    roundTimeMs,
  }
}

export type RoundPhase = 'idle' | 'countdown' | 'matching' | 'success' | 'fail'

export type RoundState = {
  phase: RoundPhase
  score: number
  streak: number
  round: number
  phaseStartedAt: number
  countdownStartedAt: number
  matchStartedAt: number
  holdStartedAt: number | null
  lastPoseAt: number
  matchScore: number
  holdProgress: number
  lastResult: 'success' | 'fail' | null
}

export type RoundInput = {
  now: number
  posePresent: boolean
  similarity: number
  threshold: number
}

export type RoundConfig = {
  countdownMs: number
  holdDurationMs: number
  roundTimeMs: number
  intermissionMs: number
  poseLostMs: number
}

export const createInitialRoundState = (): RoundState => {
  return {
    phase: 'idle',
    score: 0,
    streak: 0,
    round: 1,
    phaseStartedAt: 0,
    countdownStartedAt: 0,
    matchStartedAt: 0,
    holdStartedAt: null,
    lastPoseAt: 0,
    matchScore: 0,
    holdProgress: 0,
    lastResult: null,
  }
}

export const advanceRoundState = (
  state: RoundState,
  input: RoundInput,
  config: RoundConfig
): RoundState => {
  const next: RoundState = { ...state }

  if (input.posePresent) {
    next.lastPoseAt = input.now
  }

  if (!input.posePresent) {
    if (
      state.phase !== 'idle' &&
      input.now - state.lastPoseAt > config.poseLostMs
    ) {
      next.phase = 'idle'
      next.phaseStartedAt = input.now
      next.holdStartedAt = null
      next.matchScore = 0
      next.holdProgress = 0
      next.lastResult = null
    }
    return next
  }

  switch (state.phase) {
    case 'idle': {
      next.phase = 'countdown'
      next.phaseStartedAt = input.now
      next.countdownStartedAt = input.now
      next.holdStartedAt = null
      next.holdProgress = 0
      next.matchScore = 0
      return next
    }
    case 'countdown': {
      if (input.now - state.phaseStartedAt >= config.countdownMs) {
        next.phase = 'matching'
        next.phaseStartedAt = input.now
        next.matchStartedAt = input.now
        next.holdStartedAt = null
        next.holdProgress = 0
        next.matchScore = 0
      }
      return next
    }
    case 'matching': {
      next.matchScore = input.similarity
      if (input.similarity >= input.threshold) {
        if (!state.holdStartedAt) {
          next.holdStartedAt = input.now
        }
        const holdElapsed =
          input.now - (state.holdStartedAt ?? input.now)
        next.holdProgress = clamp(holdElapsed / config.holdDurationMs, 0, 1)
        if (holdElapsed >= config.holdDurationMs) {
          next.phase = 'success'
          next.phaseStartedAt = input.now
          next.score = state.score + 1
          next.streak = state.streak + 1
          next.round = state.round + 1
          next.lastResult = 'success'
          return next
        }
      } else {
        next.holdStartedAt = null
        next.holdProgress = 0
      }

      if (input.now - state.matchStartedAt >= config.roundTimeMs) {
        next.phase = 'fail'
        next.phaseStartedAt = input.now
        next.round = state.round + 1
        next.streak = 0
        next.lastResult = 'fail'
        next.holdStartedAt = null
        next.holdProgress = 0
      }
      return next
    }
    case 'success':
    case 'fail': {
      if (input.now - state.phaseStartedAt >= config.intermissionMs) {
        next.phase = 'countdown'
        next.phaseStartedAt = input.now
        next.countdownStartedAt = input.now
        next.holdStartedAt = null
        next.holdProgress = 0
        next.matchScore = 0
        next.lastResult = null
      }
      return next
    }
    default:
      return next
  }
}
