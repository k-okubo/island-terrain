// 島の立体表示: 描画、カメラ操作、名札、凡例、カーソル位置の読み取り。
import { CLASS_LAYER, LANDFORMS, LAYERS } from '../config.js';
import { decodeSediment } from '../sim/frame.js';
import { createCamera } from '../view/camera.js';
import { createRenderer } from '../view/renderer.js';
import { HEIGHT_SCALE } from '../view/shaders.js';
import { $ } from './dom.js';

export function createStage() {
  const canvas = $('gl'), camera = createCamera();
  let renderer = null, frame = null, surface = null, labels = [], dirty = true;
  let layer = 0, rowRatio = 0.5, cutting = false;

  try { renderer = createRenderer(canvas); } catch (e) {
    $('err').hidden = false;
    $('err').textContent = `このブラウザでは 3D 表示を開けませんでした（${e.message}）。下の断面図と数値は使えます。`;
  }

  const invalidate = () => { dirty = true; };
  const row = () => rowRatio * (surface.N - 1);

  // ---- 描画 ----
  function render() {
    if (!dirty || !renderer || !surface) return;
    dirty = false;
    const dpr = Math.min(2, devicePixelRatio || 1), W = canvas.clientWidth * dpr | 0, H = canvas.clientHeight * dpr | 0;
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    if (!W || !H) return;
    camera.update(canvas.clientWidth / canvas.clientHeight, cutting ? rowRatio - 1 : 0); // 切り取ったら残りの中央を見る
    renderer.draw({ camera, layer, row: row(), cutting });
    placeLabels();
  }

  function placeLabels() {
    const w = canvas.clientWidth, h = canvas.clientHeight, N = surface.N, placed = [];
    labels.forEach((t, i) => {
      const p = camera.project(t.x / (N - 1) * 2 - 1, t.height * HEIGHT_SCALE, t.y / (N - 1) * 2 - 1), x = (p[0] + 1) / 2 * w;
      let y = (1 - p[1]) / 2 * h - 44;
      for (const q of placed) if (Math.abs(q[0] - x) < 78 && Math.abs(q[1] - y) < 26) y = q[1] - 27; // 重なる札は上へずらす
      placed.push([x, y]);
      const outside = y < 0 || y > h - 20 || x < 20 || x > w - 20, style = $('tags').children[i].style;
      style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translateX(-50%)`;
      style.visibility = outside || (cutting && t.y > row()) ? 'hidden' : '';
    });
  }

  // ---- カーソル位置の読み取り ----
  /** 視線をたどり、最初に当たる地面か海面のセルを返す。 */
  function pick(clientX, clientY) {
    if (!surface) return null;
    const box = canvas.getBoundingClientRect(), { N, sl, heights } = surface, eye = camera.eye;
    const dir = camera.ray((clientX - box.left) / box.width * 2 - 1, 1 - (clientY - box.top) / box.height * 2);
    if (!dir) return null;
    for (let t = 0.3; t < 14; t += 0.006) {
      const x = eye[0] + dir[0] * t, y = eye[1] + dir[1] * t, z = eye[2] + dir[2] * t;
      if (y < -0.07 && dir[1] < 0) return null;
      if (Math.abs(x) > 1 || Math.abs(z) > 1) continue;
      const gy = Math.round((z + 1) / 2 * (N - 1)), i = gy * N + Math.round((x + 1) / 2 * (N - 1));
      if (cutting && gy > row()) continue;
      if (y <= Math.max(heights[i], sl) * HEIGHT_SCALE) return i;
    }
    return null;
  }
  function describe(i) {
    if (i == null) return '';
    const h = surface.heights[i] - surface.sl, place = h < 0 ? `水深 ${(-h).toFixed(0)} m` : `標高 ${h.toFixed(0)} m`;
    return `${place}・堆積 ${decodeSediment(frame.Z[i]).toFixed(1)} m`;
  }

  // ---- 操作 ----
  const pointers = new Map();
  let pinch = 0;
  const showView = () => { $('cam').textContent = camera.isTop ? '斜めから見る' : '真上から見る'; invalidate(); };
  $('cam').onclick = () => { camera.toggleTop(); showView(); };

  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; });
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, e => { pointers.delete(e.pointerId); pinch = 0; });
  canvas.addEventListener('pointermove', e => {
    const from = pointers.get(e.pointerId);
    if (!from) { $('probe').textContent = describe(pick(e.clientX, e.clientY)); return; }
    const dx = e.clientX - from[0], dy = e.clientY - from[1];
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) camera.zoom(pinch / d);
      pinch = d;
      camera.pan(dx / 2, dy / 2);
    } else if (e.shiftKey || e.buttons & 6) camera.pan(dx, dy);
    else camera.rotate(dx, dy);
    showView();
  });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { e.preventDefault(); camera.zoom(Math.exp(e.deltaY * 0.001)); invalidate(); }, { passive: false });
  new ResizeObserver(invalidate).observe(canvas);

  // ---- 表示の種類と凡例 ----
  $('layer').innerHTML = LAYERS.map((l, i) => `<option value="${i}">${l.label}</option>`).join('');
  $('keys').innerHTML = LANDFORMS.slice(1).map(l => `<span><i style="background:${l.color}"></i>${l.name}</span>`).join('');
  function setLayer(i) {
    layer = i;
    const { caption, colors, low, high } = LAYERS[i];
    $('scale').hidden = !i;
    $('cap').textContent = caption || '';
    $('ramp').hidden = $('ends').hidden = !colors;
    $('keys').hidden = i !== CLASS_LAYER;
    if (colors) { $('ramp').style.background = `linear-gradient(90deg,${colors.join()})`; $('lo').textContent = low; $('hi').textContent = high; }
    invalidate();
  }
  $('layer').onchange = e => setLayer(+e.target.value);
  setLayer(0);

  return {
    render,
    show(nextFrame, nextSurface, nextLabels) {
      frame = nextFrame; surface = nextSurface; labels = nextLabels;
      renderer?.setSurface(surface);
      $('tags').innerHTML = labels.map(t => `<span class="tag">${t.name}</span>`).join('');
      invalidate();
    },
    setSection(ratio, cut) { rowRatio = ratio; cutting = cut; invalidate(); },
  };
}
