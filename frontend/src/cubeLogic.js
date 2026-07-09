/**
 * cubeLogic.js
 * ------------
 * Pure, dependency-free 3x3x3 cube state + move logic. No Three.js, no
 * React -- just math. This separation means it can be (and was) tested
 * standalone with plain Node before ever touching a 3D renderer.
 *
 * COORDINATE SYSTEM:
 *   x: -1 (Left)  ..  0  ..  +1 (Right)
 *   y: -1 (Down)  ..  0  ..  +1 (Up)
 *   z: -1 (Back)  ..  0  ..  +1 (Front)
 *
 * Each of the 27 cubies has a position (x,y,z) and a `colors` object
 * holding the sticker color currently facing each of the 6 world
 * directions: px (+x), nx (-x), py (+y), ny (-y), pz (+z), nz (-z).
 * Internal (non-visible) faces are `null`.
 *
 * Solved-state color scheme matches the rest of this project exactly
 * (see backend/faceletMapping.js and the synthetic test in
 * backend/test-color-detection.js): U=white, D=yellow, R=red, L=orange,
 * F=green, B=blue.
 */

export const SOLVED_COLORS = {
  U: "white", D: "yellow", R: "red", L: "orange", F: "green", B: "blue",
};

/**
 * Builds the 27 cubies in their solved arrangement.
 */
export function createSolvedCube() {
  const cubies = [];
  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) {
        cubies.push({
          x, y, z,
          colors: {
            px: x === 1 ? SOLVED_COLORS.R : null,
            nx: x === -1 ? SOLVED_COLORS.L : null,
            py: y === 1 ? SOLVED_COLORS.U : null,
            ny: y === -1 ? SOLVED_COLORS.D : null,
            pz: z === 1 ? SOLVED_COLORS.F : null,
            nz: z === -1 ? SOLVED_COLORS.B : null,
          },
        });
      }
    }
  }
  return cubies;
}

// Each face move: which axis it rotates around, which layer (coordinate
// value) is affected, and the rotation direction (+1/-1) for a CLOCKWISE
// quarter turn of that face when viewed from outside the cube, using a
// right-hand-rule rotation around the given axis.
const FACE_DEFS = {
  U: { axis: "y", layer: 1, dir: -1 },
  D: { axis: "y", layer: -1, dir: 1 },
  R: { axis: "x", layer: 1, dir: -1 },
  L: { axis: "x", layer: -1, dir: 1 },
  F: { axis: "z", layer: 1, dir: -1 },
  B: { axis: "z", layer: -1, dir: 1 },
};

/**
 * Rotates a single cubie's position AND its 6 face-color assignments by
 * one 90-degree turn around the given axis/direction. Uses exact integer
 * math (no floating point/rounding) since all coordinates and rotations
 * are multiples of 90 degrees.
 */
function rotateCubie(cubie, axis, dir) {
  let { x, y, z } = cubie;
  let { px, nx, py, ny, pz, nz } = cubie.colors;

  if (axis === "x") {
    // Rotate around X: (y,z) -> depends on direction
    // dir=+1: y'=-z, z'=y   (and colors: py->pz->ny->nz->py for dir=+1)
    if (dir === 1) {
      [y, z] = [-z, y];
      [py, pz, ny, nz] = [nz, py, pz, ny];
    } else {
      [y, z] = [z, -y];
      [py, pz, ny, nz] = [pz, ny, nz, py];
    }
  } else if (axis === "y") {
    // Rotate around Y: (x,z) rotate
    if (dir === 1) {
      [x, z] = [z, -x];
      [px, pz, nx, nz] = [pz, nx, nz, px];
    } else {
      [x, z] = [-z, x];
      [px, pz, nx, nz] = [nz, px, pz, nx];
    }
  } else if (axis === "z") {
    // Rotate around Z: (x,y) rotate
    if (dir === 1) {
      [x, y] = [-y, x];
      [px, py, nx, ny] = [ny, px, py, nx];
    } else {
      [x, y] = [y, -x];
      [px, py, nx, ny] = [py, nx, ny, px];
    }
  }

  return { x, y, z, colors: { px, nx, py, ny, pz, nz } };
}

