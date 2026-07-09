import React, { useState } from "react";
import CameraCapture from "./components/CameraCapture.jsx";
import CubeNetProgress from "./components/CubeNetProgress.jsx";
import ResultsScreen from "./components/ResultsScreen.jsx";
import { solveFromPhotos } from "./api.js";
import "./App.css";

// Shooting order recommended in the backend (see faceletMapping.js):
// rotate the cube (not the camera) between shots, keeping U pointing up
// except for the U and D shots themselves.
const FACE_ORDER = ["F", "R", "B", "L", "U", "D"];

const FACE_NAMES = { U: "Up", R: "Right", F: "Front", D: "Down", L: "Left", B: "Back" };

const FACE_INSTRUCTIONS = {
  F: "Hold the cube normally, white face up. Photograph the face pointing toward you.",
  R: "Keeping white up, turn the cube so the RIGHT face now points toward you. Photograph it.",
  B: "Keeping white up, turn the cube so the BACK face now points toward you. Photograph it.",
  L: "Keeping white up, turn the cube so the LEFT face now points toward you. Photograph it.",
  U: "Tilt the cube back and look straight down at the top. Keep the edge nearest the Back face at the TOP of the frame.",
  D: "Tilt the cube to look straight up at the bottom. Keep the edge nearest the Front face at the TOP of the frame.",
};

// App phases: "capture" -> "review" -> "submitting" -> "results"
export default function App() {
  const [phase, setPhase] = useState("capture");
  const [faceIndex, setFaceIndex] = useState(0);
  const [capturedBlobs, setCapturedBlobs] = useState({});
  const [capturedPreviews, setCapturedPreviews] = useState({});
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const currentFace = FACE_ORDER[faceIndex];
  const allCaptured = FACE_ORDER.every((f) => capturedBlobs[f]);

  function handleCapture(blob, dataUrl) {
    setCapturedBlobs((prev) => ({ ...prev, [currentFace]: blob }));
    setCapturedPreviews((prev) => ({ ...prev, [currentFace]: dataUrl }));

    if (faceIndex < FACE_ORDER.length - 1) {
      setFaceIndex(faceIndex + 1);
    } else {
      setPhase("review");
    }
  }

  function handleRetakeFace(face) {
    setFaceIndex(FACE_ORDER.indexOf(face));
    setPhase("capture");
    setResult(null);
    setError(null);
  }

  async function handleSolve() {
    setPhase("submitting");
    setError(null);
    try {
      const data = await solveFromPhotos(capturedBlobs);
      setResult(data);
      setPhase("results");
    } catch (err) {
      setError(err);
      setPhase("results");
    }
  }

  function handleStartOver() {
    setPhase("capture");
    setFaceIndex(0);
    setCapturedBlobs({});
    setCapturedPreviews({});
    setResult(null);
    setError(null);
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <h1 className="wordmark">
          CUBE<span className="wordmark-slash">/</span>SOLVE
        </h1>
        <CubeNetProgress
          capturedFaces={capturedPreviews}
          currentFace={phase === "capture" ? currentFace : null}
        />
      </header>

      <main className="app-main">
        {phase === "capture" && (
          <div className="capture-step">
            <div className="capture-step-heading">
              <span className="face-badge" style={{ background: faceSwatch(currentFace) }}>
                {currentFace}
              </span>
              <div>
                <h2>{FACE_NAMES[currentFace]} face</h2>
                <p className="hint-text">
                  Face {faceIndex + 1} of {FACE_ORDER.length}
                </p>
              </div>
            </div>
            <p className="instructions">{FACE_INSTRUCTIONS[currentFace]}</p>
            <CameraCapture onCapture={handleCapture} />
          </div>
        )}

        {phase === "review" && (
          <div className="review-step">
            <h2>Review your 6 photos</h2>
            <p className="hint-text">Retake any that don't look clear before solving.</p>
            <div className="review-grid">
              {FACE_ORDER.map((face) => (
                <div key={face} className="review-card">
                  <img src={capturedPreviews[face]} alt={`${FACE_NAMES[face]} face`} />
                  <div className="review-card-footer">
                    <span>{FACE_NAMES[face]}</span>
                    <button className="btn-link" onClick={() => handleRetakeFace(face)}>
                      Retake
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <button className="btn btn-primary btn-large" onClick={handleSolve} disabled={!allCaptured}>
              Solve the cube
            </button>
          </div>
        )}

        {phase === "submitting" && (
          <div className="submitting-step">
            <div className="spinner" aria-hidden="true" />
            <p>Detecting colors and solving...</p>
          </div>
        )}

        {phase === "results" && (
          <ResultsScreen
            result={result}
            error={error}
            onRetakeFace={handleRetakeFace}
            onStartOver={handleStartOver}
          />
        )}
      </main>
    </div>
  );
}

function faceSwatch(face) {
  const map = {
    U: "var(--cube-white)",
    R: "var(--cube-red)",
    F: "var(--cube-green)",
    D: "var(--cube-yellow)",
    L: "var(--cube-orange)",
    B: "var(--cube-blue)",
  };
  return map[face];
}
