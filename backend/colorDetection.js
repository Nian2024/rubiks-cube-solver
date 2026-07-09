/**
 * colorDetection.js
 * -----------------
 * Detects the 9 sticker colors on ONE cube face from a photo.
 *
 * APPROACH:
 * 1. Resize the image to a fixed size so sampling coordinates are consistent
 *    no matter what resolution the photo was taken at.
 * 2. Sample a small averaged patch of pixels at each of the 9 sticker
 *    positions (3x3 grid).
 * 3. Convert each sampled color from RGB to HSV (Hue/Saturation/Value).
 *    HSV is used instead of raw RGB because it separates "what color is it"
 *    (hue) from "how bright/washed out is it" (saturation/value) -- this
 *    makes classification much more robust to shadows, glare, and uneven
 *    lighting, which is the single biggest real-world challenge here.
 * 4. Classify each patch into one of the 6 known cube colors by hue range,
 *    with a special case for white (low saturation + high brightness).
 *
 * TUNING:
 * The HUE_RANGES and WHITE_* thresholds below are reasonable starting
 * points, not guaranteed-perfect values -- real sticker colors vary by
 * cube brand and lighting. If detection misclassifies a color, the
 * debug info returned alongside the result (raw RGB + HSV per sticker)
 * makes it easy to see exactly why and adjust the ranges. Send me those
 * debug values if something's off and I'll tune the thresholds with you.
 */

const sharp = require("sharp");

// Resize every photo to this size before sampling, for consistency.
const SAMPLE_IMAGE_SIZE = 300;

// How large a square patch (in pixels, on the resized image) to average
// around each sticker's center point. Averaging reduces noise from a
// single stray pixel (e.g. a tiny reflection).
const PATCH_HALF_SIZE = 15;

// Where the 9 sticker centers sit as fractions of image width/height.
// (1/6, 3/6, 5/6) = the center of each third of the image, assuming the
// photo is a fairly tight, straight-on crop of just the cube face.
const GRID_FRACTIONS = [1 / 6, 3 / 6, 5 / 6];

// White/gray detection thresholds (in HSV, saturation and value 0-1).
const WHITE_MAX_SATURATION = 0.28;
const WHITE_MIN_VALUE = 0.55;

// Hue ranges (in degrees, 0-360) for each non-white cube color.
// Red wraps around 0/360, so it's handled as two ranges.
const HUE_RANGES = [
  { color: "red", ranges: [[0, 12], [340, 360]] },
  { color: "orange", ranges: [[12, 40]] },
  { color: "yellow", ranges: [[40, 70]] },
  { color: "green", ranges: [[70, 170]] },
  { color: "blue", ranges: [[170, 260]] },
];

/**
 * Converts RGB (0-255 each) to HSV.
 * Returns { h: 0-360, s: 0-1, v: 0-1 }
 */
function rgbToHsv(r, g, b) {
  const rN = r / 255, gN = g / 255, bN = b / 255;
  const max = Math.max(rN, gN, bN);
  const min = Math.min(rN, gN, bN);
  const delta = max - min;

  let h = 0;
  if (delta !== 0) {
    if (max === rN) h = 60 * (((gN - bN) / delta) % 6);
    else if (max === gN) h = 60 * ((bN - rN) / delta + 2);
    else h = 60 * ((rN - gN) / delta + 4);
  }
  if (h < 0) h += 360;

  const s = max === 0 ? 0 : delta / max;
  const v = max;

  return { h, s, v };
}

/**
 * Classifies a single RGB sample into one of the 6 cube color names.
 * Returns { color: string, hsv: {h,s,v} } so callers can inspect why
 * a particular classification was made.
 */
