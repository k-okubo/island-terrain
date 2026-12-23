// 条件と再生の速さをブラウザに覚えておく。保存できない環境では黙って初期値を使う。
import { DEFAULTS } from './config.js';

const KEY = 'island-terrain';

export function loadSettings() {
  const settings = { params: { ...DEFAULTS, on: [...DEFAULTS.on] }, speed: 250 };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    const on = saved.params?.on?.length === DEFAULTS.on.length ? saved.params.on : settings.params.on;
    Object.assign(settings.params, saved.params, { on });
    if (saved.speed != null) settings.speed = saved.speed;
  } catch { /* 初期値のまま */ }
  return settings;
}

export function saveSettings(params, speed) {
  try { localStorage.setItem(KEY, JSON.stringify({ params, speed })); } catch { /* 保存できなくても動作に影響はない */ }
}
