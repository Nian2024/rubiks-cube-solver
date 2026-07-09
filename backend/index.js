/**
 * index.js
 * --------
 * Phase 1: accepts a manually-typed cube state as JSON and returns the
 * solution (POST /api/solve).
 * Phase 2: accepts photo uploads and detects sticker colors
 * (POST /api/detect-face-colors), plus a combined endpoint that detects
 * all 6 faces and solves in one call (POST /api/solve-from-photos).
 *
 * Run with: npm start
 * Test with: npm run test-solver  AND  npm run test-color-detection
 */

const express = require("express");
const cors = require("cors");
const multer = require("multer");
const { solveFromFaces, ensureSolverInitialized } = require("./solver");
const { detectFaceColors } = require("./colorDetection");
const { FACE_ORDER } = require("./faceletMapping");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: "2mb" }));

// Store uploaded images in memory (not on disk) -- fine for this use case
// since images are small and processed immediately, not persisted.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 }, // 8MB per image is plenty
});

// Warm up the solver as soon as the server starts, not on the first request,
// so the first real user doesn't have to wait for the one-time init cost.
ensureSolverInitialized();

/**
 * Health check -- confirms the server is up.
 */
app.get("/", (req, res) => {
  res.json({ status: "ok", message: "Rubik's Cube Solver API (Phase 1 + Phase 2) is running." });
});

/**
 * POST /api/solve
 * Body: {
 *   "U": [["white","white","white"], ["white","white","white"], ["white","white","white"]],
 *   "R": [[...]], "F": [[...]], "D": [[...]], "L": [[...]], "B": [[...]]
 * }
 * Each face is a 3x3 grid of color-name strings. See faceletMapping.js for
 * the exact orientation convention each grid must follow.
 *
 * Response (success): { "solution": "R U R' U' ...", "moveCount": 18 }
 * Response (error):   { "error": "human-readable message" }
 */
app.post("/api/solve", (req, res) => {
  const faces = req.body;

  if (!faces || typeof faces !== "object") {
    return res.status(400).json({ error: "Request body must be a JSON object with faces U,R,F,D,L,B." });
  }

  try {
    const { solution, moveCount } = solveFromFaces(faces);
    return res.json({ solution: solution.trim(), moveCount });
  } catch (err) {
    // These are expected, user-facing errors (bad color counts, unsolvable
    // state, etc.) -- so we return 400, not 500, and show the real message.
    return res.status(400).json({ error: err.message });
  }
});

/**
 * POST /api/detect-face-colors
 * Form-data body: a single field named "image" containing one photo of
 * one cube face.
 *
 * Response: {
 *   "grid": [["white","red","blue"], [...], [...]],
 *   "debug": [[{rgb:{...}, hsv:{...}}, ...], ...]
 * }
 * Use "debug" to troubleshoot misclassified colors -- it shows exactly
 * what RGB/HSV values were sampled for each sticker.
 */
app.post("/api/detect-face-colors", upload.single("image"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No image uploaded. Send it as form-data field "image".' });
  }
  try {
    const { grid, debug, warnings } = await detectFaceColors(req.file.buffer);
    return res.json({ grid, debug, warnings });
  } catch (err) {
    return res.status(400).json({ error: `Could not process image: ${err.message}` });
  }
});

/**
 * POST /api/solve-from-photos
 * Form-data body: 6 fields named U, R, F, D, L, B, each one photo of that
 * cube face. See faceletMapping.js for the required orientation of each
 * face when photographing.
 *
 * Response (success): {
 *   "solution": "R U R' U' ...",
 *   "moveCount": 18,
 *   "detectedFaces": { "U": [[...]], "R": [[...]], ... },
 *   "debug": { "U": [[...]], ... }
 * }
 * Response (error): { "error": "human-readable message" }
 *
 * If the error is about color counts or an unsolvable state, check
 * "detectedFaces" in a failed response (still included) against your
 * actual cube -- it tells you exactly which face was misread.
 */
const facePhotoFields = FACE_ORDER.map((face) => ({ name: face, maxCount: 1 }));

app.post("/api/solve-from-photos", upload.fields(facePhotoFields), async (req, res) => {
  const missing = FACE_ORDER.filter((face) => !req.files || !req.files[face]);
  if (missing.length > 0) {
    return res.status(400).json({
      error: `Missing photo(s) for face(s): ${missing.join(", ")}. Send all 6 as form-data fields named U,R,F,D,L,B.`,
    });
  }

  const detectedFaces = {};
  const debugInfo = {};
  const allWarnings = {};
  try {
    for (const face of FACE_ORDER) {
      const fileBuffer = req.files[face][0].buffer;
      const { grid, debug, warnings } = await detectFaceColors(fileBuffer);
      detectedFaces[face] = grid;
      debugInfo[face] = debug;
      if (warnings.length > 0) allWarnings[face] = warnings;
    }
  } catch (err) {
    return res.status(400).json({ error: `Could not process photos: ${err.message}` });
  }

  try {
    const { solution, moveCount } = solveFromFaces(detectedFaces);
    return res.json({
      solution: solution.trim(),
      moveCount,
      detectedFaces,
      debug: debugInfo,
      warnings: allWarnings,
    });
  } catch (err) {
    // Solving failed -- almost always means a color was misread. Include
    // what was detected so the user (or Claude, debugging with them) can
    // see exactly which face/sticker looks wrong.
    return res.status(400).json({
      error: err.message,
      detectedFaces,
      debug: debugInfo,
      warnings: allWarnings,
    });
  }
});

app.listen(PORT, () => {
  console.log(`Rubik's Cube Solver API listening on http://localhost:${PORT}`);
});
