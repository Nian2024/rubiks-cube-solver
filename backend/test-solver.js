/**
 * test-solver.js
 * --------------
 * Run this FIRST, before building anything else on top:
 *     npm run test-solver
 *
 * It checks, in order:
 *  1. The cubejs library loads and initializes correctly.
 *  2. Our facesToFaceletString() correctly encodes an already-solved cube.
 *  3. The solver returns an empty solution for an already-solved cube.
 *  4. A cube scrambled by cubejs's own engine can be round-tripped through
 *     OUR faceletStringToFaces() -> facesToFaceletString() functions and
 *     still solves correctly. This proves our conversion code is internally
 *     consistent with cubejs, independent of any photo/color detection.
 *  5. A known random scramble actually gets solved (sanity check on the
 *     whole pipeline).
 *
 * If any step fails, the error message will tell you exactly what broke --
 * paste it back to me (Claude) and I'll fix the code immediately.
 */

const Cube = require("cubejs");
const { facesToFaceletString, faceletStringToFaces } = require("./faceletMapping");
const { solveFromFaces } = require("./solver");

let passed = 0;
let failed = 0;

function check(label, fn) {
  try {
    fn();
    console.log(`PASS: ${label}`);
    passed++;
  } catch (err) {
    console.error(`FAIL: ${label}`);
    console.error(`      -> ${err.message}`);
    failed++;
  }
}

console.log("Initializing cubejs solver (may take a moment the first time)...\n");
Cube.initSolver();

// --- Test 1: solved cube encodes correctly and solves with 0 moves ---
check("Solved cube produces the expected 54-char string", () => {
  const solvedFaces = {
    U: [["white","white","white"],["white","white","white"],["white","white","white"]],
    R: [["red","red","red"],["red","red","red"],["red","red","red"]],
    F: [["green","green","green"],["green","green","green"],["green","green","green"]],
    D: [["yellow","yellow","yellow"],["yellow","yellow","yellow"],["yellow","yellow","yellow"]],
    L: [["orange","orange","orange"],["orange","orange","orange"],["orange","orange","orange"]],
    B: [["blue","blue","blue"],["blue","blue","blue"],["blue","blue","blue"]],
  };
  const str = facesToFaceletString(solvedFaces);
  const expected = "UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB";
  if (str !== expected) {
    throw new Error(`Got "${str}", expected "${expected}"`);
  }
});

check("Solved cube requires 0 moves to solve", () => {
  const solvedFaces = {
    U: [["white","white","white"],["white","white","white"],["white","white","white"]],
    R: [["red","red","red"],["red","red","red"],["red","red","red"]],
    F: [["green","green","green"],["green","green","green"],["green","green","green"]],
    D: [["yellow","yellow","yellow"],["yellow","yellow","yellow"],["yellow","yellow","yellow"]],
    L: [["orange","orange","orange"],["orange","orange","orange"],["orange","orange","orange"]],
    B: [["blue","blue","blue"],["blue","blue","blue"],["blue","blue","blue"]],
  };
  const { moveCount } = solveFromFaces(solvedFaces);
  if (moveCount !== 0) {
    throw new Error(`Expected 0 moves, got ${moveCount}`);
  }
});

// --- Test 2: round trip through our conversion functions using a REAL scramble ---
let scrambledFacesFixture;
check("Round-trip conversion matches a cubejs-generated scramble", () => {
  const scrambled = Cube.random();
  const originalString = scrambled.asString(); // ground truth from cubejs itself
  scrambledFacesFixture = faceletStringToFaces(originalString);
  const rebuiltString = facesToFaceletString(scrambledFacesFixture);
  if (rebuiltString !== originalString) {
    throw new Error(
      `Round-trip mismatch.\n      original: ${originalString}\n      rebuilt:  ${rebuiltString}`
    );
  }
});

// --- Test 3: full pipeline solves a real scramble ---
let lastSolution, lastFixtureString;
check("Full pipeline solves a random scrambled cube", () => {
  if (!scrambledFacesFixture) {
    throw new Error("Previous test did not produce a fixture to test with.");
  }
  const { solution, moveCount, facelets } = solveFromFaces(scrambledFacesFixture);
  if (moveCount === 0) {
    throw new Error("Expected a non-trivial solution for a scrambled cube, got 0 moves.");
  }
  lastSolution = solution;
  lastFixtureString = facelets;
  console.log(`      -> Solution found (${moveCount} moves): ${solution}`);
});

// --- Test 4: PROVE the solution is actually correct by applying it ---
// This is the real correctness check -- it doesn't just trust the move
// count, it rebuilds the exact scrambled cube and physically applies the
// returned move sequence, then checks the cube ends up solved.
check("Applying the returned solution actually solves the cube", () => {
  if (!lastSolution || !lastFixtureString) {
    throw new Error("Previous test did not produce a solution to verify.");
  }
  const verifyCube = Cube.fromString(lastFixtureString);
  verifyCube.move(lastSolution);
  if (!verifyCube.isSolved()) {
    throw new Error(
      "Applied the solution but the cube is NOT solved. This would mean " +
      "a real bug in the solving logic."
    );
  }
});

// --- Test 5: an already-solved cube now correctly returns 0 moves ---
check("Solved cube now correctly short-circuits to 0 moves", () => {
  const solvedFaces = {
    U: [["white","white","white"],["white","white","white"],["white","white","white"]],
    R: [["red","red","red"],["red","red","red"],["red","red","red"]],
    F: [["green","green","green"],["green","green","green"],["green","green","green"]],
    D: [["yellow","yellow","yellow"],["yellow","yellow","yellow"],["yellow","yellow","yellow"]],
    L: [["orange","orange","orange"],["orange","orange","orange"],["orange","orange","orange"]],
    B: [["blue","blue","blue"],["blue","blue","blue"],["blue","blue","blue"]],
  };
  const { moveCount, solution } = solveFromFaces(solvedFaces);
  if (moveCount !== 0 || solution !== "") {
    throw new Error(`Expected 0 moves and empty string, got ${moveCount} moves: "${solution}"`);
  }
});

console.log(`\n${passed} passed, ${failed} failed.`);
if (failed > 0) {
  console.log("\nSomething is broken -- copy this entire output and send it to Claude to fix.");
  process.exit(1);
} else {
  console.log("\nEverything works! Phase 1 backend is solid. Ready to move to Phase 2 (photo input).");
}
