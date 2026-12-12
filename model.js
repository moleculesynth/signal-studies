export const TAU = 2 * Math.PI;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const mod = (x, n) => ((x % n) + n) % n;
function gcd(a, b) {
  return b ? gcd(b, a % b) : a;
}
export function period(lengths) {
  return lengths.reduce((a, b) => (a / gcd(a, b)) * b, 1);
}
export const cycles = [16, 15, 14, 13];
export const total = period(cycles);
export const folds = [
  16, 32, 56, 64, 112, 128, 140, 156, 182, 195, 208, 210, 240, 280, 420, 560,
  840, 1680,
];
export const modes = [
  "Cycle starts",
  "Marker coincidences",
  "Mean position",
  "Phase coherence",
  "Cycle identity",
  "Combined activity",
];

export function marker(i, p) {
  switch (i) {
    case 0:
      return +(p % 4 === 0);
    case 1:
      return +(p % 3 === 0);
    case 2:
      return +(p % 2 === 0) + 0.5 * (p % 7 === 0);
    case 3:
      return +[0, 3, 6, 9, 11].includes(p);
  }
}
export function event(t) {
  const pos = cycles.map((n) => t % n);
  const weights = pos.map((p, i) => marker(i, p));
  let re = 0,
    im = 0,
    mean = 0;
  pos.forEach((p, i) => {
    const a = (TAU * p) / cycles[i];
    re += Math.cos(a);
    im += Math.sin(a);
    mean += p / (cycles[i] - 1) / 4;
  });
  const starts = pos.filter((p) => !p).length;
  const hits = weights.filter(Boolean).length;
  const weight = weights.reduce((a, b) => a + b, 0);
  const coherence = Math.hypot(re, im) / 4;
  return {
    pos,
    starts,
    hits,
    weight,
    values: [
      starts / 4,
      hits / 4,
      mean,
      coherence,
      starts / 4,
      starts / 8 + weight / 9,
    ],
  };
}

export const gateName = (v) => String.fromCharCode(65 + v.gap) + v.period;
export function gate(v, t) {
  const local = t - v.offset;
  return (
    local >= 0 && (local % v.period === 0 || local % v.period === v.gap + 1)
  );
}
export function atlasInfo(s) {
  const span = period(s.voices.map((v) => v.period));
  let reunion = null,
    shared = [],
    all = 0;
  for (let t = 0; t <= span + 16; t++) {
    if (s.voices.every((v) => t % v.period === v.offset)) {
      reunion = t || span;
      break;
    }
  }
  for (let t = 0; t < s.steps; t++) {
    const count = s.voices.filter((v) => gate(v, t)).length;
    if (count >= 2) shared.push(t);
    if (count === 4) all++;
  }
  return { span, reunion, shared, all };
}
export function validateAtlas(s) {
  const range = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
  if (
    !s ||
    !range(s.bpm, 20, 300) ||
    !range(s.steps, 32, 65536) ||
    !Array.isArray(s.voices) ||
    s.voices.length !== 4 ||
    !s.voices.every(
      (v) =>
        v &&
        range(v.period, 10, 16) &&
        range(v.gap, 0, 6) &&
        range(v.offset, 0, v.period - 1),
    )
  )
    throw Error("Invalid score");
  return {
    bpm: s.bpm,
    steps: s.steps,
    voices: s.voices.map(({ period, gap, offset }) => ({
      period,
      gap,
      offset,
    })),
  };
}
export const rate = (i, s) =>
  i === 0
    ? s.dir / s.duration
    : i === 1
      ? s.bpm / 15
      : i === 2
        ? (s.bpm / 60) * 2 ** s.oct
        : i === 3
          ? s.bpm / 15
          : s.speed;
export const frequency = (s, v) => s.hz * 2 ** (v.cents / 1200);
export const newVoice = (i) => ({
  phase: [0, 90, 180, 270, 45, 135][i],
  cents: 0,
  level: 60,
  pattern: Array.from({ length: 8 }, (_, j) => +((j + i) % 3 === 0)),
});
export function initial(i) {
  return [
    { hz: 220, duration: 20, width: 1.35, dir: 1 },
    { hz: 220, bpm: 60, seq: false, voices: [newVoice(0), newVoice(1)] },
    { bpm: 60, oct: 7, pulse: false, partials: [1, 1, 1, 0, 0, 0, 0, 0] },
    {
      bpm: 96,
      steps: 512,
      voices: cycles.map((period, j) => ({
        period,
        gap: [3, 2, 6, 4][j],
        offset: [0, 2, 0, 5][j],
      })),
      loop: true,
      window: 32,
      shared: true,
    },
    {
      speed: 6,
      lines: true,
      markers: true,
      window: 64,
      timeline: false,
      active: [true, true, true, true],
    },
    { speed: 24, mode: 3, fold: 420, cutoff: 0 },
  ][i];
}
