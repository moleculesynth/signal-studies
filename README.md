# Signal Studies

Six playable studies by [Travis Feldman](https://travisfeldman.org), adapted from a collection of p5.js sketches. The instruments use Canvas 2D and an AudioWorklet. There are no external scripts, samples, fonts, or build steps.

[Open the gallery](https://moleculesynth.github.io/signal-studies/)

| Study | Try it |
| --- | --- |
| [Shepard Tone](https://moleculesynth.github.io/signal-studies/#shepard-tone) | Change the direction or width of the Gaussian envelope around ten octave-spaced sine waves. |
| [Phase Shift](https://moleculesynth.github.io/signal-studies/#phase-shift) | Set oscillator 2 to 180° to cancel oscillator 1. Detune it slightly to hear beating. |
| [Rhythm to Pitch](https://moleculesynth.github.io/signal-studies/#rhythm-to-pitch) | Choose Pulse train and raise the octave shift from 0 to 7. At 60 BPM the first three orders move from 1, 2 and 3 Hz to 128, 256 and 384 Hz. |
| [Pulse Atlas](https://moleculesynth.github.io/signal-studies/#pulse-atlas) | Assign four pairs of notes using the 7 × 7 gate matrix. Compare simultaneous notes with aligned cycle starts. |
| [Polymetric Fields](https://moleculesynth.github.io/signal-studies/#polymetric-fields) | Switch between the orbit and timeline to follow 16-, 15-, 14- and 13-pulse cycles. |
| [Periodic Fields II](https://moleculesynth.github.io/signal-studies/#periodic-fields) | Fold all 21,840 pulses into rows, inspect their phase coherence and download the underlying events as CSV. |

Select a display for controls and notes. Drag a dial vertically or use arrow keys. Hold Shift while dragging for fine adjustments. Double-click a dial to restore its initial value. Escape closes a study. Playback stops when the page is hidden.

The camera is optional in Phase Shift. The browser compares small video frames locally to control the third oscillator. No audio or video is recorded or transmitted. Pulse Atlas remembers score settings in local storage.

## Development

Serve the directory over localhost with `python3 -m http.server 8000 --bind 127.0.0.1` and visit [the local gallery](http://127.0.0.1:8000/). AudioWorklet needs HTTPS or localhost. Run `node test.mjs` with Node 22.12 or later to check the math and synthesizers.

- `model.js` defines clocks, markers, gates and measurements.
- `synth.js` renders mono samples on the audio thread. The shared master gain starts at 30% of the available range.
- `plots.js` draws the displays. They illustrate relationships, with slowed motion at audio rates. The Shepard ridges are an artistic representation of the glide.
- `app.js` connects the controls, playback, navigation and exports.

The BPM experiment fills an empty third sketch. Pulse Atlas reconstructs the missing score model from the controls and gate logic in the fourth sketch. Its initial gate choices are new. The final two studies use the original cycle lengths and accent patterns, with added sound.

GitHub Pages serves the repository root on the main branch.
