// フレームを、描画に使う 2 枚のテクスチャ用データへ展開する。
//   a: 標高, 堆積物の厚さ, 流量, 湖の水深
//   b: 日なた(1)〜日かげ(0), 地形の分類, 直前からの変化, 生成直後からの変化
import { WORLD_SIZE } from '../sim/constants.js';
import { decodeFlow, decodeHeight, decodeLake, decodeSediment } from '../sim/frame.js';

export function buildSurface(frame, { previousHeights, initial, classes }) {
  const { n: N, H, Z, q, l, sl } = frame, M = N * N;
  const heights = new Float32Array(M), a = new Float32Array(M * 4), b = new Float32Array(M * 4), shadow = new Float32Array(M);
  const fall = 0.52 * WORLD_SIZE / N * 1.414 / 2; // 影が 1 セル進むごとに下がる高さ

  for (let i = 0; i < M; i++) {
    const h = decodeHeight(H[i]), o = i * 4, top = Math.max(h, sl);
    const edge = i % N > 0 && i >= N ? shadow[i - N - 1] - fall : -1e3; // 光は左奥から差す
    heights[i] = h;
    shadow[i] = Math.max(top, edge);
    a[o] = h;
    a[o + 1] = decodeSediment(Z[i]);
    a[o + 2] = decodeFlow(q[i]);
    a[o + 3] = decodeLake(l[i]);
    b[o] = 1 - Math.min(1, Math.max(0, edge - top) / 25);
    b[o + 1] = classes ? classes[i] : 0;
    b[o + 2] = previousHeights ? h - decodeHeight(previousHeights[i]) : 0;
    b[o + 3] = initial ? h - decodeHeight(initial.H[i]) : 0;
  }
  return { N, sl, heights, a, b };
}
