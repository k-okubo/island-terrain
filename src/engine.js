// シミュレーションの呼び出し口。計算は Worker で行い、使えない環境では同じ処理を画面側で動かす。
// 同時に投げる計算は 1 つだけ。cancel() 後に届いた古い結果は捨てる。
import { createSimulation } from './sim/simulation.js';

export function createEngine(onFallback) {
  let worker = null, local = null, epoch = 0, busy = false, settle = null, queued = null;

  const useLocal = () => { worker = null; local = createSimulation(); };
  try {
    worker = new Worker(new URL('./sim/worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = e => settle(e.data);
    worker.onerror = () => { useLocal(); busy = false; onFallback(); };
  } catch { useLocal(); }

  function request(m, then) {
    const id = epoch;
    busy = true;
    settle = ({ id: from, f }) => {
      busy = false;
      if (from === epoch) then(f);
      else if (queued) { const next = queued; queued = null; next(); }
    };
    if (worker) worker.postMessage({ id, m });
    else setTimeout(() => settle({ id, f: local(m) }), 0);
  }

  return {
    get busy() { return busy; },
    request,
    cancel() { epoch++; },
    /** 計算中なら、それが終わってから実行する。 */
    whenIdle(fn) { if (busy) queued = fn; else fn(); },
  };
}
