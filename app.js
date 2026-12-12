import {
  initial,
  newVoice,
  clamp,
  mod,
  rate,
  cycles,
  total,
  event,
  modes,
  folds,
  atlasInfo,
  gateName,
  validateAtlas,
  frequency,
  period,
} from "./model.js";
import { draw } from "./plots.js";
const $ = (q, root = document) => root.querySelector(q);
const $$ = (q, root = document) => [...root.querySelectorAll(q)];
const svg = (content) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true">' + content + "</svg>";
const icon = {
  expand: svg('<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>'),
  play: svg('<path d="M6 3 21 12 6 21Z"/>'),
  pause: svg('<path d="M5 4h5v16H5zm9 0h5v16h-5z"/>'),
  speaker: svg('<path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>'),
  mute: svg('<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6"/>'),
  close: svg('<path d="M5 5l14 14M5 19 19 5"/>'),
  next: svg('<path d="m9 5 7 7-7 7"/>'),
  prev: svg('<path d="m15 5-7 7 7 7"/>'),
  reset: svg('<path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/>'),
};
const projects = [
  [
    "Shepard Tone",
    "shepard-tone",
    "hz",
    "Frequency",
    50,
    500,
    1,
    " Hz",
    "An octave sounds like a return to the same note. Here, ten sine waves slide together, an octave apart. They fade at the edges of the register, hiding the point where each wave starts again. Try reversing the glide with your eyes closed.",
  ],
  [
    "Phase Shift",
    "phase-shift",
    "hz",
    "Frequency",
    50,
    500,
    1,
    " Hz",
    "Two sine waves at the same frequency can reinforce each other or cancel out. Set their levels equal and move the second phase to 180° to hear the null. Add a few cents of detuning to hear beats. The loops show phase differences on a 2∶3 reference figure.",
  ],
  [
    "Rhythm to Pitch",
    "rhythm-to-pitch",
    "bpm",
    "Tempo",
    30,
    180,
    1,
    " BPM",
    "One beat per second is 60 BPM, or 1 Hz. Double that rate seven times to reach 128 Hz. Move the octave slider from zero upward. The white traces show the selected harmonic orders and the orange trace shows their weighted sum. The drawing slows the motion so you can follow it at high frequencies.",
  ],
  [
    "Pulse Atlas",
    "pulse-atlas",
    "bpm",
    "Tempo",
    20,
    300,
    1,
    " BPM",
    "Each voice plays two notes per cycle. Choose a voice, then a gate. The letter counts rests between the two notes (A = 0, G = 6) and the number sets the cycle length. Each step is a sixteenth note. Shaded columns mark simultaneous notes.",
  ],
  [
    "Polymetric Fields",
    "polymetric-fields",
    "speed",
    "Clock",
    1,
    24,
    1,
    " Hz",
    "A shared clock advances four cycles of 16, 15, 14, and 13 pulses. Each has a different pattern of accents. Follow the orange hands until they meet, or switch to the timeline to see the cycles drift against one another.",
  ],
  [
    "Periodic Fields II",
    "periodic-fields",
    "fold",
    "Fold length",
    8,
    1680,
    1,
    "",
    "Lay the same 21,840 pulses out in rows. At a width of 420, each row holds exactly 30 cycles of 14 pulses and 28 cycles of 15. Move the fold by a single pulse to see the alignment change. Sound follows the original pulse order, independent of the map.",
  ],
];
const states = projects.map((_, i) => ({
  s: initial(i),
  t: 0,
  phases: Array(10).fill(0),
  voice: 0,
  offset: null,
}));
const storage = "signal-studies-atlas-v1";
try {
  const saved = JSON.parse(localStorage.getItem(storage));
  if (saved) Object.assign(states[3].s, validateAtlas(saved));
} catch {}
let current = -1,
  playing = -1,
  ctx,
  node,
  gain,
  master,
  ready,
  token = 0,
  level = 30,
  previous = 30,
  stream,
  video,
  camTimer,
  camToken = 0;
const info = $("#info"),
  win = $("#instrument");
const num = (i) => "0" + (i + 1);
const fmt = (v) =>
  Number(v.toFixed(3)).toLocaleString("en-US", { maximumFractionDigits: 3 });
