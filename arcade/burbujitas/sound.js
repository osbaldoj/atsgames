import { settings } from "./config.js";
// A short, pitched water droplet. Limit polyphony when several hands tap.
export function drops() {
  let context,
    gain,
    active = 0;
  function unlock() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    if (!context) {
      context = new Audio();
      gain = context.createGain();
      gain.gain.value = settings.volume;
      gain.connect(context.destination);
    }
    if (context.state !== "running") context.resume().catch(() => {});
  }
  function play(hz) {
    if (!context || active >= settings.voices) return;
    const t = context.currentTime,
      osc = context.createOscillator(),
      env = context.createGain();
    osc.frequency.setValueAtTime(hz * 0.72, t);
    osc.frequency.exponentialRampToValueAtTime(hz * 1.65, t + 0.042);
    osc.frequency.exponentialRampToValueAtTime(hz * 1.5, t + 0.12);
    env.gain.setValueAtTime(0.001, t);
    env.gain.exponentialRampToValueAtTime(1, t + 0.009);
    env.gain.exponentialRampToValueAtTime(0.001, t + 0.225);
    osc.connect(env);
    env.connect(gain);
    active++;
    osc.onended = () => {
      osc.disconnect();
      env.disconnect();
      active--;
    };
    osc.start(t);
    osc.stop(t + 0.24);
  }
  function suspend() {
    if (context?.state === "running") context.suspend().catch(() => {});
  }
  return { unlock, play, suspend };
}
