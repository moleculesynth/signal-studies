# Signal Studies

Six playable studies adapted from several p5.js sketches. The instruments use Canvas 2D and an AudioWorklet. No external scripts, samples, fonts, or build steps.

[HERE](https://moleculesynth.github.io/signal-studies/)

| --- | --- |
| [Shepard Tone](https://moleculesynth.github.io/signal-studies/#shepard-tone) | Change the direction or width of the Gaussian envelope around ten octave-spaced sine waves. |
| [Phase Shift](https://moleculesynth.github.io/signal-studies/#phase-shift) | Set oscillator 2 to 180° to cancel oscillator 1. Detune it slightly to hear beating. |
| [Rhythm to Pitch](https://moleculesynth.github.io/signal-studies/#rhythm-to-pitch) | Choose Pulse train and raise the octave shift from 0 to 7. At 60 BPM the first three orders move from 1, 2 and 3 Hz to 128, 256 and 384 Hz. |
| [Pulse Atlas](https://moleculesynth.github.io/signal-studies/#pulse-atlas) | Assign four pairs of notes using the 7 × 7 gate matrix. Compare simultaneous notes with aligned cycle starts. |
| [Polymetric Fields](https://moleculesynth.github.io/signal-studies/#polymetric-fields) | Switch between the orbit and timeline to follow 16-, 15-, 14- and 13-pulse cycles. |
| [Periodic Fields II](https://moleculesynth.github.io/signal-studies/#periodic-fields) | Fold all 21,840 pulses into rows, inspect their phase coherence and download the underlying events as CSV. |

## Development

- `model.js` defines clocks, markers, gates and measurements.
- `synth.js` renders mono samples on the audio thread. The shared master gain starts at 30% of the available range.
- `plots.js` draws the displays. They illustrate relationships, with slowed motion at audio rates. The Shepard ridges are an artistic representation of the glide.
- `app.js` connects the controls, playback, navigation and exports.

The BPM experiment explores a continuum between beats and audio rate pitch. Pulse Atlas visualizes a score from the patterns and gates. The final two studies explore cycle lengths and accent patterns.
