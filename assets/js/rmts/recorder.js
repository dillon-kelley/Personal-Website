// What the Pico will do during a test. Pure logic with no hardware calls, so it can be ported to C++ line by line.
// It never controls the igniter: it only listens to the trigger wires.
// Times are microseconds. Channels: 0 = load cell, 1 = pressure, 2 = casing temperature.
const PRE_US = 1e6;          // kept from before the trigger, used as the zero
const CAPTURE_US = 12e6;     // long enough for an Estes delay and ejection charge
const BACKUP_COUNTS = 15000; // about 1.5 N: starts a recording even if the trigger wire is broken
const BACKUP_SAMPLES = 10;   // for about 30 ms, so a bump does not start one

export class Recorder {
  constructor() { this.state = 'ready'; this.run = 0; this.pre = []; this.samples = []; this.high = 0; this.startedBy = null; }

  start(t, by) {
    this.state = 'recording'; this.run++; this.t0 = t; this.startedBy = by; this.high = 0;
    this.samples = this.pre.map(([ts, ch, raw]) => [ts - t, ch, raw]);
    this.pre = [];
  }

  trigger(t) { if (this.state === 'ready') this.start(t, 'trigger wires'); }

  sample(t, ch, raw) {
    if (this.state === 'recording') {
      this.samples.push([t - this.t0, ch, raw]);
      if (t - this.t0 >= CAPTURE_US) this.state = 'ready';
      return;
    }
    this.pre.push([t, ch, raw]);
    while (this.pre[0][0] < t - PRE_US) this.pre.shift();
    if (ch !== 0) return;
    // shortcut: compares with the oldest sample only, use a running average if real noise causes false starts
    const zero = this.pre.find((s) => s[1] === 0)[2];
    this.high = Math.abs(raw - zero) > BACKUP_COUNTS ? this.high + 1 : 0;
    if (this.high >= BACKUP_SAMPLES) this.start(this.pre.filter((s) => s[1] === 0).at(-BACKUP_SAMPLES)[0], 'thrust (no trigger signal)');
  }
}
