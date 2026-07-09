/**
 * solver.js
 * ---------
 * Thin wrapper around the `cubejs` library (Kociemba two-phase algorithm).
 * Keeping this separate means Phase 2/3 code never has to know HOW the
 * cube is solved -- it just calls solveFromFaces(faces).
 */

const Cube = require("cubejs");
const { facesToFaceletString } = require("./faceletMapping");

let solverInitialized = false;

/**
 * cubejs needs to build its internal move tables once before solving.
 * This can take a second or two the FIRST time it runs, so we do it
 * once when the server starts, not on every request.
 */
function ensureSolverInitialized() {
  if (!solverInitialized) {
    console.log("Initializing cube solver (building move tables, one-time cost)...");
    Cube.initSolver();
    solverInitialized = true;
    console.log("Solver ready.");
  }
}

/**
 * Solves a cube given as a 6-face color-grid object.
 * @param {Object} faces - see faceletMapping.js for the expected shape
 * @returns {{ solution: string, moveCount: number, facelets: string }}
 */
function solveFromFaces(faces) {
  ensureSolverInitialized();

  const facelets = facesToFaceletString(faces);

  let cube;
  try {
    cube = Cube.fromString(facelets);
  } catch (err) {
    throw new Error(
      `Could not parse cube state: ${err.message}. ` +
      `This usually means the sticker colors don't form a valid cube.`
    );
  }

  // cubejs's solve() doesn't always special-case an already-solved cube
  // (its search has randomization built in, meant for generating varied
  // scrambles) -- so it can return a non-empty, "redundant" solution even
  // when 0 moves are actually needed. We short-circuit that here.
  if (cube.isSolved()) {
    return { solution: "", moveCount: 0, facelets };
  }

  let solution;
  try {
    solution = cube.solve(); // e.g. "R U R' U' F2 ..."
  } catch (err) {
    // cubejs throws when the facelet string represents a physically
    // impossible cube (e.g. a color misread during photo detection).
    throw new Error(
      "This cube state is not solvable. This usually means a sticker was " +
      "misread (wrong color) or a face photo was taken in the wrong " +
      "orientation. Please re-check your inputs/photos and try again. " +
      `(details: ${err.message})`
    );
  }
  const moveCount = solution.trim() === "" ? 0 : solution.trim().split(/\s+/).length;

  return { solution, moveCount, facelets };
}

module.exports = { solveFromFaces, ensureSolverInitialized };
