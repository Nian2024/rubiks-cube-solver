/**
 * faceletMapping.js
 * ------------------
 * This file converts a "human-friendly" cube description (6 faces, each a
 * 3x3 grid of color names like "white", "red", "green"...) into the 54-char
 * string that the `cubejs` solving library expects.
 *
 * WHY THIS IS NEEDED:
 * cubejs identifies stickers by FACE LETTER (U, R, F, D, L, B), not by raw
 * color, because color schemes vary between cube brands. So we first figure
 * out which raw color belongs to which face by reading each face's CENTER
 * sticker (centers never move, so the center's color always defines that
 * face's letter). Then every other sticker gets relabeled from color -> letter.
 *
 * FACE ORDER + STICKER ORDER (must match cubejs exactly):
 * The 54-char string is built face-by-face in this order: U, R, F, D, L, B
 * Within each face, stickers are read left-to-right, top-to-bottom, as if
 * you are looking directly at that face with U (white, by default) oriented
 * "up" as much as possible. Concretely:
 *
 *   - F, B, L, R faces: hold the cube so U is up, read the 3x3 grid normally
 *     (row 0 = top row, row 2 = bottom row, left to right).
 *   - U face: tilt the cube back so you're looking straight down at the top.
 *     Row 0 (top of the grid) is the row nearest the B (back) face.
 *   - D face: tilt the cube to look straight up at the bottom.
 *     Row 0 (top of the grid) is the row nearest the F (front) face.
 *
 * PHOTO-TAKING PROTOCOL (so your grids are always consistent):
 * 1. Pick ANY face to be "Front" and hold the cube with a fixed orientation.
 * 2. Photograph faces in this order: F, R, B, L, U, D — rotating the cube
 *    (not the camera) between shots, always keeping U pointing up except
 *    when you deliberately tilt for the U and D shots as described above.
 * 3. This app's photo step (Phase 2) will show you an on-screen diagram for
 *    each face so you don't have to memorize this.
 *
 * If you only test with manually-typed grids for now (Phase 1), just make
 * sure the center of each grid (position [1][1]) has the color you intend
 * that face to represent.
 */

const FACE_ORDER = ["U", "R", "F", "D", "L", "B"];

/**
 * Validates that the 6-face input object has the right shape:
 * each face must be a 3x3 array of non-empty strings.
 */
function validateFacesShape(faces) {
  for (const face of FACE_ORDER) {
    if (!faces[face]) {
      throw new Error(`Missing face "${face}" in input.`);
    }
    const grid = faces[face];
    if (!Array.isArray(grid) || grid.length !== 3) {
      throw new Error(`Face "${face}" must be a 3x3 array (3 rows).`);
    }
    for (const row of grid) {
      if (!Array.isArray(row) || row.length !== 3) {
        throw new Error(`Face "${face}" must have 3 columns in every row.`);
      }
      for (const cell of row) {
        if (typeof cell !== "string" || cell.trim() === "") {
          throw new Error(`Face "${face}" contains an empty/invalid sticker color.`);
        }
      }
    }
  }
}

/**
 * Builds a map from raw color name -> face letter, using each face's
 * center sticker (grid[1][1]) as the source of truth.
 * Also validates that exactly 6 distinct colors are used (one per face)
 * and that no two faces share the same center color.
 */
function buildColorToFaceMap(faces) {
  const colorToFace = {};
  for (const face of FACE_ORDER) {
    const centerColor = faces[face][1][1].toLowerCase().trim();
    if (colorToFace[centerColor] !== undefined) {
      throw new Error(
        `Two faces have the same center color ("${centerColor}"). ` +
        `Each face's center must be a unique color.`
      );
    }
    colorToFace[centerColor] = face;
  }
  return colorToFace;
}

/**
 * Validates that the full cube state is "physically sane":
 * - exactly 9 stickers of each of the 6 colors across the whole cube
 * (This does NOT guarantee the cube is solvable -- that's checked later
 * by the solver itself -- but it catches obvious data-entry / detection
 * mistakes early with a clear error message.)
 */
function validateColorCounts(faces, colorToFace) {
  const counts = {};
  for (const face of FACE_ORDER) {
    for (const row of faces[face]) {
      for (const cell of row) {
        const color = cell.toLowerCase().trim();
        if (colorToFace[color] === undefined) {
          throw new Error(
            `Sticker color "${color}" on face "${face}" does not match any ` +
            `known center color. Known colors: ${Object.keys(colorToFace).join(", ")}`
          );
        }
        counts[color] = (counts[color] || 0) + 1;
      }
    }
  }
  for (const color of Object.keys(counts)) {
    if (counts[color] !== 9) {
      throw new Error(
        `Color "${color}" appears ${counts[color]} times across the cube; ` +
        `every color must appear exactly 9 times. Check your photos/input ` +
        `for this color -- likely a misread sticker.`
      );
    }
  }
}

/**
 * Main export: takes the 6-face color-grid object and returns the 54-char
 * facelet string cubejs expects (e.g. "UUUUUUUUURRRRRRRRR...").
 *
 * @param {Object} faces - { U: [[..],[..],[..]], R: [...], F: [...], D: [...], L: [...], B: [...] }
 * @returns {string} 54-character facelet string in U,R,F,D,L,B order
 */
function facesToFaceletString(faces) {
  validateFacesShape(faces);
  const colorToFace = buildColorToFaceMap(faces);
  validateColorCounts(faces, colorToFace);

  let result = "";
  for (const face of FACE_ORDER) {
    for (const row of faces[face]) {
      for (const cell of row) {
        result += colorToFace[cell.toLowerCase().trim()];
      }
    }
  }
  return result;
}

/**
 * Inverse helper (used only by our own test script) -- turns a 54-char
 * facelet string back into the 6-face grid object, using face letters
 * as the "colors". Useful for round-trip testing against cubejs's own
 * move engine, independent of any real photo color detection.
 */
function faceletStringToFaces(str) {
  if (typeof str !== "string" || str.length !== 54) {
    throw new Error("Facelet string must be exactly 54 characters.");
  }
  const faces = {};
  let idx = 0;
  for (const face of FACE_ORDER) {
    const grid = [];
    for (let r = 0; r < 3; r++) {
      const row = [];
      for (let c = 0; c < 3; c++) {
        row.push(str[idx]);
        idx++;
      }
      grid.push(row);
    }
    faces[face] = grid;
  }
  return faces;
}

module.exports = {
  FACE_ORDER,
  facesToFaceletString,
  faceletStringToFaces,
};
