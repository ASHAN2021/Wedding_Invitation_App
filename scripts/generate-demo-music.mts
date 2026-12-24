/**
 * Generates the placeholder tracks in public/music (npm run demo:music).
 *
 * Each track is a short, original, synthesised loop (simple additive synthesis, no samples), so
 * there is no licensing question. They exist so the music features can be tested; replace them
 * with real recordings before going live (see public/music/README.md).
 */
import { writeFileSync } from "node:fs";
import path from "node:path";

import { Mp3Encoder } from "@breezystack/lamejs";

const SAMPLE_RATE = 22_050;
const KBPS = 48;

/** MIDI note → frequency (Hz). */
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

interface Voice {
  /** Harmonic amplitudes (1 = fundamental). */
  harmonics: number[];
  attack: number;
  decay: number;
  /** Slight pitch wobble (flute/strings). */
  vibrato?: number;
}

const VOICES = {
  piano: { harmonics: [1, 0.45, 0.2, 0.1, 0.05], attack: 0.005, decay: 1.6 },
  strings: { harmonics: [1, 0.6, 0.4, 0.25, 0.15], attack: 0.35, decay: 3.5, vibrato: 0.004 },
  guitar: { harmonics: [1, 0.7, 0.35, 0.2, 0.12, 0.06], attack: 0.003, decay: 1.1 },
  flute: { harmonics: [1, 0.25, 0.08], attack: 0.12, decay: 2.5, vibrato: 0.006 },
} satisfies Record<string, Voice>;

interface Track {
  file: string;
  bpm: number;
  voice: Voice;
  pad?: Voice;
  /** Chords as MIDI root + intervals, one per bar (4 beats). */
  chords: number[][];
  /** Arpeggio pattern (indexes into the chord), eighth notes. */
  pattern: number[];
  bars: number;
}

const TRACKS: Track[] = [
  {
    file: "gentle-piano.mp3",
    bpm: 72,
    voice: VOICES.piano,
    chords: [
      [60, 64, 67, 72],
      [57, 60, 64, 69],
      [53, 57, 60, 65],
      [55, 59, 62, 67],
    ],
    pattern: [0, 1, 2, 3, 2, 1, 2, 1],
    bars: 8,
  },
  {
    file: "string-romance.mp3",
    bpm: 60,
    voice: VOICES.strings,
    pad: VOICES.strings,
    chords: [
      [62, 66, 69, 74],
      [59, 62, 66, 71],
      [55, 59, 62, 67],
      [57, 61, 64, 69],
    ],
    pattern: [3, 2, 1, 2, 3, 2, 1, 0],
    bars: 8,
  },
  {
    file: "acoustic-morning.mp3",
    bpm: 96,
    voice: VOICES.guitar,
    chords: [
      [55, 59, 62, 67],
      [52, 55, 59, 64],
      [48, 52, 55, 60],
      [50, 54, 57, 62],
    ],
    pattern: [0, 2, 1, 3, 0, 2, 1, 3],
    bars: 12,
  },
  {
    file: "soft-flute.mp3",
    bpm: 66,
    voice: VOICES.flute,
    pad: VOICES.piano,
    chords: [
      [65, 69, 72, 77],
      [62, 65, 69, 74],
      [58, 62, 65, 70],
      [60, 64, 67, 72],
    ],
    pattern: [3, 2, 3, 1, 2, 0, 1, 2],
    bars: 8,
  },
];

function addNote(
  out: Float32Array,
  start: number,
  freq: number,
  seconds: number,
  voice: Voice,
  gain: number,
) {
  const first = Math.floor(start * SAMPLE_RATE);
  const length = Math.floor(seconds * SAMPLE_RATE);
  for (let i = 0; i < length && first + i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.min(1, t / voice.attack) * Math.exp(-t / (voice.decay / 3));
    const f = freq * (1 + (voice.vibrato ?? 0) * Math.sin(2 * Math.PI * 5 * t));
    let sample = 0;
    voice.harmonics.forEach((amp, h) => {
      sample += amp * Math.sin(2 * Math.PI * f * (h + 1) * t);
    });
    out[first + i]! += sample * env * gain;
  }
}

function render(track: Track): Float32Array {
  const beat = 60 / track.bpm;
  const seconds = track.bars * 4 * beat;
  const out = new Float32Array(Math.ceil(seconds * SAMPLE_RATE));
  for (let bar = 0; bar < track.bars; bar++) {
    const chord = track.chords[bar % track.chords.length]!;
    const barStart = bar * 4 * beat;
    track.pattern.forEach((index, step) => {
      addNote(out, barStart + (step * beat) / 2, hz(chord[index]!), beat * 2, track.voice, 0.18);
    });
    // Bass note, and an optional sustained pad an octave down.
    addNote(out, barStart, hz(chord[0]! - 12), beat * 4, VOICES.piano, 0.16);
    if (track.pad) {
      for (const note of chord.slice(0, 3))
        addNote(out, barStart, hz(note - 12), beat * 4, track.pad, 0.05);
    }
  }
  // Fade the last half second so the loop point is soft, then normalise.
  const fade = Math.floor(0.5 * SAMPLE_RATE);
  for (let i = 0; i < fade; i++) out[out.length - 1 - i]! *= i / fade;
  const peak = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
  return out.map((v) => (v / peak) * 0.7);
}

function encode(samples: Float32Array): Buffer {
  const encoder = new Mp3Encoder(1, SAMPLE_RATE, KBPS);
  const pcm = Int16Array.from(samples, (v) => Math.round(v * 32_767));
  const chunks: Uint8Array[] = [];
  for (let i = 0; i < pcm.length; i += 1152) {
    const chunk = encoder.encodeBuffer(pcm.subarray(i, i + 1152));
    if (chunk.length) chunks.push(chunk);
  }
  chunks.push(encoder.flush());
  return Buffer.concat(chunks.map((c) => Buffer.from(c)));
}

const dir = path.join(process.cwd(), "public", "music");
for (const track of TRACKS) {
  const mp3 = encode(render(track));
  writeFileSync(path.join(dir, track.file), mp3);
  console.log(`${track.file}: ${(mp3.length / 1024).toFixed(0)} KB`);
}
