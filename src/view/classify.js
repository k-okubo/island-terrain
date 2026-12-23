// 堆積の厚さ・傾き・元の海岸線との位置関係から、できた地形に名前をつける。
import { LANDFORMS } from '../config.js';
import { WORLD_SIZE } from '../sim/constants.js';
import { decodeHeight, decodeSediment } from '../sim/frame.js';

export const LANDFORM = { NONE: 0, FAN: 1, PLAIN: 2, DELTA: 3, WAVE_CUT: 4, SEABED: 5 };

/** セルごとの LANDFORM を返す。initial は生成直後のフレーム。 */
export function classify(frame, initial, { wb, eps }) {
  const { n: N, H, Z, sl } = frame, out = new Uint8Array(N * N);
  const dx = WORLD_SIZE / N, R = Math.max(1, Math.round(200 / dx)); // 傾きは前後 200 m で測る

  for (let y = R; y < N - R; y++) for (let x = R; x < N - R; x++) {
    const i = y * N + x, h = decodeHeight(H[i]), sed = decodeSediment(Z[i]), before = decodeHeight(initial.H[i]);
    if (h < sl) {
      if (sed > 1.5) out[i] = LANDFORM.SEABED;
      else if (h > sl - wb - 1 && before >= initial.sl) out[i] = LANDFORM.WAVE_CUT;
      continue;
    }
    if (sed < 1.5) {
      if (h < sl + eps && before - h > 1) out[i] = LANDFORM.WAVE_CUT;
      continue;
    }
    const slope = Math.hypot(decodeHeight(H[i + R]) - decodeHeight(H[i - R]), decodeHeight(H[i + R * N]) - decodeHeight(H[i - R * N])) / (2 * R * dx);
    if (slope < 0.03) out[i] = before < initial.sl ? LANDFORM.DELTA : LANDFORM.PLAIN;
    else if (slope < 0.13 && sed > 3) out[i] = LANDFORM.FAN;
  }
  return out;
}

/** 種類ごとに一番大きなまとまりを探し、名札を立てる位置を返す。 */
export function findLabels(classes, frame) {
  const N = frame.n, M = N * N, seen = new Uint8Array(M), queue = new Int32Array(M), best = {};
  const minCells = 45 * (N / 256) ** 2;

  for (let s = 0; s < M; s++) {
    const kind = classes[s];
    if (!kind || kind === LANDFORM.SEABED || seen[s]) continue;
    let n = 0, cx = 0, cy = 0;
    queue[n++] = s; seen[s] = 1;
    for (let a = 0; a < n; a++) {
      const i = queue[a];
      cx += i % N; cy += i / N | 0;
      for (const d of [1, -1, N, -N]) {
        const j = i + d;
        if (j >= 0 && j < M && !seen[j] && classes[j] === kind) { seen[j] = 1; queue[n++] = j; }
      }
    }
    if (n <= minCells || n <= (best[kind]?.n || 0)) continue;
    // 重心がまとまりの外に出ることがあるので、重心に一番近いセルを使う
    cx /= n; cy /= n;
    let cell = s, nearest = Infinity;
    for (let a = 0; a < n; a++) {
      const d = (queue[a] % N - cx) ** 2 + ((queue[a] / N | 0) - cy) ** 2;
      if (d < nearest) { nearest = d; cell = queue[a]; }
    }
    best[kind] = { n, cell };
  }
  return Object.entries(best).map(([kind, { cell }]) => ({
    name: LANDFORMS[kind].name, x: cell % N, y: cell / N | 0, height: Math.max(frame.sl, decodeHeight(frame.H[cell])),
  }));
}
