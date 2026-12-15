import { phraseFor } from "./arrangements";
type Score = [number, number, number[], number[], number];
const scores: Record<string, Score> = {
  "highway-outlaws": [123, 98, [0, 3, 7, 10, 12, 15], [0, -4, -2, -5], 760],
  "honey-dash": [112, 196, [0, 4, 7, 9, 14, 16], [0, 5, 7, 0], 3300],
  "voxel-golf": [85, 146.83, [0, 2, 4, 7, 9, 12], [0, 5, 2, 7], 1750],
  "island-tycoon": [76, 164.81, [0, 4, 7, 11, 14, 19], [0, -5, -3, -5], 1250],
  "drift-king": [137, 110, [0, 3, 5, 7, 12, 15], [0, -2, -7, -5], 1250],
  "last-stand": [102, 87.31, [0, 1, 5, 7, 8, 12], [0, 3, 1, -2], 620],
  "tower-builder": [96, 174.61, [0, 4, 7, 11, 16, 19], [0, -5, -7, -3], 2500],
  "last-signal": [72, 110, [0, 2, 4, 7, 9, 14], [0, -5, -3, -5], 1400],
  "space-miner": [72, 130.81, [0, 2, 7, 10, 14, 19], [0, -5, 3, -2], 560],
  "island-survivor": [79, 196, [0, 2, 5, 7, 9, 12], [0, -5, 0, 2], 2300],
  "tiny-kingdom": [99, 146.83, [0, 3, 7, 12, 14, 15], [0, 5, 3, -2], 1300],
  "skate-rush": [128, 138.59, [0, 3, 5, 7, 10, 17], [0, -5, -2, -7], 1450],
  "factory-idle": [114, 110, [0, 2, 5, 7, 10, 12], [0, 7, 2, 5], 950],
  "kart-racing": [142, 164.81, [0, 4, 7, 9, 12, 14], [0, -5, 2, -3], 2100],
};
type Voice = {
  gain: GainNode;
  filter: BiquadFilterNode;
  pan: StereoPannerNode;
  source?: AudioScheduledSourceNode;
};
export class Sound {
  ctx?: AudioContext;
  master?: GainNode;
  effects?: GainNode;
  music?: GainNode;
  mix?: DynamicsCompressorNode;
  motor?: OscillatorNode;
  private buffer?: AudioBuffer;
  private pool: Voice[] = [];
  private track?: Score;
  private next = 0;
  private beat = 0;
  private intensity = 0;
  private phrase = phraseFor("");
  private finale = 0;
  constructor(
    public volume: number,
    public musicVolume = 0.34,
    public sfxVolume = 0.86,
  ) {}
  unlock() {
    if (!this.ctx && window.AudioContext) {
      const c = (this.ctx = new AudioContext());
      const master = (this.master = c.createGain());
      const compressor = (this.mix = c.createDynamicsCompressor());
      compressor.threshold.value = -12;
      compressor.ratio.value = 8;
      compressor.attack.value = 0.003;
      master.connect(compressor).connect(c.destination);
      this.effects = c.createGain();
      this.music = c.createGain();
      this.music.connect(master);
      this.effects.connect(master);
      this.set(this.volume);
      const noise = (this.buffer = c.createBuffer(
        1,
        c.sampleRate * 2,
        c.sampleRate,
      ));
      const a = noise.getChannelData(0);
      let last = 0;
      for (let i = 0; i < a.length; i++)
        a[i] = last = last * 0.55 + (Math.random() - 0.5) * 0.87;
    }
    if (this.ctx?.state !== "running") void this.ctx?.resume().catch(() => {});
  }
  set(v: number, m = this.musicVolume, fx = this.sfxVolume) {
    this.volume = v;
    this.musicVolume = m;
    this.sfxVolume = fx;
    if (this.master && this.music && this.effects) {
      this.master.gain.value = v;
      this.music.gain.value = m;
      this.effects.gain.value = fx;
    }
  }
  private voice(
    source: AudioScheduledSourceNode,
    at: number,
    duration: number,
    level: number,
    cutoff: number,
    pan: number,
    music: boolean,
  ) {
    const c = this.ctx!;
    let slot = this.pool.find((o) => !o.source);
    if (!slot) {
      if (this.pool.length >= 30) return;
      slot = {
        gain: c.createGain(),
        filter: c.createBiquadFilter(),
        pan: c.createStereoPanner(),
      };
      slot.filter.connect(slot.gain).connect(slot.pan);
      this.pool.push(slot);
    }
    const { gain, filter, pan: p } = slot;
    slot.source = source;
    filter.frequency.value = cutoff;
    p.pan.value = Math.min(1, Math.max(-1, pan));
    p.disconnect();
    p.connect(music ? this.music! : this.effects!);
    gain.gain.cancelScheduledValues(c.currentTime);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(
      level,
      at + Math.min(duration * 0.18, music ? 0.02 : 0.004),
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    source.connect(filter);
    source.onended = () => {
      source.disconnect();
      if (slot.source === source) slot.source = undefined;
    };
    source.start(at);
    source.stop(at + duration);
  }
  tone(
    hz: number,
    to: number,
    duration = 0.18,
    volume = 0.16,
    type: OscillatorType = "sine",
    delay = 0,
  ) {
    const c = this.ctx;
    if (!c || !this.volume || !this.sfxVolume) return;
    const osc = c.createOscillator(),
      at = c.currentTime + delay;
    osc.type = type;
    osc.frequency.setValueAtTime(hz, at);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), at + duration);
    this.voice(osc, at, duration, volume, 4600, 0, false);
  }
  noise(duration = 0.17, volume = 0.16, cutoff = 2300, pan = 0) {
    const c = this.ctx;
    if (!c || !this.volume || !this.sfxVolume) return;
    const source = c.createBufferSource();
    source.buffer = this.buffer!;
    source.playbackRate.value = 0.86 + Math.random() * 0.27;
    this.voice(source, c.currentTime, duration, volume, cutoff, pan, false);
  }
  engine(speed: number, pitch = 1) {
    const c = this.ctx;
    if (!c || !this.effects) return;
    if (!this.motor) {
      const osc = (this.motor = c.createOscillator()),
        gain = c.createGain();
      osc.type = "triangle";
      gain.gain.value = 0.116;
      osc.connect(gain).connect(this.effects);
      osc.start();
    }
    this.motor.frequency.setTargetAtTime(
      (42 + speed * 1.4 + (speed % 12) * 2) * pitch,
      c.currentTime,
      0.06,
    );
    this.intensity = Math.max(0, Math.min(1, (speed - 27) / 28));
  }
  play(id: string) {
    this.phrase = phraseFor(id);
    this.track = scores[id] ?? scores["voxel-golf"];
    this.beat = 0;
    this.next = (this.ctx?.currentTime || 0) + 0.05;
    this.intensity = 0;
  }
  arrange(semitones: number, tempo: number, brightness: number) {
    if (!this.track) return;
    const [bpm, root, scale, chords, cutoff] = this.track;
    this.track = [
      bpm * tempo,
      root * 2 ** (semitones / 12),
      scale,
      chords,
      cutoff * brightness,
    ];
  }
  tick(elapsed: number) {
    const c = this.ctx;
    if (
      !c ||
      !this.track ||
      !this.musicVolume ||
      !this.volume ||
      c.state !== "running"
    )
      return;
    const [bpm, root, scale, chords, cutoff] = this.track;
    const part = this.phrase;
    this.next = Math.max(c.currentTime, this.next);
    while (this.next < c.currentTime + 0.14) {
      const k = this.beat++,
        step = 30 / bpm;
      const chord = chords[Math.floor(k / 8) % chords.length],
        intensity = Math.max(
          this.intensity,
          0.5 - 0.43 * Math.cos(elapsed * 0.112),
        );
      const note = (
        pitch: number,
        level: number,
        duration: number,
        pan: number,
        type: OscillatorType,
      ) => {
        const src = c.createOscillator();
        src.frequency.value = root * Math.pow(2, (pitch + chord) / 12);
        src.type = type;
        this.voice(
          src,
          this.next,
          duration,
          level,
          cutoff * (1 + intensity),
          pan,
          true,
        );
      };
      if (k % 4 === 0) {
        note(-12, 0.25, step * 5, 0, "sine");
        note(7, 0.078, step * 6, -0.28, "triangle");
        const air = c.createBufferSource();
        air.buffer = this.buffer!;
        air.playbackRate.value = 0.52;
        this.voice(air, this.next, step * 5, 0.047, cutoff / 3, 0.27, true);
      }
      const stepNote = part.notes[k % part.notes.length];
      const motif = stepNote < 0 && intensity > 0.75 && k % 2 ? 2 : stepNote;
      if (motif >= 0) {
        const pitch =
          scale[(motif + (Math.floor(k / 32) % 2 ? 2 : 0)) % scale.length];
        note(
          pitch + 12,
          0.092,
          step * part.sustain,
          0.32 * Math.sin(k),
          part.wave,
        );
        if (intensity > 0.57)
          note(pitch + 24, 0.034, step * 0.89, -0.28, "sine");
      }
      if (part.kicks.includes(k % 8)) {
        const bass = c.createOscillator();
        bass.frequency.setValueAtTime(142, this.next);
        bass.frequency.exponentialRampToValueAtTime(48, this.next + 0.135);
        this.voice(
          bass,
          this.next,
          0.23,
          0.17 + 0.05 * intensity,
          560,
          0,
          true,
        );
      }
      if (part.hats.includes(k % 8)) {
        const hat = c.createBufferSource();
        hat.buffer = this.buffer!;
        this.voice(hat, this.next, 0.13, 0.085, 3900, -0.16, true);
      }
      this.next += step;
    }
  }
  result(won: boolean) {
    this.stop();
    if (!this.volume || !this.sfxVolume) return;
    this.unlock();
    const notes = won ? [392, 494, 587, 784] : [392, 294, 196];
    notes.forEach((pitch, i) =>
      this.tone(pitch, pitch, 0.35, 0.13, "triangle", i * 0.095),
    );
    this.finale = window.setTimeout(() => this.stop(), 810);
  }
  stop() {
    clearTimeout(this.finale);
    this.track = undefined;
    for (const v of this.pool) {
      v.source?.stop();
      v.source = undefined;
      v.gain.gain.cancelScheduledValues(0);
      v.gain.gain.value = 0;
    }
    this.motor?.stop();
    this.motor = undefined;
    void this.ctx?.suspend().catch(() => {});
  }
  destroy() {
    this.stop();
    void this.ctx?.close().catch(() => {});
  }
}
