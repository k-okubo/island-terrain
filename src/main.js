// 各部品をつなぐ入口。
import { GEN_STEPS } from './sim/constants.js';
import { loadSettings, saveSettings } from './settings.js';
import { createTimeline } from './timeline.js';
import { $ } from './ui/dom.js';
import { createPanel } from './ui/panel.js';
import { createPlayback } from './ui/playback.js';
import { createStage } from './ui/stage.js';
import { classify, findLabels } from './view/classify.js';
import { drawProfile } from './view/profile.js';
import { buildSurface } from './view/surface.js';

let { params, speed } = loadSettings();
const save = () => saveSettings(params, speed);

const stage = createStage();
const timeline = createTimeline({ getParams: () => params, onFrame: showFrame, onState: () => playback.update() });
const playback = createPlayback(timeline, { speed, onSpeed: v => { speed = v; save(); } });
const panel = createPanel(params, {
  onChange: save,
  onRestart() { save(); timeline.reset(); timeline.setPlaying(true); },
});

function showFrame() {
  const frame = timeline.frame, initial = frame?.step > GEN_STEPS ? timeline.initial : null;
  if (!frame) return;
  const classes = initial && classify(frame, initial, params);
  const labels = classes && $('names').checked ? findLabels(classes, frame) : [];
  stage.show(frame, buildSurface(frame, { previousHeights: timeline.previousHeights, initial, classes }), labels);
  playback.update();
  panel.showFrame(frame);
  showProfile();
}

// ---- 断面 ----
const section = () => $('row').value / 100;
function showProfile() {
  const frame = timeline.frame;
  if (frame) drawProfile($('prof'), frame, timeline.initial, section() * (frame.n - 1));
}
$('row').oninput = () => { stage.setSection(section(), $('cut').checked); showProfile(); };
$('cut').onchange = () => stage.setSection(section(), $('cut').checked);
$('names').onchange = showFrame;
new ResizeObserver(showProfile).observe($('prof'));
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', showProfile);

// ---- 開始 ----
// 動きを減らす設定の人には、自動再生のかわりに少し進んだ島を静止した状態で見せる
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
timeline.reset(calm ? 60 : 0);
timeline.setPlaying(!calm);

requestAnimationFrame(function loop(now) {
  timeline.tick(now, speed);
  stage.render();
  requestAnimationFrame(loop);
});
