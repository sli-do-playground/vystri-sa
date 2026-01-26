# Eyes API

## Overview
Use the internal command bus to drive the eyes from any feature. Commands are
normalized and run entirely inside the React app.

Import:
```
import { eyesBus } from '../features/eyes'
```

## Commands
- `mood`: change the frame + eyes mood.
- `expression`: change the eye expression preset (emoticon-style).
- `look`: move pupils to a point (normalized 0..1).
- `track`: move eyes along the frame edge toward a point (normalized 0..1).
- `focus`: set both look + track to the same point.
- `speak`: show a speech bubble and call the voice service.
- `reset`: return to default calm state.

## Examples
```
eyesBus.emit({ type: 'mood', mood: 'angry' })
eyesBus.emit({ type: 'expression', expression: 'surprised' })
eyesBus.emit({ type: 'focus', point: { x: 0.2, y: 0.7 } })
eyesBus.emit({ type: 'speak', text: 'Clean up, you fools!' })
```

## Expression presets
The built-in presets are:
`neutral`, `happy`, `sad`, `excited`, `angry`, `surprised`, `wide`, `squint`,
`sleepy`, `curious`, `confused`, `focus`.

Emoticon mapping:
- `:O` -> `surprised`
- `:)` -> `happy`
- `:(` -> `sad`
- `:D` -> `excited`
- `>:(` -> `angry`
- `^^` -> `squint`
- `O_O` -> `wide`

Use `sad` and `excited` for quick contrast beats in demos.

## Scenes (preferred)
Scenes are higher-level sequences with cooldowns. They live in
`src/features/eyes/scenes.ts` and are enforced by the deterministic scene
machine in `src/features/eyes/sceneMachine.ts`.

```
import { eyesScenes } from '../features/eyes'

eyesScenes.postureWarning({ x: 0.3, y: 0.6 })
eyesScenes.cleanupRage({ x: 0.8, y: 0.8 })
```

## Coordinates
Coordinates are normalized to the stage:
- `x: 0` is the left edge, `x: 1` is the right edge.
- `y: 0` is the top edge, `y: 1` is the bottom edge.

The eyes project the target to the nearest frame edge so they remain on the
border while still "looking" at the target.
