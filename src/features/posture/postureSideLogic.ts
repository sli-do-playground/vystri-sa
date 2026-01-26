import type { Pose } from '@tensorflow-models/pose-detection';

const MIN_CONFIDENCE = 0.3;

export interface PostureResult {
  score: number; // 0-100
  issues: string[];
  isGood: boolean;
}

/**
 * Side-view posture analysis - simpler and more accurate
 * From the side, we can clearly see head, neck, shoulder, and spine alignment
 */
export function analyzePostureSide(pose: Pose): PostureResult {
  const issues: string[] = [];

  // Get keypoints
  const getPoint = (name: string) => {
    const kp = pose.keypoints.find(k => k.name === name);
    return kp && kp.score && kp.score >= MIN_CONFIDENCE ? kp : null;
  };

  const nose = getPoint('nose');
  const leftShoulder = getPoint('left_shoulder');
  const rightShoulder = getPoint('right_shoulder');
  const leftHip = getPoint('left_hip');
  const rightHip = getPoint('right_hip');
  const leftEar = getPoint('left_ear');
  const rightEar = getPoint('right_ear');

  // Use whichever side is visible (left or right)
  const shoulder = leftShoulder || rightShoulder;
  const hip = leftHip || rightHip;
  const ear = leftEar || rightEar;

  if (!shoulder) {
    return { score: 0, issues: ['Cannot detect shoulder'], isGood: false };
  }

  let score = 100;

  // SIDE VIEW CHECK 1: Head forward of shoulders
  // In good posture, ear should be roughly aligned with shoulder (vertically)
  if (ear && nose) {
    // Use ear if available (more accurate), otherwise use nose
    const headX = ear.x;
    const shoulderX = shoulder.x;

    const forwardDistance = Math.abs(headX - shoulderX);
    const referenceDistance = Math.abs(nose.y - shoulder.y); // Use vertical distance as reference

    if (referenceDistance > 0) {
      const forwardRatio = forwardDistance / referenceDistance;

      if (forwardRatio > 0.25) {
        issues.push('Head too far forward');
        score -= 35;
      } else if (forwardRatio > 0.15) {
        issues.push('Head slightly forward');
        score -= 20;
      }
    }
  }

  // SIDE VIEW CHECK 2: Shoulders forward of hips (slouching)
  // In good posture, shoulder should be roughly aligned with hip (vertically)
  if (hip) {
    const shoulderX = shoulder.x;
    const hipX = hip.x;

    const shoulderForward = Math.abs(shoulderX - hipX);
    const torsoLength = Math.abs(shoulder.y - hip.y);

    if (torsoLength > 0) {
      const slouch = shoulderForward / torsoLength;

      if (slouch > 0.30) {
        issues.push('Severe slouching');
        score -= 40;
      } else if (slouch > 0.20) {
        issues.push('Shoulders slouched forward');
        score -= 25;
      } else if (slouch > 0.12) {
        issues.push('Slight slouch');
        score -= 15;
      }
    }
  }

  // SIDE VIEW CHECK 3: Overall alignment (head-shoulder-hip)
  // Check if they form a relatively straight vertical line
  if (nose && hip) {
    const headX = nose.x;
    const shoulderX = shoulder.x;
    const hipX = hip.x;

    // Check if head, shoulder, hip are aligned
    const headShoulderDiff = Math.abs(headX - shoulderX);
    const shoulderHipDiff = Math.abs(shoulderX - hipX);
    const totalHeight = Math.abs(nose.y - hip.y);

    if (totalHeight > 0) {
      const alignmentRatio = (headShoulderDiff + shoulderHipDiff) / totalHeight;

      if (alignmentRatio > 0.50) {
        issues.push('Poor overall posture');
        score -= 20;
      }
    }
  }

  score = Math.max(0, score);

  return {
    score: Math.round(score),
    issues,
    isGood: score >= 85,
  };
}
