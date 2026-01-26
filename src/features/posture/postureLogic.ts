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
  // Balanced thresholds for natural computer posture
  if (nose && leftEar && rightEar) {
    const earCenterX = (leftEar.x + rightEar.x) / 2;
    const earCenterY = (leftEar.y + rightEar.y) / 2;

    // Head forward position (balanced)
    const headForward = Math.abs(nose.x - shoulderCenterX) / shoulderWidth;
    if (headForward > 0.35) {
      issues.push('Head too far forward');
      score -= 22;
    }

    // Head dropped too low (balanced)
    const headHeight = Math.abs(nose.y - shoulderCenterY) / shoulderWidth;
    if (headHeight < 0.38) {
      issues.push('Head dropped too low');
      score -= 18;
    }

    // Chin jutting forward (balanced)
    const chinJut = Math.abs(nose.x - earCenterX) / shoulderWidth;
    if (chinJut > 0.38) {
      issues.push('Chin jutting forward');
      score -= 18;
    }

    // Chin tucked down (balanced)
    const chinTuck = Math.abs(nose.y - earCenterY) / shoulderWidth;
    if (chinTuck < 0.12) {
      issues.push('Chin tucked too much');
      score -= 12;
    }
  }

  // CHECK 2: Shoulders rounded/slouched (PRIMARY CHECK)
  // Balanced sensitivity - catches bad posture without false positives
  if (leftEar && rightEar) {
    const earCenterX = (leftEar.x + rightEar.x) / 2;
    const earCenterY = (leftEar.y + rightEar.y) / 2;

    // Check if ears are forward of shoulders (rounded shoulders)
    // Balanced threshold
    const earsForwardX = Math.abs(earCenterX - shoulderCenterX) / shoulderWidth;

    if (earsForwardX > 0.22) {
      issues.push('Shoulders rounded forward');
      score -= 30;
    }

    // Check if shoulders are collapsed (ears too close to shoulders vertically)
    // Balanced threshold
    const earShoulderDistance = Math.abs(earCenterY - shoulderCenterY) / shoulderWidth;
    if (earShoulderDistance < 0.48) {
      issues.push('Shoulders collapsed - sit up tall');
      score -= 28;
    }
  }

  // CHECK 3: Shoulder level (one shoulder higher than other)
  // Balanced
  const shoulderTilt = Math.abs(leftShoulder.y - rightShoulder.y) / shoulderWidth;
  if (shoulderTilt > 0.15) {
    issues.push('Shoulders not level');
    score -= 18;
  }

  score = Math.max(0, score);

  return {
    score: Math.round(score),
    issues,
    isGood: score >= 78,
  };
}
