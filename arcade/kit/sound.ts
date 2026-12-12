export class Sound {
  tones = new Set<OscillatorNode>();
  ctx?: AudioContext;
  master?: GainNode;
  motor?: OscillatorNode;
  constructor(public volume: number) {}
  unlock() {
    if (!this.ctx && window.AudioContext) {
      const c = (this.ctx = new AudioContext());
      const g = (this.master = c.createGain());
      g.connect(c.destination);
      this.set(this.volume);
    }
    if (this.ctx?.state !== "running") void this.ctx?.resume().catch(() => {});
  }
  set(v: number) {
    this.volume = v;
    if (this.master) this.master.gain.value = v;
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
    if (!c || !this.master || !this.volume) return;
    const osc = c.createOscillator(),
      gain = c.createGain(),
      t = c.currentTime + delay;
    osc.type = type;
    osc.frequency.setValueAtTime(hz, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + duration);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(this.master);
    this.tones.add(osc);
    osc.onended = () => this.tones.delete(osc);
    osc.start(t);
    osc.stop(t + duration);
  }
  engine(speed: number) {
    const c = this.ctx;
    if (!c || !this.master) return;
    if (!this.motor) {
      const osc = (this.motor = c.createOscillator()),
        gain = c.createGain();
      osc.type = "triangle";
      gain.gain.value = 0.116;
      osc.connect(gain).connect(this.master);
      osc.start();
    }
    this.motor.frequency.setTargetAtTime(
      42 + speed * 1.4 + (speed % 12) * 2,
      c.currentTime,
      0.06,
    );
  }
  stop() {
    this.tones.forEach((o) => o.stop());
    this.tones.clear();
    this.motor?.stop();
    this.motor = undefined;
    void this.ctx?.suspend().catch(() => {});
  }
  destroy() {
    void this.ctx?.close().catch(() => {});
  }
}
