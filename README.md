# Meeting Room Persona Screen

A hackathon web app for a big meeting-room display with a character frame and
animated eyes. The core UI is a large, blank content stage surrounded by a
personality frame that reacts to vision events (posture, cleanup, exit).

## Quick start
```bash
npm install
npm run dev
```

Sample controls show by default. Add `?no-controls` to hide them.

## Structure
- `src/App.tsx`: App composition.
- `src/features/frame`: Frame + stage layout.
- `src/features/eyes`: Eyes, moods, and internal command bus.
- `src/services/voice.ts`: Voice stub (replace with Eleven Labs).
- `docs/`: Architecture and API notes.

## Eyes API
See `docs/EYES_API.md` for the internal command bus and examples.
Shared contracts live in `docs/CONTRACTS.md`.
