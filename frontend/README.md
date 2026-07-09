# Rubik's Cube Solver — Frontend (Phase 3 + Phase 4)

A camera-capture UI for the 6 cube faces, plus a 3D animated cube that
plays out the solution move by move.

## Setup (run this on your own computer — needs internet access)

You need the **backend running at the same time** as this frontend — they're
two separate servers talking to each other.

### 1. Start the backend (in one terminal)

```bash
cd backend
npm start
```

### 2. Install and start the frontend (in a SECOND terminal)

```bash
cd frontend
npm install
npm run dev
```

(This install now also pulls in `three`, `@react-three/fiber`, and
`@react-three/drei` for the 3D animation — a bit more to download than
before, give it a moment.)

### 3. Open http://localhost:5173 in your browser, allow camera access.

## What's new in Phase 4: the 3D animation

After solving, you'll see an interactive 3D cube above the move list that
plays the solution move-by-move — drag to rotate the view, Play/Pause,
Step through one move at a time, Reset, Skip to end, and change speed.

**A deliberate design choice worth knowing about:** the 3D cube's starting
"scrambled" appearance is computed FROM the solution itself (by reversing
it), rather than from your actual photographed colors. This was a
reliability decision — it guarantees the animation is always mathematically
correct (verified with automated tests), whereas trying to map your
specific photos onto exact 3D cubie positions would be much more failure
prone and, more importantly, unlike everything else in this project, not
something I could actually test myself before handing it to you. So: the
animated cube demonstrates the SAME solution correctly, but its scrambled
starting colors won't exactly match your physical cube's scramble pattern.

The rotation math itself (`src/cubeLogic.js`) IS fully tested — it has no
camera or browser dependencies, so it could be verified with plain Node.js
automated tests before ever being wired into the 3D view, unlike the
camera capture code which needed your real-world testing.

## If something goes wrong

- **"Could not reach the backend"** — make sure `npm start` is still
  running in the backend terminal, and that it's on port 5000.
- **Camera doesn't show anything** — check your browser actually granted
  camera permission. You can also use "upload a photo instead."
- **3D view is blank/broken** — check the browser console (F12) for
  errors and send them to me; this is the one part of Phase 4 I couldn't
  visually verify myself since I don't have a browser in my environment.
- **Colors detected wrong** — check the framing tips in the backend
  README.

## Files in this folder

| File                                  | Purpose                                          |
|------------------------------------------|-------------------------------------------------------|
| `src/App.jsx`                         | Main app — manages the capture flow                    |
| `src/api.js`                          | Talks to the backend                                    |
| `src/cubeLogic.js`                    | Pure cube rotation math (tested independently)          |
| `src/components/CameraCapture.jsx`    | Live camera + square crop capture                       |
| `src/components/CubeNetProgress.jsx`  | The cube-net progress tracker (top of page)             |
| `src/components/ResultsScreen.jsx`    | Shows the solution, errors, and the 3D animation        |
| `src/components/CubeAnimation.jsx`    | The 3D animated cube (Phase 4)                          |
| `src/index.css`                       | Design tokens (colors, fonts, base styles)              |
| `src/App.css`                         | Component styles                                        |

