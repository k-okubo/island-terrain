// 工程 2・3. 河川による侵食と、運びきれない土砂の堆積。
import { dig, isEdge, put } from './grid.js';

/** これより深い水面下は湖とみなす (m) */
const LAKE_DEPTH = 0.6;

/** 河川侵食: 流量^0.58 × 勾配。下流から順に解くので時間刻みに対して安定。 */
export function erode(g) {
  const { M, D8, DD, dx, p, h, sed, hard, hf, Q, rec, order, sea, load } = g;
  load.fill(0);
  if (!p.on[1]) return;
  const K = 0.0019 * p.ero * 100 / dx, soft = 2.2; // soft: 堆積物は岩より削れやすい
  let v = 0;
  for (let k = 0; k < M; k++) {
    const i = order[k];
    if (rec[i] < 0 || sea[i] || hf[i] - h[i] > LAKE_DEPTH) continue;
    const base = Math.max(h[i + D8[rec[i]]], p.sl);
    if (h[i] <= base) continue;
    const f = K * Math.pow(Q[i], 0.58) * dx / DD[rec[i]], drop = h[i] - base;
    let d = drop * (1 - 1 / (1 + f * soft));
    if (d > sed[i]) d = Math.min(drop, sed[i] + (d - sed[i]) * (1 / hard[i]) / soft);
    dig(g, i, d);
    load[i] = d; v += d;
  }
  g.vol[0] = v * g.cellA;
}

/** 運搬と堆積: 土砂を運べる「釣り合い勾配」まで川床と氾濫原を埋める。 */
export function deposit(g) {
  const { M, D8, DD, dx, cellA, p, h, hf, Q, W, rec, order, sea, load } = g;
  if (!p.on[2]) return;
  const settle = 1 - Math.exp(-dx / 330); // 海に入った土砂が 1 セルで沈む割合
  let v = 0;
  for (let k = M - 1; k >= 0; k--) {
    const i = order[k];
    let q = load[i];
    if (q <= 1e-7 || isEdge(g, i)) continue;
    const drop = (j, d) => { put(g, j, d); q -= d; v += d; };

    if (sea[i]) {                                   // 河口の先: 近いほど多く沈む → 三角州
      drop(i, Math.min(q * settle, Math.max(0, p.sl + 0.6 - h[i])));
    } else if (hf[i] - h[i] > LAKE_DEPTH) {         // 湖を埋める
      drop(i, Math.min(q, (hf[i] - h[i]) * 0.7));
    } else {
      const area = Math.max(1, Q[i]);
      const slope = Math.min(0.16, 0.36 * p.dep * Math.pow(q / area * cellA / 0.3, 0.65) * Math.pow(area, -0.47));
      const top = Math.max(h[i + D8[rec[i]]], p.sl) + slope * DD[rec[i]];
      const d = Math.min(q, Math.max(0, top - h[i]) * 0.6);
      drop(i, d);
      if (area > 12 && d > 0) {                     // あふれた水が両岸へ広げる → 扇状地・平野
        for (let e = 0; e < 8 && q > 0; e++) {
          const j = i + D8[e];
          if (isEdge(g, j) || sea[j]) continue;
          const spill = Math.min(q * 0.25, Math.max(0, top - h[j]) * 0.35);
          if (spill > 0) drop(j, spill);
        }
      }
    }
    if (q > 0) for (let d = 0, b = i * 8; d < 8; d++) if (W[b + d] > 0) load[i + D8[d]] += q * W[b + d];
    load[i] = 0;
  }
  g.vol[1] = v * cellA;
}
