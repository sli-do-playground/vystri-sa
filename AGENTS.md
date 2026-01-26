# AGENTS.md

This repo is the shared hackathon workspace for the meeting-room screen character.
The UI shows a large content stage (slides/video/meeting feed) wrapped by a
personality frame with animated eyes that react to vision events.

## Project goals
- Keep the frame + eyes always visible around the content area.
- Allow vision features to trigger eyes mood, gaze, and speech internally.
- Keep the codebase friendly for multiple teammates working in parallel.

## Collaboration rules
- Own your feature folder. Avoid editing other features without a quick heads-up.
- Keep shared surfaces minimal: `src/App.tsx`, `src/features/frame`, and `src/services`.
- AGENTS.md is the single source of truth. Update it for new rules or breaking changes.
- Document new APIs or breaking changes in `docs/` (start with `docs/CONTRACTS.md`).
- Pull before starting work and push small changes often to surface conflicts early.

## Where to work
- Eyes + emotions: `src/features/eyes`
- Frame and stage layout: `src/features/frame`
- Shared services (voice, data clients): `src/services`
- Docs: `docs/`

If you add a new feature (vision, cleanup detection, posture scoring), create
`src/features/<feature>` and export a small API from there.

## Internal API pattern (eyes)
- Use the internal command bus for eyes from anywhere in the React app:
  - `import { eyesBus } from './features/eyes'`
  - `eyesBus.emit({ type: 'mood', mood: 'angry' })`
  - `eyesBus.emit({ type: 'focus', point: { x: 0.1, y: 0.5 } })`
  - `eyesBus.emit({ type: 'speak', text: 'Clean up, you fools!' })`
- Coordinates are normalized 0..1 across the stage (top-left is 0,0).
- React components can also use `useEyes()` for direct control.
 - Prefer `eyesScenes.*` for reusable sequences and cooldowns.

## Shared events
- Use `appEvents.emit(...)` with contracts from `src/contracts/vision.ts`.
- `EyesReactor` listens to these events and triggers eye scenes.

## Development
- Install: `npm install`
- Run: `npm run dev`
- Sample controls: visible by default. Add `?no-controls` to hide.
- Debug panel includes live state, last events, and a scene timeline.
- If `agent-browser` is installed, use it to test changes (screenshots + basic flows) before approving or iterating.

## Project status
- Frame + eyes scaffolded.
- Vision integrations will plug in via feature folders and `eyesBus`.
