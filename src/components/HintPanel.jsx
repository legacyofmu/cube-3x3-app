import React from 'react';
import {
  Lightbulb,
  Play,
  FastForward,
  Square,
  Sparkles,
  Loader2,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { describeMoveKo } from '../engine/cubeEngine';

export default function HintPanel({
  solverReady,
  solving,
  autoSolving,
  isSolved,
  hintMoves,
  hintIndex,
  onRequestHint,
  onStepHint,
  onAutoSolve,
  onStopAutoSolve,
  onScramble,
}) {
  const currentMove =
    hintMoves.length > 0 && hintIndex < hintMoves.length
      ? hintMoves[hintIndex]
      : null;

  const remainingCount = Math.max(0, hintMoves.length - hintIndex);

  return (
    <div className="panel-card hint-panel">
      <div className="hint-header">
        <div>
          <h3 className="panel-title">
            <Lightbulb size={17} className="accent-icon" />
            Kociemba AI 힌트 솔버
          </h3>
          <p className="panel-subtitle">
            현재 큐브 상태를 분석해 최단 2-Phase 해법을 안내합니다.
          </p>
        </div>
        <span className={`solver-pill ${solverReady ? 'ready' : 'loading'}`}>
          {solverReady ? '솔버 준비됨' : '테이블 초기화 중...'}
        </span>
      </div>

      {isSolved ? (
        <div className="solved-callout">
          <CheckCircle2 size={20} />
          <div>
            <strong>이미 완성된 상태입니다!</strong>
            <p>큐브를 섞은 뒤 힌트 모드를 사용해 보세요.</p>
          </div>
          <button type="button" className="btn-primary btn-sm" onClick={onScramble}>
            섞기
          </button>
        </div>
      ) : (
        <>
          <div className="hint-cta-row">
            <button
              type="button"
              className="btn-primary flex-1"
              onClick={onRequestHint}
              disabled={solving || autoSolving}
            >
              {solving ? (
                <>
                  <Loader2 size={16} className="spin" />
                  해법 계산 중...
                </>
              ) : (
                <>
                  <RefreshCw size={16} />
                  {hintMoves.length > 0 ? '현재 상태에서 재계산' : '해법 힌트 받기'}
                </>
              )}
            </button>
          </div>

          {hintMoves.length > 0 && currentMove && (
            <div className="hint-result-box">
              <div className="hint-next-card">
                <div className="hint-next-badge">
                  다음 1수 ({hintIndex + 1} / {hintMoves.length})
                </div>
                <div className="hint-next-move-row">
                  <span className="hint-move-big">{currentMove}</span>
                  <div className="hint-move-desc">
                    <strong>{describeMoveKo(currentMove)}</strong>
                    <span>3D 큐브의 파란색 화살표 방향으로 직접 돌려보세요.</span>
                  </div>
                </div>
              </div>

              <div className="hint-controls-row">
                <button
                  type="button"
                  className="btn-secondary flex-1"
                  onClick={onStepHint}
                  disabled={autoSolving}
                >
                  <Play size={15} />
                  1수 실행
                </button>
                {autoSolving ? (
                  <button
                    type="button"
                    className="btn-danger flex-1"
                    onClick={onStopAutoSolve}
                  >
                    <Square size={15} />
                    자동 풀이 정지
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-primary flex-1"
                    onClick={onAutoSolve}
                  >
                    <FastForward size={15} />
                    자동 풀이 ({remainingCount}수)
                  </button>
                )}
              </div>

              <div className="step-tokens">
                {hintMoves.map((m, idx) => {
                  const status =
                    idx < hintIndex
                      ? 'done'
                      : idx === hintIndex
                      ? 'current'
                      : 'upcoming';
                  return (
                    <span key={idx} className={`step-token ${status}`}>
                      {m}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {hintMoves.length === 0 && !solving && (
            <div className="empty-hint">
              <Sparkles size={15} className="accent-icon" />
              <span>
                <strong>해법 힌트 받기</strong>를 누르면 20수 내외의 최단 해법과 3D 방향 화살표가 표시됩니다.
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
