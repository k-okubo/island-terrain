// 東西方向の断面図。
import { decodeHeight, decodeSediment } from '../sim/frame.js';

const COLORS = { rock: '#8a7a6e', sediment: '#e8b84a', sea: '#5aa7b3' };
const BOTTOM = -190, LEFT = 46, TOP = 24, DASH = [4, 3]; // 表示する最深部 (m)、目盛と凡例の余白 (px)

export function drawProfile(canvas, frame, initial, row) {
  const dpr = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w) return;
  canvas.width = w * dpr; canvas.height = h * dpr;
  const c = canvas.getContext('2d'), N = frame.n, start = Math.round(row) * N;
  const { color: ink, fontFamily } = getComputedStyle(document.body);
  const before = initial && initial !== frame ? initial : null;
  c.scale(dpr, dpr);

  let high = Math.max(60, frame.sl);
  for (const f of [frame, before]) if (f) for (let x = 0; x < N; x++) high = Math.max(high, decodeHeight(f.H[start + x]));
  const X = x => LEFT + x / (N - 1) * (w - LEFT), Y = v => TOP + (high - v) / (high - BOTTOM) * (h - TOP);

  const trace = height => { c.beginPath(); for (let x = 0; x < N; x++) c.lineTo(X(x), Y(Math.max(BOTTOM, height(start + x)))); };
  const area = (height, color) => { trace(height); c.lineTo(w, h); c.lineTo(LEFT, h); c.closePath(); c.fillStyle = color; c.fill(); };
  const dashed = path => { c.strokeStyle = ink; c.lineWidth = 1.2; c.setLineDash(DASH); path(); c.stroke(); c.setLineDash([]); };

  c.fillStyle = COLORS.sea;
  c.fillRect(LEFT, Y(frame.sl), w - LEFT, h - Y(frame.sl));
  area(i => decodeHeight(frame.H[i]), COLORS.sediment);
  area(i => decodeHeight(frame.H[i]) - decodeSediment(frame.Z[i]), COLORS.rock);
  if (before) dashed(() => trace(i => decodeHeight(before.H[i])));

  // 目盛
  c.font = '13px ' + fontFamily; c.fillStyle = ink; c.textAlign = 'right'; c.textBaseline = 'middle';
  const step = high > 900 ? 500 : high > 350 ? 200 : 50;
  for (let v = 0, lastY = Infinity; v <= high; v += step) {
    const y = Math.max(8, Y(v));
    if (lastY - y > 15) { c.fillText(v || '0 m', LEFT - 6, y); lastY = y; }
  }

  // 凡例
  c.textAlign = 'left';
  let x = LEFT + 8;
  const label = text => { c.fillStyle = ink; c.fillText(text, x + 15, 11.5); x += 27 + c.measureText(text).width; };
  for (const [text, color] of [['基盤岩', COLORS.rock], ['堆積物', COLORS.sediment], ['海', COLORS.sea]]) {
    c.fillStyle = color; c.fillRect(x, 5, 11, 11);
    label(text);
  }
  if (before) { dashed(() => { c.beginPath(); c.moveTo(x, 11); c.lineTo(x + 14, 11); }); x += 4; label('最初の地形'); }
}
