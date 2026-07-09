/**
 * api.js
 * ------
 * Thin client for the backend built in Phase 1 + Phase 2.
 * Change API_BASE_URL if your backend runs somewhere other than
 * http://localhost:5000 (e.g. after you deploy it).
 */

export const API_BASE_URL = "http://localhost:5000";

/**
 * Sends all 6 captured face images to the backend, which detects each
 * face's colors AND solves the cube in one call.
 *
 * @param {Object} faceBlobs - { U: Blob, R: Blob, F: Blob, D: Blob, L: Blob, B: Blob }
 * @returns {Promise<Object>} the parsed JSON response (see backend README
 *   for the exact shape: solution, moveCount, detectedFaces, debug, warnings)
 * @throws {Error} with a human-readable message if the request fails
 */
export async function solveFromPhotos(faceBlobs) {
  const formData = new FormData();
  for (const face of Object.keys(faceBlobs)) {
    formData.append(face, faceBlobs[face], `${face}.jpg`);
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/solve-from-photos`, {
      method: "POST",
      body: formData,
    });
  } catch (networkErr) {
    throw new Error(
      `Could not reach the backend at ${API_BASE_URL}. Is it running? ` +
      `(Start it with "npm start" in the backend folder.)`
    );
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    // Backend sends { error, detectedFaces, debug } even on failure --
    // surface all of it so the UI can show what was actually detected.
    const err = new Error((data && data.error) || `Request failed (${response.status})`);
    err.detectedFaces = data && data.detectedFaces;
    err.debug = data && data.debug;
    err.warnings = data && data.warnings;
    throw err;
  }

  return data;
}
