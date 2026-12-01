import Cube from 'cubejs';

let initialized = false;
let initializing = false;

function ensureInitialized() {
  if (initialized) return;
  if (initializing) return;
  initializing = true;
  Cube.initSolver();
  initialized = true;
  initializing = false;
  self.postMessage({ type: 'READY' });
}

self.onmessage = (event) => {
  const { type, id, facelets } = event.data || {};

  if (type === 'INIT') {
    try {
      ensureInitialized();
      self.postMessage({ type: 'READY' });
    } catch (err) {
      self.postMessage({ type: 'ERROR', id, error: err?.message || String(err) });
    }
    return;
  }

  if (type === 'SOLVE') {
    try {
      ensureInitialized();
      const cube = Cube.fromString(facelets);
      const solution = cube.solve();
      self.postMessage({
        type: 'SOLUTION',
        id,
        solution: solution.trim(),
      });
    } catch (err) {
      self.postMessage({
        type: 'ERROR',
        id,
        error: err?.message || String(err),
      });
    }
  }
};
