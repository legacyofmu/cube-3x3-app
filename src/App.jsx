import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Shuffle,
  RotateCcw,
  Lightbulb,
  BookOpen,
  Timer as TimerIcon,
  Gamepad2,
  Grid2x2,
  Trophy,
  Sparkles,
} from 'lucide-react';
import Cube3D from './components/Cube3D';
import CubeNet2D from './components/CubeNet2D';
import ControlPad from './components/ControlPad';
import HintPanel from './components/HintPanel';
import PracticePanel from './components/PracticePanel';
import TimerPanel from './components/TimerPanel';
import {
  Cube,
  createCube,
  generateScramble,
  isCubeSolved,
  checkCrossSolved,
  invertMove,
  invertMoves,
  parseMoves,
} from './engine/cubeEngine';
import { formatTime } from './utils/formatTime';

const STORAGE_RECORDS_KEY = 'cubix3d_wca_records_v1';
const STORAGE_CROSS_BEST_KEY = 'cubix3d_cross_best_v1';

const MODES = [
  { id: 'free', label: '자유 풀기', icon: Gamepad2 },
  { id: 'hint', label: '힌트 · AI 솔버', icon: Lightbulb },
  { id: 'practice', label: '연습 · CFOP', icon: BookOpen },
  { id: 'timer', label: 'WCA 타이머', icon: TimerIcon },
];

function fireCelebration() {
  confetti({
    particleCount: 90,
    spread: 75,
    origin: { y: 0.58 },
  });
}

