/**
 * Format milliseconds as WCA-style time string (e.g. "12.45" or "1:04.23").
 */
export function formatTime(ms) {
  if (ms == null || Number.isNaN(ms)) return '--.--';
  const totalCs = Math.floor(ms / 10);
  const cs = totalCs % 100;
  const totalSec = Math.floor(totalCs / 100);
  const sec = totalSec % 60;
  const min = Math.floor(totalSec / 60);

  const csStr = String(cs).padStart(2, '0');
  if (min > 0) {
    return `${min}:${String(sec).padStart(2, '0')}.${csStr}`;
  }
  return `${sec}.${csStr}`;
}

/**
 * Compute WCA trimmed average of N (drops best 1 and worst 1).
 * Expects array of { timeMs, penalty } ordered newest-first.
 */
export function computeWcaAverage(records, size) {
  if (!records || records.length < size) return null;
  const slice = records.slice(0, size);
  let dnfCount = 0;
  const values = slice.map((r) => {
    if (r.penalty === 'DNF') {
      dnfCount += 1;
      return Infinity;
    }
    return r.timeMs + (r.penalty === '+2' ? 2000 : 0);
  });

  if (dnfCount >= 2) return 'DNF';
  const sorted = [...values].sort((a, b) => a - b);
  const trimmed = sorted.slice(1, sorted.length - 1);
  const avg = trimmed.reduce((sum, v) => sum + v, 0) / trimmed.length;
  return Math.round(avg);
}

export function getEffectiveTime(record) {
  if (!record || record.penalty === 'DNF') return Infinity;
  return record.timeMs + (record.penalty === '+2' ? 2000 : 0);
}
