import {
  TAU,
  clamp,
  mod,
  gate,
  cycles,
  total,
  marker,
  frequency,
  rate,
} from "./model.js";

// All clocks run on the audio thread. The display follows occasional position reports.
class Study extends AudioWorkletProcessor {
  constructor({ processorOptions: { index, settings, position, phases } }) {
    super();
    this.i = index;
    this.t = position;
    this.phase = phases;
    this.offset = settings.voices?.map((v) => v.phase / 360) || [];
    this.drift = Array(6).fill(0);
    this.env = Array(8).fill(0);
    this.panels = Array(4).fill(0);
    this.last = -1;
    this.block = 0;
    this.update(settings);
    this.port.onmessage = ({ data }) => {
      if (data.stop) {
        this.stop = true;
        return;
      }
      if (data.settings) this.update(data.settings);
      if (data.position !== undefined) {
        this.t = data.position;
        this.last = -1;
      }
    };
  }
  update(s) {
    this.s = s;
    this.dt = rate(this.i, s) / sampleRate;
    if (this.i === 2) {
      // A geometric series of cosines produces a narrow, zero-mean impulse
      // at slow tempos. Its partials decay exponentially above 700 Hz.
      this.rolloff = s.partials.map((_, j) =>
        Math.exp((-(j + 1) * this.dt * sampleRate) / 700),
      );
    }
    if (this.i === 1) {
      this.incs = s.voices.map((v) => frequency(s, v) / sampleRate);
      if (!s.seq) this.drift.fill(0);
    }
  }
  process(inputs, outputs) {
    if (this.stop) return false;
    const y = outputs[0][0],
      i = this.i,
      s = this.s,
      p = this.phase,
      dt = this.dt;
    let t = this.t;
    if (i === 0) {
      // Each partial traverses ten octaves. Cross the wrap at zero gain.
      for (let j = 0; j < 10; j++) {
        let x = mod(t + j, 10) - 5;
        let f = s.hz * 2 ** x;
        const a =
          Math.exp(-0.5 * (x / s.width) ** 2) *
          clamp(5 - Math.abs(x), 0, 1) *
          clamp((f - 18) / 25, 0, 1) *
          clamp((13000 - f) / 5000, 0, 1);
        const inc = f / sampleRate,
          gain = (a * 0.53) / Math.sqrt(s.width);
        for (let k = 0; k < y.length; k++) {
          y[k] += gain * Math.sin(TAU * p[j]);
          p[j] = (p[j] + inc) % 1;
        }
      }
      t += dt * y.length;
    } else
      for (let k = 0; k < y.length; k++) {
        let out = 0;
        const step = Math.floor(t),
          tick = step !== this.last;
        if (i === 1) {
          for (let j = 0; j < s.voices.length; j++) {
            const v = s.voices[j];
            if (tick && s.seq && v.pattern[step % 8])
              this.drift[j] += 0.045 * Math.sin(1.618 * (step + 1) * (j + 1));
            const target = v.phase / 360 + this.drift[j];
            this.offset[j] ??= target;
            this.offset[j] += (target - this.offset[j]) * 0.004;
            this.env[j] += (v.level / 100 - this.env[j]) * 0.004;
            out +=
              (Math.sin(TAU * (p[j] + this.offset[j])) * this.env[j]) /
              s.voices.length;
            p[j] = (p[j] + this.incs[j]) % 1;
          }
        } else if (i === 2) {
          // Slow the trace at audio rates to avoid visual aliasing.
          p[9] = (p[9] + Math.min(dt, 0.55 / sampleRate)) % 1;
          // Crossfade short resonant ticks into sine waves as repetition becomes audible.
          for (let j = 0; j < 8; j++) {
            const n = j + 1,
              hz = n * dt * sampleRate,
              mix = clamp((hz - 8) / 24, 0, 1);
            const ph = (t * n) % 1,
              age = ph / hz;
            this.env[j] += (s.partials[j] - this.env[j]) * 0.003;
            if (this.env[j] < 0.00001) continue;
            if (s.pulse) {
              const r = this.rolloff[j],
                c = Math.cos(TAU * ph);
              const pulse = ((1 - r) * (c - r)) / (1 - 2 * r * c + r * r);
              out += (this.env[j] * pulse * 0.52) / n ** 0.65;
              continue;
            }
            const click =
              Math.sin(TAU * (330 + j * 110) * age) *
              Math.exp(-age * 88) *
              clamp((1 - ph) * 8, 0, 1);
            out +=
              (this.env[j] *
                ((1 - mix) * click + mix * Math.sin(TAU * ph)) *
                0.41) /
              n ** 0.65;
          }
        } else {
          for (let j = 0; j < 4; j++) {
            if (tick) {
              const pos = step % cycles[j];
              let hit =
                i === 3
                  ? +gate(s.voices[j], step)
                  : i === 4 && !s.active[j]
                    ? 0
                    : pos === 0
                      ? 1
                      : 0.48 * marker(j, pos);
              if (hit) {
                this.env[j] = hit;
                this.panels[j] = 0;
              }
            }
            const age = this.panels[j],
              freq = [165, 247.5, 330, 495][j];
            out += Math.sin(TAU * freq * age) * this.env[j] * 0.32;
            this.env[j] *= 1 - 29 / sampleRate;
            this.panels[j] += 1 / sampleRate;
          }
        }
        y[k] = out;
        this.last = step;
        t += dt;
        if (i === 3 && t >= s.steps) {
          if (!s.loop) {
            this.port.postMessage({ end: true, t: s.steps });
            return false;
          }
          t %= s.steps;
        }
        if (i >= 4 && t >= total) t %= total;
      }
    this.t = t;
    if (++this.block % 10 === 1)
      this.port.postMessage({ t, phases: p, offset: this.offset });
    return true;
  }
}
registerProcessor("study", Study);
