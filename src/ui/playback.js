// 再生ボタン、時間スライダー、キーボード操作と、ステップの見出し。
import { GENERATION_NAMES, PHASE_NAMES } from '../config.js';
import { GEN_STEPS, PHASE_COUNT } from '../sim/constants.js';
import { $ } from './dom.js';

export function createPlayback(timeline, { speed, onSpeed }) {
  const pauseThen = fn => () => { timeline.setPlaying(false); fn(); };
  $('play').onclick = () => timeline.setPlaying(!timeline.playing);
  $('fwd').onclick = pauseThen(timeline.forward);
  $('back').onclick = pauseThen(() => timeline.seek(timeline.index - 1));
  $('ph').onclick = pauseThen(timeline.requestPhase);
  $('branch').onclick = timeline.branch;
  $('speed').value = speed;
  $('speed').onchange = e => onSpeed(+e.target.value);
  $('time').oninput = e => {
    const i = +e.target.value; // 一時停止すると画面が更新され、つまみの値が戻るので先に読む
    timeline.setPlaying(false);
    timeline.seek(i);
  };
  addEventListener('keydown', e => {
    if (/INPUT|SELECT|BUTTON/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === ' ') { e.preventDefault(); $('play').click(); }
    else if (e.key === 'ArrowRight') $('fwd').click();
    else if (e.key === 'ArrowLeft') $('back').click();
  });

  function stageText(f) {
    if (f.step <= GEN_STEPS) return `島の生成: ${GENERATION_NAMES[f.step - 1]}`;
    if (f.partial) return `工程 ${f.phase}/${PHASE_COUNT}: ${PHASE_NAMES[f.phase - 1]}`;
    if (!timeline.playing && f.step >= timeline.limit) return `${timeline.limit} ステップで止めました。再生で続きます`;
    return '侵食と堆積';
  }

  function update() {
    const f = timeline.frame, end = timeline.lastIndex, i = timeline.index;
    $('play').textContent = timeline.playing ? '一時停止' : '再生';
    if (!f) return;
    $('count').textContent = `ステップ ${f.step}`;
    $('stage').textContent = stageText(f);
    $('time').max = end;
    $('time').value = i;
    $('tlend').textContent = `${f.step} / 計算済み ${timeline.lastStep}`;
    $('back').disabled = !i;
    $('branch').hidden = timeline.playing || i === end;
    $('ph').disabled = timeline.lastStep < GEN_STEPS || i < end;
  }
  return { update };
}