export default function App() {
  const cubeRef = useRef(createCube());
  const cube3dRef = useRef(null);
  const workerRef = useRef(null);
  const solveRequestIdRef = useRef(0);

  const [mode, setMode] = useState('free');
  const [facelets, setFacelets] = useState(() => cubeRef.current.asString());
  const [moveHistory, setMoveHistory] = useState([]);
  const [isSolved, setIsSolved] = useState(true);
  const [hasBeenScrambled, setHasBeenScrambled] = useState(false);
  const [showNet2D, setShowNet2D] = useState(true);
  const [scrambleText, setScrambleText] = useState('');
  const [isScrambling, setIsScrambling] = useState(false);

  // Free Play timer & celebration
  const [freeStartMs, setFreeStartMs] = useState(null);
  const [freeElapsedMs, setFreeElapsedMs] = useState(0);
  const [celebrationInfo, setCelebrationInfo] = useState(null);

  // Hint / Solver state
  const [solverReady, setSolverReady] = useState(false);
  const [solvingHint, setSolvingHint] = useState(false);
  const [hintMoves, setHintMoves] = useState([]);
  const [hintIndex, setHintIndex] = useState(0);
  const [autoSolving, setAutoSolving] = useState(false);
  const autoSolveAbortRef = useRef(false);

  // Practice state
  const [activePractice, setActivePractice] = useState(null);
  const [practiceStepIndex, setPracticeStepIndex] = useState(0);
  const [practiceHalfDouble, setPracticeHalfDouble] = useState(false);
  const [practiceCompleted, setPracticeCompleted] = useState(false);

  // Cross practice state
  const [crossActive, setCrossActive] = useState(false);
  const [crossFace, setCrossFace] = useState('D');
  const [crossStartMs, setCrossStartMs] = useState(null);
  const [crossElapsedMs, setCrossElapsedMs] = useState(0);
  const [crossSolved, setCrossSolved] = useState(false);
  const [crossBestMs, setCrossBestMs] = useState(() => {
    const saved = localStorage.getItem(STORAGE_CROSS_BEST_KEY);
    return saved ? Number(saved) : null;
  });

  // WCA Timer state
  const [useInspection, setUseInspection] = useState(true);
  const [timerPhase, setTimerPhase] = useState('idle'); // 'idle' | 'inspection' | 'holding' | 'running' | 'stopped'
  const [inspectionLeftMs, setInspectionLeftMs] = useState(15000);
  const [inspectionPenalty, setInspectionPenalty] = useState(null);
  const [timerElapsedMs, setTimerElapsedMs] = useState(0);
  const [wcaRecords, setWcaRecords] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_RECORDS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const timerRunStartRef = useRef(0);
  const inspectionStartRef = useRef(0);
  const spaceHoldTimeoutRef = useRef(null);
  const spaceReadyRef = useRef(false);
  const timerPhaseRef = useRef(timerPhase);
  timerPhaseRef.current = timerPhase;

  // Persist WCA records
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_RECORDS_KEY, JSON.stringify(wcaRecords));
    } catch {
      // ignore storage quota errors
    }
  }, [wcaRecords]);

  // Initialize Kociemba solver Web Worker
  useEffect(() => {
    const worker = new Worker(
      new URL('./workers/solverWorker.js', import.meta.url),
      { type: 'module' }
    );
    workerRef.current = worker;

    worker.onmessage = (e) => {
      const { type, id, solution, error } = e.data || {};
      if (type === 'READY') {
        setSolverReady(true);
      } else if (type === 'SOLUTION') {
        if (id !== solveRequestIdRef.current) return;
        setSolvingHint(false);
        const moves = parseMoves(solution);
        setHintMoves(moves);
        setHintIndex(0);
      } else if (type === 'ERROR') {
        if (id === solveRequestIdRef.current) {
          setSolvingHint(false);
        }
        console.error('Solver worker error:', error);
      }
    };

    worker.postMessage({ type: 'INIT' });

    return () => {
      worker.terminate();
    };
  }, []);

  // Free play live timer tick
  useEffect(() => {
    if (!freeStartMs || isSolved || mode !== 'free') return;
    const id = setInterval(() => {
      setFreeElapsedMs(performance.now() - freeStartMs);
    }, 50);
    return () => clearInterval(id);
  }, [freeStartMs, isSolved, mode]);

  // Cross practice live timer tick
  useEffect(() => {
    if (!crossActive || crossSolved || !crossStartMs) return;
    const id = setInterval(() => {
      setCrossElapsedMs(performance.now() - crossStartMs);
    }, 30);
    return () => clearInterval(id);
  }, [crossActive, crossSolved, crossStartMs]);

  // WCA Inspection & Running timer RAF loop
  useEffect(() => {
    if (timerPhase !== 'inspection' && timerPhase !== 'running') return;
    let rafId = 0;

    const tick = () => {
      if (timerPhaseRef.current === 'inspection') {
        const left = 15000 - (performance.now() - inspectionStartRef.current);
        setInspectionLeftMs(left);
        if (left <= 0 && left > -2000) {
          setInspectionPenalty('+2');
        } else if (left <= -2000) {
          setInspectionPenalty('DNF');
        }
      } else if (timerPhaseRef.current === 'running') {
        setTimerElapsedMs(performance.now() - timerRunStartRef.current);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [timerPhase]);

  const stopAndRecordWcaSolve = useCallback(() => {
    if (timerPhaseRef.current !== 'running') return;
    const finalMs = Math.round(performance.now() - timerRunStartRef.current);
    setTimerElapsedMs(finalMs);
    setTimerPhase('stopped');

    const newRec = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timeMs: finalMs,
      penalty: inspectionPenalty,
      moves: moveHistory.length,
      scramble: scrambleText,
    };
    setWcaRecords((prev) => [newRec, ...prev].slice(0, 100));
  }, [inspectionPenalty, moveHistory.length, scrambleText]);

  const requestHintForCurrentCube = useCallback(() => {
    if (!workerRef.current || isCubeSolved(cubeRef.current)) return;
    setSolvingHint(true);
    const reqId = ++solveRequestIdRef.current;
    workerRef.current.postMessage({
      type: 'SOLVE',
      id: reqId,
      facelets: cubeRef.current.asString(),
    });
  }, []);

  // Core logical move processor (called for both 3D drag moves and button/keyboard moves)
  const applyLogicalMove = useCallback(
    (move, { recordHistory = true } = {}) => {
      cubeRef.current.move(move);
      const nextFacelets = cubeRef.current.asString();
      const solvedNow = isCubeSolved(cubeRef.current);

      setFacelets(nextFacelets);
      setIsSolved(solvedNow);

      let nextMoveCount = moveHistory.length;
      if (recordHistory) {
        setMoveHistory((prev) => {
          const next = [...prev, move];
          nextMoveCount = next.length;
          return next;
        });
      }

      // Free Play start timer on first move after scramble
      if (mode === 'free' && hasBeenScrambled && !freeStartMs && !solvedNow) {
        setFreeStartMs(performance.now());
      }

      // Free Play completion celebration
      if (mode === 'free' && hasBeenScrambled && solvedNow) {
        const finalTime = freeStartMs ? performance.now() - freeStartMs : 0;
        setFreeElapsedMs(finalTime);
        setFreeStartMs(null);
        setHasBeenScrambled(false);
        setCelebrationInfo({
          timeMs: finalTime,
          moves: nextMoveCount,
        });
        fireCelebration();
      }

      // Hint Mode progression tracking
      if (mode === 'hint' && hintMoves.length > 0) {
        const expected = hintMoves[hintIndex];
        if (expected === move) {
          const nextIdx = hintIndex + 1;
          setHintIndex(nextIdx);
          if (solvedNow) {
            setHintMoves([]);
            setAutoSolving(false);
            fireCelebration();
          }
        } else if (!autoSolving) {
          // User deviated from hint; recompute from new state if not solved
          setHintMoves([]);
          setHintIndex(0);
          if (!solvedNow) {
            setSolvingHint(true);
            const reqId = ++solveRequestIdRef.current;
            workerRef.current?.postMessage({
              type: 'SOLVE',
              id: reqId,
              facelets: nextFacelets,
            });
          }
        }
      }

      // Practice Mode step tracking
      if (mode === 'practice' && activePractice && !practiceCompleted) {
        const algMoves = parseMoves(activePractice.alg);
        const expected = algMoves[practiceStepIndex];
        if (expected) {
          if (move === expected) {
            setPracticeHalfDouble(false);
            const nextStep = practiceStepIndex + 1;
            setPracticeStepIndex(nextStep);
            if (nextStep >= algMoves.length) {
              setPracticeCompleted(true);
              fireCelebration();
            }
          } else if (expected.endsWith('2') && move[0] === expected[0] && move.length <= 2) {
            if (!practiceHalfDouble) {
              setPracticeHalfDouble(true);
            } else {
              setPracticeHalfDouble(false);
              const nextStep = practiceStepIndex + 1;
              setPracticeStepIndex(nextStep);
              if (nextStep >= algMoves.length) {
                setPracticeCompleted(true);
                fireCelebration();
              }
            }
          }
        }
      }

      // Cross Practice timer & detection
      if (mode === 'practice' && crossActive && !crossSolved) {
        if (!crossStartMs) {
          setCrossStartMs(performance.now());
        }
        if (checkCrossSolved(cubeRef.current, crossFace)) {
          const elapsed = crossStartMs ? performance.now() - crossStartMs : 0;
          setCrossElapsedMs(elapsed);
          setCrossSolved(true);
          setCrossStartMs(null);
          if (crossBestMs == null || elapsed < crossBestMs) {
            setCrossBestMs(elapsed);
            localStorage.setItem(STORAGE_CROSS_BEST_KEY, String(Math.round(elapsed)));
          }
          fireCelebration();
        }
      }

      // WCA Timer auto-start / auto-stop on 3D cube solve
      if (mode === 'timer') {
        if (timerPhaseRef.current === 'running' && solvedNow) {
          stopAndRecordWcaSolve();
        }
      }
    },
    [
      activePractice,
      autoSolving,
      crossActive,
      crossBestMs,
      crossFace,
      crossSolved,
      crossStartMs,
      freeStartMs,
      hasBeenScrambled,
      hintIndex,
      hintMoves,
      mode,
      moveHistory.length,
      practiceCompleted,
      practiceHalfDouble,
      practiceStepIndex,
      stopAndRecordWcaSolve,
    ]
  );

  // Execute a move programmatically (button / keyboard / script)
  const triggerMove = useCallback(
    (move, duration = 160) => {
      if (isScrambling) return;
      applyLogicalMove(move);
      cube3dRef.current?.enqueueMoves([move], { duration });
    },
    [applyLogicalMove, isScrambling]
  );

  // Handle user drag directly on 3D cube
  const handleUserDragMove = useCallback(
    (move) => {
      applyLogicalMove(move);
    },
    [applyLogicalMove]
  );

  // Undo last move
  const handleUndo = useCallback(() => {
    if (isScrambling || autoSolving || moveHistory.length === 0) return;
    const lastMove = moveHistory[moveHistory.length - 1];
    const inv = invertMove(lastMove);
    setMoveHistory((prev) => prev.slice(0, -1));
    cubeRef.current.move(inv);
    setFacelets(cubeRef.current.asString());
    setIsSolved(isCubeSolved(cubeRef.current));
    cube3dRef.current?.enqueueMoves([inv], { duration: 140 });
  }, [autoSolving, isScrambling, moveHistory]);

  // Reset cube to solved state
  const handleResetCube = useCallback(() => {
    autoSolveAbortRef.current = true;
    setAutoSolving(false);
    setIsScrambling(false);
    cubeRef.current = new Cube();
    cube3dRef.current?.resetInstant([]);
    setFacelets(cubeRef.current.asString());
    setMoveHistory([]);
    setIsSolved(true);
    setHasBeenScrambled(false);
    setScrambleText('');
    setFreeStartMs(null);
    setFreeElapsedMs(0);
    setCelebrationInfo(null);
    setHintMoves([]);
    setHintIndex(0);
  }, []);

  // Scramble cube with smooth fast animation
  const handleScramble = useCallback(
    (length = 20) => {
      if (isScrambling || autoSolving) return;
      const seqStr = generateScramble(length);
      const moves = parseMoves(seqStr);

      setIsScrambling(true);
      setCelebrationInfo(null);
      setHintMoves([]);
      setHintIndex(0);
      setFreeStartMs(null);
      setFreeElapsedMs(0);

      // Reset to solved cleanly first, then animate scramble
      cubeRef.current = new Cube();
      cube3dRef.current?.resetInstant([]);
      setMoveHistory([]);
      setScrambleText(seqStr);

      cubeRef.current.move(seqStr);
      const finalFacelets = cubeRef.current.asString();
      setFacelets(finalFacelets);
      setIsSolved(false);
      setHasBeenScrambled(true);

      cube3dRef.current?.enqueueMoves(moves, {
        duration: 55,
        onAllComplete: () => {
          setIsScrambling(false);
        },
      });
    },
    [autoSolving, isScrambling]
  );

  // Auto-solve remaining hint steps sequentially
  const handleAutoSolve = useCallback(() => {
    if (autoSolving || hintMoves.length === 0 || hintIndex >= hintMoves.length) {
      return;
    }
    const remaining = hintMoves.slice(hintIndex);
    setAutoSolving(true);
    autoSolveAbortRef.current = false;

    const runStep = (idx) => {
      if (autoSolveAbortRef.current || idx >= remaining.length) {
        setAutoSolving(false);
        return;
      }
      const m = remaining[idx];
      cube3dRef.current?.enqueueMoves([m], {
        duration: 210,
        onAllComplete: () => {
          cubeRef.current.move(m);
          const nextFacelets = cubeRef.current.asString();
          const solvedNow = isCubeSolved(cubeRef.current);
          setFacelets(nextFacelets);
          setIsSolved(solvedNow);
          setMoveHistory((prev) => [...prev, m]);
          setHintIndex((prev) => prev + 1);
          if (solvedNow) {
            setAutoSolving(false);
            setHintMoves([]);
            fireCelebration();
          } else {
            runStep(idx + 1);
          }
        },
      });
    };

    runStep(0);
  }, [autoSolving, hintIndex, hintMoves]);

  const handleStopAutoSolve = useCallback(() => {
    autoSolveAbortRef.current = true;
    cube3dRef.current?.clearQueue();
    setAutoSolving(false);
  }, []);

  // Practice mode: select algorithm -> setup inverse on cube
  const handleSelectAlgorithm = useCallback((item) => {
    setAutoSolving(false);
    setCrossActive(false);
    setCelebrationInfo(null);
    setHasBeenScrambled(false);

    const setupMoves = invertMoves(item.alg);
    cubeRef.current = new Cube();
    if (setupMoves.length > 0) {
      cubeRef.current.move(setupMoves.join(' '));
    }
    cube3dRef.current?.resetInstant(setupMoves);
    setFacelets(cubeRef.current.asString());
    setIsSolved(isCubeSolved(cubeRef.current));
    setMoveHistory([]);
    setActivePractice(item);
    setPracticeStepIndex(0);
    setPracticeHalfDouble(false);
    setPracticeCompleted(false);
  }, []);

  const handleReplayPracticeStep = useCallback(() => {
    if (!activePractice || practiceCompleted) return;
    const moves = parseMoves(activePractice.alg);
    const next = moves[practiceStepIndex];
    if (next) {
      triggerMove(next, 240);
    }
  }, [activePractice, practiceCompleted, practiceStepIndex, triggerMove]);

  const handleStartCrossPractice = useCallback(() => {
    setActivePractice(null);
    setPracticeCompleted(false);
    setCrossSolved(false);
    setCrossStartMs(null);
    setCrossElapsedMs(0);
    setCrossActive(true);
    handleScramble(14);
  }, [handleScramble]);

  // WCA Timer controls
  const startWcaInspection = useCallback(() => {
    setInspectionPenalty(null);
    setInspectionLeftMs(15000);
    inspectionStartRef.current = performance.now();
    setTimerPhase('inspection');
  }, []);

  const startWcaRunning = useCallback(() => {
    timerRunStartRef.current = performance.now();
    setTimerElapsedMs(0);
    setTimerPhase('running');
  }, []);

  const handleToggleTimerButton = useCallback(() => {
    if (timerPhase === 'running') {
      stopAndRecordWcaSolve();
    } else if (timerPhase === 'inspection' || timerPhase === 'idle' || timerPhase === 'stopped') {
      if (timerPhase !== 'inspection') setInspectionPenalty(null);
      startWcaRunning();
    }
  }, [startWcaRunning, stopAndRecordWcaSolve, timerPhase]);

  const handleNewWcaScramble = useCallback(() => {
    setTimerPhase('idle');
    setTimerElapsedMs(0);
    setInspectionPenalty(null);
    handleScramble(20);
  }, [handleScramble]);

  // Mode switching cleanup
  const handleSwitchMode = useCallback((nextMode) => {
    autoSolveAbortRef.current = true;
    setAutoSolving(false);
    setMode(nextMode);
    setCelebrationInfo(null);
    if (nextMode !== 'hint') {
      setHintMoves([]);
      setHintIndex(0);
    }
    if (nextMode !== 'practice') {
      setActivePractice(null);
      setCrossActive(false);
    }
  }, []);

  // Keyboard shortcuts (U/R/F/D/L/B + Shift for prime, Z for Undo, Space for WCA Timer)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      if (e.code === 'Space' && mode === 'timer') {
        e.preventDefault();
        if (e.repeat) return;

        if (timerPhaseRef.current === 'running') {
          stopAndRecordWcaSolve();
          return;
        }
        if (
          timerPhaseRef.current === 'idle' ||
          timerPhaseRef.current === 'stopped' ||
          timerPhaseRef.current === 'inspection'
        ) {
          spaceReadyRef.current = false;
          if (useInspection && (timerPhaseRef.current === 'idle' || timerPhaseRef.current === 'stopped')) {
            startWcaInspection();
            return;
          }
          spaceHoldTimeoutRef.current = setTimeout(() => {
            spaceReadyRef.current = true;
            setTimerPhase('holding');
          }, 260);
        }
        return;
      }

      const key = e.key.toUpperCase();
      if (['U', 'R', 'F', 'D', 'L', 'B'].includes(key)) {
        e.preventDefault();
        const move = e.shiftKey ? `${key}'` : key;
        triggerMove(move);
      } else if (key === 'M' || key === 'X' || key === 'Y') {
        e.preventDefault();
        const base = key === 'M' ? 'M' : key.toLowerCase();
        triggerMove(e.shiftKey ? `${base}'` : base);
      } else if (key === 'Z' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        handleUndo();
      }
    };

    const onKeyUp = (e) => {
      if (e.code !== 'Space' || mode !== 'timer') return;
      e.preventDefault();
      if (spaceHoldTimeoutRef.current) {
        clearTimeout(spaceHoldTimeoutRef.current);
        spaceHoldTimeoutRef.current = null;
      }
      if (spaceReadyRef.current && timerPhaseRef.current === 'holding') {
        spaceReadyRef.current = false;
        startWcaRunning();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    handleUndo,
    mode,
    startWcaInspection,
    startWcaRunning,
    stopAndRecordWcaSolve,
    triggerMove,
    useInspection,
  ]);

  // Active 3D hint arrow move
  const activeHintArrow = useMemo(() => {
    if (mode === 'hint' && hintMoves.length > 0 && hintIndex < hintMoves.length) {
      return hintMoves[hintIndex];
    }
    if (mode === 'practice' && activePractice && !practiceCompleted) {
      const moves = parseMoves(activePractice.alg);
      return moves[practiceStepIndex] || null;
    }
    return null;
  }, [activePractice, hintIndex, hintMoves, mode, practiceCompleted, practiceStepIndex]);

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand">
          <div className="brand-cube-icon" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
          </div>
          <div>
            <h1>CUBIX 3D</h1>
            <span className="brand-sub">3x3 루빅스 큐브 스튜디오</span>
          </div>
        </div>

        <nav className="mode-nav" aria-label="모드 선택">
          {MODES.map((m) => {
            const Icon = m.icon;
            return (
              <button
                key={m.id}
                type="button"
                className={`mode-btn ${mode === m.id ? 'active' : ''}`}
                onClick={() => handleSwitchMode(m.id)}
              >
                <Icon size={16} />
                <span>{m.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="top-actions">
          <button
            type="button"
            className={`btn-ghost btn-sm ${showNet2D ? 'active-outline' : ''}`}
            onClick={() => setShowNet2D((v) => !v)}
            title="2D 전개도 보기/숨기기"
          >
            <Grid2x2 size={15} />
            전개도
          </button>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => handleScramble(20)}
            disabled={isScrambling || autoSolving}
          >
            <Shuffle size={15} />
            섞기
          </button>
          <button
            type="button"
            className="btn-ghost btn-sm"
            onClick={handleResetCube}
          >
            <RotateCcw size={15} />
            초기화
          </button>
        </div>
      </header>

      <main className="workspace-grid">
        <section className="stage-column">
          <div className="cube-stage-card">
            <div className="stage-hud-top">
              <div className="hud-chips">
                <span className={`status-chip ${isSolved ? 'solved' : 'scrambled'}`}>
                  {isSolved ? '완성됨 (Solved)' : '풀이 진행 중'}
                </span>
                <span className="hud-chip">회전 수: {moveHistory.length}</span>
                {mode === 'free' && (freeStartMs || freeElapsedMs > 0) && (
                  <span className="hud-chip accent">
                    시간: {formatTime(freeElapsedMs)}
                  </span>
                )}
              </div>
              <div className="hud-tip">
                큐브 면을 드래그하면 층 회전 · 빈 배경을 드래그하면 시점 회전
              </div>
            </div>

            <Cube3D
              ref={cube3dRef}
              onUserMove={handleUserDragMove}
              hintMove={activeHintArrow}
              interactive={!isScrambling && !autoSolving}
              celebrating={Boolean(celebrationInfo)}
            />

            {showNet2D && (
              <div className="net2d-floating">
                <CubeNet2D facelets={facelets} />
              </div>
            )}

            {celebrationInfo && (
              <div className="celebration-toast">
                <Trophy size={22} className="trophy-icon" />
                <div>
                  <strong>축하합니다! 6면 완성!</strong>
                  <span>
                    소요 시간 {formatTime(celebrationInfo.timeMs)} · 총{' '}
                    {celebrationInfo.moves}회전
                  </span>
                </div>
                <button
                  type="button"
                  className="btn-primary btn-sm"
                  onClick={() => handleScramble(20)}
                >
                  다시 섞기
                </button>
              </div>
            )}
          </div>

          <ControlPad
            onMove={(m) => triggerMove(m)}
            onUndo={handleUndo}
            onResetCamera={() => cube3dRef.current?.resetCamera()}
            canUndo={moveHistory.length > 0}
            disabled={isScrambling || autoSolving}
          />
        </section>

        <aside className="side-column">
          {mode === 'free' && (
            <div className="panel-card free-panel">
              <h3 className="panel-title">
                <Sparkles size={17} className="accent-icon" />
                자유 풀기 모드
              </h3>
              <p className="panel-subtitle">
                큐브를 무작위로 섞은 뒤 직접 돌려서 6면을 모두 맞춰보세요. 완성되면 소요 시간과 회전 수가 기록됩니다.
              </p>

              <div className="free-cta-group">
                <button
                  type="button"
                  className="btn-primary flex-1"
                  onClick={() => handleScramble(20)}
                  disabled={isScrambling}
                >
                  <Shuffle size={16} />
                  {isScrambling ? '섞는 중...' : '새로 섞기 (20수)'}
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    handleSwitchMode('hint');
                    if (!isSolved) {
                      setTimeout(requestHintForCurrentCube, 60);
                    }
                  }}
                >
                  <Lightbulb size={16} />
                  힌트 보기
                </button>
              </div>

              {scrambleText && (
                <div className="scramble-banner">
                  <span className="scramble-tag">SCRAMBLE</span>
                  <code>{scrambleText}</code>
                </div>
              )}

              <div className="history-log-box">
                <div className="section-label">최근 회전 기록 ({moveHistory.length})</div>
                {moveHistory.length === 0 ? (
                  <div className="empty-hint">아직 회전 기록이 없습니다.</div>
                ) : (
                  <div className="move-log-stream">
                    {moveHistory.slice(-36).map((m, idx) => (
                      <span key={idx} className="log-pill">
                        {m}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {mode === 'hint' && (
            <HintPanel
              solverReady={solverReady}
              solving={solvingHint}
              autoSolving={autoSolving}
              isSolved={isSolved}
              hintMoves={hintMoves}
              hintIndex={hintIndex}
              onRequestHint={requestHintForCurrentCube}
              onStepHint={() => {
                const next = hintMoves[hintIndex];
                if (next) triggerMove(next, 210);
              }}
              onAutoSolve={handleAutoSolve}
              onStopAutoSolve={handleStopAutoSolve}
              onScramble={() => handleScramble(20)}
            />
          )}

          {mode === 'practice' && (
            <PracticePanel
              activePractice={activePractice}
              practiceStepIndex={practiceStepIndex}
              practiceCompleted={practiceCompleted}
              crossActive={crossActive}
              crossFace={crossFace}
              crossElapsedMs={crossElapsedMs}
              crossSolved={crossSolved}
              crossBestMs={crossBestMs}
              onSelectAlgorithm={handleSelectAlgorithm}
              onReplayPracticeStep={handleReplayPracticeStep}
              onStartCrossPractice={handleStartCrossPractice}
              onChangeCrossFace={setCrossFace}
              onExitPractice={() => setActivePractice(null)}
            />
          )}

          {mode === 'timer' && (
            <TimerPanel
              phase={timerPhase}
              inspectionLeftMs={inspectionLeftMs}
              elapsedMs={timerElapsedMs}
              inspectionPenalty={inspectionPenalty}
              useInspection={useInspection}
              onToggleInspection={setUseInspection}
              onStartInspection={startWcaInspection}
              onToggleHoldOrStop={handleToggleTimerButton}
              records={wcaRecords}
              onClearRecords={() => setWcaRecords([])}
              onDeleteRecord={(id) =>
                setWcaRecords((prev) => prev.filter((r) => r.id !== id))
              }
              onNewScramble={handleNewWcaScramble}
              currentScramble={scrambleText}
            />
          )}
        </aside>
      </main>
    </div>
  );
}
