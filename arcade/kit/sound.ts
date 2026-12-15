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
  mix?: DynamicsCompressorNode;
  motor?: OscillatorNode;
  private buffer?: AudioBuffer;
  private pool: Voice[] = [];
  private finale = 0;
  constructor(
    public volume: number,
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
  set(v: number, fx = this.sfxVolume) {
    this.volume = v;
    this.sfxVolume = fx;
    if (this.master && this.effects) {
      this.master.gain.value = v;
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
      slot.filter.connect(slot.gain).connect(slot.pan).connect(this.effects!);
      this.pool.push(slot);
    }
    const { gain, filter, pan: p } = slot;
    slot.source = source;
    filter.frequency.value = cutoff;
    p.pan.value = Math.min(1, Math.max(-1, pan));
    gain.gain.cancelScheduledValues(c.currentTime);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(
      level,
      at + Math.min(duration * 0.18, 0.004),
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
    this.voice(osc, at, duration, volume, 4600, 0);
  }
  noise(duration = 0.17, volume = 0.16, cutoff = 2300, pan = 0) {
    const c = this.ctx;
    if (!c || !this.volume || !this.sfxVolume) return;
    const source = c.createBufferSource();
    source.buffer = this.buffer!;
    source.playbackRate.value = 0.86 + Math.random() * 0.27;
    this.voice(source, c.currentTime, duration, volume, cutoff, pan);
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
