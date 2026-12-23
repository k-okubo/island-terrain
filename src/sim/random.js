/** シード付き乱数 (mulberry32)。同じシードなら同じ列を返す。 */
export const createRng = a => () => {
  a |= 0; a = a + 0x6D2B79F5 | 0;
  let t = Math.imul(a ^ a >>> 15, 1 | a);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};

export const smoothstep = (a, b, x) => {
  x = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

/** シードから 2 次元の勾配ノイズ (およそ -1..1) を作る。 */
export function createNoise(seed) {
  const r = createRng(seed), perm = new Uint8Array(256).map((_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = r() * (i + 1) | 0, t = perm[i];
    perm[i] = perm[j]; perm[j] = t;
  }
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  const grad = (X, Y, a, b) => {
    const t = perm[(perm[X & 255] + Y) & 255] * 0.0245436926;
    return Math.cos(t) * a + Math.sin(t) * b;
  };
  return (x, y) => {
    const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, u = fade(fx), v = fade(fy);
    const n0 = grad(X, Y, fx, fy) * (1 - u) + grad(X + 1, Y, fx - 1, fy) * u;
    const n1 = grad(X, Y + 1, fx, fy - 1) * (1 - u) + grad(X + 1, Y + 1, fx - 1, fy - 1) * u;
    return (n0 * (1 - v) + n1 * v) * 1.5;
  };
}
