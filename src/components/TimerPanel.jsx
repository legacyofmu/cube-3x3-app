import React from 'react';
import { Timer, Trash2, Play, Square, Flag } from 'lucide-react';
import {
  formatTime,
  computeWcaAverage,
  getEffectiveTime,
} from '../utils/formatTime';

export default function TimerPanel({
  phase, // 'idle' | 'inspection' | 'holding' | 'running' | 'stopped'
  inspectionLeftMs,
  elapsedMs,
  inspectionPenalty,
  useInspection,
  onToggleInspection,
  onStartInspection,
  onToggleHoldOrStop,
  records,
  onClearRecords,
  onDeleteRecord,
  onNewScramble,
  currentScramble,
}) {
  const ao5 = computeWcaAverage(records, 5);
  const ao12 = computeWcaAverage(records, 12);
  const validTimes = records
    .map(getEffectiveTime)
    .filter((v) => Number.isFinite(v));
  const bestTime = validTimes.length > 0 ? Math.min(...validTimes) : null;

  const inspectionSeconds = Math.ceil(inspectionLeftMs / 1000);
  const isDangerInspection =
    phase === 'inspection' && inspectionLeftMs <= 3000;

  let displayClock = formatTime(elapsedMs);
  let statusBadge = '대기 중 · Space 키를 길게 누르거나 버튼을 누르세요';
  let clockClass = 'wca-clock';

  if (phase === 'inspection') {
    if (inspectionLeftMs > 0) {
      displayClock = `${inspectionSeconds}`;
      statusBadge =
        inspectionSeconds <= 3
          ? '관찰 종료 임박! Space 키를 길게 눌러 시작 준비'
          : '15초 관찰 시간 · Space 키를 길게 눌러 시작';
    } else if (inspectionLeftMs > -2000) {
      displayClock = '+2';
      statusBadge = '15초 초과 (+2초 페널티 적용)';
    } else {
      displayClock = 'DNF';
      statusBadge = '17초 초과 (DNF)';
    }
    if (isDangerInspection || inspectionLeftMs <= 0) {
      clockClass += ' danger';
    } else {
      clockClass += ' inspecting';
    }
  } else if (phase === 'holding') {
    displayClock = '0.00';
    statusBadge = '준비 완료! 키에서 손을 떼면 즉시 시작됩니다';
    clockClass += ' ready';
  } else if (phase === 'running') {
    statusBadge = '측정 중 · 큐브를 모두 맞추거나 Space 키로 정지';
    clockClass += ' running';
  } else if (phase === 'stopped') {
    if (inspectionPenalty === 'DNF') {
      displayClock = 'DNF';
    } else if (inspectionPenalty === '+2') {
      displayClock = `${formatTime(elapsedMs + 2000)}+`;
    }
    statusBadge = '측정 완료! 새 스크램블로 다음 도전을 시작하세요';
  }

  return (
    <div className="panel-card timer-panel">
      <div className="timer-top-row">
        <label className="toggle-label">
          <input
            type="checkbox"
            checked={useInspection}
            onChange={(e) => onToggleInspection(e.target.checked)}
            disabled={phase === 'running' || phase === 'inspection'}
          />
          <span>WCA 15초 관찰 시간</span>
        </label>
        <button
          type="button"
          className="btn-ghost btn-sm"
          onClick={onNewScramble}
          disabled={phase === 'running'}
        >
          새 스크램블
        </button>
      </div>

      <div className="scramble-banner" title="현재 WCA 스크램블">
        <span className="scramble-tag">SCRAMBLE</span>
        <code>{currentScramble || '스크램블 생성 버튼을 눌러주세요'}</code>
      </div>

      <div
        className="wca-stage"
        onClick={onToggleHoldOrStop}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onToggleHoldOrStop();
        }}
      >
        <div className={clockClass}>{displayClock}</div>
        <div className="wca-status">{statusBadge}</div>
      </div>

      <div className="timer-action-row">
        {useInspection && (phase === 'idle' || phase === 'stopped') ? (
          <button
            type="button"
            className="btn-primary flex-1"
            onClick={onStartInspection}
          >
            <Flag size={16} />
            15초 관찰 시작
          </button>
        ) : (
          <button
            type="button"
            className={`flex-1 ${
              phase === 'running' ? 'btn-danger' : 'btn-primary'
            }`}
            onClick={onToggleHoldOrStop}
          >
            {phase === 'running' ? <Square size={16} /> : <Play size={16} />}
            {phase === 'running' ? '정지 (Space)' : '타이머 시작'}
          </button>
        )}
      </div>

      <div className="stats-grid">
        <div className="stat-box">
          <span className="stat-label">BEST</span>
          <span className="stat-value">
            {bestTime != null ? formatTime(bestTime) : '--.--'}
          </span>
        </div>
        <div className="stat-box">
          <span className="stat-label">Ao5</span>
          <span className="stat-value">
            {ao5 === 'DNF' ? 'DNF' : ao5 != null ? formatTime(ao5) : '--.--'}
          </span>
        </div>
        <div className="stat-box">
          <span className="stat-label">Ao12</span>
          <span className="stat-value">
            {ao12 === 'DNF' ? 'DNF' : ao12 != null ? formatTime(ao12) : '--.--'}
          </span>
        </div>
      </div>

      <div className="history-section">
        <div className="history-header">
          <span>
            <Timer size={14} /> 기록 ({records.length})
          </span>
          {records.length > 0 && (
            <button
              type="button"
              className="btn-ghost btn-sm"
              onClick={onClearRecords}
            >
              <Trash2 size={13} />
              전체 삭제
            </button>
          )}
        </div>
        {records.length === 0 ? (
          <div className="empty-hint">아직 측정된 기록이 없습니다.</div>
        ) : (
          <div className="history-list">
            {records.slice(0, 12).map((rec, idx) => (
              <div key={rec.id} className="history-item">
                <span className="history-idx">#{records.length - idx}</span>
                <span className="history-time">
                  {rec.penalty === 'DNF'
                    ? 'DNF'
                    : rec.penalty === '+2'
                    ? `${formatTime(rec.timeMs + 2000)}+`
                    : formatTime(rec.timeMs)}
                </span>
                <span className="history-moves">{rec.moves}수</span>
                <button
                  type="button"
                  className="icon-del-btn"
                  onClick={() => onDeleteRecord(rec.id)}
                  title="기록 삭제"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
