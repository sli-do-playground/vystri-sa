# Architecture

## Overview
The app is a full-screen stage wrapped by a personality frame. The frame hosts
the eyes, mood, and voice. The content inside the stage can be swapped with
slides, video, or any other meeting visuals.

```
App
└─ Frame (mood, FX, eyes)
   └─ Stage (content area)
```

## Eyes system
- `EyesProvider` owns eyes state (mood, gaze target, speech).
- `eyesBus` is the internal command bus so any feature can trigger eyes without
  reaching into React component props.
- `Eyes` renders the eye sprites and projects the gaze target to the nearest
  edge so the eyes stay on the frame border.

## Voice
`src/services/voice.ts` currently uses the Web Speech API as a placeholder.
Replace it with Eleven Labs or another provider when ready.

## Vision integration plan
Create a feature folder, for example:
- `src/features/vision` for camera and detection logic.
- `src/features/posture` for posture scoring UI.

When vision events happen, emit commands through the eyes bus. Example:
```
eyesBus.emit({ type: 'mood', mood: 'alert' })
eyesBus.emit({ type: 'focus', point: { x: 0.8, y: 0.2 } })
eyesBus.emit({ type: 'speak', text: 'Sit up straight, friend.' })
```

## API sharing guidelines
- Expose a small API from each feature with `src/features/<feature>/api.ts` or
  `index.ts` so other teams can call it cleanly.
- Keep React UI concerns in feature components and share only typed functions.
- Document new APIs in `docs/` so everyone knows how to call them.