/**
 * Applies ONE move token (e.g. "R", "R'", "R2", "U2") to a cube state.
 * Returns a NEW array of cubies (does not mutate the input).
 */
export function applyMove(cubies, moveToken) {
  const face = moveToken[0];
  const modifier = moveToken.slice(1); // "", "'", or "2"
  const def = FACE_DEFS[face];
  if (!def) {
    throw new Error(`Unknown move: "${moveToken}"`);
  }

  let dir = def.dir;
  let turns = 1;
  if (modifier === "'") dir = -dir;
  else if (modifier === "2") turns = 2;
  else if (modifier !== "") {
    throw new Error(`Unknown move modifier in "${moveToken}"`);
  }

  const coord = def.axis;
  let result = cubies.map((c) => ({ ...c, colors: { ...c.colors } }));

  for (let t = 0; t < turns; t++) {
    result = result.map((c) => {
      if (c[coord] !== def.layer) return c;
      return rotateCubie(c, def.axis, dir);
    });
  }

  return result;
}

/**
 * Applies a whole sequence of moves in order (e.g. parsed from the
 * backend's solution string) and returns the final state.
 */
export function applyMoves(cubies, moveTokens) {
  return moveTokens.reduce((state, move) => applyMove(state, move), cubies);
}

/**
 * Returns the inverse of a single move token (undoes it).
 * R -> R', R' -> R, R2 -> R2
 */
export function inverseMove(moveToken) {
  const face = moveToken[0];
  const modifier = moveToken.slice(1);
  if (modifier === "'") return face;
  if (modifier === "2") return moveToken;
  return face + "'";
}

/**
 * Given a solution move sequence (solved <- ... <- scrambled, i.e. the
 * moves that take the SCRAMBLED cube to SOLVED), computes the scrambled
 * starting state by applying the inverses in reverse order to a solved
 * cube. This guarantees the animation is always internally consistent:
 * playing `solutionMoves` forward from this state is mathematically
 * guaranteed to end back at solved.
 */
export function getScrambledStateFromSolution(solutionMoves) {
  const inverseSequence = [...solutionMoves].reverse().map(inverseMove);
  return applyMoves(createSolvedCube(), inverseSequence);
}

/**
 * Given a move token, returns the axis, which layer it affects, and the
 * signed rotation angle (in radians) needed to animate it smoothly.
 * Reuses the same FACE_DEFS used by applyMove, so the animation and the
 * actual state update are always guaranteed to agree.
 */
export function getMoveDefinition(moveToken) {
  const face = moveToken[0];
  const modifier = moveToken.slice(1);
  const def = FACE_DEFS[face];
  if (!def) {
    throw new Error(`Unknown move: "${moveToken}"`);
  }
  let dir = def.dir;
  let angle = Math.PI / 2;
  if (modifier === "'") dir = -dir;
  else if (modifier === "2") angle = Math.PI;
  else if (modifier !== "") {
    throw new Error(`Unknown move modifier in "${moveToken}"`);
  }
  return { axis: def.axis, layer: def.layer, dir, angle };
}

/**
 * Parses a solution string like "R U R' U' F2" into an array of move
 * tokens: ["R", "U", "R'", "U'", "F2"]
 */
export function parseSolution(solutionString) {
  return solutionString.trim().split(/\s+/).filter(Boolean);
}

/**
 * Checks whether a cube state matches the solved state (every cubie's
 * position AND colors match createSolvedCube()). Used only for testing.
 */
export function isSolvedState(cubies) {
  const solved = createSolvedCube();
  const key = (c) => `${c.x},${c.y},${c.z}|${c.colors.px}|${c.colors.nx}|${c.colors.py}|${c.colors.ny}|${c.colors.pz}|${c.colors.nz}`;
  const solvedKeys = new Set(solved.map(key));
  if (cubies.length !== solved.length) return false;
  for (const c of cubies) {
    if (!solvedKeys.has(key(c))) return false;
  }
  return true;
}
