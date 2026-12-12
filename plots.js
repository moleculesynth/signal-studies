import {
  TAU,
  clamp,
  mod,
  cycles,
  marker,
  gate,
  event,
  total,
  rate,
} from "./model.js";
const paper = "#f6f5e9",
  hot = "#ff622c",
  dark = "#1a1b19",
  dim = "#83857d";
const traces = [paper, "#c4c6b9", "#8c9189", hot];
let field, events;
function matrix(s) {
  const key = [s.mode, s.fold, s.cutoff].join();
  if (field?.key === key) return field;
  events ??= Array.from({ length: total }, (_, i) => event(i));
  field = document.createElement("canvas");
  field.key = key;
  field.width = s.fold;
  field.height = Math.ceil(total / s.fold);
  const ctx = field.getContext("2d"),
    img = ctx.createImageData(field.width, field.height);
  events.forEach(({ values, pos }, t) => {
    let v = values[s.mode];
    if (v < s.cutoff) return;
    let z = v ** 1.75;
    let rgb =
      v > 0.91 ? [255, 91 + 280 * (v - 0.91), 39] : [249 * z, 249 * z, 233 * z];
    if (s.mode === 4) {
      rgb = [0, 0, 0];
      pos.forEach((p, i) => {
        if (p === 0)
          [
            [120, 120, 120],
            [240, 240, 230],
            [215, 104, 67],
            [254, 65, 10],
          ][i].forEach((c, j) => (rgb[j] += c));
      });
    }
    img.data.set([...rgb, 255], 4 * t);
  });
  ctx.putImageData(img, 0, 0);
  return field;
}
export function draw(canvas, i, state, large = false) {
  const { s, t, phases, offset } = state;
  let w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(3, Math.max(2, window.devicePixelRatio));
  if (
    canvas.width !== Math.round(w * dpr) ||
    canvas.height !== Math.round(h * dpr)
  ) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const g = canvas.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cx = w / 2,
    cy = h / 2,
    u = Math.min(w / 360, h / 190),
    pad = 17 * u;
  const path = (color, width = 1, alpha = 1) => {
    g.beginPath();
    g.strokeStyle = color;
    g.lineWidth = width * u;
    g.globalAlpha = alpha;
  };
  const at = (x, y) => g.lineTo(x, y);
  const end = () => {
    g.stroke();
    g.globalAlpha = 1;
  };
  const line = (x, y, X, Y, color, width = 1, alpha = 1) => {
    path(color, width, alpha);
    at(x, y);
    at(X, Y);
    end();
  };
  const dot = (x, y, r, color = paper, alpha = 1) => {
    g.globalAlpha = alpha;
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r * u, 0, TAU);
    g.fill();
    g.globalAlpha = 1;
  };
  const label = (text, x, y, color = dim, align = "center") => {
    g.fillStyle = color;
    g.font = Math.min(13, 9 * u) + "px Menlo, monospace";
    g.textAlign = align;
    g.fillText(text, x, y);
  };
  g.fillStyle = dark;
  g.fillRect(0, 0, w, h);
  // Quiet registration marks and scope graticule.
  if (i < 3 || i === 4) {
    for (let j = -5; j <= 5; j++)
      for (let k = -3; k <= 3; k++) {
        const x = cx + (j * (w - 2 * pad)) / 10,
          y = cy + (k * (h - 2 * pad)) / 6;
        dot(x, y, 0.7, "#64655e", 0.65);
      }
  }
  if (i !== 5)
    for (let x of [pad, w - pad])
      for (let y of [pad, h - pad]) {
        line(x - 3 * u, y, x + 3 * u, y, dim, 0.8);
        line(x, y - 3 * u, x, y + 3 * u, dim, 0.8);
      }
  if (i === 0) {
    // Stacked, occluded spectra. The envelope repeats at octave boundaries.
    const rows = 35,
      spread = clamp(s.width / 1.35, 0.6, 1.6);
    for (let j = 0; j < rows; j++) {
      const a = j / rows,
        base = h * (0.278 + 0.631 * a),
        phase = (a - t) * TAU;
      path(paper, 0.88, 0.86 + 0.13 * a);
      for (let k = 0; k <= 370; k++) {
        const x = k / 370 - 0.5,
          X = x * 26;
        let env = 0;
        for (let m = -2; m <= 2; m++) {
          const shift =
            m * 3.5 +
            1.45 * Math.sin(phase + m * 2) +
            0.8 * Math.cos(phase * 2 + m);
          env +=
            Math.exp(-(((X - shift) / (1.14 + spread * 0.56)) ** 2)) *
            Math.exp(-((m / spread) ** 2) * 0.72) *
            (0.69 +
              0.29 * Math.sin(phase * 2 + 3 * m) +
              0.17 * Math.cos(phase * 4.1 + m));
        }
        const b = X * (1 + s.hz / 600) + phase * 0.5;
        const noise =
          0.53 +
          0.17 * Math.sin(2.8 * b + phase) +
          0.12 * Math.cos(5.6 * b - phase) +
          0.085 * Math.cos(9.1 * b + 1.5 * phase) +
          0.065 * Math.sin(b * 13.8 + phase) +
          0.04 * Math.cos(27 * b);
        const val = env * noise + 0.0035 * Math.sin(b * 3 + phase);
        at(cx + x * w * 0.81, base - h * 0.275 * val);
      }
      g.fillStyle = dark;
      g.fill();
      end();
    }
  } else if (i === 1) {
    line(pad, cy, w - pad, cy, dim, 0.55, 0.65);
    line(cx, pad, cx, h - pad, dim, 0.55, 0.65);
    // A moving family of XY projections of oscillator pairs.
    const xrad = Math.min(w * 0.345, h * 0.65),
      yrad = h * 0.389;
    const pair = (a, j) => {
      const voice = 1 + (j % (s.voices.length - 1)),
        ref = s.voices[0],
        v = s.voices[voice];
      const delta =
        (offset?.[voice] ?? v.phase / 360) -
        (offset?.[0] ?? ref.phase / 360) +
        (phases[voice] - phases[0]);
      const shift =
        TAU * delta - 0.52 + 0.81 * Math.sin(t * 0.19) + (j - 11) * 0.018;
      const amp = 0.35 + (0.65 * v.level) / 60;
      return [
        cx + xrad * Math.sin(2 * a + shift) * (0.755 + (0.2 * ref.level) / 60),
        cy +
          yrad * Math.sin(3 * a + 0.15 * Math.sin(shift)) * (0.8 + 0.17 * amp),
      ];
    };
    for (let j = 0; j < 23; j++) {
      path(paper, 0.81, 0.48 + 0.42 * Math.cos((j - 11) * 0.115));
      for (let k = 0; k <= 400; k++) at(...pair((TAU * k) / 400, j));
      end();
    }
    dot(...pair(t * 0.25 + 0.26, 11), 3.6, hot);
  } else if (i === 2) {
    // Same time base on each trace, showing successive harmonic orders.
    const orders = s.partials.map((v, j) => (v ? j + 1 : 0)).filter(Boolean);
    const n = orders.length + 1;
    const waves = (x, m) => {
      const a =
        TAU *
        m *
        (x * 1.9 * (s.bpm / 60) ** 0.5 * 2 ** ((s.oct - 7) / 6) + phases[9]);
      if (!s.pulse) return Math.sin(a);
      const r = Math.min(0.89, Math.exp((-m * rate(2, s)) / 700)),
        c = Math.cos(a);
      return ((1 - r) * (c - r)) / (1 - 2 * r * c + r * r);
    };
    const waveWidth = w - 2 * pad - 22 * u;
    for (let j = 0; j < n; j++) {
      const y = h * 0.5 + ((j - (n - 1) / 2) * h * 0.78) / n;
      const amp = h * (n > 1 ? 0.32 / n : 0.14);
      const last = j === n - 1;
      line(pad, y, w - pad, y, dim, 0.6, 0.6);
      path(last ? hot : paper, last ? 1.65 : 1.2);
      for (let k = 0; k <= 600; k++) {
        const x = k / 600;
        const f = last
          ? orders.reduce((a, m) => a + waves(x, m) / m ** 0.65, 0) /
            Math.max(1, Math.sqrt(orders.length))
          : waves(x, orders[j]);
        at(cx + (x - 0.5) * waveWidth, y - amp * f);
      }
      end();
    }
  } else if (i === 3) {
    const count = large ? s.window : 16,
      step = Math.floor(t);
    const start = large
      ? Math.floor(step / count) * count
      : Math.max(0, step - 4);
    const span = w * 0.82,
      dx = span / count,
      x = (j) => (w - span) / 2 + (j + 0.5) * dx;
    const Y = (j) => h * (0.21 + j * 0.19);
    const playX = x(step - start);
    const r = Math.min(4.3, (dx * 0.28) / u);
    if (large && s.shared)
      for (let j = 0; j < count; j++) {
        if (s.voices.filter((v) => gate(v, j + start)).length >= 2)
          line(x(j), h * 0.13, x(j), h * 0.85, paper, dx / u, 0.12);
      }
    for (let a = 0; a < 4; a++) {
      const v = s.voices[a],
        y = Y(a);
      line(x(0) - dx * 0.5, y, x(count - 1) + dx * 0.5, y, dim, 0.65, 0.54);
      for (let j = 0; j < count && j + start < s.steps; j++) {
        const on = gate(v, j + start);
        if (j % 4 === 0) line(x(j), h * 0.135, x(j), h * 0.865, dim, 0.4, 0.32);
        dot(x(j), y, on ? r : r * 0.36, on ? paper : "#777972");
        if (on) line(x(j), y - 10 * u, x(j), y + 10 * u, paper, 1.05);
      }
    }
    line(playX, h * 0.105, playX, h * 0.895, hot, 1.3);
    dot(playX, h * 0.105, 2.8, hot);
    if (large)
      for (let j = 0; j < count; j += Math.max(4, count / 16))
        label(start + j, x(j), h * 0.94);
  } else if (i === 4 && !s.timeline) {
    const R = Math.min(w * 0.36, h * 0.411);
    const polar = (turn, r) => [
      cx + r * Math.sin(turn * TAU),
      cy - r * Math.cos(turn * TAU),
    ];
    for (let j = 0; j < 96; j++)
      line(
        ...polar(j / 96, R * 1.035),
        ...polar(j / 96, R * (j % 8 ? 1.07 : 1.11)),
        dim,
        0.8,
      );
    for (let j = 0; j < 4; j++) {
      const n = cycles[j],
        r = R * (1 - 0.183 * j),
        color = s.active[j] ? paper : "#555651";
      path(color, 0.74, 0.72);
      g.arc(cx, cy, r, 0, TAU);
      end();
      const points = [];
      for (let k = 0; k < n; k++) {
        const xy = polar(k / n, r),
          hit = marker(j, k);
        if (s.lines)
          line(
            ...xy,
            ...polar(((k * 5) % n) / n, r),
            color,
            0.51,
            s.active[j] ? 0.42 : 0.1,
          );
        if (hit) points.push(xy);
        dot(...xy, s.markers && hit ? 2.75 : 1.22, color);
      }
      if (s.lines && s.active[j]) {
        path(color, 0.76, 0.75);
        for (const xy of points) at(...xy);
        g.closePath();
        end();
      }
      if (s.active[j]) {
        const pos = polar(t / n, r);
        line(cx, cy, ...pos, hot, 1);
        dot(...pos, 3.4, hot);
      }
    }
    dot(cx, cy, 3, hot);
  } else if (i === 4) {
    const start = Math.max(0, Math.floor(t) - Math.floor(s.window * 0.35)),
      x = (j) => w * 0.08 + (w * 0.84 * (j - start)) / s.window,
      y = (p) => h * (0.86 - (0.72 * p) / 15);
    for (let j = start; j < start + s.window; j++)
      if (cycles.filter((n, k) => s.active[k] && j % n === 0).length > 1)
        line(x(j), y(0), x(j), y(15), paper, 2, 0.22);
    cycles.forEach((n, k) => {
      if (!s.active[k]) return;
      if (s.lines) {
        path(traces[k], 0.9);
        for (let j = start; j <= start + s.window; j++) at(x(j), y(j % n));
        end();
      }
      for (let j = start; j <= start + s.window; j++)
        dot(
          x(j),
          y(j % n),
          j % n === 0 ? 3 : s.markers && marker(k, j % n) ? 2 : 0.7,
          traces[k],
        );
    });
    line(x(t), h * 0.08, x(t), h * 0.91, hot, 1.3);
    label(start, x(start), h * 0.94);
    label(start + s.window, x(start + s.window), h * 0.94);
  } else {
    const img = matrix(s);
    const X = w * 0.066,
      Y = h * 0.107,
      W = w - 2 * X,
      H = h - 2 * Y;
    g.imageSmoothingEnabled = false;
    g.drawImage(img, X, Y, W, H);
    const step = Math.floor(state.hover ?? t),
      x = X + (((step % s.fold) + 0.5) * W) / img.width,
      y = Y + ((Math.floor(step / s.fold) + 0.5) * H) / img.height;
    if (large) {
      line(x, Y - 4, x, Y + H + 4, hot, 0.7);
      line(X - 4, y, X + W + 4, y, hot, 0.7);
      dot(x, y, 2.2, hot);
    } else {
      if (t > 0) {
        line(X, y, X + W, y, hot, 0.55, 0.68);
        dot(x, y, 2, hot);
      }
      for (let j = 0; j <= 10; j++)
        line(
          X + (W * j) / 10,
          Y - 5 * u,
          X + (W * j) / 10,
          Y - 8 * u,
          dim,
          0.8,
        );
    }
  }
}
