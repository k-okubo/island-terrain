// 工程 1. 降雨と流路: 窪地を埋めながら海から上流へたどり (priority flood)、流量を集める。
import { createRng } from './random.js';
import { isEdge } from './grid.js';

/** 窪地を埋めるときに付ける最小の高低差 (m) */
const FILL_STEP = 0.002;

/** 外海とつながった、海面より低いセルに印をつける。 */
export function findSea(g) {
  const { N, M, D8, h, sea, queue, p } = g;
  let n = 0;
  const visit = j => { if (!sea[j] && h[j] < p.sl) { sea[j] = 1; queue[n++] = j; } };
  sea.fill(0);
  for (let i = 0; i < M; i++) if (isEdge(g, i)) { sea[i] = 1; queue[n++] = i; }
  for (let a = 0; a < n; a++) {
    const i = queue[a];
    if (isEdge(g, i)) {
      const x = i % N, y = i / N | 0;
      if (x + 1 < N) visit(i + 1);
      if (x > 0) visit(i - 1);
      if (y + 1 < N) visit(i + N);
      if (y > 0) visit(i - N);
    } else {
      for (let d = 0; d < 4; d++) visit(i + D8[d]);
    }
  }
}

/** 海側から低い順にたどり、hf (水面) と order (下流→上流の並び) を求める。 */
function floodFromSea(g, surface) {
  const { M, D8, hf, rec, order, done, heapKey: hk, heapVal: hv } = g;
  let size = 0, n = 0;
  const push = (k, v) => {
    let i = size++;
    while (i > 0) { const q = (i - 1) >> 1; if (hk[q] <= k) break; hk[i] = hk[q]; hv[i] = hv[q]; i = q; }
    hk[i] = k; hv[i] = v;
  };
  const pop = () => {
    const v = hv[0], k = hk[--size], w = hv[size];
    let i = 0;
    for (; ;) {
      let c = 2 * i + 1;
      if (c >= size) break;
      if (c + 1 < size && hk[c + 1] < hk[c]) c++;
      if (hk[c] >= k) break;
      hk[i] = hk[c]; hv[i] = hv[c]; i = c;
    }
    hk[i] = k; hv[i] = w;
    return v;
  };

  done.fill(0);
  for (let i = 0; i < M; i++) if (isEdge(g, i)) { done[i] = 1; hf[i] = surface[i]; rec[i] = -1; push(surface[i], i); }
  while (size) {
    const i = pop(), onEdge = isEdge(g, i);
    order[n++] = i;
    for (let d = 0; d < 8; d++) {
      const j = i + D8[d];
      if (onEdge && (j < 0 || j >= M || isEdge(g, j))) continue;
      if (done[j]) continue;
      done[j] = 1;
      hf[j] = Math.max(surface[j], hf[i] + FILL_STEP);
      push(hf[j], j);
    }
  }
}

/** 上流から順に、低い隣のセルへ勾配に応じて水を分ける。 */
function accumulate(g) {
  const { M, D8, DD, p, cellA, h, hf, Q, W, rec, order, sea } = g;
  for (let i = 0; i < M; i++) Q[i] = cellA * p.rain * (sea[i] ? 0 : 0.7 + Math.min(1.2, Math.max(0, h[i]) / 900)); // 高地ほど雨が多い
  for (let k = M - 1; k >= 0; k--) {
    const i = order[k], b = i * 8;
    if (isEdge(g, i)) continue;
    let steepest = 0, dir = -1, sum = 0;
    for (let d = 0; d < 8; d++) {
      const s = (hf[i] - hf[i + D8[d]]) / DD[d];
      W[b + d] = s > 0 ? s : 0;
      if (s > steepest) { steepest = s; dir = d; }
    }
    rec[i] = dir;
    for (let d = 0; d < 8; d++) {
      let w = W[b + d] / steepest;
      if (!sea[i]) { w *= w; w *= w; if (steepest > 0.02) w *= w; } // 急なほど 1 本の谷に集まる
      W[b + d] = w; sum += w;
    }
    for (let d = 0; d < 8; d++) if (W[b + d] > 0) { W[b + d] /= sum; Q[i + D8[d]] += Q[i] * W[b + d]; }
  }
}

export function flow(g) {
  const { M, p, h, sed, sea, tmp } = g, r = createRng(p.seed * 31 + g.step * 7919);
  findSea(g);
  // 堆積地では河道がときどき移るよう、流路を決める面にだけ小さなゆらぎを足す
  for (let i = 0; i < M; i++) tmp[i] = h[i] + (sed[i] > 1 && !sea[i] ? r() * 0.5 : 0);
  floodFromSea(g, tmp);
  accumulate(g);
}