function classifyColor(r, g, b) {
  const hsv = rgbToHsv(r, g, b);

  if (hsv.s <= WHITE_MAX_SATURATION && hsv.v >= WHITE_MIN_VALUE) {
    return { color: "white", hsv };
  }

  for (const { color, ranges } of HUE_RANGES) {
    for (const [lo, hi] of ranges) {
      if (hsv.h >= lo && hsv.h < hi) {
        return { color, hsv };
      }
    }
  }

  // Fallback: shouldn't normally happen since ranges cover 0-360, but if
  // it does (e.g. very dark/noisy patch), pick the closest hue range by
  // distance rather than silently failing.
  let closest = "white";
  let closestDist = Infinity;
  for (const { color, ranges } of HUE_RANGES) {
    for (const [lo, hi] of ranges) {
      const mid = (lo + hi) / 2;
      const dist = Math.min(Math.abs(hsv.h - mid), 360 - Math.abs(hsv.h - mid));
      if (dist < closestDist) {
        closestDist = dist;
        closest = color;
      }
    }
  }
  return { color: closest, hsv };
}

/**
 * Detects the 9 sticker colors from a photo of one cube face.
 * @param {Buffer} imageBuffer - raw image bytes (jpg/png/etc.)
 * @returns {Promise<{ grid: string[][], debug: object[][], warnings: string[] }>}
 *   grid: 3x3 array of color names, e.g. [["white","red","blue"], ...]
 *   debug: 3x3 array of { rgb, hsv } for troubleshooting misclassification
 *   warnings: human-readable heads-up messages (e.g. likely bad framing)
 */
async function detectFaceColors(imageBuffer) {
  const { data, info } = await sharp(imageBuffer)
    .resize(SAMPLE_IMAGE_SIZE, SAMPLE_IMAGE_SIZE, { fit: "fill" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const channels = info.channels; // should be 3 (r,g,b) after removeAlpha()
  const width = info.width;

  function getPixel(x, y) {
    const idx = (y * width + x) * channels;
    return { r: data[idx], g: data[idx + 1], b: data[idx + 2] };
  }

  function averagePatch(centerX, centerY) {
    let rSum = 0, gSum = 0, bSum = 0, count = 0;
    for (let dy = -PATCH_HALF_SIZE; dy <= PATCH_HALF_SIZE; dy++) {
      for (let dx = -PATCH_HALF_SIZE; dx <= PATCH_HALF_SIZE; dx++) {
        const x = centerX + dx;
        const y = centerY + dy;
        if (x < 0 || y < 0 || x >= width || y >= info.height) continue;
        const { r, g, b } = getPixel(x, y);
        rSum += r; gSum += g; bSum += b; count++;
      }
    }
    return { r: rSum / count, g: gSum / count, b: bSum / count };
  }

  const grid = [];
  const debug = [];
  const warnings = [];
  for (const fy of GRID_FRACTIONS) {
    const gridRow = [];
    const debugRow = [];
    for (const fx of GRID_FRACTIONS) {
      const centerX = Math.round(fx * SAMPLE_IMAGE_SIZE);
      const centerY = Math.round(fy * SAMPLE_IMAGE_SIZE);
      const { r, g, b } = averagePatch(centerX, centerY);
      const { color, hsv } = classifyColor(r, g, b);
      gridRow.push(color);
      const hsvRounded = {
        h: Math.round(hsv.h), s: Math.round(hsv.s * 100) / 100, v: Math.round(hsv.v * 100) / 100
      };
      debugRow.push({ rgb: { r: Math.round(r), g: Math.round(g), b: Math.round(b) }, hsv: hsvRounded });

      // Heuristic: real sticker colors are usually fairly saturated and
      // bright. A patch that's dim AND only moderately saturated often
      // means the sample point landed on background/shadow/skin rather
      // than a sticker -- most commonly caused by a photo that isn't
      // tightly cropped to just the cube face.
      const looksMuddy = hsv.v < 0.6 && hsv.s > 0.3 && hsv.s < 0.6 && color !== "white";
      if (looksMuddy) {
        warnings.push(
          `Sticker at row ${GRID_FRACTIONS.indexOf(fy) + 1}, col ${GRID_FRACTIONS.indexOf(fx) + 1} ` +
          `looks unusually dim/muddy (classified as "${color}") -- this often means the photo ` +
          `isn't tightly cropped to just the cube face. Double check framing (see README).`
        );
      }
    }
    grid.push(gridRow);
    debug.push(debugRow);
  }

  return { grid, debug, warnings };
}

module.exports = { detectFaceColors, classifyColor, rgbToHsv };
