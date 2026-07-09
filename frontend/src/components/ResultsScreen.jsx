import React from "react";
import CubeAnimation from "./CubeAnimation.jsx";

const FACE_NAMES = { U: "Up", R: "Right", F: "Front", D: "Down", L: "Left", B: "Back" };

/**
 * ResultsScreen
 * -------------
 * Shows either:
 * - the solved solution, as individual move "tiles" (not a plain string --
 *   each move is its own chip, which is both easier to follow move-by-move
 *   and fits the mono/technical identity of the app), or
 * - an error, with the detected colors for each face shown so the user can
 *   see exactly which face was misread and retake just that one photo.
 */
export default function ResultsScreen({ result, error, onRetakeFace, onStartOver }) {
  if (error) {
    return (
      <div className="results">
        <h2>Couldn't solve that cube</h2>
        <p className="results-error-message">{error.message}</p>

        {error.warnings && Object.keys(error.warnings).length > 0 && (
          <div className="warnings-box">
            <h3>Possible framing issues</h3>
            <ul>
              {Object.entries(error.warnings).map(([face, msgs]) =>
                msgs.map((msg, i) => (
                  <li key={`${face}-${i}`}>
                    <strong>{FACE_NAMES[face]} face:</strong> {msg}
                  </li>
                ))
              )}
            </ul>
          </div>
        )}

        {error.detectedFaces && (
          <div className="detected-faces-review">
            <h3>What was detected on each face</h3>
            <p className="hint-text">
              Check these against your actual cube. Retake any face that looks wrong.
            </p>
            <div className="face-review-grid">
              {Object.entries(error.detectedFaces).map(([face, grid]) => (
                <div key={face} className="face-review-card">
                  <div className="face-review-title">{FACE_NAMES[face]}</div>
                  <div className="mini-face-grid">
                    {grid.flat().map((color, i) => (
                      <div key={i} className="mini-swatch" style={{ background: colorToHex(color) }} />
                    ))}
                  </div>
                  <button className="btn btn-secondary btn-small" onClick={() => onRetakeFace(face)}>
                    Retake
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <button className="btn btn-primary" onClick={onStartOver}>
          Start over
        </button>
      </div>
    );
  }

  if (!result) return null;

  const moves = result.solution ? result.solution.split(/\s+/) : [];

  return (
    <div className="results">
      <h2>{moves.length === 0 ? "Already solved!" : "Solved"}</h2>
      <p className="results-subtitle">
        {moves.length === 0
          ? "That cube is already in a solved state."
          : `${result.moveCount} move${result.moveCount === 1 ? "" : "s"} to solve, in order:`}
      </p>

      {moves.length > 0 && <CubeAnimation solution={result.solution} />}

      {moves.length > 0 && (
        <div className="move-list">
          {moves.map((move, i) => (
            <div key={i} className="move-tile">
              <span className="move-tile-index">{i + 1}</span>
              <span className="move-tile-notation">{move}</span>
            </div>
          ))}
        </div>
      )}

      <button className="btn btn-primary" onClick={onStartOver}>
        Solve another cube
      </button>
    </div>
  );
}

function colorToHex(colorName) {
  const map = {
    white: "#f4f3ef",
    yellow: "#ffd500",
    red: "#c41e3a",
    orange: "#ff6b00",
    green: "#009e60",
    blue: "#0051ba",
  };
  return map[colorName] || "#cccccc";
}
