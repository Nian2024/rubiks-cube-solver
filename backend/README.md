# Rubik's Cube Solver — Backend (Phase 1 + Phase 2)

**Phase 1** (done): core solving engine, using manually-typed cube states.
**Phase 2** (done): photo upload + automatic sticker color detection.

## Setup (run this on your own computer — needs internet access)

```bash
cd backend
npm install
```

## Step 1: Run BOTH self-tests first

```bash
npm run test-solver
npm run test-color-detection
```

Both should end with "X passed, 0 failed." If either fails, copy the full
output and send it to me — I'll fix the code immediately.

Note: `test-color-detection` generates its own synthetic test image with
known colors (no real photo needed) — it proves the detection MATH works
correctly, separate from real-world lighting concerns.

## Step 2: Start the server

```bash
npm start
```

## Step 3: Test with a REAL photo

**Framing matters a lot — read this first.** The detection assumes your
photo is a **tight crop of just the cube face**, edge-to-edge, like this:

```
GOOD (fills the frame):          BAD (background visible):
┌─────────────────┐              ┌─────────────────┐
│■ ■ ■ ■ ■ ■ ■ ■ ■│              │   (thumb/hand)   │
│■ ■ ■ ■ ■ ■ ■ ■ ■│              │  ┌─────────────┐ │
│■ ■ ■ ■ ■ ■ ■ ■ ■│              │  │■ ■ ■ ■ ■ ■ ■│ │
└─────────────────┘              │  │■ ■ ■ ■ ■ ■ ■│ │
                                  │  └─────────────┘ │
                                  │   (table/wood)    │
                                  └─────────────────┘
```

We proved this in testing: a real cube photo with a bit of table visible
below the cube caused the bottom row to be misread (sampling landed on
the table, not the stickers) — while the top two rows, which filled the
frame properly, were detected with 100% accuracy. So framing, not lighting,
is the main thing to get right.

**Tips for a good photo:**
- Get close enough that the 9 stickers fill almost the entire frame
- No table, background, fingers, or other cube faces visible
- Reasonably straight-on (not a steep angle)
- Decent, even lighting (avoid harsh shadows/glare)
- If your camera app supports a square crop/grid overlay, use it

Once you have a tightly-framed photo:

```bash
curl -X POST http://localhost:5000/api/detect-face-colors \
  -F "image=@/path/to/your/photo.jpg"
```

You'll get back something like:
```json
{
  "grid": [["white","red","blue"],["orange","white","green"],["yellow","red","white"]],
  "debug": [[{"rgb":{"r":230,"g":225,"b":220},"hsv":{"h":40,"s":0.04,"v":0.9}}, ...]]
}
```

**Check the "grid" against your actual cube face.** If any sticker is
wrong, look at its "debug" entry (the rgb/hsv values) and send it to me —
I can retune the color thresholds in `colorDetection.js` precisely using
those numbers, without guessing.

## Step 4: Solve from all 6 photos at once

```bash
curl -X POST http://localhost:5000/api/solve-from-photos \
  -F "U=@/path/to/up.jpg" \
  -F "R=@/path/to/right.jpg" \
  -F "F=@/path/to/front.jpg" \
  -F "D=@/path/to/down.jpg" \
  -F "L=@/path/to/left.jpg" \
  -F "B=@/path/to/back.jpg"
```

Returns the solution AND the detected colors for every face (useful for
debugging if something looks wrong, even when there's an error).

## Photo orientation (important!)

See the big comment block at the top of `faceletMapping.js` for the full
explanation of how each face must be oriented when you photograph it, and
the recommended shooting order (F, R, B, L, U, D).

## What's next (Phase 3 preview)

Phase 3 replaces curl/Postman with a real React frontend: camera capture
UI with on-screen guides for each face, live preview, and a results screen
showing the solution — plus (Phase 4) a 3D animated cube playing the moves.

## Files in this folder

| File                      | Purpose                                                  |
|----------------------------|-----------------------------------------------------------|
| `index.js`                | Express server — all API endpoints                        |
| `solver.js`                | Wraps the `cubejs` solving library                        |
| `faceletMapping.js`       | Converts color grids <-> cubejs's facelet string           |
| `colorDetection.js`       | Detects sticker colors from a photo (HSV-based)            |
| `test-solver.js`          | Self-test for the solving engine                           |
| `test-color-detection.js` | Self-test for color detection (synthetic image)            |
| `package.json`            | Dependencies                                                |
