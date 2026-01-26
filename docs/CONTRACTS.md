# Contracts

This file defines shared event contracts so features can communicate without
importing each other directly.

## Vision events
Emit through the app event bus:
```
import { appEvents } from '../services/events'

appEvents.emit({
  type: 'posture.bad',
  point: { x: 0.3, y: 0.6 },
  severity: 0.8,
  source: 'posture-model',
})
```

### Event list
- `posture.bad`: poor sitting posture detected.
- `posture.good`: posture improved.
- `movement.activity`: movement detected in the room.
- `movement.enter`: someone enters the room.
- `movement.exit`: someone exits the room.
- `cleanup.needed`: cleanup required after a meeting.
- `cleanup.ok`: cleanup confirmed.
- `debug.note`: add a message to the debug log.

All events are typed in `src/contracts/vision.ts`.

## Eyes control
You can drive the eyes in three ways:
- `eyesBus.emit(...)` for low-level commands (see `docs/EYES_API.md`).
- `eyesScenes.*` for higher-level sequences (preferred).
- `appEvents.emit(...)` to let the eyes reactor translate vision events.

Eyes support expression presets (emoticon-style) alongside moods. See
`docs/EYES_API.md` for available expressions.

## Design reference
Visual north star for the frame + eyes lives in `docs/DESIGN.md` with the
reference image at `docs/assets/eyes.png`.
