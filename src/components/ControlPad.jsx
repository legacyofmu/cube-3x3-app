import React, { useState } from 'react';
import { Undo2, RotateCcw, ChevronDown, ChevronUp } from 'lucide-react';

const PRIMARY_MOVES = [
  ['U', "U'"],
  ['R', "R'"],
  ['F', "F'"],
  ['D', "D'"],
  ['L', "L'"],
  ['B', "B'"],
];

const EXTRA_MOVES = [
  ['M', "M'"],
  ['E', "E'"],
  ['S', "S'"],
  ['x', "x'"],
  ['y', "y'"],
  ['z', "z'"],
];

export default function ControlPad({
  onMove,
  onUndo,
  onResetCamera,
  canUndo,
  disabled,
}) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  return (
    <div className="control-pad">
      <div className="control-pad-header">
        <span className="section-label">회전 컨트롤 & 단축키 (U/R/F/D/L/B, Shift=역회전)</span>
        <div className="control-pad-actions">
          <button
            type="button"
            className="btn-ghost btn-sm"
            onClick={onUndo}
            disabled={disabled || !canUndo}
            title="실행 취소 (Z)"
          >
            <Undo2 size={14} />
            되돌리기
          </button>
          <button
            type="button"
            className="btn-ghost btn-sm"
            onClick={onResetCamera}
            title="카메라 시점 초기화"
          >
            <RotateCcw size={14} />
            시점 리셋
          </button>
          <button
            type="button"
            className="btn-ghost btn-sm"
            onClick={() => setShowAdvanced((v) => !v)}
          >
            {showAdvanced ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            슬라이스/전체
          </button>
        </div>
      </div>

      <div className="move-btn-grid">
        {PRIMARY_MOVES.map(([cw, ccw]) => (
          <div key={cw} className="move-pair">
            <button
              type="button"
              className="move-btn"
              disabled={disabled}
              onClick={() => onMove(cw)}
            >
              {cw}
            </button>
            <button
              type="button"
              className="move-btn move-btn-prime"
              disabled={disabled}
              onClick={() => onMove(ccw)}
            >
              {ccw}
            </button>
          </div>
        ))}
      </div>

      {showAdvanced && (
        <div className="move-btn-grid move-btn-grid-extra">
          {EXTRA_MOVES.map(([cw, ccw]) => (
            <div key={cw} className="move-pair">
              <button
                type="button"
                className="move-btn move-btn-extra"
                disabled={disabled}
                onClick={() => onMove(cw)}
              >
                {cw}
              </button>
              <button
                type="button"
                className="move-btn move-btn-extra"
                disabled={disabled}
                onClick={() => onMove(ccw)}
              >
                {ccw}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
