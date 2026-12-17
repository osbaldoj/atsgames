import type { Sound } from "../../kit/sound";
import { random } from "../table";

// Render short mono clips on first use. No downloads or audio work while idle.
export const sampleRate = 24000;
type Stroke = [start: number, duration: number, pressure: number];
type Resonance = [
  start: number,
  pitch: number,
  strength: number,
  decay: number,
];
interface Clip {
  length: number;
  peak: number;
  varySpeed?: boolean;
  grain?: number;
  strokes?: Stroke[];
  modes?: Resonance[];
}
const graphite: Stroke[] = [
  [0, 0.047, 0.85],
  [0.033, 0.071, 1],
];
const contact: Resonance[] = [
  [0, 252, 0.13, 0.016],
  [0, 428, 0.07, 0.012],
];
export const clips: Record<
  | "note"
  | "place"
  | "clear"
  | "switch"
  | "error"
  | "check"
  | "assist"
  | "group"
  | "win",
  Clip
> = {
  note: {
    varySpeed: true,
    length: 0.076,
    peak: 0.021,
    grain: 2200,
    strokes: [[0, 0.06, 1]],
    modes: contact,
  },
  place: {
    varySpeed: true,
    length: 0.118,
    peak: 0.032,
    grain: 1740,
    strokes: graphite,
    modes: contact,
  },
  clear: {
    varySpeed: true,
    length: 0.175,
    peak: 0.026,
    grain: 940,
    strokes: [
      [0, 0.088, 1],
      [0.076, 0.095, 0.74],
    ],
  },
  switch: {
    varySpeed: true,
    length: 0.085,
    peak: 0.016,
    grain: 1180,
    strokes: [[0, 0.046, 0.48]],
    modes: contact,
  },
  error: {
    length: 0.15,
    peak: 0.021,
    grain: 820,
    strokes: [[0, 0.074, 0.35]],
    modes: [
      [0, 165, 0.34, 0.026],
      [0, 244, 0.14, 0.021],
    ],
  },
  check: { length: 0.24, peak: 0.015, modes: [[0, 293.66, 1, 0.052]] },
  assist: {
    length: 0.39,
    peak: 0.018,
    modes: [
      [0, 293.66, 1, 0.068],
      [0.09, 369.99, 0.6, 0.062],
    ],
  },
  group: {
    length: 0.52,
    peak: 0.022,
    grain: 1740,
    strokes: graphite,
    modes: [
      [0.04, 220, 0.4, 0.1],
      [0.15, 329.63, 0.3, 0.083],
    ],
  },
  win: {
    length: 1.08,
    peak: 0.032,
    modes: [
      [0, 196, 0.72, 0.2],
      [0.15, 293.66, 0.6, 0.18],
      [0.32, 369.99, 0.47, 0.165],
    ],
  },
};
type Cue = keyof typeof clips;

export function renderClip(cue: Cue, variant = 0) {
  const { length, peak, strokes = [], modes = [], grain = 0 } = clips[cue];
  const samples = new Float32Array(Math.ceil(length * sampleRate));
  const noise = random(variant + 1);
  const tau = 2 * Math.PI;
  // A band of friction noise follows each stroke. Pressure fluctuates as
  // the pencil travels, and the eraser makes two lower, wider passes.
  for (const [start, duration, pressure] of strokes) {
    const cutoff = grain * (0.91 + 0.18 * noise());
    const high = 1 - Math.exp((-tau * cutoff) / sampleRate);
    const low = 1 - Math.exp((-tau * cutoff * 0.22) / sampleRate);
    let smooth = 0,
      body = 0,
      base = 0;
    const count = Math.round(duration * sampleRate);
    const offset = Math.round(start * sampleRate);
    for (let i = 0; i < count; i++) {
      smooth += high * (noise() * 2 - 1 - smooth);
      body += high * (smooth - body);
      base += low * (body - base);
      const x = i / count;
      const envelope = Math.sin(Math.PI * x) ** 2;
      samples[offset + i] +=
        (body - base) *
        pressure *
        envelope *
        (0.82 + 0.18 * Math.sin(tau * (3 + variant * 0.3) * x));
    }
  }
  // Damped wooden resonances. The upper partials die away before the body.
  for (const [start, pitch, strength, decay] of modes) {
    const attack = Math.min(0.014, decay * 0.21);
    const offset = Math.round(start * sampleRate);
    for (let i = offset; i < samples.length; i++) {
      const t = (i - offset) / sampleRate;
      const phase = tau * pitch * t;
      const tail = Math.exp(-t / decay);
      const ramp = 1 - Math.exp(-t / attack);
      samples[i] +=
        strength *
        ramp *
        ramp *
        tail *
        (Math.sin(phase) +
          tail *
            (0.24 * Math.sin(phase * 2.007) + 0.08 * Math.sin(phase * 3.04)));
    }
  }
  let max = 0;
  for (const v of samples) max = Math.max(max, Math.abs(v));
  if (!max) return samples;
  const fade = Math.round(0.012 * sampleRate);
  for (let i = 0; i < samples.length; i++)
    samples[i] *= (peak / max) * Math.min(1, (samples.length - i - 1) / fade);
  return samples;
}

export function sudokuAudio(audio: Sound) {
  const buffers = new Map<string, AudioBuffer>();
  const active = new Set<AudioBufferSourceNode>();
  const counters = new Map<Cue, number>();
  function stop() {
    for (const source of active) {
      source.onended = null;
      source.stop();
      source.disconnect();
    }
    active.clear();
  }
  function play(cue: Cue) {
    const { ctx, effects, volume, sfxVolume } = audio;
    if (!ctx || !effects || !volume || !sfxVolume || active.size >= 4) return;
    const vary = !!clips[cue].strokes;
    const next = counters.get(cue) ?? 0;
    const variation = vary ? next % 3 : 0;
    counters.set(cue, next + 1);
    const key = cue + variation;
    let buffer = buffers.get(key);
    if (!buffer) {
      const data = renderClip(cue, variation);
      buffer = ctx.createBuffer(1, data.length, sampleRate);
      buffer.getChannelData(0).set(data);
      buffers.set(key, buffer);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    if (clips[cue].varySpeed)
      source.playbackRate.value = 0.97 + Math.random() * 0.06;
    source.connect(effects);
    active.add(source);
    source.onended = () => {
      active.delete(source);
      source.disconnect();
      if (cue === "win") audio.stop();
    };
    source.start();
  }
  function result() {
    // The host suspends the mixer when it opens the result panel.
    stop();
    if (!audio.volume || !audio.sfxVolume) return;
    // Resume even when WebKit still reports running during a pending suspend.
    void audio.ctx?.resume().catch(() => {});
    play("win");
  }
  return { play, stop, result };
}
