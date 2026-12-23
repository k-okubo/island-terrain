// 画面に出す言葉、条件の初期値と範囲、表示の種類。数値や文言の調整はここだけで済む。

export const DEFAULTS = {
  seed: 21, shape: 'bay', n: 256, relief: 1100, rain: 1, ero: 1, dep: 1,
  wave: 0.6, eps: 6, wb: 10, uplift: 0, sl: 0,
  on: [1, 1, 1, 1, 1], // 各工程の有効・無効 (先頭の「降雨と流路」は常に有効)
};

export const SLIDERS = [
  { key: 'relief', label: '島の起伏', min: 300, max: 2200, step: 50, unit: 'm' },
  { key: 'rain', label: '雨の量', min: 0.2, max: 3, step: 0.1, unit: '倍' },
  { key: 'ero', label: '川の侵食力', min: 0, max: 4, step: 0.1, unit: '倍' },
  { key: 'dep', label: '堆積面の傾き', min: 0.3, max: 2.5, step: 0.1, unit: '倍' },
  { key: 'wave', label: '波の強さ', min: 0, max: 3, step: 0.1, unit: '倍' },
  { key: 'eps', label: '波が届く高さ ε', min: 0, max: 25, step: 1, unit: 'm' },
  { key: 'wb', label: '波が届く深さ', min: 2, max: 30, step: 1, unit: 'm' },
  { key: 'sl', label: '海面の高さ', min: -60, max: 80, step: 1, unit: 'm' },
  { key: 'uplift', label: '隆起（1ステップ）', min: 0, max: 3, step: 0.1, unit: 'm' },
];

export const PRESETS = [
  { label: '標準', values: {} },
  { label: '三角州が伸びる（波が弱い）', values: { wave: 0.1, ero: 1.6 } },
  { label: '荒海（海食が勝つ）', values: { wave: 2.6, eps: 10, ero: 0.6 } },
  { label: '急な扇状地（土砂が多い山）', values: { ero: 1.8, dep: 2, relief: 1700, wave: 0.4 } },
  { label: '隆起しつづける島', values: { uplift: 1.2, ero: 1.6 } },
  { label: '海面上昇（おぼれ谷）', values: { sl: 40, wave: 0.4 } },
];

export const GENERATION_NAMES = ['海底と島の土台', '大きな起伏', '山と湾', '尾根と谷', '小さな尾根', '細かな凹凸', '岩肌', '仕上げと最初の雨'];
export const PHASE_NAMES = ['降雨と流路', '河川の侵食', '運搬と堆積', '海による侵食と平坦化', '斜面の崩れ'];

/** 表示の種類。並び順は shaders.js の mode と対応する。colors が 3 色なら中央を 0 とする発散配色。 */
export const LAYERS = [
  { label: '自然な見た目' },
  { label: '標高と等高線', caption: '海面からの高さ', low: '0 m', high: '1000 m', colors: ['#6fa86b', '#d9cf86', '#b47a45', '#f4efe6'] },
  { label: '堆積物の厚さ', caption: '堆積物の厚さ', low: '0 m', high: '60 m以上', colors: ['#e4dfd0', '#f0c04a', '#d2691e', '#6b1f2b'] },
  { label: '直前からの変化', caption: '直前からの高さの変化', low: '−1 m 侵食', high: '堆積 +1 m', colors: ['#b3261e', '#eee9dc', '#1b62b5'] },
  { label: '最初からの変化', caption: '生成直後からの高さの変化', low: '−40 m 侵食', high: '堆積 +40 m', colors: ['#b3261e', '#eee9dc', '#1b62b5'] },
  { label: '川の流量', caption: '流量', low: '少', high: '多', colors: ['#e9e4d2', '#7fc3d8', '#1766a8', '#0a2458'] },
  { label: '地形の分類' },
];
export const CLASS_LAYER = 6;

/** 地形の分類。添字は view/classify.js の LANDFORM と対応する。 */
export const LANDFORMS = [
  { name: '', color: '#c9c3b2' },
  { name: '扇状地', color: '#e88b3a' },
  { name: '平野', color: '#8fbf5a' },
  { name: '三角州', color: '#e7cf3e' },
  { name: '波食台', color: '#b765a8' },
  { name: '海底の堆積', color: '#6fa9b5' },
];
