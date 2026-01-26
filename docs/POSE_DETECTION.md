# Pose Detection Stage

## Where it lives
- Feature folder: `src/features/pose`
- Entry component: `PoseStage`

## How to view it
- Run the app and open `/?app=pose` (or `/?pose`) to switch the stage content to the pose view.

## Notes
- Uses TensorFlow.js MoveNet MultiPose for real-time pose detection.
- Camera access is required; allow browser permissions when prompted.
- Air hockey overlay uses a single forearm segment (elbow → wrist) per player.
