import React from 'react';
import { FACE_COLORS } from '../engine/cubeEngine';

// Facelet offsets in cubejs string: U(0..8), R(9..17), F(18..26), D(27..35), L(36..44), B(45..53)
const NET_FACES = [
  { key: 'U', offset: 0, row: 0, col: 1 },
  { key: 'L', offset: 36, row: 1, col: 0 },
  { key: 'F', offset: 18, row: 1, col: 1 },
  { key: 'R', offset: 9, row: 1, col: 2 },
  { key: 'B', offset: 45, row: 1, col: 3 },
  { key: 'D', offset: 27, row: 2, col: 1 },
];

export default function CubeNet2D({ facelets }) {
  if (!facelets || facelets.length !== 54) return null;

  return (
    <div className="net2d-grid" aria-label="2D 큐브 전개도">
      {NET_FACES.map((face) => (
        <div
          key={face.key}
          className="net2d-face"
          style={{
            gridRow: face.row + 1,
            gridColumn: face.col + 1,
          }}
        >
          {Array.from({ length: 9 }).map((_, idx) => {
            const ch = facelets[face.offset + idx];
            return (
              <span
                key={idx}
                className="net2d-cell"
                style={{ backgroundColor: FACE_COLORS[ch] || '#334155' }}
                title={`${face.key}${idx + 1}: ${ch}`}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}
