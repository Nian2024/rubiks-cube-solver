import React, { useState, useMemo, useRef, useCallback } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import {
  applyMove,
  applyMoves,
  parseSolution,
  getScrambledStateFromSolution,
  getMoveDefinition,
} from "../cubeLogic.js";

const SPACING = 1.05;
const CUBIE_SIZE = 0.94;
const ROTATION_SPEED_BASE = 4.2; // radians/sec at 1x speed

const COLOR_HEX = {
  white: "#f4f3ef",
  yellow: "#ffd500",
  red: "#c41e3a",
  orange: "#ff6b00",
  green: "#009e60",
  blue: "#0051ba",
};
const PLASTIC_HEX = "#1c1c1e";

// BoxGeometry's default material-index face order is [+x,-x,+y,-y,+z,-z],
// which matches our cubie.colors key order exactly -- no remapping needed.
const FACE_KEYS = ["px", "nx", "py", "ny", "pz", "nz"];

function Cubie({ cubie }) {
  return (
    <mesh position={[cubie.x * SPACING, cubie.y * SPACING, cubie.z * SPACING]}>
      <boxGeometry args={[CUBIE_SIZE, CUBIE_SIZE, CUBIE_SIZE]} />
      {FACE_KEYS.map((key, i) => (
        <meshStandardMaterial
          key={key}
          attach={`material-${i}`}
          color={cubie.colors[key] ? COLOR_HEX[cubie.colors[key]] : PLASTIC_HEX}
          roughness={0.4}
        />
      ))}
    </mesh>
  );
}

/**
 * Renders the 27 cubies. While a move is animating, the cubies in the
 * affected layer are rendered inside a rotating group; everything else
 * renders normally. This keeps the visual rotation and the underlying
 * discrete state (from cubeLogic.js) always in sync -- the animation
 * never has to guess, it's driven by the exact same move definitions
 * used to compute the real state change.
 */
function CubeScene({ cubies, animatingMove, onAnimationComplete, speed }) {
  const groupRef = useRef();
  const progressRef = useRef(0);

  const layerInfo = animatingMove ? getMoveDefinition(animatingMove) : null;

  const { layerCubies, restCubies } = useMemo(() => {
    if (!layerInfo) return { layerCubies: [], restCubies: cubies };
    const layer = [];
    const rest = [];
    for (const c of cubies) {
      if (c[layerInfo.axis] === layerInfo.layer) layer.push(c);
      else rest.push(c);
    }
    return { layerCubies: layer, restCubies: rest };
  }, [cubies, layerInfo]);

  useFrame((_, delta) => {
    if (!layerInfo || !groupRef.current) return;
    const target = layerInfo.dir * layerInfo.angle;
    const step = Math.sign(target) * ROTATION_SPEED_BASE * speed * delta;
    let next = progressRef.current + step;

    const reachedTarget = Math.abs(next) >= Math.abs(target);
    if (reachedTarget) next = target;

    progressRef.current = next;
    groupRef.current.rotation.set(0, 0, 0);
    groupRef.current.rotation[layerInfo.axis] = next;

    if (reachedTarget) {
      progressRef.current = 0;
      if (groupRef.current) groupRef.current.rotation[layerInfo.axis] = 0;
      onAnimationComplete();
    }
  });

  return (
    <>
      {restCubies.map((c) => (
        <Cubie key={`${c.x},${c.y},${c.z}`} cubie={c} />
      ))}
      <group ref={groupRef}>
        {layerCubies.map((c) => (
          <Cubie key={`${c.x},${c.y},${c.z}`} cubie={c} />
        ))}
      </group>
    </>
  );
}

/**
 * CubeAnimation
 * -------------
 * Top-level component: takes the backend's solution string, derives a
 * scrambled starting state FROM that solution (see cubeLogic.js for why
 * this is more robust than trying to map real photo colors onto the 3D
 * model), and plays it forward move by move.
 */
export default function CubeAnimation({ solution }) {
  const moves = useMemo(() => parseSolution(solution), [solution]);
  const scrambledState = useMemo(() => getScrambledStateFromSolution(moves), [moves]);

  const [cubies, setCubies] = useState(scrambledState);
  const [moveIndex, setMoveIndex] = useState(0);
  const [animatingMove, setAnimatingMove] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);

  const isDone = moveIndex >= moves.length;

  const startNextMove = useCallback(() => {
    if (moveIndex >= moves.length || animatingMove) return;
    setAnimatingMove(moves[moveIndex]);
  }, [moveIndex, moves, animatingMove]);

  const handleAnimationComplete = useCallback(() => {
    setCubies((prev) => applyMove(prev, moves[moveIndex]));
    setMoveIndex((i) => i + 1);
    setAnimatingMove(null);
  }, [moveIndex, moves]);

  // Auto-advance while playing
  React.useEffect(() => {
    if (isPlaying && !animatingMove && moveIndex < moves.length) {
      startNextMove();
    }
    if (moveIndex >= moves.length) {
      setIsPlaying(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, animatingMove, moveIndex]);

  function handlePlayPause() {
    if (isDone) {
      handleReset();
      setIsPlaying(true);
    } else {
      setIsPlaying((p) => !p);
    }
  }

  function handleStep() {
    if (isPlaying) setIsPlaying(false);
    startNextMove();
  }

  function handleReset() {
    setIsPlaying(false);
    setAnimatingMove(null);
    setCubies(scrambledState);
    setMoveIndex(0);
  }

  function handleJumpToEnd() {
    setIsPlaying(false);
    setAnimatingMove(null);
    setCubies(applyMoves(scrambledState, moves));
    setMoveIndex(moves.length);
  }

  if (moves.length === 0) {
    return null; // already solved, nothing to animate
  }

  return (
    <div className="cube-animation">
      <div className="cube-canvas-wrap">
        <Canvas camera={{ position: [4.2, 4, 5], fov: 40 }}>
          <ambientLight intensity={0.7} />
          <directionalLight position={[5, 8, 5]} intensity={0.9} />
          <directionalLight position={[-5, -3, -5]} intensity={0.3} />
          <CubeScene
            cubies={cubies}
            animatingMove={animatingMove}
            onAnimationComplete={handleAnimationComplete}
            speed={speed}
          />
          <OrbitControls enablePan={false} minDistance={5} maxDistance={12} />
        </Canvas>
      </div>

      <div className="cube-animation-status">
        {isDone ? "Solved!" : `Move ${moveIndex + 1} of ${moves.length}: `}
        {!isDone && <span className="current-move-notation">{moves[moveIndex]}</span>}
      </div>

      <div className="cube-animation-controls">
        <button className="btn btn-secondary btn-small" onClick={handleReset}>
          Reset
        </button>
        <button className="btn btn-secondary btn-small" onClick={handleStep} disabled={isDone}>
          Step
        </button>
        <button className="btn btn-primary btn-small" onClick={handlePlayPause}>
          {isDone ? "Replay" : isPlaying ? "Pause" : "Play"}
        </button>
        <button className="btn btn-secondary btn-small" onClick={handleJumpToEnd}>
          Skip to end
        </button>
        <select
          className="speed-select"
          value={speed}
          onChange={(e) => setSpeed(Number(e.target.value))}
          aria-label="Playback speed"
        >
          <option value={0.5}>0.5x</option>
          <option value={1}>1x</option>
          <option value={2}>2x</option>
          <option value={3}>3x</option>
        </select>
      </div>
    </div>
  );
}
