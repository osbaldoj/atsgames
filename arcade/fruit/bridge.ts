import type { Ranking } from "./rankings";
export type ReplyMap = {
  ranking: Ranking;
  shareImage: boolean;
  boot: {
    save: string;
    lang: string;
    reduced: boolean;
    beta: boolean;
    adPrivacy?: boolean;
    undoEnabled?: boolean;
  };
  save: boolean;
  tap: boolean;
  document: boolean;
  video: string;
  adPrivacy: "shown" | "notRequired" | "unavailable";
  store: Store;
  buy: Store;
  restore: Store;
};
export type Store = { premium?: string; price?: string };
declare global {
  interface Window {
    webkit?: {
      messageHandlers?: {
        orchard?: {
          postMessage: (data: Record<string, string>) => Promise<any>;
        };
      };
    };
    suspendGame?: () => void;
  }
}
export async function send<K extends keyof ReplyMap>(
  op: K,
  body: Record<string, string> = {},
): Promise<ReplyMap[K]> {
  const bridge = window.webkit?.messageHandlers?.orchard;
  if (!bridge) throw Error("iOS bridge unavailable");
  return bridge.postMessage({ op, ...body });
}
let audio: AudioContext | undefined;
export function enableAudio() {
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
  } catch {}
}
export function tone(hz: number, duration = 0.13) {
  if (!audio || audio.state !== "running") return;
  const osc = audio.createOscillator(),
    gain = audio.createGain(),
    now = audio.currentTime;
  osc.frequency.value = hz;
  osc.type = "sine";
  osc.connect(gain);
  gain.connect(audio.destination);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.09, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.start();
  osc.stop(now + duration);
}
