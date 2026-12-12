import {
  initial,
  atlasInfo,
  gate,
  cycles,
  total,
  event,
  rate,
  mod,
} from "./model.js";
import assert from "node:assert/strict";
assert.equal(total, 21840);
assert.deepEqual(event(0).values, [1, 1, 0, 1, 1, 1]);
assert.equal(event(total).starts, 4);
for (let t = 1; t < total; t++) assert(event(t).starts < 4);
let s = initial(3);
assert.equal(atlasInfo(s).reunion, 12992);
assert.equal(atlasInfo(s).span, 21840);
s.voices = [0, 0, 0, 1].map((offset) => ({ offset, period: 10, gap: 1 }));
assert.equal(atlasInfo(s).reunion, null);
assert(!gate(s.voices[3], 0));
assert.equal(rate(2, initial(2)), 128);
globalThis.sampleRate = 48000;
globalThis.AudioWorkletProcessor = class {
  port = { postMessage() {} };
};
globalThis.registerProcessor = (_, src) => (globalThis.Study = src);
await import("./synth.js");
for (let i = 0; i < 6; i++) {
  const settings = initial(i);
  if (i === 0) settings.duration = 5;
  if (i === 2) settings.partials = [1, 0, 0, 0, 0, 0, 0, 0];
  const m = new Study({
    processorOptions: {
      settings,
      phases: Array(10).fill(0),
      position: 0,
      index: i,
    },
  });
  let peak = 0,
    crossings = 0,
    last = 0;
  const buf = new Float32Array(128);
  for (let j = 0; j < 375 * (i === 0 ? 52 : 3); j++) {
    buf.fill(0);
    m.process([], [[buf]]);
    for (const x of buf) {
      peak = Math.max(peak, Math.abs(x));
      if (x > 0 && last <= 0) crossings++;
      last = x;
    }
  }
  console.log("study", i, "peak before gain", peak, "crossings", crossings);
  assert(peak > 0 && peak < 2.8);
  if (i === 2) assert(Math.abs(crossings - 3 * 128) <= 1);
}
for (const oct of [0, 7]) {
  const m = new Study({
    processorOptions: {
      index: 2,
      position: 0,
      phases: Array(10).fill(0),
      settings: {
        ...initial(2),
        pulse: true,
        oct,
        partials: [1, 0, 0, 0, 0, 0, 0, 0],
      },
    },
  });
  let peaks = 0,
    previous = 0;
  for (let j = 0; j < 375 * 4; j++) {
    const buf = new Float32Array(128);
    m.process([], [[buf]]);
    for (const x of buf) {
      if (previous < 0.2 && x >= 0.2) peaks++;
      previous = x;
    }
  }
  assert(Math.abs(peaks - 4 * 2 ** oct) <= 1);
}
