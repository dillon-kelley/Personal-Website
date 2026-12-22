// The chart and the results list, shared by the phone page and the website.
import { analyze, toUnits } from './analysis.js';

export function results(r, by, done) {
  if (r.noThrust) return [['Result', done ? 'No thrust. Treat as a misfire.' : 'No thrust yet']];
  const rows = [['Total impulse', `${r.impulse.toFixed(2)} N·s`], ['Motor class', done ? r.letter : '–'], ['Peak thrust', `${r.peak.toFixed(1)} N`], ['Average thrust', `${r.average.toFixed(1)} N`], ['Burn time', `${r.burn.toFixed(2)} s`],
    ['Ignition delay', by === 'trigger wires' ? `${r.ignitionDelay.toFixed(2)} s` : 'Unknown']];
  const add = (name, v, digits, unit) => { if (v !== null) rows.push([name, `${v.toFixed(digits)}${unit}`]); };
  if (done) { // these assume all of the propellant burned
    add('Specific impulse', r.isp, 1, ' s'); add('Exhaust velocity', r.exhaust, 0, ' m/s'); add('Propellant flow', r.flow, 1, ' g/s');
    add('c* (characteristic velocity)', r.cstar, 0, ' m/s'); add('Thrust coefficient', r.cf, 2, '');
  }
  add('Peak pressure', r.peakPsi, 0, ' psi'); add('Average pressure', r.averagePsi, 0, ' psi'); add('Peak casing temperature', r.peakC, 0, ' °C');
  rows.push(['Sample rate', `${r.rate.toFixed(0)} per second`], ['Biggest gap', `${r.maxGapMs.toFixed(1)} ms`]);
  return rows;
}

// Colors come from the page's --thrust, --psi, --chart-text and --chart-line.
export function draw(canvas, samples, cal) {
  const u = toUnits(samples, cal), r = analyze(samples, cal), css = getComputedStyle(canvas), color = (n) => css.getPropertyValue(n).trim();
  const k = devicePixelRatio || 1, w = canvas.clientWidth, h = canvas.clientHeight, x = canvas.getContext('2d');
  canvas.width = w * k; canvas.height = h * k; x.scale(k, k);
  const end = r && r.burn ? Math.max(1, (r.ignitionDelay + r.burn) * 1.35) : u.thrust.at(-1).t;
  const X = (t) => 32 + (t + 0.1) / (end + 0.1) * (w - 38);
  const line = (pts, max, c) => { x.strokeStyle = c; x.lineWidth = 1.6; x.beginPath(); pts.filter((p) => p.t >= -0.1 && p.t <= end).forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](X(p.t), h - 20 - p.v / max * (h - 34))); x.stroke(); };
  const top = Math.max(2, ...u.thrust.map((p) => p.v)) * 1.05;
  x.fillStyle = color('--chart-text'); x.strokeStyle = color('--chart-line'); x.font = '11px system-ui';
  for (let i = 0; i <= 4; i++) {
    const y = h - 20 - i / 4 * (h - 34);
    x.beginPath(); x.moveTo(32, y); x.lineTo(w, y); x.stroke(); x.fillText((top * i / 4).toFixed(1), 2, y + 4);
    x.fillText((end * i / 4).toFixed(1) + ' s', Math.min(X(end * i / 4), w - 28), h - 4);
  }
  if (u.pressure.length) line(u.pressure, Math.max(50, ...u.pressure.map((p) => p.v)) * 1.05, color('--psi'));
  line(u.thrust, top, color('--thrust'));
}
