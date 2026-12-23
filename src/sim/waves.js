// 工程 4. 海食: 海面+ε 以下で波の届くセルだけを削り、ならす。
import { findSea } from './flow.js';
import { dig, isEdge, put } from './grid.js';

/** 分離型の箱ぼかし。端は外側へ延長する。 */
function blur(g, src, dst, r) {
  const { N, tmp2: t } = g, w = 1 / (2 * r + 1), clamp = v => Math.min(N - 1, Math.max(0, v));
  for (let y = 0; y < N; y++) {
    const o = y * N;
    let s = 0;
    for (let x = -r; x <= r; x++) s += src[o + clamp(x)];
    for (let x = 0; x < N; x++) { t[o + x] = s * w; s += src[o + clamp(x + r + 1)] - src[o + clamp(x - r)]; }
  }
  for (let x = 0; x < N; x++) {
    let s = 0;
    for (let y = -r; y <= r; y++) s += t[clamp(y) * N + x];
    for (let y = 0; y < N; y++) { dst[y * N + x] = s * w; s += t[clamp(y + r + 1) * N + x] - t[clamp(y - r) * N + x]; }
  }
}

/** 波の当たりやすさ。海に近く、周りが開けているほど大きい (湾の奥では小さい)。 */
function exposure(g) {
  const { M, dx, sea, expo, tmp } = g;
  for (let i = 0; i < M; i++) tmp[i] = sea[i];
  blur(g, tmp, expo, Math.max(1, Math.round(150 / dx)));
  blur(g, tmp, tmp, Math.max(2, Math.round(1500 / dx)));
  for (let i = 0; i < M; i++) { const near = Math.min(1, expo[i] * 2.5), open = tmp[i]; expo[i] = near * open * open; }
}

function cut(g) {
  const { M, p, h, sed, hard, expo, load } = g, sl = p.sl, goal = sl - p.wb * 0.45;
  let v = 0;
  load.fill(0);
  for (let i = 0; i < M; i++) {
    if (isEdge(g, i) || expo[i] <= 0 || h[i] > sl + p.eps || h[i] <= goal) continue;
    const reach = h[i] >= sl ? 1 : (1 - (sl - h[i]) / p.wb) ** 2;
    const soft = sed[i] > 0.3 ? 1.6 : 0.8 / hard[i];
    const d = Math.min((h[i] - goal) * 0.6, p.wave * 1.1 * expo[i] * reach * soft * (1 + (h[i] - goal) * 0.06));
    dig(g, i, d);
    load[i] = d; v += d;
  }
  g.vol[2] = v * g.cellA;
}

/** 削りかすは沖へ運ばれ、波の静かな深さにたまる。 */
function carryOffshore(g) {
  const { M, D8, p, h, W, order, sea, expo, load } = g;
  for (let k = M - 1; k >= 0; k--) {
    const i = order[k];
    let q = load[i];
    if (q <= 1e-7 || isEdge(g, i)) continue;
    if (sea[i]) {
      const d = Math.min(q * 0.25, Math.max(0, p.sl - p.wb * Math.min(1, 0.15 + expo[i] * 1.2) - h[i]));
      put(g, i, d); q -= d;
    }
    for (let d = 0, b = i * 8; d < 8; d++) if (W[b + d] > 0) load[i + D8[d]] += q * W[b + d];
  }
  load.fill(0);
}

/** 波による平坦化。隣どうしで土砂をやりとりするだけなので土量は変わらない。 */
function flatten(g) {
  const { N, p, h, expo } = g, top = p.sl + p.eps, low = p.sl - p.wb, inBand = i => h[i] <= top && h[i] >= low;
  for (let y = 1; y < N - 2; y++) for (let x = 1, i = y * N + 1; x < N - 2; x++, i++) for (const j of [i + 1, i + N]) {
    const e = Math.min(expo[i], expo[j]);
    if (e <= 0 || !inBand(i) || !inBand(j)) continue;
    const f = (h[i] - h[j]) * 0.2 * Math.min(1, e * p.wave);
    if (f > 0) { dig(g, i, f); put(g, j, f); } else { dig(g, j, -f); put(g, i, -f); }
  }
}

export function waves(g) {
  if (!g.p.on[3] || g.p.wave <= 0) return;
  findSea(g);
  exposure(g);
  cut(g);
  carryOffshore(g);
  flatten(g);
}
