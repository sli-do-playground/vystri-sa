import type { Pose } from '@tensorflow-models/pose-detection';

const MIN_CONFIDENCE = 0.3;

export interface PostureResult {
  score: number; // 0-100
  issues: string[];
  isGood: boolean;
}

/**
 * Simple seated posture analysis
 * Checks: head forward, shoulders rounded, overall slouch
 */
export function analyzePosture(pose: Pose): PostureResult {
  const issues: string[] = [];

  // Get keypoints
  const getPoint = (name: string) => {
    const kp = pose.keypoints.find(k => k.name === name);
    return kp && kp.score && kp.score >= MIN_CONFIDENCE ? kp : null;
  };

  const nose = getPoint('nose');
  const leftEar = getPoint('left_ear');
  const rightEar = getPoint('right_ear');
  const leftShoulder = getPoint('left_shoulder');
  const rightShoulder = getPoint('right_shoulder');

  // Need at least shoulders
  if (!leftShoulder || !rightShoulder) {
    return { score: 0, issues: ['Cannot detect shoulders'], isGood: false };
  }

  // Calculate shoulder center
  const shoulderCenterX = (leftShoulder.x + rightShoulder.x) / 2;
  const shoulderCenterY = (leftShoulder.y + rightShoulder.y) / 2;
  const shoulderWidth = Math.abs(rightShoulder.x - leftShoulder.x);

  let score = 100;

  // CHECK 1: Head and chin position
  // More forgiving thresholds for natural computer posture
  if (nose && leftEar && rightEar) {
    const earCenterX = (leftEar.x + rightEar.x) / 2;
    const earCenterY = (leftEar.y + rightEar.y) / 2;

    // Head forward position (very forgiving)
    const headForward = Math.abs(nose.x - shoulderCenterX) / shoulderWidth;
    if (headForward > 0.28) {
      issues.push('Head too far forward');
      score -= 25;
    }

    // Head dropped too low (very forgiving - only extreme)
    const headHeight = Math.abs(nose.y - shoulderCenterY) / shoulderWidth;
    if (headHeight < 0.45) {
      issues.push('Head dropped way down');
      score -= 20;
    }

    // Chin jutting forward (very forgiving)
    const chinJut = Math.abs(nose.x - earCenterX) / shoulderWidth;
    if (chinJut > 0.32) {
      issues.push('Chin jutting forward');
      score -= 20;
    }

    // Chin tucked down (very forgiving - only extreme tuck)
    const chinTuck = Math.abs(nose.y - earCenterY) / shoulderWidth;
    if (chinTuck < 0.15) {
      issues.push('Chin tucked too much');
      score -= 15;
    }
  }

  // CHECK 2: Shoulders rounded/slouched (PRIMARY CHECK)
  // More sensitive to catch slouching
  if (leftEar && rightEar) {
    const earCenterX = (leftEar.x + rightEar.x) / 2;
    const earCenterY = (leftEar.y + rightEar.y) / 2;

    // Check if ears are forward of shoulders (rounded shoulders)
    // More sensitive threshold
    const earsForwardX = Math.abs(earCenterX - shoulderCenterX) / shoulderWidth;

    if (earsForwardX > 0.18) {
      issues.push('Shoulders rounded forward');
      score -= 35;
    }

    // Check if shoulders are collapsed (ears too close to shoulders vertically)
    // More sensitive threshold
    const earShoulderDistance = Math.abs(earCenterY - shoulderCenterY) / shoulderWidth;
    if (earShoulderDistance < 0.55) {
      issues.push('Shoulders collapsed - sit up tall');
      score -= 30;
    }
  }

  // CHECK 3: Shoulder level (one shoulder higher than other)
  // Slightly more sensitive
  const shoulderTilt = Math.abs(leftShoulder.y - rightShoulder.y) / shoulderWidth;
  if (shoulderTilt > 0.12) {
    issues.push('Shoulders not level');
    score -= 20;
  }

  score = Math.max(0, score);

  return {
    score: Math.round(score),
    issues,
    isGood: score >= 80,
  };
}
