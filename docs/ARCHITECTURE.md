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
- `eyesScenes` is a small library of reusable eye sequences with cooldowns.
- `eyesSceneMachine` enforces deterministic scene priority + timing.
- `EyesReactor` listens to app events and triggers the scene machine.
- `Eyes` renders the eye sprites and projects the gaze target to the nearest
  edge so the eyes stay on the frame border.

## Voice
`src/services/voice.ts` uses the Web Speech API with a default Russian, angry
persona (rate/pitch/lang hints). Use `preloadVoices()` to warm the voice list
early and `setVoiceProfile()` to override the voice name, locale, or intensity.
Replace it with Eleven Labs or another provider when ready.

## App events
`src/services/events.ts` provides a typed app-level event bus for vision and
feature signals. Use `src/contracts/vision.ts` for shared event payloads.

## Debugging
The on-screen debug panel reads from `logStore`, `appEvents`, and the scene
machine to show live state, last events, and a timeline of scene transitions.

## Vision integration plan
Create a feature folder, for example:
- `src/features/vision` for camera and detection logic.
- `src/features/posture` for posture scoring UI.

When vision events happen, emit events through the app event bus. Example:
```
appEvents.emit({
  type: 'posture.bad',
  point: { x: 0.8, y: 0.2 },
  severity: 0.9,
  source: 'vision/posture',
})
```

## API sharing guidelines
- Expose a small API from each feature with `src/features/<feature>/api.ts` or
  `index.ts` so other teams can call it cleanly.
- Keep React UI concerns in feature components and share only typed functions.
- Document new APIs in `docs/` so everyone knows how to call them.
