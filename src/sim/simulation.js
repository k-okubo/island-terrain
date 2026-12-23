// シミュレーション本体。DOM に触れないので Worker でも Node でも動く。
import { GEN_STEPS, PHASE_COUNT } from './constants.js';
import { decodeHeight, decodeSediment, encodeFrame } from './frame.js';
import { generate } from './generate.js';
import { createGrid } from './grid.js';
import { flow } from './flow.js';
import { deposit, erode } from './rivers.js';
import { slopes } from './slopes.js';
import { waves } from './waves.js';

const PHASES = [flow, erode, deposit, waves, slopes];

/**
 * コマンドを受け取り、フレームを返す関数を作る。
 *   {cmd:'new', p}                    新しい島を作り、生成ステップ 1 を返す
 *   {cmd:'step', p?}                  1 ステップ (途中なら残りの工程) 進める
 *   {cmd:'phase', p?}                 1 工程だけ進める
 *   {cmd:'restore', p, step, H, Z}    フレームの状態へ戻す (返り値は null)
 */
export function createSimulation() {
  let g;

  function advance(onePhase) {
    if (g.step < GEN_STEPS) {
      g.vol = [0, 0, 0, 0];
      generate(g, ++g.step);
      if (g.step === GEN_STEPS) flow(g);
      return encodeFrame(g, false);
    }
    do {
      if (g.phase === 0) { g.step++; g.vol = [0, 0, 0, 0]; }
      PHASES[g.phase](g);
      g.phase = (g.phase + 1) % PHASE_COUNT;
    } while (!onePhase && g.phase);
    return encodeFrame(g, g.phase > 0);
  }

  return function handle(m) {
    if (m.cmd === 'new') { g = createGrid(m.p); return advance(false); }
    if (m.cmd === 'restore') {
      g = createGrid(m.p);
      g.step = m.step;
      for (let i = 0; i < g.M; i++) { g.h[i] = decodeHeight(m.H[i]); g.sed[i] = decodeSediment(m.Z[i]); }
      flow(g);
      return null;
    }
    if (m.p) g.p = m.p;
    return advance(m.cmd === 'phase');
  };
}
