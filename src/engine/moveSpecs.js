const HALF_PI = Math.PI / 2;

const BASE_MOVE_SPECS = {
  R: { axis: 'x', layers: [1], baseAngle: -HALF_PI },
  L: { axis: 'x', layers: [-1], baseAngle: HALF_PI },
  M: { axis: 'x', layers: [0], baseAngle: HALF_PI },
  r: { axis: 'x', layers: [0, 1], baseAngle: -HALF_PI },
  l: { axis: 'x', layers: [-1, 0], baseAngle: HALF_PI },
  x: { axis: 'x', layers: [-1, 0, 1], baseAngle: -HALF_PI },

  U: { axis: 'y', layers: [1], baseAngle: -HALF_PI },
  D: { axis: 'y', layers: [-1], baseAngle: HALF_PI },
  E: { axis: 'y', layers: [0], baseAngle: HALF_PI },
  u: { axis: 'y', layers: [0, 1], baseAngle: -HALF_PI },
  d: { axis: 'y', layers: [-1, 0], baseAngle: HALF_PI },
  y: { axis: 'y', layers: [-1, 0, 1], baseAngle: -HALF_PI },

  F: { axis: 'z', layers: [1], baseAngle: -HALF_PI },
  B: { axis: 'z', layers: [-1], baseAngle: HALF_PI },
  S: { axis: 'z', layers: [0], baseAngle: -HALF_PI },
  f: { axis: 'z', layers: [0, 1], baseAngle: -HALF_PI },
  b: { axis: 'z', layers: [-1, 0], baseAngle: HALF_PI },
  z: { axis: 'z', layers: [-1, 0, 1], baseAngle: -HALF_PI },
};

/**
 * Convert a standard WCA move string (e.g. "R", "U'", "F2", "r")
 * into Three.js rotation specification.
 */
export function getMoveSpec(move) {
  if (!move) return null;
  const face = move[0];
  const mod = move.slice(1);
  const base = BASE_MOVE_SPECS[face];
  if (!base) return null;

  let multiplier = 1;
  if (mod === "'") multiplier = -1;
  else if (mod === '2') multiplier = 2;

  return {
    move,
    face,
    mod,
    axis: base.axis,
    layers: base.layers,
    angle: base.baseAngle * multiplier,
  };
}

/**
 * Map a physical slice rotation (axis, layerCoord in {-1, 0, 1}, sign of angle)
 * back to the canonical single-quarter-turn move token.
 */
export function resolveMoveFromSlice(axis, layerCoord, angleSign) {
  const isNeg = angleSign < 0;
  if (axis === 'x') {
    if (layerCoord === 1) return isNeg ? 'R' : "R'";
    if (layerCoord === 0) return isNeg ? "M'" : 'M';
    if (layerCoord === -1) return isNeg ? "L'" : 'L';
  }
  if (axis === 'y') {
    if (layerCoord === 1) return isNeg ? 'U' : "U'";
    if (layerCoord === 0) return isNeg ? "E'" : 'E';
    if (layerCoord === -1) return isNeg ? "D'" : 'D';
  }
  if (axis === 'z') {
    if (layerCoord === 1) return isNeg ? 'F' : "F'";
    if (layerCoord === 0) return isNeg ? 'S' : "S'";
    if (layerCoord === -1) return isNeg ? "B'" : 'B';
  }
  return null;
}
