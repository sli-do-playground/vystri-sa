import { describe, expect, it } from 'vitest'
import {
  advanceRoundState,
  computeSimilarity,
  createInitialRoundState,
  normalizeKeypoints,
  normalizeToTargetScale,
  type TargetPose,
} from './mirrorMatchUtils'

const buildPose = (points: TargetPose['keypoints']): TargetPose => ({
  name: 'Test',
  keypoints: points,
})

describe('mirrorMatchUtils', () => {
  it('normalizes keypoints into display space', () => {
    const live = normalizeKeypoints(
      [
        { name: 'left_wrist', x: 25, y: 50, score: 0.9 },
        { name: 'right_wrist', x: 75, y: 150, score: 0.9 },
      ],
      100,
      200,
      false
    )

    expect(live.left_wrist?.x).toBeCloseTo(0.25, 3)
    expect(live.left_wrist?.y).toBeCloseTo(0.25, 3)
    expect(live.right_wrist?.x).toBeCloseTo(0.75, 3)
    expect(live.right_wrist?.y).toBeCloseTo(0.75, 3)
  })

  it('computes similarity of identical poses as 1', () => {
    const target = buildPose({
      left_wrist: { x: 0.2, y: 0.4 },
      right_wrist: { x: 0.8, y: 0.4 },
      left_shoulder: { x: 0.35, y: 0.3 },
      right_shoulder: { x: 0.65, y: 0.3 },
      left_hip: { x: 0.4, y: 0.6 },
      right_hip: { x: 0.6, y: 0.6 },
    })

    const live = {
      left_wrist: { x: 0.2, y: 0.4, score: 0.9 },
      right_wrist: { x: 0.8, y: 0.4, score: 0.9 },
      left_shoulder: { x: 0.35, y: 0.3, score: 0.9 },
      right_shoulder: { x: 0.65, y: 0.3, score: 0.9 },
      left_hip: { x: 0.4, y: 0.6, score: 0.9 },
      right_hip: { x: 0.6, y: 0.6, score: 0.9 },
    }

    const result = computeSimilarity(target, live)
    expect(result.similarity).toBeCloseTo(1, 4)
  })

  it('normalizes live pose scale to the target', () => {
    const target = buildPose({
      left_shoulder: { x: 0.4, y: 0.3 },
      right_shoulder: { x: 0.6, y: 0.3 },
      left_hip: { x: 0.45, y: 0.6 },
      right_hip: { x: 0.55, y: 0.6 },
    })

    const live = {
      left_shoulder: { x: 0.35, y: 0.3, score: 0.9 },
      right_shoulder: { x: 0.65, y: 0.3, score: 0.9 },
      left_hip: { x: 0.4, y: 0.6, score: 0.9 },
      right_hip: { x: 0.6, y: 0.6, score: 0.9 },
    }

    const scaled = normalizeToTargetScale(live, target, 0.3)
    expect(scaled.left_shoulder?.x).toBeCloseTo(0.4, 3)
    expect(scaled.right_shoulder?.x).toBeCloseTo(0.6, 3)
  })

  it('returns 0 when not enough keypoints are present', () => {
    const target = buildPose({
      left_wrist: { x: 0.2, y: 0.4 },
      right_wrist: { x: 0.8, y: 0.4 },
    })

    const live = {
      left_wrist: { x: 0.2, y: 0.4, score: 0.9 },
    }

    const result = computeSimilarity(target, live, {
      minKeypoints: 2,
    })
    expect(result.similarity).toBe(0)
  })

  it('ignores keypoints outside the frame', () => {
    const target = buildPose({
      left_wrist: { x: 0.2, y: 0.4 },
      right_wrist: { x: 0.8, y: 0.4 },
    })

    const live = {
      left_wrist: { x: -0.1, y: 0.4, score: 0.9 },
      right_wrist: { x: 0.8, y: 0.4, score: 0.9 },
    }

    const result = computeSimilarity(target, live, { minKeypoints: 2 })
    expect(result.similarity).toBe(0)
  })

  it('advances through countdown and success states', () => {
    const config = {
      countdownMs: 1000,
      holdDurationMs: 500,
      roundTimeMs: 4000,
      intermissionMs: 800,
      poseLostMs: 1500,
    }

    let state = createInitialRoundState()
    state = advanceRoundState(state, { now: 0, posePresent: true, similarity: 0, threshold: 0.8 }, config)
    expect(state.phase).toBe('countdown')

    state = advanceRoundState(state, { now: 1200, posePresent: true, similarity: 0.2, threshold: 0.8 }, config)
    expect(state.phase).toBe('matching')

    state = advanceRoundState(state, { now: 1500, posePresent: true, similarity: 0.9, threshold: 0.8 }, config)
    expect(state.phase).toBe('matching')

    state = advanceRoundState(state, { now: 2200, posePresent: true, similarity: 0.9, threshold: 0.8 }, config)
    expect(state.phase).toBe('success')
    expect(state.score).toBe(1)
  })
})
