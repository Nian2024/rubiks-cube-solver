/**
 * test-color-detection.js
 * -----------------------
 * Run with: npm run test-color-detection
 *
 * This test does NOT use a real photo. Instead it GENERATES a synthetic
 * 300x300 image made of 9 solid-color squares with known, exact colors,
 * then runs our detection logic on it and checks the output matches
 * exactly.
 *
 * WHY THIS MATTERS: it proves the sampling + HSV classification MATH is
 * correct, independent of any camera/lighting noise. This is the right
 * first test -- if this fails, the bug is in our code. If this passes but
 * a REAL photo still misclassifies colors, the issue is lighting/tuning,
 * not a logic bug -- and the debug output will guide the fix.
 */

const sharp = require("sharp");
const { detectFaceColors } = require("./colorDetection");

// Reference colors used to paint the synthetic test image.
const COLOR_RGB = {
  white:  { r: 255, g: 255, b: 255 },
  yellow: { r: 255, g: 255, b: 0 },
  red:    { r: 255, g: 0,   b: 0 },
  orange: { r: 255, g: 140, b: 0 },
  green:  { r: 0,   g: 255, b: 0 },
  blue:   { r: 0,   g: 0,   b: 255 },
};

// The known-correct answer this synthetic image should produce.
const EXPECTED_GRID = [
  ["white",  "yellow", "red"],
  ["orange", "green",  "blue"],
  ["red",    "white",  "green"],
];

async function buildSyntheticImage(grid) {
  const cellSize = 100;
  const composites = [];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const { r, g, b } = COLOR_RGB[grid[row][col]];
      const cellBuffer = await sharp({
        create: { width: cellSize, height: cellSize, channels: 3, background: { r, g, b } },
      }).png().toBuffer();
      composites.push({ input: cellBuffer, left: col * cellSize, top: row * cellSize });
    }
  }
  return sharp({
    create: { width: 300, height: 300, channels: 3, background: { r: 0, g: 0, b: 0 } },
  }).composite(composites).png().toBuffer();
}

(async () => {
  let passed = 0;
  let failed = 0;

  try {
    console.log("Generating synthetic test image with known colors...\n");
    const imageBuffer = await buildSyntheticImage(EXPECTED_GRID);

    console.log("Running color detection on synthetic image...\n");
    const { grid, debug, warnings } = await detectFaceColors(imageBuffer);

    if (warnings && warnings.length > 0) {
      console.log("Warnings returned (unexpected for a clean synthetic image):");
      warnings.forEach((w) => console.log(`  - ${w}`));
    }

    let allMatch = true;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        if (grid[r][c] !== EXPECTED_GRID[r][c]) {
          allMatch = false;
          console.error(
            `MISMATCH at row ${r}, col ${c}: expected "${EXPECTED_GRID[r][c]}", ` +
            `got "${grid[r][c]}"\n      debug: ${JSON.stringify(debug[r][c])}`
          );
        }
      }
    }

    if (allMatch) {
      console.log("PASS: Synthetic 3x3 grid detected correctly.");
      console.log("Detected grid:", JSON.stringify(grid));
      passed++;
    } else {
      failed++;
    }
  } catch (err) {
    console.error(`FAIL: Error while running detection test: ${err.message}`);
    console.error(err.stack);
    failed++;
  }

  console.log(`\n${passed} passed, ${failed} failed.`);
  if (failed > 0) {
    console.log("\nSomething is broken -- copy this entire output and send it to Claude to fix.");
    process.exit(1);
  } else {
    console.log("\nColor detection math is correct on clean synthetic data.");
    console.log("Next real step: test with an ACTUAL photo of your cube via the API");
    console.log("endpoint (see README) -- real lighting may need threshold tuning,");
    console.log("and that's expected, not a bug.");
  }
})();
