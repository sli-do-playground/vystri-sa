# Mirror Match

Mirror Match is a camera-driven pose game built on top of the existing
pose detection pipeline. A target pose (ghost skeleton) is shown on top of
live video; players align their body to match the target within a time limit.

## Gameplay
- A short countdown runs before each round.
- Hold the matching pose until the hold bar completes.
- Points increase with each successful match; streak resets on failure.
- Difficulty ramps up over time by reducing the match window and raising the
  similarity threshold.

## Controls (HUD)
- Mirror: toggles whether the target pose is mirrored left/right.
- Calibrate: recenters scoring around your current body position.
- Reset: clears calibration.

## Scoring
- Matching uses keypoint distances in normalized stage coordinates.
- Only keypoints above the configured confidence threshold contribute.
- A hold timer confirms stability before awarding a point.
- Live poses are scale-normalized using shoulder/hip width so players can stand
  closer or farther from the camera without penalty.
- Keypoints that fall outside the camera frame are ignored for matching.

## Key Files
- `src/features/mirror-match/MirrorMatchStage.tsx`
- `src/features/mirror-match/mirrorMatchUtils.ts`
- `src/features/mirror-match/poses.ts`

## Configuration
Adjust tuning in `MIRROR_MATCH_CONFIG` inside
`src/features/mirror-match/mirrorMatchUtils.ts`.
