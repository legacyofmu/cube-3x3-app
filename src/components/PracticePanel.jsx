import React, { useState } from 'react';
import {
  Play,
  RotateCcw,
  CheckCircle2,
  Target,
  BookOpen,
  Sparkles,
} from 'lucide-react';
import { PRACTICE_CATEGORIES } from '../data/practiceAlgorithms';
import { parseMoves, describeMoveKo } from '../engine/cubeEngine';
import { formatTime } from '../utils/formatTime';

export default function PracticePanel({
  activePractice,
  practiceStepIndex,
  practiceCompleted,
  crossActive,
  crossFace,
  crossElapsedMs,
  crossSolved,
  crossBestMs,
  onSelectAlgorithm,
  onReplayPracticeStep,
  onStartCrossPractice,
  onChangeCrossFace,
  onExitPractice,
}) {
  const [tab, setTab] = useState('algorithms');
  const [selectedCategoryId, setSelectedCategoryId] = useState(
    PRACTICE_CATEGORIES[0].id
  );

  const currentCategory =
    PRACTICE_CATEGORIES.find((c) => c.id === selectedCategoryId) ||
    PRACTICE_CATEGORIES[0];

  const algMoves = activePractice ? parseMoves(activePractice.alg) : [];
  const nextMove =
    activePractice && !practiceCompleted
      ? algMoves[practiceStepIndex] || null
      : null;

  return (
    <div className="panel-card practice-panel">
      <div className="subtab-row">
        <button
          type="button"
          className={`subtab-btn ${tab === 'algorithms' ? 'active' : ''}`}
          onClick={() => setTab('algorithms')}
        >
          <BookOpen size={15} />
          공식 암기 (CFOP / 초보)
        </button>
        <button
          type="button"
          className={`subtab-btn ${tab === 'cross' ? 'active' : ''}`}
          onClick={() => setTab('cross')}
        >
          <Target size={15} />
          십자가(Cross) 연습
        </button>
      </div>

      {tab === 'algorithms' ? (
        <div className="practice-body">
          <div className="category-pills">
            {PRACTICE_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`pill-btn ${
                  selectedCategoryId === cat.id ? 'active' : ''
                }`}
                onClick={() => setSelectedCategoryId(cat.id)}
              >
                {cat.title}
              </button>
            ))}
          </div>

          <div className="alg-list">
            {currentCategory.algorithms.map((item) => {
              const isSelected = activePractice?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`alg-item ${isSelected ? 'selected' : ''}`}
                  onClick={() => onSelectAlgorithm(item)}
                >
                  <div className="alg-item-top">
                    <span className="alg-name">{item.name}</span>
                    <span className="alg-badge">{item.level}</span>
                  </div>
                  <code className="alg-code">{item.alg}</code>
                </button>
              );
            })}
          </div>

          {activePractice ? (
            <div className="practice-trainer-box">
              <div className="trainer-header">
                <div>
                  <div className="trainer-title">{activePractice.name}</div>
                  <div className="trainer-desc">{activePractice.desc}</div>
                </div>
                <button
                  type="button"
                  className="btn-ghost btn-sm"
                  onClick={onExitPractice}
                >
                  닫기
                </button>
              </div>

              <div className="step-tokens">
                {algMoves.map((move, idx) => {
                  const state =
                    idx < practiceStepIndex
                      ? 'done'
                      : idx === practiceStepIndex
                      ? 'current'
                      : 'upcoming';
                  return (
                    <span key={idx} className={`step-token ${state}`}>
                      {move}
                    </span>
                  );
                })}
              </div>

              {practiceCompleted ? (
                <div className="trainer-complete">
                  <CheckCircle2 size={18} />
                  <span>공식 연습 완료! 완벽합니다.</span>
                  <button
                    type="button"
                    className="btn-primary btn-sm"
                    onClick={() => onSelectAlgorithm(activePractice)}
                  >
                    <RotateCcw size={14} />
                    다시 연습
                  </button>
                </div>
              ) : (
                <div className="trainer-guidance">
                  <div className="guidance-next">
                    <Sparkles size={15} className="accent-icon" />
                    <span>
                      다음 회전: <strong>{nextMove}</strong> (
                      {describeMoveKo(nextMove)})
                    </span>
                  </div>
                  <div className="trainer-actions">
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={onReplayPracticeStep}
                    >
                      <Play size={14} />
                      1수 따라 보기
                    </button>
                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      onClick={() => onSelectAlgorithm(activePractice)}
                    >
                      <RotateCcw size={14} />
                      셋업 초기화
                    </button>
                  </div>
                </div>
              )}

              <div className="trainer-tip">💡 팁: {activePractice.tip}</div>
            </div>
          ) : (
            <div className="empty-hint">
              위에서 공식을 선택하면 큐브가 해당 케이스로 자동 세팅되고, 3D 화살표로 한 수씩 따라 할 수 있습니다.
            </div>
          )}
        </div>
      ) : (
        <div className="cross-body">
          <div className="cross-desc">
            무작위로 섞인 큐브에서 <strong>십자가(Cross)</strong>만 가장 빠르게 맞추는 타임어택 연습입니다. 4개의 엣지와 옆면 센터 색상이 모두 일치하면 자동으로 완료됩니다.
          </div>

          <div className="cross-target-row">
            <span>목표 기준면:</span>
            <div className="pill-group">
              <button
                type="button"
                className={`pill-btn ${crossFace === 'D' ? 'active' : ''}`}
                onClick={() => onChangeCrossFace('D')}
              >
                아랫면 노랑 (D)
              </button>
              <button
                type="button"
                className={`pill-btn ${crossFace === 'U' ? 'active' : ''}`}
                onClick={() => onChangeCrossFace('U')}
              >
                윗면 하양 (U)
              </button>
            </div>
          </div>

          <div className="cross-timer-display">
            <div className="cross-clock">
              {crossSolved
                ? `완료! ${formatTime(crossElapsedMs)}`
                : crossActive
                ? formatTime(crossElapsedMs)
                : '0.00'}
            </div>
            {crossBestMs != null && (
              <div className="cross-best">최고 기록: {formatTime(crossBestMs)}</div>
            )}
          </div>

          <button
            type="button"
            className="btn-primary w-full"
            onClick={onStartCrossPractice}
          >
            <Target size={16} />
            {crossActive && !crossSolved ? '새 스크램블로 다시 시작' : '십자가 연습 시작 (섞기)'}
          </button>
        </div>
      )}
    </div>
  );
}