const playBtn = (i) => '<button class="play" data-play="' + i + '"></button>';
function volume(el) {
  el.innerHTML =
    '<button aria-label="Mute audio"></button><input type="range" min="0" max="100" aria-label="Master volume"><output></output>';
  $("button", el).onclick = () => setLevel(level ? 0 : previous);
  $("input", el).oninput = (e) => setLevel(+e.target.value);
  setLevel(level);
}
function setLevel(n) {
  level = n;
  if (n) previous = n;
  if (master) master.gain.setTargetAtTime(level * 0.005, ctx.currentTime, 0.01);
  $$(".volume").forEach((el) => {
    $("button", el).innerHTML = n ? icon.speaker : icon.mute;
    $("button", el).setAttribute(
      "aria-label",
      n ? "Mute audio" : "Unmute audio",
    );
    $("input", el).value = n;
    el.style.setProperty("--level", n + "%");
    $("output", el).textContent = n + "%";
  });
}
volume($(".volume"));
function playUI() {
  $$(".play").forEach((el) => {
    const i = +el.dataset.play,
      on = i === playing,
      title = on ? "Pause" : "Play";
    el.innerHTML = "<i>" + icon[on ? "pause" : "play"] + "</i>" + title;
    el.setAttribute("aria-pressed", !!on);
    el.setAttribute("aria-label", title + " " + projects[i][0]);
    el.onclick = () => toggle(i);
    el.closest("article")?.classList.toggle("live", on);
  });
}
function pause() {
  token++;
  if (gain && node) {
    const old = node,
      amp = gain;
    amp.gain.setTargetAtTime(0, ctx.currentTime, 0.006);
    old.port.onmessage = null;
    setTimeout(() => {
      old.port.postMessage({ stop: true });
      old.disconnect();
      amp.disconnect();
      old.port.close();
    }, 75);
  }
  node = gain = null;
  playing = -1;
  playUI();
}
async function toggle(i) {
  const wasPlaying = playing === i;
  pause();
  if (wasPlaying) return;
  const ticket = token,
    state = states[i];
  playing = i;
  playUI();
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = level * 0.005;
      master.connect(ctx.destination);
    }
    const resumed = ctx.resume();
    ready ??= ctx.audioWorklet.addModule("./synth.js");
    await Promise.all([ready, resumed]);
    if (token !== ticket) return;
    if (i === 3 && state.t >= state.s.steps) state.t = 0;
    node = new AudioWorkletNode(ctx, "study", {
      numberOfInputs: 0,
      numberOfOutputs: 1,
      outputChannelCount: [1],
      processorOptions: {
        index: i,
        position: state.t,
        settings: state.s,
        phases: state.phases,
      },
    });
    gain = ctx.createGain();
    gain.gain.value = 0;
    node.connect(gain).connect(master);
    gain.gain.setTargetAtTime(1, ctx.currentTime, 0.018);
    node.port.onmessage = ({ data }) => {
      if (token !== ticket) return;
      state.t = data.t;
      if (data.end) {
        pause();
        refresh(i);
        return;
      }
      state.phases = data.phases;
      state.offset = data.offset;
    };
    animate(ticket);
  } catch (err) {
    console.error(err);
    if (token === ticket) {
      ready = null;
      pause();
      message(
        "Audio could not start. Use a current browser over HTTPS or localhost.",
      );
    }
  }
}
function animate(ticket) {
  if (ticket !== token) return;
  const i = playing;
  if (current === i) detail(i);
  else draw(cards[i].querySelector("canvas"), i, states[i]);
  requestAnimationFrame(() => animate(ticket));
}
function message(msg) {
  const el = win.open ? $("#status") : $("#notice");
  el.textContent = msg;
  setTimeout(() => {
    if (el.textContent === msg) el.textContent = "";
  }, 6000);
}
function update(i) {
  const st = states[i];
  if (i === 1) st.offset = null;
  if (i === 3) {
    st.analysis = atlasInfo(st.s);
    try {
      localStorage.setItem(storage, JSON.stringify(st.s));
    } catch {}
  }
  if (playing === i) node?.port.postMessage({ settings: st.s });
  refresh(i);
}
function seek(i, t) {
  states[i].t = t;
  if (playing === i) node?.port.postMessage({ position: t });
  refresh(i);
}
function refresh(i) {
  const [name, , key, , min, max, , unit] = projects[i],
    value = states[i].s[key],
    card = cards[i];
  const dial = $(".dial", card);
  dial.style.setProperty(
    "--angle",
    -135 + (270 * (value - min)) / (max - min) + "deg",
  );
  dial.setAttribute("aria-valuenow", value);
  dial.setAttribute("aria-valuetext", value + unit);
  $("output", card).textContent = value + unit;
  draw($("canvas", card), i, states[i]);
  if (i === current) detail(i);
}
const cards = projects.map(
  ([name, slug, key, label, min, max, step, unit], i) => {
    const el = document.createElement("article");
    el.innerHTML =
      '<button class="cardtitle" aria-label="Expand ' +
      name +
      '"><span class="number">' +
      num(i) +
      "</span><strong>" +
      name +
      "</strong>" +
      icon.expand +
      '</button><button class="screen" aria-label="Open ' +
      name +
      '"><canvas></canvas></button><div class="transport">' +
      playBtn(i) +
      '<div class="tuning"><div class="setting"><span>' +
      label +
      '</span><output></output></div><div class="knobbox"><div role="slider" tabindex="0" aria-label="' +
      name +
      " " +
      label +
      '" aria-valuemin="' +
      min +
      '" aria-valuemax="' +
      max +
      '" class="dial" title="Drag up or down, or use arrow keys"></div></div></div></div>';
    $("#gallery").append(el);
    $(".screen", el).onclick = $(".cardtitle", el).onclick = () => openStudy(i);
    const dial = $(".dial", el);
    const tune = (value) => {
      states[i].s[key] = clamp(Math.round(value), min, max);
      update(i);
    };
    dial.onpointerdown = (e) => {
      const y = e.clientY,
        x = e.clientX,
        v = states[i].s[key];
      dial.focus({ preventScroll: true });
      dial.setPointerCapture(e.pointerId);
      dial.onpointermove = (ev) =>
        tune(
          v +
            ((y - ev.clientY + ev.clientX - x) * (max - min)) /
              (ev.shiftKey ? 1500 : 220),
        );
    };
    dial.onlostpointercapture = () => (dial.onpointermove = null);
    dial.ondblclick = () => tune(initial(i)[key]);
    dial.onkeydown = (e) => {
      const v = states[i].s[key],
        d = e.shiftKey ? 10 : step;
      const next = {
        ArrowUp: v + d,
        ArrowRight: v + d,
        ArrowLeft: v - d,
        ArrowDown: v - d,
        Home: min,
        End: max,
      }[e.key];
      if (next !== undefined) {
        e.preventDefault();
        tune(next);
      }
    };
    return el;
  },
);
cards.forEach((_, i) => update(i));
playUI();
function renderAll() {
  cards.forEach((_, i) => refresh(i));
}
window.addEventListener("resize", renderAll);
$("#about").onclick = () => info.showModal();
$(".close", info).innerHTML = icon.close;
$(".close", info).onclick = () => info.close();
function openStudy(i, replace = false) {
  if (current >= 0 && current !== i) {
    states[current].hover = null;
    states[current].locked = false;
    refresh(current);
  }
  if (playing !== i) pause();
  stopCamera();
  current = i;
  const [name, slug] = projects[i];
  const notes = projects[i][8];
  document.title = name + " — Signal Studies";
  if (location.hash !== "#" + slug)
    history[replace ? "replaceState" : "pushState"](
      { study: true },
      "",
      "#" + slug,
    );
  win.innerHTML =
    '<div class="windowtitle"><span class="number">' +
    num(i) +
    '</span><h2 id="heading">' +
    name +
    '</h2><div class="tools"><button aria-label="Previous study">' +
    icon.prev +
    '</button><button aria-label="Next study">' +
    icon.next +
    '</button><button class="close" aria-label="Close">' +
    icon.close +
    '</button></div></div><div id="desk"><section><div class="plot"><canvas aria-label="' +
    name +
    ' visualization"></canvas></div><div class="transport"><div class="group">' +
    playBtn(i) +
    '<button class="reset" title="Rewind" aria-label="Rewind">' +
    icon.reset +
    '</button></div><div class="volume"></div></div><div class="readout"></div><p class="notes">' +
    notes +
    '</p><div id="below"></div><div class="extras"><button id="png" class="action">Save PNG</button><button class="action" id="defaults">Restore defaults</button></div><div role="status" id="status" class="small"></div></section><section class="panel"></section></div>';
  win.setAttribute("aria-labelledby", "heading");
  const buttons = $$(".tools button", win);
  buttons[0].onclick = () => openStudy(mod(i - 1, 6), true);
  buttons[1].onclick = () => openStudy(mod(i + 1, 6), true);
  buttons[2].onclick = () => win.close();
  $(".reset", win).onclick = () => {
    pause();
    states[i].phases.fill(0);
    states[i].offset = null;
    seek(i, 0);
  };
  $("#defaults").onclick = () => {
    pause();
    stopCamera();
    Object.assign(states[i], {
      s: initial(i),
      voice: 0,
      t: 0,
      phases: Array(10).fill(0),
      offset: null,
      hover: null,
      locked: false,
    });
    controls(i);
    update(i);
  };
  $("#png").onclick = () =>
    $(".plot canvas").toBlob((blob) => download(blob, slug + ".png"));
  if (!win.open) win.showModal();
  $(".plot canvas").tabIndex = -1;
  $(".plot canvas").focus({ preventScroll: true });
  win.scrollTop = 0;
  volume($(".volume", win));
  playUI();
  controls(i);
  wirePlot(i);
  refresh(i);
}
function closeStudy() {
  if (current < 0) return;
  const i = current;
  states[i].hover = null;
  states[i].locked = false;
  stopCamera();
  pause();
  current = -1;
  document.title = "Signal Studies — Travis Feldman";
  if (location.hash)
    history.replaceState(null, "", location.pathname + location.search);
  refresh(i);
}
win.addEventListener("close", closeStudy);
for (const dialog of [win, info])
  dialog.addEventListener("click", (e) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientY < r.top ||
      e.clientX > r.right ||
      e.clientY > r.bottom
    )
      dialog.close();
  });
