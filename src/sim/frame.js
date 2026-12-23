// 計算結果を 1 セル 6 バイトに詰めた「フレーム」。履歴を何百枚も持つために圧縮している。
//   H: 標高 (0.05 m 刻み)  Z: 堆積物の厚さ (0.02 m 刻み)  q: 流量の対数  l: 湖の水深
import { GEN_STEPS } from './constants.js';

export const decodeHeight = v => v / 20 - 500;
export const decodeSediment = v => v / 50;
export const decodeFlow = v => v / 255;
export const decodeLake = v => v / 4;

const encodeHeight = m => Math.min(65535, Math.max(0, (m + 500) * 20 + 0.5));
const encodeSediment = m => Math.min(65535, m * 50 + 0.5);

export function encodeFrame(g, partial) {
  const { M, N, dx, cellA, p, h, sed, hf, Q, sea } = g;
  const H = new Uint16Array(M), Z = new Uint16Array(M), q = new Uint8Array(M), l = new Uint8Array(M);
  const generating = g.step < GEN_STEPS;
  let land = 0, max = -1e9, sum = 0, sediment = 0;

  for (let i = 0; i < M; i++) {
    H[i] = encodeHeight(h[i]);
    Z[i] = encodeSediment(sed[i]);
    sediment += sed[i];
    if (!generating) {
      const isSea = h[i] < p.sl && sea[i], depth = hf[i] - h[i];
      q[i] = isSea ? 0 : Math.min(255, Math.log2(1 + Q[i]) * 18);
      l[i] = !isSea && depth > 1.2 ? Math.min(255, depth * 4) : 0;
    }
    if (h[i] >= p.sl) {
      land++;
      sum += h[i] - p.sl;
      if (h[i] > max) max = h[i];
    }
  }
  return {
    n: N, step: g.step, phase: partial ? g.phase : 0, partial, sl: p.sl, H, Z, q, l,
    land: land * dx * dx / 1e6, // km²
    max: max - p.sl,
    mean: land ? sum / land : 0,
    sed: sediment * cellA,      // 1 万 m³ 単位
    vol: g.vol.slice(),         // このステップで動いた土量 [河川侵食, 堆積, 海食, 斜面]
  };
}
