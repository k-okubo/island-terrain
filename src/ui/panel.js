// 右側の設定パネル: 入力欄の組み立てと、いまの島の数値。
import { DEFAULTS, PHASE_NAMES, PRESETS, SLIDERS } from '../config.js';
import { GEN_STEPS } from '../sim/constants.js';
import { $ } from './dom.js';

const FACTS = [
  { key: 'land', label: '陸地の面積', unit: 'km²', text: f => f.land.toFixed(0) },
  { key: 'max', label: '最高地点', unit: 'm', text: f => f.land ? f.max.toFixed(0) : '0' },
  { key: 'mean', label: '陸地の平均標高', unit: 'm', text: f => f.mean.toFixed(0) },
  { key: 'sed', label: 'たまった堆積物', unit: 'km³', text: f => (f.sed / 1e5).toFixed(2) },
];

/**
 * @param params    条件。入力に応じて直接書き換える
 * @param onChange  次のステップから効く変更
 * @param onRestart 島を最初から作り直す変更
 */
export function createPanel(params, { onChange, onRestart }) {
  $('proc').innerHTML = PHASE_NAMES.map((name, i) => `<li><div class="r"><label class="chk"><input type="checkbox" id="on${i}" ${i ? '' : 'checked disabled'}>${name}</label><span id="v${i}"></span></div>${i ? `<div class="b"><i id="b${i}"></i></div>` : ''}</li>`).join('');
  $('facts').innerHTML = FACTS.map(f => `<div><dt>${f.label}</dt><dd><span id="f-${f.key}">0</span> <small>${f.unit}</small></dd></div>`).join('');
  $('sliders').innerHTML = SLIDERS.map(s => `<label class="f" for="p-${s.key}">${s.label}<output id="o-${s.key}"></output><input type="range" id="p-${s.key}" min="${s.min}" max="${s.max}" step="${s.step}"></label>`).join('');
  $('preset').innerHTML = '<option value="">自分で調整</option>' + PRESETS.map((p, i) => `<option value="${i}">${p.label}</option>`).join('');

  /** 条件を入力欄に反映する。 */
  function sync() {
    for (const { key, unit } of SLIDERS) { $('p-' + key).value = params[key]; $('o-' + key).textContent = `${params[key]} ${unit}`; }
    for (const key of ['seed', 'shape', 'n']) $(key).value = params[key];
    for (let i = 1; i < PHASE_NAMES.length; i++) $('on' + i).checked = !!params.on[i];
    const match = PRESETS.findIndex(({ values }) => SLIDERS.every(({ key }) => params[key] === (values[key] ?? DEFAULTS[key])));
    $('preset').value = match < 0 ? '' : match;
  }
  const restart = () => { sync(); onRestart(); };

  $('rand').onclick = () => { params.seed = Math.random() * 1e6 | 0; restart(); };
  $('again').onclick = restart;
  $('seed').onchange = e => { params.seed = Math.max(0, Math.min(999999, Math.round(+e.target.value) || 0)); restart(); };
  $('shape').onchange = e => { params.shape = e.target.value; restart(); };
  $('n').onchange = e => { params.n = +e.target.value; restart(); };
  for (const { key } of SLIDERS) $('p-' + key).oninput = e => { params[key] = +e.target.value; sync(); onChange(); };
  for (let i = 1; i < PHASE_NAMES.length; i++) $('on' + i).onchange = e => { params.on[i] = +e.target.checked; onChange(); };
  $('preset').onchange = e => {
    const preset = PRESETS[e.target.value], relief = params.relief;
    if (!preset) return;
    for (const { key } of SLIDERS) params[key] = preset.values[key] ?? DEFAULTS[key];
    sync();
    if (params.relief !== relief) onRestart(); else onChange(); // 起伏は島の生成に使うので作り直しが要る
  };
  sync();

  /** 工程ごとの土砂量と島の数値を更新する。 */
  function showFrame(f) {
    const largest = Math.max(1, ...f.vol);
    PHASE_NAMES.forEach((_, i) => {
      $('proc').children[i].classList.toggle('now', f.partial && i === f.phase - 1);
      if (!i) return;
      const done = f.step > GEN_STEPS && (!f.partial || i < f.phase), v = f.vol[i - 1];
      $('v' + i).textContent = done ? `${(v / 100).toFixed(1)} 百万m³` : '';
      $('b' + i).style.width = done ? `${v / largest * 100}%` : 0;
    });
    for (const { key, text } of FACTS) $('f-' + key).textContent = text(f);
  }
  return { showFrame };
}
