import Cube from 'cubejs';

export const FACE_ORDER = ['U', 'R', 'F', 'D', 'L', 'B'];

export const FACE_COLORS = {
  U: '#F8FAFC', // White
  R: '#EF4444', // Red
  F: '#22C55E', // Green
  D: '#FACC15', // Yellow
  L: '#F97316', // Orange
  B: '#3B82F6', // Blue
};

export const FACE_LABELS_KO = {
  U: '윗면 (U)',
  R: '오른면 (R)',
  F: '앞면 (F)',
  D: '아랫면 (D)',
  L: '왼면 (L)',
  B: '뒷면 (B)',
};

const BASIC_FACES = ['U', 'D', 'L', 'R', 'F', 'B'];
const AXIS_BY_FACE = {
  U: 'y',
  D: 'y',
  L: 'x',
  R: 'x',
  F: 'z',
  B: 'z',
};
const MODIFIERS = ['', "'", '2'];

const VALID_MOVE_RE = /^([URFDLBMESxyzurfdlb])('|2)?$/;

/**
 * Normalize and split an algorithm string into an array of single moves.
 */
export function parseMoves(algString) {
  if (!algString || typeof algString !== 'string') return [];
  return algString
    .trim()
    .split(/\s+/)
    .filter((token) => VALID_MOVE_RE.test(token));
}

/**
 * Invert a single move token (e.g. R -> R', R' -> R, R2 -> R2).
 */
export function invertMove(move) {
  if (!move) return '';
  if (move.endsWith("'")) return move.slice(0, -1);
  if (move.endsWith('2')) return move;
  return `${move}'`;
}

/**
 * Invert a sequence of moves (space-separated string or array).
 */
export function invertMoves(movesOrString) {
  const moves = Array.isArray(movesOrString)
    ? movesOrString
    : parseMoves(movesOrString);
  return [...moves].reverse().map(invertMove);
}

/**
 * Generate a WCA-style random 3x3 scramble (20 moves, no redundant consecutive axis turns).
 */
export function generateScramble(length = 20) {
  const moves = [];
  let prevFace = null;
  let prevPrevFace = null;

  while (moves.length < length) {
    const face = BASIC_FACES[Math.floor(Math.random() * BASIC_FACES.length)];
    if (face === prevFace) continue;
    // Prevent commuting turns like R L R or U D U'
    if (
      prevPrevFace &&
      AXIS_BY_FACE[face] === AXIS_BY_FACE[prevFace] &&
      face === prevPrevFace
    ) {
      continue;
    }
    const mod = MODIFIERS[Math.floor(Math.random() * MODIFIERS.length)];
    moves.push(`${face}${mod}`);
    prevPrevFace = prevFace;
    prevFace = face;
  }

  return moves.join(' ');
}

/**
 * Check if all 6 faces of the cube are uniform (works even after whole-cube x/y/z rotations).
 */
export function isCubeSolved(cube) {
  if (!cube) return false;
  if (cube.isSolved()) return true;
  const state = cube.asString();
  for (let faceIdx = 0; faceIdx < 6; faceIdx++) {
    const start = faceIdx * 9;
    const center = state[start + 4];
    for (let i = 0; i < 9; i++) {
      if (state[start + i] !== center) return false;
    }
  }
  return true;
}

/**
 * Check if the bottom (D) or top (U) cross is solved with matching adjacent side centers.
 * By default checks the U (White) cross or D (Yellow) cross matching center colors.
 */
export function checkCrossSolved(cube, targetFace = 'D') {
  if (!cube) return false;
  const s = cube.asString();
  // Facelet indices in U(0..8), R(9..17), F(18..26), D(27..35), L(36..44), B(45..53)
  if (targetFace === 'U') {
    const uCenter = s[4];
    const edges = [
      [1, 46, 49], // UB vs B center
      [5, 10, 13], // UR vs R center
      [7, 19, 22], // UF vs F center
      [3, 37, 40], // UL vs L center
    ];
    return edges.every(
      ([faceIdx, sideEdgeIdx, sideCenterIdx]) =>
        s[faceIdx] === uCenter && s[sideEdgeIdx] === s[sideCenterIdx]
    );
  }
  // D cross (standard CFOP bottom cross)
  const dCenter = s[31];
  const edges = [
    [28, 25, 22], // DF vs F center
    [32, 16, 13], // DR vs R center
    [34, 52, 49], // DB vs B center
    [30, 43, 40], // DL vs L center
  ];
  return edges.every(
    ([faceIdx, sideEdgeIdx, sideCenterIdx]) =>
      s[faceIdx] === dCenter && s[sideEdgeIdx] === s[sideCenterIdx]
  );
}

/**
 * Create a new Cube instance, optionally applying initial moves.
 */
export function createCube(initialMoves = '') {
  const cube = new Cube();
  if (initialMoves) {
    cube.move(initialMoves);
  }
  return cube;
}

/**
 * Clone a Cube instance safely.
 */
export function cloneCube(cube) {
  return new Cube(cube.toJSON());
}

/**
 * Describe a move in Korean for hints and beginner guidance.
 */
export function describeMoveKo(move) {
  const match = VALID_MOVE_RE.exec(move);
  if (!match) return move;
  const [, face, mod] = match;
  const faceNames = {
    U: '윗면(U)',
    D: '아랫면(D)',
    R: '오른면(R)',
    L: '왼면(L)',
    F: '앞면(F)',
    B: '뒷면(B)',
    M: '세로 중앙(M)',
    E: '가로 중앙(E)',
    S: '앞뒤 중앙(S)',
    x: '전체 X회전(x)',
    y: '전체 Y회전(y)',
    z: '전체 Z회전(z)',
    u: '윗두층(u)',
    d: '아랫두층(d)',
    r: '오른두층(r)',
    l: '왼두층(l)',
    f: '앞두층(f)',
    b: '뒷두층(b)',
  };
  const dirNames = {
    '': '시계 방향 90°',
    "'": '반시계 방향 90°',
    '2': '180° 회전',
  };
  return `${faceNames[face] || face} ${dirNames[mod || '']}`;
}

export { Cube };
