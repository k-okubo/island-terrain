// 工程 5. 斜面: 安息角を超えた崖は崩れ、ゆるい斜面は少しずつなだらかになる。隆起もここで加える。
import { dig, isEdge, put } from './grid.js';
import { smoothstep } from './random.js';

const PASSES = 4;

/** 崩れはじめる勾配。水中の土砂がもっとも崩れやすく、陸上の岩がもっとも崩れにくい。 */
const criticalSlope = (wet, sed) => wet ? (sed > 0.5 ? 0.09 : 0.45) : (sed > 3 ? 0.4 : 0.72);

export function slopes(g) {
  const { M, D8, DD, p, h, sed } = g;
  let v = 0;
  if (p.on[4]) for (let pass = 0; pass < PASSES; pass++) for (let a = 0; a < M; a++) {
    const i = pass & 1 ? M - 1 - a : a; // 向きを交互にして偏りを防ぐ
    if (isEdge(g, i)) continue;
    let steepest = 0, dir = -1;
    for (let d = 0; d < 8; d++) { const s = (h[i] - h[i + D8[d]]) / DD[d]; if (s > steepest) { steepest = s; dir = d; } }
    if (dir < 0) continue;
    const j = i + D8[dir], wet = h[i] < p.sl, limit = criticalSlope(wet, sed[i]);
    let d = 0;
    if (steepest > limit) {
      d = (steepest - limit) * DD[dir] * 0.3;
      if (sed[i] > 0.5 && d > sed[i]) d = sed[i];
      v += d;
    } else if (!wet && steepest > 0.004) {
      d = steepest * DD[dir] * (sed[i] > 1 ? 0.006 : 0.002);
    }
    if (d > 0) { dig(g, i, d); if (!isEdge(g, j)) put(g, j, d); }
  }
  if (p.uplift > 0) for (let i = 0; i < M; i++) h[i] += p.uplift * smoothstep(-60, 250, h[i] - p.sl);
  g.vol[3] = v * g.cellA;
}
