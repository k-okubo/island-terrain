// 計算したステップの履歴と再生の管理。
import { createEngine } from './engine.js';
import { GEN_STEPS } from './sim/constants.js';

const FIRST_LIMIT = 400, NEXT_LIMIT = 200; // 自動で止まるステップと、再開後に延ばす量
const MAX_FRAMES = 260, KEEP_RECENT = 60;  // 履歴が増えたら古いものを 1 つおきに間引く
const GEN_INTERVAL = 450;                  // 生成中は速い再生でも見えるように間隔をあける (ms)

const copy = p => ({ ...p, on: [...p.on] });

/**
 * @param getParams 現在の条件を返す関数
 * @param onFrame   表示するフレームが変わったとき
 * @param onState   再生状態だけが変わったとき
 */
export function createTimeline({ getParams, onFrame, onState }) {
  let frames = [], cur = 0, playing = false, limit = FIRST_LIMIT, target = 0, lastTick = 0;
  let initial = null;        // 生成直後のフレーム
  let started = null;        // この島を作り始めたときの条件
  let needsRestore = false;  // 計算側の状態が履歴とずれている (途中からやり直すとき)
  let phaseWanted = false;

  const engine = createEngine(() => reset());
  const last = () => frames[frames.length - 1];
  const atEnd = () => cur === frames.length - 1;

  /** 形・シード・格子・起伏は作り始めの値のまま、ほかは最新の条件を使う。 */
  function liveParams() {
    const { n, relief, seed, shape } = started;
    return { ...copy(getParams()), n, relief, seed, shape };
  }

  /** 新しい島を作る。to を渡すと、そのステップまで続けて計算する。 */
  function reset(to = 0) {
    engine.cancel();
    frames = []; cur = 0; initial = null; target = to; limit = FIRST_LIMIT;
    needsRestore = phaseWanted = false;
    started = copy(getParams());
    engine.whenIdle(() => engine.request({ cmd: 'new', p: started }, f => { frames = [f]; cur = 0; onFrame(); }));
  }

  function accept(f) {
    const prev = last();
    if (prev.partial || f.partial) f.base = prev.H; // 工程送りでは「直前の工程」との差を見せる
    if (prev.partial) frames[frames.length - 1] = f; else frames.push(f);
    if (f.step === GEN_STEPS) initial = f;
    if (frames.length > MAX_FRAMES) {
      const end = frames.length - 1;
      frames = frames.filter((g, i) => g.step <= GEN_STEPS || i % 2 === 0 || i > end + 1 - KEEP_RECENT);
    }
    cur = frames.length - 1;
    onFrame();
  }

  function compute(cmd) {
    if (engine.busy || !frames.length) return;
    const run = () => engine.request({ cmd, p: liveParams() }, accept);
    if (!needsRestore) return run();
    needsRestore = false;
    const { step, H, Z } = last();
    engine.request({ cmd: 'restore', p: liveParams(), step, H, Z }, run);
  }

  function setPlaying(v) {
    playing = v;
    if (v && frames.length && last().step >= limit && atEnd()) limit += NEXT_LIMIT;
    onState();
  }
  function forward() { if (cur < frames.length - 1) { cur++; onFrame(); } else compute('step'); }
  function seek(i) { cur = Math.max(0, Math.min(frames.length - 1, i)); onFrame(); }

  /** 表示中のステップより後を捨て、そこから計算し直す。 */
  function branch() {
    engine.cancel();
    if (frames[cur].step < GEN_STEPS) return reset();
    frames.length = cur + 1;
    if (frames[cur].step === GEN_STEPS) initial = frames[cur];
    needsRestore = true;
    setPlaying(true);
    onFrame();
  }

  /** 毎フレーム呼ぶ。必要なら次の計算を始める。 */
  function tick(now, interval) {
    if (!frames.length || engine.busy) return;
    const { step } = last();
    if (step < target) return compute('step');
    if (phaseWanted) {
      phaseWanted = false;
      if (atEnd() && step >= GEN_STEPS) compute('phase');
      return;
    }
    if (!playing || now - lastTick < (step < GEN_STEPS ? Math.max(interval, GEN_INTERVAL) : interval)) return;
    if (atEnd() && step >= limit) return setPlaying(false);
    lastTick = now;
    forward();
  }

  return {
    get frame() { return frames[cur]; },
    get previousHeights() { return frames[cur]?.base || frames[cur - 1]?.H; },
    get initial() { return initial; },
    get index() { return cur; },
    get lastIndex() { return frames.length - 1; },
    get lastStep() { return last().step; },
    get playing() { return playing; },
    get limit() { return limit; },
    reset, forward, seek, branch, setPlaying, tick,
    requestPhase() { phaseWanted = true; },
  };
}