function route() {
  const i = projects.findIndex((p) => p[1] === location.hash.slice(1));
  if (i !== -1) openStudy(i, true);
  else if (win.open) win.close();
}
window.addEventListener("hashchange", route);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    pause();
    stopCamera();
  }
});
window.addEventListener("pagehide", () => {
  pause();
  stopCamera();
});
function download(data, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(data);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function controls(i) {
  const st = states[i],
    s = st.s,
    panel = $(".panel"),
    below = $("#below");
  panel.innerHTML =
    "<h3>" +
    [
      "Glide",
      "Oscillator bank",
      "Frequency multiplier",
      "Score",
      "Shared clock",
      "Folded map",
    ][i] +
    "</h3>";
  below.replaceChildren();
  const add = (html, parent = panel) => {
    parent.insertAdjacentHTML("beforeend", html);
    return parent.lastElementChild;
  };
  function action(text, fn, parent = panel, on) {
    const el = add('<button class="action">' + text + "</button>", parent);
    if (on !== undefined) el.setAttribute("aria-pressed", !!on);
    el.onclick = fn;
    return el;
  }
  function redraw() {
    controls(i);
    update(i);
  }
  function slider(
    label,
    obj,
    key,
    min,
    max,
    step = 1,
    unit = "",
    after = () => {},
    parent = panel,
  ) {
    const el = add(
      '<label class="control"><span class="row">' +
        label +
        "<output>" +
        obj[key] +
        unit +
        '</output></span><input type="range" min="' +
        min +
        '" max="' +
        max +
        '" step="' +
        step +
        '" value="' +
        obj[key] +
        '" aria-label="' +
        label +
        '"></label>',
      parent,
    );
    const input = $("input", el);
    input.oninput = () => {
      obj[key] = +input.value;
      $("output", el).textContent = input.value + unit;
      after();
      update(i);
    };
    return input;
  }
  function check(label, key, fn = () => {}, parent = panel) {
    const el = add(
      '<label class="check"><input type="checkbox" ' +
        (s[key] ? "checked" : "") +
        ">" +
        label +
        "</label>",
      parent,
    );
    $("input", el).onchange = (e) => {
      s[key] = e.target.checked;
      fn();
      update(i);
    };
  }
  function select(
    label,
    values,
    key,
    names = values,
    after = () => {},
    parent = panel,
  ) {
    const el = add(
      '<label class="control row">' +
        label +
        "<select>" +
        values
          .map(
            (v, j) =>
              '<option value="' +
              v +
              '" ' +
              (s[key] === v ? "selected" : "") +
              ">" +
              names[j] +
              "</option>",
          )
          .join("") +
        "</select></label>",
      parent,
    );
    $("select", el).onchange = (e) => {
      s[key] = +e.target.value;
      after();
      update(i);
    };
  }
  function segment(labels, selected, fn, parent = panel, css = "segment") {
    const group = add('<div class="' + css + '"></div>', parent);
    labels.forEach((l, j) =>
      action(
        l,
        () => {
          fn(j);
          redraw();
        },
        group,
        selected(j),
      ),
    );
  }
  if (i === 0) {
    segment(
      ["Ascending", "Descending"],
      (j) => s.dir === (j ? -1 : 1),
      (j) => (s.dir = j ? -1 : 1),
    );
    slider("Center frequency", s, "hz", 50, 500, 1, " Hz");
    slider("Octave duration", s, "duration", 5, 60, 1, " s");
    slider("Envelope width", s, "width", 0.5, 2.5, 0.05, " oct");
    add(
      '<p class="small">A wider Gaussian envelope brings more octave layers into earshot. The drawing stacks successive slices of the glide.</p>',
    );
  }
  if (i === 1) {
    slider("Base frequency", s, "hz", 50, 500, 1, " Hz");
    const v = s.voices[st.voice];
    segment(
      s.voices.map((_, j) => "Osc " + (j + 1)),
      (j) => j === st.voice,
      (j) => (st.voice = j),
    );
    slider("Phase", v, "phase", 0, 360, 1, "°");
    slider("Detune", v, "cents", -50, 50, 1, " ct");
    slider("Level", v, "level", 0, 100, 1, "%");
    const group = add('<div class="extras"></div>');
    action(
      "Add oscillator",
      () => {
        s.voices.push(newVoice(s.voices.length));
        st.voice = s.voices.length - 1;
        redraw();
      },
      group,
    ).disabled = s.voices.length === 6;
    action(
      "Remove",
      () => {
        s.voices.splice(st.voice, 1);
        st.voice = Math.max(0, st.voice - 1);
        redraw();
      },
      group,
    ).disabled = s.voices.length <= 2 || !!stream;
    check("Phase sequencer", "seq");
    segment(
      [1, 2, 3, 4, 5, 6, 7, 8],
      (j) => v.pattern[j],
      (j) => (v.pattern[j] = 1 - v.pattern[j]),
      panel,
      "steps",
    );
    slider("Sequencer tempo", s, "bpm", 30, 200, 1, " BPM");
    add(
      '<p class="small">Active steps nudge the selected oscillator’s phase. Drag the display horizontally to set phase and vertically to detune.</p>',
    );
    action(
      stream ? "Stop camera" : "Enable camera motion",
      () => (stream ? (stopCamera(), redraw()) : startCamera()),
      below,
    );
    add(
      '<p class="small">Optional camera motion shifts oscillator 3. Frames stay on this device. A third oscillator is added if needed.</p>',
      below,
    );
  }
  if (i === 2) {
    slider("Tempo", s, "bpm", 30, 180, 1, " BPM");
    slider("Octave shift", s, "oct", 0, 9, 0.01, " oct");
    const group = add('<div class="extras"></div>');
    action(
      "Original rate",
      () => {
        s.oct = 0;
        redraw();
      },
      group,
    );
    action(
      "Up 7 octaves",
      () => {
        s.oct = 7;
        redraw();
      },
      group,
    );
    segment(
      ["Clicks to sines", "Pulse train"],
      (j) => j === +s.pulse,
      (j) => (s.pulse = !!j),
    );
    add(
      '<p class="small">' +
        (s.pulse
          ? "Each pulse keeps the same spectral roll-off as its repetition rate rises. Listen for the clicks fusing into pitch."
          : "Each order crossfades from clicks to a pure sine between 8 and 32 Hz.") +
        "</p>",
    );
    add('<p class="small">Harmonic orders</p>');
    segment(
      [1, 2, 3, 4, 5, 6, 7, 8],
      (j) => s.partials[j],
      (j) => {
        if (!s.partials[j] || s.partials.filter(Boolean).length > 1)
          s.partials[j] = 1 - s.partials[j];
      },
    );
    add('<div id="frequencies"></div>');
    add(
      '<p class="small">Frequency = BPM ÷ 60 × 2<sup>octaves</sup> × order</p>',
    );
  }
  if (i === 3) {
    const v = s.voices[st.voice];
    slider("Tempo", s, "bpm", 20, 300, 1, " BPM");
    select(
      "Score length",
      [...new Set([128, 256, 512, 1024, 4096, 21840, s.steps])].sort(
        (a, b) => a - b,
      ),
      "steps",
      undefined,
      () => {
        s.window = Math.min(s.window, s.steps);
        seek(i, st.t % s.steps);
        controls(i);
      },
    );
    segment(
      s.voices.map((v, j) => j + 1 + " · " + gateName(v)),
      (j) => j === st.voice,
      (j) => (st.voice = j),
    );
    const gates = add('<div class="gates"></div>');
    for (let gap = 0; gap < 7; gap++)
      for (let length = 10; length <= 16; length++) {
        const name = gateName({ gap, period: length });
        const el = action(
          name,
          () => {
            v.period = length;
            v.gap = gap;
            v.offset = Math.min(v.offset, length - 1);
            redraw();
          },
          gates,
          v.period === length && v.gap === gap,
        );
        el.title = gap + " rests, " + length + " steps";
      }
    slider("Starting delay", v, "offset", 0, v.period - 1, 1, " steps");
    const drift = 16 - v.period;
    const explanation = drift
      ? "Each start falls " +
        drift +
        " step" +
        (drift === 1 ? "" : "s") +
        " earlier on a 16-step bar. It returns to the same place after " +
        period([16, v.period]) / v.period +
        " cycles."
      : "Each start lands at the same position on a 16-step bar.";
    add(
      '<p class="small">Voice ' + (st.voice + 1) + " · " + explanation + "</p>",
    );
    const chart = add(
      '<details><summary>Cycle drift over 16 bars</summary><div class="drift"></div></details>',
      below,
    );
    const grid = $(".drift", chart);
    for (let k = 0; k < 256; k++) {
      const j = k % 16,
        b = Math.floor(k / 16);
      const cell = add("<span></span>", grid);
      cell.title = "Bar " + (b + 1) + ", step " + (j + 1);
      if (k >= v.offset && (k - v.offset) % v.period === 0)
        cell.className = "on";
      else if (k >= v.offset && (k - v.offset) % v.period === v.gap + 1)
        cell.className = "second";
    }
    add(
      '<p class="small">Each row is one 16-step bar. Orange marks the first onset of voice ' +
        (st.voice + 1) +
        " and black marks the second.</p>",
      chart,
    );
    select(
      "Visible steps",
      [16, 32, 64, 128, 256].filter((x) => x <= s.steps),
      "window",
    );
    check("Show shared onsets", "shared");
    check("Loop score", "loop");
    const progress = slider(
      "Position",
      st,
      "t",
      0,
      s.steps - 1,
      1,
      "",
      () => seek(i, st.t),
      below,
    );
    progress.id = "position";
    const group = add('<div class="extras"></div>', below);
    action(
      "Next shared onset",
      () => {
        const a = st.analysis.shared;
        if (a.length) seek(i, a.find((j) => j > st.t) ?? a[0]);
        else message("No shared onsets in this score.");
      },
      group,
    );
    action(
      "Save score",
      () =>
        download(
          new Blob(
            [
              JSON.stringify(
                {
                  type: "pulse-atlas-p5",
                  config: s,
                  view: {
                    window: s.window,
                    start: 0,
                    grid: "sixteenths",
                    cycles: true,
                    shared: s.shared,
                  },
                },
                null,
                2,
              ),
            ],
            { type: "application/json" },
          ),
          "pulse-atlas.json",
        ),
      group,
    );
    const file = add('<input type="file" accept=".json" hidden>', group);
    file.onchange = async () => {
      try {
        const f = file.files[0];
        if (!f || f.size > 64000) throw Error();
        const data = JSON.parse(await f.text());
        if (data.type !== "pulse-atlas-p5") throw Error();
        const validated = validateAtlas(data.config);
        pause();
        Object.assign(s, validated);
        s.window =
          [16, 32, 64, 128, 256].includes(data.view?.window) &&
          data.view.window <= s.steps
            ? data.view.window
            : 32;
        s.shared = data.view?.shared !== false;
        s.loop = data.config.loop !== false;
        st.t = 0;
        st.voice = 0;
        redraw();
      } catch {
        message("Choose a valid Pulse Atlas score (.json, under 64 KB).");
      }
      file.value = "";
    };
    action("Load score", () => file.click(), group);
    add('<p id="analysis" class="small"></p>', below);
  }
  if (i === 4) {
    slider("Pulses per second", s, "speed", 1, 24, 1, " Hz");
    segment(
      ["Orbit", "Timeline"],
      (j) => +s.timeline === j,
      (j) => (s.timeline = !!j),
    );
    if (s.timeline)
      select(
        "Visible pulses",
        [...new Set([16, 32, 64, 120, 128, 240, 256, 480, 512, s.window])].sort(
          (a, b) => a - b,
        ),
        "window",
      );
    add('<p class="small">Active cycles</p>');
    segment(
      cycles.map((x) => x + "×"),
      (j) => s.active[j],
      (j) => {
        if (!s.active[j] || s.active.filter(Boolean).length > 1)
          s.active[j] = !s.active[j];
      },
    );
    check("Accent markers", "markers");
    check("Connecting lines", "lines");
    const group = add('<div class="extras"></div>');
    action("−1 pulse", () => seek(i, mod(Math.floor(st.t) - 1, total)), group);
    action("+1 pulse", () => seek(i, mod(Math.floor(st.t) + 1, total)), group);
    add(
      '<p class="small">The 16-cycle accents every fourth pulse, the 15 every third. The 14 combines groups of two and seven. The 13 marks positions 1, 4, 7, 10 and 12.</p>',
    );
  }
  if (i === 5) {
    select("Measure", [0, 1, 2, 3, 4, 5], "mode", modes, () => controls(i));
    slider("Fold length", s, "fold", 8, 1680);
    const group = add('<div class="extras"></div>');
    action(
      "−1",
      () => {
        s.fold = Math.max(8, s.fold - 1);
        redraw();
      },
      group,
    );
    action(
      "+1",
      () => {
        s.fold = Math.min(1680, s.fold + 1);
        redraw();
      },
      group,
    );
    action(
      "Next resonant fold",
      () => {
        s.fold = folds.find((v) => v > s.fold) ?? folds[0];
        redraw();
      },
      group,
    );
    slider("Threshold", s, "cutoff", 0, 1, 0.01);
    slider("Pulses per second", s, "speed", 1, 120, 1, " Hz");
    add(
      '<p class="small">' +
        [
          "Brightness counts how many cycles begin together.",
          "Brightness counts cycles with an accent.",
          "Average progress across the four cycles, scaled from 0 to 1.",
          "Brightness measures how closely the four phases align. Orange marks coherence above 0.91.",
          "Cycle starts are gray (16), white (15), peach (14) and orange (13). Overlaps mix their colors.",
          "Equal parts cycle starts and weighted accent activity.",
        ][s.mode] +
        " Move over the display to inspect a pulse. Click to hold or release it.</p>",
    );
    action("Export all pulses as CSV", exportCSV);
    add('<p id="analysis" class="small"></p>', below);
  }
}
function exportCSV() {
  const rows = [
    "pulse,pos16,pos15,pos14,pos13,starts,markers,weight,mean,coherence,combined",
  ];
  for (let j = 0; j < total; j++) {
    const e = event(j);
    rows.push(
      [
        j,
        ...e.pos.map((x) => x + 1),
        e.starts,
        e.hits,
        e.weight,
        e.values[2],
        e.values[3],
        e.values[5],
      ].join(","),
    );
  }
  download(
    new Blob([rows.join("\n")], { type: "text/csv" }),
    "periodic-fields.csv",
  );
}
function detail(i) {
  const st = states[i],
    { s, t } = st;
  draw($(".plot canvas"), i, st, true);
  let parts = [];
  if (i === 0)
    parts = [
      s.dir > 0 ? "↑ Ascending" : "↓ Descending",
      fmt(60 / s.duration) + " oct/min",
      fmt(mod(t, 1) * 12) + " st",
    ];
  if (i === 1) {
    parts = s.voices.map(
      (v, j) => j + 1 + " · " + fmt(frequency(s, v)) + " Hz",
    );
    $$(".steps button").forEach((b, j) =>
      b.classList.toggle("now", s.seq && Math.floor(t) % 8 === j),
    );
  }
  if (i === 2) {
    const f = rate(2, s);
    parts = [fmt(s.bpm / 60) + " Hz", "× " + fmt(2 ** s.oct), fmt(f) + " Hz"];
    const html = s.partials
      .map((on, j) =>
        on
          ? '<div class="readout"><span>Order ' +
            (j + 1) +
            "</span><span>" +
            fmt(f * (j + 1)) +
            " Hz</span></div>"
          : "",
      )
      .join("");
    if ($("#frequencies").innerHTML !== html)
      $("#frequencies").innerHTML = html;
  }
  if (i === 3) {
    const a = st.analysis;
    parts = [
      "Step " + Math.floor(t) + " / " + s.steps,
      a.shared.length + " shared",
      a.all + " four-way",
    ];
    const pos = $("#position");
    pos.value = Math.floor(t);
    $("output", pos.parentNode).textContent = Math.floor(t);
    $("#analysis").textContent =
      "Cycle boundaries repeat every " +
      fmt(a.span) +
      " steps. " +
      (a.reunion === null
        ? "The starting delays prevent a four-way reunion."
        : "All four cycles begin together at step " +
          fmt(a.reunion) +
          (a.reunion >= s.steps ? " (beyond this score)." : "."));
  }
  if (i === 4) {
    const lengths = cycles.filter((n, j) => s.active[j]);
    parts = [
      "Pulse " + Math.floor(t),
      "Period " + fmt(period(lengths)),
      lengths.map((n) => (Math.floor(t) % n) + 1).join(" · "),
    ];
  }
  if (i === 5) {
    const step = Math.floor(st.hover ?? t),
      e = event(step);
    parts = [
      (st.locked ? "Locked " : "Pulse ") + step,
      "Starts " + e.starts,
      "Accents " + e.hits,
    ];
    $("#analysis").textContent =
      "Cycle positions " +
      e.pos.map((p) => p + 1).join(" / ") +
      " · Coherence " +
      e.values[3].toFixed(3) +
      " · " +
      Math.ceil(total / s.fold) +
      " rows";
  }
  const html = parts.map((v) => "<span>" + v + "</span>").join("");
  if ($(".readout").innerHTML !== html) $(".readout").innerHTML = html;
}

function wirePlot(i) {
  if (![1, 3, 4, 5].includes(i)) return;
  const area = $(".plot canvas"),
    st = states[i],
    s = st.s;
  area.parentNode.classList.add("interactive");
  const inspect = (e) => {
    const r = area.getBoundingClientRect(),
      x = (e.clientX - r.left) / r.width,
      y = (e.clientY - r.top) / r.height;
    if (i === 1) {
      const v = s.voices[st.voice];
      v.phase = clamp(Math.round(x * 360), 0, 360);
      v.cents = clamp(Math.round(50 - 100 * y), -50, 50);
      controls(i);
      update(i);
    } else if (i === 3) {
      const start = Math.floor(st.t / s.window) * s.window;
      seek(
        i,
        Math.min(
          s.steps - 1,
          start +
            clamp(Math.floor(((x - 0.09) * s.window) / 0.82), 0, s.window - 1),
        ),
      );
    } else if (i === 4) {
      const pos = s.timeline
        ? Math.max(0, Math.floor(st.t) - Math.floor(s.window * 0.35)) +
          (s.window * (x - 0.08)) / 0.84
        : mod(Math.atan2(x - 0.5, 0.5 - y) / (2 * Math.PI), 1) * 16 +
          Math.floor(st.t / 16) * 16;
      seek(i, mod(Math.round(pos), total));
    } else {
      const col = clamp(
        Math.floor(((x - 0.066) / 0.868) * s.fold),
        0,
        s.fold - 1,
      );
      const row = Math.max(
        0,
        Math.floor(((y - 0.107) / 0.786) * Math.ceil(total / s.fold)),
      );
      st.hover = Math.min(total - 1, row * s.fold + col);
      detail(i);
    }
  };
  area.onpointerdown = (e) => {
    if (i === 5) {
      st.locked = !st.locked;
      if (!st.locked) {
        st.hover = null;
        detail(i);
        return;
      }
    }
    if (i === 1) area.setPointerCapture(e.pointerId);
    inspect(e);
  };
  area.onpointermove = (e) => {
    if (
      (i === 5 && !st.locked) ||
      (i === 1 && area.hasPointerCapture(e.pointerId))
    )
      inspect(e);
  };
  area.onpointerleave = () => {
    if (i === 5 && !st.locked) {
      st.hover = null;
      detail(i);
    }
  };
}
function stopCamera() {
  camToken++;
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
  if (video) video.srcObject = null;
  video = null;
  clearInterval(camTimer);
}
async function startCamera() {
  const id = ++camToken;
  try {
    const feed = await navigator.mediaDevices.getUserMedia({
      video: { width: 160, height: 120 },
      audio: false,
    });
    if (id !== camToken) {
      feed.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = feed;
    video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    await video.play();
    if (id !== camToken) return;
    const s = states[1].s;
    if (s.voices.length < 3) s.voices.push(newVoice(2));
    states[1].voice = 2;
    controls(1);
    update(1);
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 48;
    const g = c.getContext("2d", { willReadFrequently: true });
    let last;
    camTimer = setInterval(() => {
      g.drawImage(video, 0, 0, 64, 48);
      const data = g.getImageData(0, 0, 64, 48).data;
      if (last) {
        let d = 0;
        for (let j = 1; j < data.length; j += 4)
          d += Math.max(0, Math.abs(data[j] - last[j]) - 12);
        const v = s.voices[2];
        v.phase = Math.round(Math.min(180, d / 450));
        update(1);
        if (states[1].voice === 2) {
          const input = $('input[aria-label="Phase"]');
          input.value = v.phase;
          $("output", input.parentNode).textContent = v.phase + "°";
        }
      }
      last = data;
    }, 90);
  } catch {
    if (id === camToken) {
      stopCamera();
      message(
        "Camera unavailable. You can still drag the display to change phase.",
      );
    }
  }
}
document.addEventListener("keydown", (e) => {
  if (
    current < 0 ||
    e.altKey ||
    e.metaKey ||
    e.ctrlKey ||
    e.target.matches("select,input")
  )
    return;
  const i = current,
    st = states[i],
    s = st.s;
  if (e.code === "Space" && !e.target.matches("button")) {
    e.preventDefault();
    toggle(i);
    return;
  }
  if (i < 4) return;
  const key = e.key.toLowerCase();
  if (key === "r") {
    $(".reset").click();
    return;
  }
  if (i === 4) {
    if (key === "arrowright" || key === "arrowleft")
      seek(i, mod(Math.floor(st.t) + (key === "arrowright" ? 1 : -1), total));
    else if (key === "arrowup" || key === "arrowdown")
      s.speed = clamp(s.speed + (key === "arrowup" ? 1 : -1), 1, 24);
    else if (key === "m") s.markers = !s.markers;
    else if (key === "l") s.lines = !s.lines;
    else if (["+", "=", "-"].includes(key)) {
      s.timeline = true;
      s.window = clamp(s.window * (key === "-" ? 2 : 0.5), 16, 512);
    } else return;
  } else {
    const d = { arrowleft: -1, arrowright: 1, arrowup: 16, arrowdown: -16 }[
      key
    ];
    if (d) s.fold = clamp(s.fold + d, 8, 1680);
    else if (key === "f") s.fold = folds.find((n) => n > s.fold) ?? folds[0];
    else if (/^[1-6]$/.test(key)) s.mode = +key - 1;
    else if (key === "[" || key === "]")
      s.cutoff =
        clamp(Math.round(100 * s.cutoff + (key === "[" ? -5 : 5)), 0, 100) /
        100;
    else if (key === "e") exportCSV();
    else if (key === "s") $("#png").click();
    else return;
  }
  e.preventDefault();
  controls(i);
  update(i);
});
route();
