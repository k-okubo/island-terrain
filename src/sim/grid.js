// 全工程が共有する格子の状態。高さは m、流量 Q は「100 m 四方のセル何個分の雨か」。
import { WORLD_SIZE } from './constants.js';
import { createNoise } from './random.js';

export function createGrid(p) {
  const N = p.n, M = N * N, dx = WORLD_SIZE / N, F = () => new Float32Array(M);
  const g = {
    p, N, M, dx, cellA: (dx / 100) ** 2, step: 0, phase: 0, vol: [0, 0, 0, 0],
    noise: createNoise(p.seed),
    h: F(),                         // 標高
    sed: F(),                       // うち堆積物の厚さ (h - sed が基盤岩の上面)
    hard: F(),                      // 基盤岩の硬さ
    Q: F(),                         // 流量
    expo: F(),                      // 波の当たりやすさ
    load: F(),                      // 運搬中の土砂
    tmp: F(), tmp2: F(),
    hf: new Float64Array(M),        // 窪地を埋めた水面
    W: new Float32Array(M * 8),     // 8 方向への流下割合
    rec: new Int32Array(M),         // 最急降下の方向 (D8 の添字、外周は -1)
    order: new Int32Array(M),       // 下流から上流への並び
    queue: new Int32Array(M),
    sea: new Uint8Array(M), done: new Uint8Array(M),
    heapKey: new Float64Array(M + 1), heapVal: new Int32Array(M + 1),
    D8: [1, -1, N, -N, N + 1, N - 1, -N + 1, -N - 1],
    DD: [1, 1, 1, 1, Math.SQRT2, Math.SQRT2, Math.SQRT2, Math.SQRT2].map(v => v * dx),
  };
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    g.hard[i] = Math.exp(0.7 * g.noise(x / N * 5 + 40, y / N * 5 + 9) + 0.35 * g.noise(x / N * 14 + 7, y / N * 14 + 80));
  }
  return g;
}

export const isEdge = (g, i) => { const x = i % g.N; return x === 0 || x === g.N - 1 || i < g.N || i >= g.M - g.N; };

/** 削る。堆積物から先に減り、足りなければ基盤岩が削れる。 */
export const dig = (g, i, d) => { g.h[i] -= d; g.sed[i] = Math.max(0, g.sed[i] - d); };
/** 積もらせる。 */
export const put = (g, i, d) => { g.h[i] += d; g.sed[i] += d; };
