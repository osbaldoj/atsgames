import type { Sound } from "../kit/sound";
import type { Race, Signal } from "./sim";
import { cars } from "./garage";

// One offline bank per game. Every source feeds the host effects bus.
const rate = 24000,
  tau = 2 * Math.PI;
const unit = (x: number) => Math.min(1, Math.max(0, x));
type Layer = [
  start: number,
  length: number,
  level: number,
  hz: number,
  endHz?: number,
  attack?: number,
  noise?: number,
];
const thunk: Layer[] = [
  [0, 0.18, 0.44, 146, 38],
  [0, 0.07, 0.36, 1800, 220, 0.002, 0.95],
  [0.046, 0.09, 0.15, 430, 160, 0.003, 0.6],
];
const shards: Layer[] = Array.from({ length: 14 }, (_, i) => [
  0.032 + i * i * 0.003,
  0.09,
  0.18 - i * 0.009,
  1500 + ((i * 1123) % 3851),
  900 + i * 133,
  0.001,
  0.58,
]);
const detent: Layer[] = [
  [0, 0.043, 0.24, 2800, 650, 0.001, 0.76],
  [0.013, 0.084, 0.16, 368, 240],
];
const rush: Layer[] = [
  [0, 0.45, 0.43, 350, 1300, 0.17, 1],
  [0.09, 0.34, 0.18, 3000, 940, 0.095, 1],
];
function chime(notes: number[], step = 0.088): Layer[] {
  return notes.flatMap((f, i): Layer[] => [
    [step * i, 0.49, 0.152, f, f, 0.006],
    [step * i, 0.22, 0.057, 2.008 * f, 2 * f],
    [step * i, 0.31, 0.043, 3 * f, 3 * f, 0.003],
    [step * i, 0.064, 0.047, 2400, 980, 0.002, 0.95],
  ]);
}
const bank = {
  tap: detent,
  install: [
    ...detent,
    [0.05, 0.16, 0.18, 2100, 490, 0.02, 1],
    [0.146, 0.09, 0.24, 680, 220, 0.001, 0.72],
  ],
  shift: [...thunk, [0.02, 0.21, 0.15, 3900, 1200, 0.022, 1]],
  vent: [
    [0, 0.42, 0.31, 3900, 730, 0.034, 0.96],
    [0.014, 0.29, 0.093, 1680, 400, 0.023],
  ],
  lane: [
    [0, 0.19, 0.12, 1250, 680, 0.041, 1],
    [0.025, 0.11, 0.028, 790, 480, 0.032],
  ],
  near: [
    ...rush,
    [0.055, 0.31, 0.26, 310, 79, 0.094, 0.38],
    [0.16, 0.18, 0.069, 860, 510, 0.033],
  ],
  nitro: [
    [0, 0.43, 0.69, 156, 36],
    [0, 0.83, 0.47, 450, 3500, 0.12, 0.99],
    [0.045, 0.76, 0.11, 204, 1280, 0.24, 0.43],
    [0.073, 0.18, 0.33, 82, 54],
  ],
  siren: [
    [0, 0.34, 0.089, 580, 1020, 0.05],
    [0.27, 0.29, 0.073, 1020, 631, 0.035],
  ],
  attack: [
    [0, 0.31, 0.115, 787, 543, 0.012],
    [0.14, 0.34, 0.11, 787, 503, 0.011],
    [0, 0.34, 0.11, 163, 96],
  ],
  risk: [
    [0, 0.15, 0.11, 510, 720],
    [0.124, 0.21, 0.1, 510, 790],
  ],
  pileup: [...thunk, [0.04, 0.34, 0.33, 976, 295, 0.01, 1]],
  debris: [...thunk, ...shards.slice(3, 7)],
  scrape: [
    [0, 0.45, 0.39, 4050, 890, 0.034, 0.98],
    [0, 0.31, 0.31, 880, 196, 0.01, 0.89],
    [0.03, 0.31, 0.11, 1250, 467, 0.037, 0.37],
    ...shards.slice(0, 8),
  ],
  hit: [
    ...thunk,
    [0, 0.7, 0.77, 99, 27],
    [0.023, 0.48, 0.58, 1650, 198, 0.009, 0.99],
    [0.078, 0.38, 0.42, 450, 65, 0.02, 0.83],
    ...shards,
  ],
  coin: chime([988, 1480], 0.049),
  ready: chime([440, 660]),
  escape: chime([493.88, 587.33, 740]),
  outfoxed: [
    ...thunk,
    ...shards.slice(3, 7),
    ...chime([369.99, 493.88, 740, 988]),
  ],
  patrolCrash: [...thunk, ...shards.slice(2, 7), ...chime([369.99, 493.88])],
  unlock: [...detent, ...chime([329.63, 493.88, 659.25, 830.61], 0.074)],
  win: [...rush, ...chime([220, 330, 440, 554.37, 659.25, 880])],
  end: [[0, 0.63, 0.33, 126, 44], ...chime([329.63, 246.94, 164.81], 0.13)],
} satisfies Record<Signal | string, Layer[]>;
type Cue = keyof typeof bank;
function render(c: AudioContext, layers: Layer[]) {
  const buffer = c.createBuffer(
    1,
    Math.ceil(rate * Math.max(...layers.map((l) => l[0] + l[1]))),
    rate,
  );
  const a = buffer.getChannelData(0);
  // Direct access keeps the mixer independent of iterator state on WebKit
  // when the context is recreated between a challenge and a resumed run.
  for (let k = 0; k < layers.length; k++) {
    const row = layers[k],
      at = Math.floor(row[0] * rate),
      len = row[1],
      vol = row[2],
      hz = row[3],
      to = row[4] ?? hz,
      rise = row[5] ?? 0.003,
      air = row[6] ?? 0;
    let phase = 0,
      lp = 0,
      bp = 0;
    for (let i = 0; i < len * rate; i++) {
      const t = i / rate,
        u = t / len,
        f = hz * Math.pow(to / hz, u),
        k = 2 * Math.sin((Math.PI * f) / rate);
      phase += (tau * f) / rate;
      // Band-limited transients with separate pitch, attack and damping.
      lp += k * bp;
      bp += k * (Math.random() * 2 - 1 - lp - 0.82 * bp);
      const env =
        unit(t / rise) * Math.pow(1 - unit((t - rise) / (len - rise)), 2.5);
      a[at + i] += vol * env * ((1 - air) * Math.sin(phase) + air * bp);
    }
  }
  for (let i = 0; i < a.length; i++) a[i] = Math.tanh(a[i]);
  return buffer;
}
// 25 four-stroke cycles at 3000 rpm. Vary bank timing, pulse strength,
// exhaust resonance and induction independently, with a periodic seam.
function powertrain(c: AudioContext, car: number) {
  const { cylinders, uneven, voice } = cars[car];
  const b = c.createBuffer(1, rate, rate),
    a = b.getChannelData(0);
  for (let cycle = 0; cycle < 25; cycle++)
    for (let j = 0; j < cylinders; j++) {
      const at = Math.round(
        ((cycle + (j + (j % 2) * uneven) / cylinders) * rate) / 25,
      );
      const pressure = (j % 3 === 0 ? 1 : 0.72) * (0.76 + 0.33 * Math.random());
      for (let i = 0; i < rate * 0.068; i++) {
        const t = i / rate,
          ph = tau * t * voice;
        const pulse =
          Math.sin(ph * 84) * Math.exp(-t * 155) +
          0.49 * Math.sin(ph * 290) * Math.exp(-t * 260) +
          0.23 * Math.sin(ph * 544) * Math.exp(-t * 380);
        a[(at + i) % rate] +=
          pressure *
          (pulse + 0.27 * (Math.random() - 0.5) * Math.exp(-t * 450));
      }
    }
  for (let i = 0; i < a.length; i++) {
    const p = ((tau * i) / rate) * 25;
    a[i] = Math.tanh(
      1.75 * a[i] +
        0.36 * Math.sin(p * 2 + 0.26 * Math.sin(p / 5)) +
        0.19 * Math.sin(p) +
        0.19 * Math.sin(p * 3) +
        0.058 * Math.sin(p * (cylinders + 1)),
    );
  }
  // Remove the DC offset of the asymmetric combustion pulse.
  const mean = a.reduce((n, v) => n + v, 0) / a.length;
  for (let i = 0; i < a.length; i++) a[i] -= mean;
  return b;
}
type Voice = {
  src: AudioBufferSourceNode;
  g: GainNode;
  pan: StereoPannerNode;
  filter: BiquadFilterNode;
};
function loop(
  c: AudioContext,
  out: GainNode,
  buffer: AudioBuffer,
  mode: BiquadFilterType,
): Voice {
  const src = c.createBufferSource(),
    g = c.createGain(),
    pan = c.createStereoPanner(),
    filter = c.createBiquadFilter();
  src.buffer = buffer;
  src.loop = true;
  g.gain.value = 0;
  filter.type = mode;
  filter.Q.value = 0.63;
  src.connect(filter).connect(g).connect(pan).connect(out);
  src.start();
  return { src, g, filter, pan };
}
function mod(
  v: Voice,
  t: number,
  speed: number,
  gain: number,
  hz: number,
  pan = 0,
) {
  v.src.playbackRate.setTargetAtTime(speed, t, 0.055);
  v.g.gain.setTargetAtTime(gain, t, 0.048);
  v.filter.frequency.setTargetAtTime(hz, t, 0.056);
  v.pan.pan.setTargetAtTime(pan, t, 0.075);
}
const ratios = [0, 24, 34, 44, 55, 67, 82];
export class DriveAudio {
  private bank = new Map<Cue | number, AudioBuffer>();
  private active = new Set<AudioBufferSourceNode>();
  private voices: Voice[] = [];
  private car = -1;
  private turbo = false;
  private lastUpdate = -1;
  private studio = false;
  private finale = 0;
  gear = 1;
  rpm = 0;
  constructor(private audio: Sound) {}
  play(key: Cue, side = 0, volume = 1) {
    const { ctx: c, effects: out, volume: vol, sfxVolume: fx } = this.audio;
    if (!c || !out || !vol || !fx || this.active.size >= 16) return;
    let buffer = this.bank.get(key);
    if (!buffer) {
      buffer = render(c, bank[key]);
      this.bank.set(key, buffer);
    }
    const src = c.createBufferSource(),
      pan = c.createStereoPanner(),
      level = c.createGain();
    level.gain.value = volume;
    pan.pan.value = Math.min(1, Math.max(-1, side * 0.76));
    src.buffer = buffer;
    src.playbackRate.value = 0.974 + Math.random() * 0.052;
    src.connect(level).connect(pan).connect(out);
    this.active.add(src);
    src.onended = () => {
      src.disconnect();
      level.disconnect();
      pan.disconnect();
      this.active.delete(src);
    };
    src.start();
  }
  private stopLoops() {
    for (const v of this.voices) {
      v.src.stop();
      v.pan.disconnect();
    }
    this.voices = [];
    this.car = -1;
  }
  update(car: number, r: Race, bench: number | null) {
    const { ctx: c, effects: out } = this.audio,
      studio = bench !== null;
    const boost = !studio && r.boost > 0;
    const changed = studio !== this.studio || this.car !== car;
    const speed = r.speed;
    const old = this.gear;
    while (this.gear < ratios.length - 1 && speed > ratios[this.gear])
      this.gear++;
    while (this.gear > 1 && speed < ratios[this.gear - 1] - 3) this.gear--;
    const load =
      bench ??
      unit(
        (speed - ratios[this.gear - 1] + 3) /
          (ratios[this.gear] - ratios[this.gear - 1] + 3),
      );
    this.rpm = studio ? 0.17 + 0.83 * load : 0.53 + 0.47 * load;
    if (!c || !out || c.state !== "running") return;
    const t = c.currentTime;
    if (
      !changed &&
      t - this.lastUpdate < 0.025 &&
      old === this.gear &&
      boost === this.turbo
    )
      return;
    this.lastUpdate = t;
    if (this.car !== car) {
      this.stopLoops();
      this.car = car;
      let engine = this.bank.get(car);
      if (!engine) {
        engine = powertrain(c, car);
        this.bank.set(car, engine);
      }
      const wind = c.createBuffer(1, rate * 2, rate),
        w = wind.getChannelData(0);
      for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1;
      const siren = c.createBuffer(1, rate * 2, rate),
        a = siren.getChannelData(0);
      for (let i = 0; i < a.length; i++) {
        const p = (tau * 725 * i) / rate - 386 * Math.sin((Math.PI * i) / rate);
        a[i] =
          0.77 * Math.sin(p) + 0.19 * Math.sin(2 * p) + 0.04 * Math.sin(3 * p);
      }
      this.voices = [
        loop(c, out, engine, "lowpass"),
        loop(c, out, wind, "bandpass"),
        loop(c, out, wind, "highpass"),
        loop(c, out, siren, "lowpass"),
        loop(c, out, engine, "bandpass"),
        loop(c, out, siren, "lowpass"),
      ];
    }
    if (!studio && !changed) {
      if (old !== this.gear) this.play("shift", 0, 0.38);
      if (!boost && this.turbo) this.play("vent");
    }
    this.turbo = boost;
    this.studio = studio;
    const [motor, road, tires, siren, intake, backup] = this.voices;
    const throttle = bench ?? (r.braking ? 0.08 : boost ? 1 : 0.55);
    const drift = 0.008 * Math.sin(t * 9) + 0.004 * Math.sin(t * 24.8);
    const pitch = this.rpm * 1.82 * cars[car].pitch * (1 + drift);
    mod(
      intake,
      t,
      pitch * (0.503 + drift * 0.63),
      0.064 + throttle * 0.135,
      220 + throttle * 154,
      -0.1,
    );
    mod(motor, t, pitch, 0.097 + 0.181 * throttle, 455 + throttle * 1340);
    const lateral = r.player.linvel().x / 12;
    mod(
      road,
      t,
      0.54 + speed / 89,
      studio ? 0 : 0.036 + speed * 0.00094 + (boost ? 0.13 : 0),
      280 + speed * 7,
    );
    mod(
      tires,
      t,
      1.13,
      studio ? 0 : (r.braking ? 0.058 : 0.009) + Math.abs(lateral) * 0.016,
      3100,
      lateral * 0.32,
    );
    const cop = studio ? null : r.chaser,
      pos = cop?.body.translation(),
      wing = cop && r.partner(cop)?.body.translation();
    const second = wing ? unit(1 - Math.abs(r.distance - wing.y) / 44) : 0;
    mod(
      backup,
      t,
      1.12 + 0.16 * second,
      second * 0.06,
      720 + second * 1400,
      wing ? Math.tanh((wing.x - r.x) / 4) : 0,
    );
    const close = pos ? unit(1 - Math.abs(r.distance - pos.y) / 44) : 0;
    mod(
      siren,
      t,
      0.92 + 0.18 * close,
      close * (wing ? 0.08 : 0.104),
      690 + close * 1640,
      pos ? Math.tanh((pos.x - r.x) / 4) : 0,
    );
  }
  stop() {
    clearTimeout(this.finale);
    this.stopLoops();
    for (const v of this.active) v.stop();
    this.active.clear();
  }
  result(won: boolean) {
    this.stop();
    if (!this.audio.volume || !this.audio.sfxVolume) return;
    this.audio.unlock();
    this.play(won ? "win" : "end");
    this.finale = window.setTimeout(() => this.audio.stop(), 1150);
  }
}
