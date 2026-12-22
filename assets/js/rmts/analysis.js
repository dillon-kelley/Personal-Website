// Turns raw samples into results. Runs on the phone or PC, so the Pico only has to record.
// samples: [time_us, channel, raw]. Time 0 is the trigger.
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;

export function toUnits(samples, cal) {
  const zero = [0, 1].map((ch) => { const b = samples.filter((s) => s[1] === ch && s[0] < 0).map((s) => s[2]); return b.length ? mean(b) : 0; });
  zero[2] = 0; // a thermocouple reads real degrees, so it is not zeroed
  const pick = (ch) => samples.filter((s) => s[1] === ch).map((s) => ({ t: s[0] / 1e6, v: (s[2] - zero[ch]) / cal[ch] }));
  return { thrust: pick(0), pressure: pick(1), temperature: pick(2) };
}

const G0 = 9.80665, PSI = 6894.76, AIR_PSI = 14.7;

// motor: { propellant_g, throat_mm }, typed in by the user. Leave out what is not known.
export function analyze(samples, cal, motor = {}) {
  const { thrust: f, pressure, temperature } = toUnits(samples, cal);
  if (f.length < 50) return null;
  let maxGap = 0;
  for (let i = 1; i < f.length; i++) maxGap = Math.max(maxGap, f[i].t - f[i - 1].t);
  const out = { samples: f.length, rate: (f.length - 1) / (f.at(-1).t - f[0].t), maxGapMs: maxGap * 1000, ended: f.at(-1).t };
  let p = 0;
  f.forEach((s, i) => { if (s.v > f[p].v) p = i; });
  if (f[p].v < 1) return { ...out, noThrust: true };

  // Walk out from the peak until thrust stays under 5% of it for 10 samples.
  const edge = (step) => { let last = p; for (let i = p, low = 0; i >= 0 && i < f.length && low < 10; i += step) { if (f[i].v > f[p].v * 0.05) { last = i; low = 0; } else low++; } return last; };
  const on = edge(-1), off = edge(1);
  // The motor gets lighter as it burns, so the zero drifts. Correct it if the last second is quiet.
  const tail = f.filter((s) => s.t > f.at(-1).t - 1).map((s) => s.v);
  const shift = f.at(-1).t > f[off].t + 1.5 && Math.max(...tail) - Math.min(...tail) < 1.5 ? mean(tail) : 0;
  const burn = f[off].t - f[on].t;
  const thrust = f.map((s) => ({ t: s.t, v: s.v - shift * Math.min(1, Math.max(0, (s.t - f[on].t) / burn)) }));
  let impulse = 0;
  for (let i = Math.max(1, on - 10); i <= Math.min(f.length - 1, off + 10); i++) impulse += (thrust[i].v + thrust[i - 1].v) / 2 * (thrust[i].t - thrust[i - 1].t);
  const psi = pressure.filter((s) => s.t >= f[on].t && s.t <= f[off].t).map((s) => s.v)
    .map((_, i, a) => mean(a.slice(Math.max(0, i - 4), i + 5))); // about 10 ms, so the peak is not just the noisiest sample
  const kg = motor.propellant_g / 1000, area = Math.PI / 4 * (motor.throat_mm / 1000) ** 2;
  const averagePsi = psi.length ? mean(psi) : null, pressureImpulse = (averagePsi + AIR_PSI) * PSI * burn; // Pa·s, absolute
  return { ...out, peak: Math.max(...thrust.map((s) => s.v)), impulse, burn, average: impulse / burn, ignitionDelay: f[on].t,
    letter: impulse > 0.625 ? (impulse <= 1.25 ? '1/2A' : 'ABCDEFGH'[Math.ceil(Math.log2(impulse / 2.5))] || '?') : 'under 1/2A',
    peakPsi: psi.length ? Math.max(...psi) : null, averagePsi,
    isp: kg ? impulse / (kg * G0) : null, exhaust: kg ? impulse / kg : null, flow: kg ? kg * 1000 / burn : null,
    cstar: kg && area && psi.length ? area * pressureImpulse / kg : null, cf: area && psi.length ? impulse / (area * pressureImpulse) : null,
    peakC: temperature.length ? Math.max(...temperature.map((s) => s.v)) : null };
}

export function toCsv(samples, cal, name) {
  const u = toUnits(samples, cal), columns = [u.thrust, u.pressure, u.temperature], i = [0, 0, 0];
  return `# ${name}. Time 0 is the trigger.\ntime_ms,thrust_N,pressure_psi,casing_C,thrust_raw,pressure_raw,casing_raw\n` + samples.map(([t, ch, raw]) => {
    const row = ['', '', '', '', '', ''];
    row[ch] = columns[ch][i[ch]++].v.toFixed(3); row[ch + 3] = raw;
    return `${(t / 1000).toFixed(3)},${row}`;
  }).join('\n') + '\n';
}
