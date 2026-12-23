// 島の生成: ノイズのオクターブを 1 ステップに 1 つずつ重ねる。
import { GEN_STEPS } from './constants.js';
import { createRng, smoothstep } from './random.js';

const OCTAVES = 6;

/** 島の形。返り値 0 付近が海岸線、正が陸、負が海。 */
function islandMask(shape, wx, wy, u, v, blobs) {
  if (shape === 'long') return 0.66 - Math.hypot(u * 0.86, v * 1.75);
  if (shape === 'bay') return Math.min(0.7 - Math.hypot(u, v), Math.hypot((u - 0.52) * 0.8, v * 1.25) - 0.3);
  if (shape === 'isles') {
    let m = -1;
    for (const b of blobs) m = Math.max(m, b[2] - Math.hypot(wx - b[0], wy - b[1]));
    return m * 1.5;
  }
  return 0.64 - Math.hypot(u, v * 1.12);
}

function placeIsles(r, ang) {
  const blobs = [];
  for (let i = 0; i < 6; i++) {
    const a = ang + i * 1.05 + r() * 0.6, d = i ? 0.32 + r() * 0.22 : 0;
    blobs.push([Math.cos(a) * d, Math.sin(a) * d, i ? 0.16 + r() * 0.13 : 0.3]);
  }
  return blobs;
}

/** 生成ステップ k (1..GEN_STEPS) の地形を作る。 */
export function generate(g, k) {
  const { p, N, h, sed, noise } = g;
  const r = createRng(p.seed ^ 0x51ab), ang = r() * 6.283, ca = Math.cos(ang), sa = Math.sin(ang);
  const blobs = p.shape === 'isles' ? placeIsles(r, ang) : [];
  const used = Math.min(OCTAVES, Math.max(0, k - 1));

  for (let j = 0, i = 0; j < N; j++) for (let c = 0; c < N; c++, i++) {
    const x = c / (N - 1) * 2 - 1, y = j / (N - 1) * 2 - 1;
    const wx = x + 0.16 * noise(x * 1.7 + 11, y * 1.7 + 3), wy = y + 0.16 * noise(x * 1.7 + 31, y * 1.7 + 17);
    const m = islandMask(p.shape, wx, wy, wx * ca + wy * sa, -wx * sa + wy * ca, blobs);

    let coast = 0, ridge = 0, amp = 1, f = 2.1, total = 0;
    for (let o = 0; o < OCTAVES; o++) {
      if (o < used) {
        coast += noise(x * f + o * 19.7 + 5, y * f - o * 7.3 + 60) * amp;
        ridge += (1 - Math.abs(noise(x * f * 0.9 - o * 13.1 + 90, y * f * 0.9 + o * 5.9 + 30)) * 2) * amp;
      }
      total += amp; amp *= 0.5; f *= 2;
    }

    // 領域の外周は必ず深い海にする
    const rim = Math.pow(x * x * x * x + y * y * y * y, 0.25) + 0.05 * noise(x * 2.3 + 70, y * 2.3 + 20);
    const e = m - 0.06 + 0.2 * coast - 1.25 * smoothstep(0.72, 1.02, rim);
    if (e > 0) {
      const t = Math.min(1, e / 0.62);
      h[i] = 2 + p.relief * (0.1 * t + 0.95 * 1.1 * Math.pow(t, 1.4) * (0.62 + 0.55 * ridge / total + 0.12 * coast));
      if (h[i] < 1) h[i] = 1;
    } else {
      h[i] = Math.max(-230, -1 + e * 105 - 260 * e * e);
    }
    if (k >= GEN_STEPS) h[i] += 1.5 * noise(x * 60, y * 60);
    sed[i] = 0;
  }
}
