import React from "react";

const FACE_COLOR_VAR = {
  U: "--cube-white",
  R: "--cube-red",
  F: "--cube-green",
  D: "--cube-yellow",
  L: "--cube-orange",
  B: "--cube-blue",
};

/**
 * CubeNetProgress
 * ----------------
 * Shows the 6 faces in their real unfolded "net" arrangement (a cross
 * shape), not a generic linear progress bar. This is deliberate: the
 * shape itself teaches the user the spatial relationship between faces
 * as they photograph the cube, which a plain "3 of 6 done" bar can't do.
 *
 * Each cell fills with that face's real cube color once captured, stays
 * a dashed outline until then, and gets a highlighted ring while it's
 * the active face being photographed.
 */
const FACE_LABEL_COLOR = {
  U: "#1c1c1e", // white background needs dark text
  R: "#ffffff",
  F: "#ffffff",
  D: "#1c1c1e", // yellow background needs dark text
  L: "#ffffff",
  B: "#ffffff",
};

export default function CubeNetProgress({ capturedFaces, currentFace }) {
  const faces = ["U", "L", "F", "R", "B", "D"];

  return (
    <div className="cube-net" role="img" aria-label="Cube face capture progress">
      {faces.map((face) => {
        const isCaptured = Boolean(capturedFaces[face]);
        const isCurrent = face === currentFace;
        const style = isCaptured
          ? { background: `var(${FACE_COLOR_VAR[face]})`, "--label-color": FACE_LABEL_COLOR[face] }
          : undefined;
        return (
          <div
            key={face}
            className={
              "cube-net-cell" +
              ` cube-net-cell--${face}` +
              (isCaptured ? " cube-net-cell--filled" : "") +
              (isCurrent ? " cube-net-cell--current" : "")
            }
            style={style}
          >
            <span className="cube-net-cell-label">{face}</span>
          </div>
        );
      })}
    </div>
  );
}
