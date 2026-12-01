import { describe, expect, it } from 'vitest';
import {
  Cube,
  createCube,
  generateScramble,
  invertMoves,
  isCubeSolved,
  checkCrossSolved,
  parseMoves,
} from './cubeEngine';
import { getMoveSpec, resolveMoveFromSlice } from './moveSpecs';
import { PRACTICE_CATEGORIES } from '../data/practiceAlgorithms';
import { formatTime, computeWcaAverage } from '../utils/formatTime';

describe('cubeEngine', () => {
  it('generates valid WCA-style scrambles without redundant consecutive axes', () => {
    const scramble = generateScramble(20);
    const tokens = parseMoves(scramble);
    expect(tokens).toHaveLength(20);
    for (let i = 1; i < tokens.length; i++) {
      expect(tokens[i][0]).not.toBe(tokens[i - 1][0]);
    }
  });

  it('detects solved cubes even after whole-cube rotations x/y/z', () => {
    const c = createCube("x y2 z'");
    expect(isCubeSolved(c)).toBe(true);
    c.move('R');
    expect(isCubeSolved(c)).toBe(false);
  });

  it('detects D and U cross correctly', () => {
    const c = createCube();
    expect(checkCrossSolved(c, 'D')).toBe(true);
    expect(checkCrossSolved(c, 'U')).toBe(true);

    // Messing up only top layer preserves D cross
    c.move("R U R' U'");
    // Wait: R U R' U' touches FR edge? Let's test U only:
    const c2 = createCube('U');
    expect(checkCrossSolved(c2, 'D')).toBe(true);
    expect(checkCrossSolved(c2, 'U')).toBe(false);
  });

  it('inverts and solves every practice algorithm cleanly', () => {
    for (const cat of PRACTICE_CATEGORIES) {
      for (const item of cat.algorithms) {
        const setup = invertMoves(item.alg);
        const cube = createCube(setup.join(' '));
        cube.move(item.alg);
        expect(isCubeSolved(cube)).toBe(true);
      }
    }
  });

  it('round-trips moveSpecs and resolveMoveFromSlice for all 9 slices', () => {
    const singleQuarterMoves = [
      'R', "R'", 'M', "M'", 'L', "L'",
      'U', "U'", 'E', "E'", 'D', "D'",
      'F', "F'", 'S', "S'", 'B', "B'",
    ];
    for (const move of singleQuarterMoves) {
      const spec = getMoveSpec(move);
      expect(spec).not.toBeNull();
      expect(spec.layers).toHaveLength(1);
      const resolved = resolveMoveFromSlice(
        spec.axis,
        spec.layers[0],
        spec.angle
      );
      expect(resolved).toBe(move);
    }
  });

  it('solves a scrambled cube using Kociemba Two-Phase solver', () => {
    Cube.initSolver();
    const scramble = generateScramble(20);
    const cube = createCube(scramble);
    expect(isCubeSolved(cube)).toBe(false);
    const solution = cube.solve();
    cube.move(solution);
    expect(isCubeSolved(cube)).toBe(true);
  });
});

describe('formatTime & WCA averages', () => {
  it('formats centiseconds and minutes accurately', () => {
    expect(formatTime(8450)).toBe('8.45');
    expect(formatTime(64230)).toBe('1:04.23');
  });

  it('computes Ao5 dropping best and worst with +2 and DNF handling', () => {
    const records = [
      { timeMs: 10000, penalty: null },
      { timeMs: 12000, penalty: '+2' }, // 14000
      { timeMs: 11000, penalty: null },
      { timeMs: 9000, penalty: null }, // best -> dropped
      { timeMs: 15000, penalty: 'DNF' }, // worst -> dropped
    ];
    // Remaining: 10000, 14000, 11000 => avg 11667
    expect(computeWcaAverage(records, 5)).toBe(11667);

    const twoDnf = [
      { timeMs: 10000, penalty: 'DNF' },
      { timeMs: 10000, penalty: 'DNF' },
      { timeMs: 11000, penalty: null },
      { timeMs: 12000, penalty: null },
      { timeMs: 13000, penalty: null },
    ];
    expect(computeWcaAverage(twoDnf, 5)).toBe('DNF');
  });
});
