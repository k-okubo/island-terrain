import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULTS } from '../src/config.js';
import { GEN_STEPS, WORLD_SIZE } from '../src/sim/constants.js';
import { decodeHeight } from '../src/sim/frame.js';
import { createSimulation } from '../src/sim/simulation.js';

const params = extra => ({ ...DEFAULTS, n: 128, ...extra });
const start = p => { const sim = createSimulation(); sim({ cmd: 'new', p }); return sim; };
const run = (sim, n, p) => { let f; for (let i = 0; i < n; i++) f = sim({ cmd: 'step', p }); return f; };
const heights = f => Float64Array.from(f.H, decodeHeight);
const total = f => heights(f).reduce((a, b) => a + b, 0);

test('同じシードなら同じ地形、違うシードなら違う地形になる', () => {
  const a = run(start(params()), 30), b = run(start(params()), 30), c = run(start(params({ seed: 22 })), 30);
  assert.deepEqual(a.H, b.H);
  assert.notDeepEqual(a.H, c.H);
});

test('侵食と堆積の前後で土砂の総量が保たれる', () => {
  const sim = start(params()), before = run(sim, GEN_STEPS - 1), after = run(sim, 60);
  const moved = after.sed / (WORLD_SIZE / after.n / 100) ** 2;
  assert.ok(moved > 1000, '十分な量の土砂が動いている');
  assert.ok(Math.abs(total(after) - total(before)) < moved * 0.01);
});

test('海食は海面+ε より高いセルを変えず、低いセルを削る', () => {
  const p = params({ wave: 1.5, eps: 6 }), sim = start(p);
  run(sim, 40);
  for (let i = 0; i < 3; i++) sim({ cmd: 'phase' }); // 流路・侵食・堆積まで進める
  const before = heights(sim({ cmd: 'step', p: { ...p, on: [1, 1, 1, 0, 0] } })); // 海食なしで終えた地形
  const sim2 = start(p);
  run(sim2, 40);
  for (let i = 0; i < 3; i++) sim2({ cmd: 'phase' });
  const after = heights(sim2({ cmd: 'phase' })); // 海食だけを加えた地形
  let cut = 0;
  before.forEach((h, i) => {
    if (h > p.sl + p.eps + 0.06) assert.ok(Math.abs(after[i] - h) < 0.051);
    else if (h - after[i] > 0.05) cut++;
  });
  assert.ok(cut > 100);
});

test('5 回の工程送りは 1 ステップと同じ結果になる', () => {
  const a = start(params()), b = start(params());
  run(a, 20); run(b, 20);
  let f;
  for (let i = 1; i <= 5; i++) { f = a({ cmd: 'phase' }); assert.equal(f.partial, i < 5); }
  assert.deepEqual(f.H, run(b, 1).H);
});

test('フレームから復元して続きを計算できる', () => {
  const p = params(), sim = start(p), saved = run(sim, 30), next = run(sim, 1);
  const other = createSimulation();
  other({ cmd: 'restore', p, step: saved.step, H: saved.H, Z: saved.Z });
  const again = run(other, 1), a = heights(next), b = heights(again);
  assert.equal(again.step, next.step);
  assert.ok(a.reduce((s, h, i) => s + Math.abs(h - b[i]), 0) / a.length < 0.1);
});

for (const shape of ['bay', 'round', 'long', 'isles']) test(`極端な条件でも値が壊れない (${shape})`, () => {
  for (const extra of [{ rain: 3, ero: 4, dep: 2.5, wave: 3, eps: 25, uplift: 3, sl: -60 }, { sl: 80, wave: 0, on: [1, 1, 0, 1, 0] }]) {
    const p = params({ shape }), sim = start(p);
    run(sim, GEN_STEPS - 1);
    const f = run(sim, 25, { ...p, ...extra });
    assert.ok([f.land, f.max, f.mean, f.sed, ...f.vol].every(Number.isFinite));
  }
});
