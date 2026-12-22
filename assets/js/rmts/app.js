// The simulator on the Rocket Test Stand V2 page. The stand runs in the browser, and "phone" is the copy sent over Wi-Fi.
import { Stand } from './stand.js';
import motors from './motors.js';
import { analyze, toCsv } from './analysis.js';
import { draw, results } from './view.js';

const $ = (id) => document.getElementById('rmts-' + id);
const PROBLEMS = { none: {}, burst: { burstAt: 0.6 }, wifi: { wifiDropAt: 0.5 }, trigger: { triggerBroken: true } };
let stand, phone, last, held = false, lastDraw = 0;

function load() {
  stand = new Stand({ motor: $('motor').value, ...PROBLEMS[$('problem').value] });
  phone = []; last = performance.now(); held = false;
  $('key').checked = false; $('results').replaceChildren(); $('save').disabled = true; $('lost').textContent = '';
  $('chart').getContext('2d').clearRect(0, 0, $('chart').width, $('chart').height);
}

function status() {
  const s = stand;
  if (s.deadAt !== null) return 'The motor burst and destroyed the stand. This is what the phone kept.';
  if (!s.wifi) return 'Wi-Fi is down. The stand is still recording.';
  if (s.rec.state === 'recording') return 'Recording for 12 seconds, long enough to catch the ejection charge.';
  if (phone.length) return 'Done. Load a motor to run another test.';
  return $('key').checked ? 'Armed. Hold the button to fire.' : 'Ready. Turn the key to arm.';
}

function tick() {
  const now = performance.now(), us = Math.min(now - last, 250) * 1000; // a hidden tab pauses the test instead of racing to catch up
  last = now;
  stand.key = $('key').checked; stand.fire = held;
  if (stand.deadAt === null) {
    stand.step(stand.t + us);
    if (stand.deadAt === null && stand.wifi) for (let i = phone.length; i < stand.rec.samples.length; i++) phone.push(stand.rec.samples[i]);
  }
  const done = stand.deadAt !== null || (stand.rec.state === 'ready' && phone.length > 0), text = status();
  if ($('status').textContent !== text) $('status').textContent = text;
  $('fire').disabled = !$('key').checked || done || (stand.litAt !== null && !held);
  if (phone.length < 100 || (now - lastDraw < 200 && !done) || (done && !$('save').disabled)) return;
  lastDraw = now;
  draw($('chart'), phone, stand.cal);
  const r = analyze(phone, stand.cal, stand.motor);
  if (r) $('results').replaceChildren(...results(r, stand.rec.startedBy, done && stand.deadAt === null).map(([k, v]) => { const d = document.createElement('div'); for (const [tag, t] of [['dt', k], ['dd', v]]) d.append(Object.assign(document.createElement(tag), { textContent: t })); return d; }));
  if (!done) return;
  $('save').disabled = false;
  if (stand.deadAt !== null) {
    const ms = (copy) => Math.round((stand.deadAt - stand.rec.t0 - copy.at(-1)[0]) / 1000);
    $('lost').textContent = `Lost in the burst: the last ${ms(phone)} ms on the phone, the last ${ms(stand.sd[0].samples)} ms on the SD card.`;
  }
}

$('motor').append(...Object.keys(motors).map((m) => new Option(m, m, false, m === 'Estes C6')));
$('motor').onchange = $('problem').onchange = $('load').onclick = load;
const fire = $('fire');
fire.onpointerdown = (e) => { fire.setPointerCapture(e.pointerId); held = true; };
fire.onpointerup = fire.onpointercancel = fire.onblur = fire.onkeyup = () => { held = false; };
fire.onkeydown = (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); held = true; } };
fire.oncontextmenu = (e) => e.preventDefault();
$('save').onclick = () => {
  const a = document.createElement('a'), name = stand.o.motor.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '') + '-simulated';
  a.href = URL.createObjectURL(new Blob([toCsv(phone, stand.cal, name)], { type: 'text/csv' })); a.download = name + '.csv'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
};
const redraw = () => { if (phone.length >= 100) draw($('chart'), phone, stand.cal); };
addEventListener('resize', redraw);
new MutationObserver(redraw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
load();
$('app').hidden = false;
setInterval(tick, 50);
