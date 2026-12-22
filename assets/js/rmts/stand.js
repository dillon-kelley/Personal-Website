// The fake world: igniter controller, motor, sensors, SD card and Wi-Fi. None of this goes on the Pico.
import { Recorder } from './recorder.js';
import motors from './motors.js';

// Assumed 20 kg cell at about 1 mV/V. The noise matches the quiet parts of the January 2026 bench logs (about 650 counts).
const COUNTS_PER_N = 10000, THRUST_NOISE = 650, MOTOR_WEIGHT_N = 0.3;
const PERIOD_US = [1e6 / 320, 1e6 / 860, 1e6 / 10]; // thrust, pressure, casing temperature
const IGNITER_DELAY_US = 150e3, SD_FLUSH_US = 200e3;
const CF = 1.3; // assumed thrust coefficient
const noise = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

export class Stand {
  constructor(options = {}) {
    this.o = { motor: 'Estes C6', sensorPsi: 1600, burstAt: null, wifiDropAt: null, wifiDropFor: 2, triggerBroken: false, sdMissing: false, ...options };
    this.motor = motors[this.o.motor];
    this.rec = new Recorder();
    this.t = 0; this.next = [0, 0, 0]; this.key = false; this.fire = false; this.firedAt = null; this.litAt = null; this.deadAt = null;
    this.sd = []; this.sdNext = 0;
    // A 16-bit converter reading 0.5-4.5 V over the full range, with 0.3% of range as noise (assumed).
    this.countsPerPsi = 26000 / this.o.sensorPsi;
    this.cal = [COUNTS_PER_N, this.countsPerPsi, 16]; // the thermocouple board reads in sixteenths of a degree C
  }

  get lit() { return this.litAt === null ? null : (this.t - this.litAt) / 1e6; }
  get wifi() { return this.o.wifiDropAt === null || this.lit === null || this.lit < this.o.wifiDropAt || this.lit > this.o.wifiDropAt + this.o.wifiDropFor; }

  thrust(t) { return this.litAt === null ? 0 : this.curveAt((t - this.litAt) / 1e6); }

  curveAt(s) {
    const c = this.motor.curve, i = c.findIndex((p) => p[0] > s);
    return i < 1 ? 0 : c[i - 1][1] + (c[i][1] - c[i - 1][1]) * (s - c[i - 1][0]) / (c[i][0] - c[i - 1][0]);
  }

  get truth() {
    const c = this.motor.curve; let impulse = 0;
    for (let i = 1; i < c.length; i++) impulse += (c[i][1] + c[i - 1][1]) / 2 * (c[i][0] - c[i - 1][0]);
    const peak = Math.max(...c.map((p) => p[1]));
    let burn = 0; // time above 5% of peak, the same definition analysis.js uses
    for (let t = 0; t < c.at(-1)[0]; t += 0.001) if (this.curveAt(t) > peak * 0.05) burn += 0.001;
    const kg = this.motor.propellant_g / 1000;
    return { impulse, peak, burn, peakPsi: this.psi(peak), isp: impulse / kg / 9.80665, cstar: impulse / kg / CF };
  }

  // Thrust = CF x absolute pressure x throat area. The sensor reads gauge pressure.
  psi(f) { return this.motor.throat_mm ? Math.max(0, f / (CF * Math.PI / 4 * (this.motor.throat_mm / 1000) ** 2) / 6894.76 - 14.7) : 0; }

  // Made up: the casing warms by 60 C, slower than the burn. No motor data behind it.
  get casingC() { return 22 + (this.lit === null ? 0 : 60 * (1 - Math.exp(-this.lit / 5))); }

  step(to) {
    while (this.t < to && this.deadAt === null) {
      const ch = this.next.indexOf(Math.min(...this.next));
      this.t = this.next[ch]; this.next[ch] += PERIOD_US[ch];
      if (this.t > to) { this.next[ch] = this.t; this.t = to; break; }

      const live = this.key && this.fire;
      if (live && this.firedAt === null) { this.firedAt = this.t; if (!this.o.triggerBroken) this.rec.trigger(this.t); }
      if (!live && this.litAt === null) this.firedAt = null;
      if (this.firedAt !== null && this.litAt === null && this.t - this.firedAt >= IGNITER_DELAY_US) this.litAt = this.t;
      if (this.o.burstAt !== null && this.lit !== null && this.lit >= this.o.burstAt) { this.deadAt = this.t; break; }

      const f = this.thrust(this.t);
      if (ch === 0) {
        const burnt = this.lit === null ? 0 : Math.min(1, this.lit / this.motor.curve.at(-1)[0]);
        const weight = MOTOR_WEIGHT_N - burnt * this.motor.propellant_g / 1000 * 9.81;
        this.rec.sample(this.t, 0, Math.round((f + weight) * COUNTS_PER_N + noise() * THRUST_NOISE));
      } else if (ch === 2) {
        this.rec.sample(this.t, 2, Math.round((this.casingC + noise() * 0.3) * 16));
      } else if (this.motor.throat_mm) {
        this.rec.sample(this.t, 1, Math.round(3277 + this.psi(f) * this.countsPerPsi + noise() * 26000 * 0.003));
      }
      this.flush();
    }
  }

  flush() {
    const run = this.rec.run;
    if (this.o.sdMissing || !this.rec.samples.length || (this.t < this.sdNext && this.rec.state === 'recording')) return;
    this.sdNext = this.t + SD_FLUSH_US;
    const file = this.sd[run - 1] ||= { name: `run-${String(run).padStart(3, '0')}`, cal: this.cal, samples: [] };
    for (let i = file.samples.length; i < this.rec.samples.length; i++) file.samples.push(this.rec.samples[i]);
  }
}
