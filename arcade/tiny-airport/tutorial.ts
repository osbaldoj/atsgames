import type { Copy } from "../kit/core";
import type { Airport } from "./sim";
import { airlines, english, gates, time, works } from "./data";

export interface Lesson {
  step: number;
  total: number;
  target: string;
  message: string;
  complete?: boolean;
}

// Derive the next action from the actual shift so reloads and undo need no step counter.
export function lesson(
  a: Airport,
  t: Copy,
  shopping: boolean,
): Lesson | undefined {
  const { day, hour, cash, passengers } = a.s;
  if (a.challenge || day !== 0 || hour > 2) return;
  const expansion = works.findIndex((w) => w.id === "b");
  const gate = gates[1];
  const price = works[expansion].price;
  const short = a.day.contract[0];
  const long = airlines.findIndex((line) => line.hours > airlines[short].hours);
  const route = (slot: number) => {
    const name = airlines[slot].cities[a.offer(slot).city];
    return t(english[name] ?? name, name);
  };
  const first = a.offer(short);
  const total = 7;
  const cue = (step: number, target: string, message: string): Lesson => ({
    step,
    total,
    target,
    message,
  });
  if (hour === 0) {
    if (!a.working)
      return cue(
        1,
        "flight:" + short,
        t(
          `Fly ${a.day.goal} passengers by ${time(a.now + a.remaining)}. Tap ${route(short)} to fill gate A.`,
          `Lleva a ${a.day.goal} pasajeros antes de las ${time(a.now + a.remaining)}. Toca ${route(short)} para ocupar la puerta A.`,
        ),
      );
    return cue(
      2,
      "next",
      t(
        `Advance 1 h. At takeoff you get ${first.seats} passengers and $${first.pay}.`,
        `Avanza 1 h. Al despegar sumas ${first.seats} pasajeros y cobras $${first.pay}.`,
      ),
    );
  }
  if (hour === 1) {
    // Unrelated in-progress shifts from older builds remain fully playable.
    if (a.jobs.some((j) => j && j.line !== short && j.line !== long)) return;
    if (!a.has("b")) {
      if (cash < price || a.working) return;
      return shopping
        ? cue(
            4,
            "build:" + expansion,
            t(
              `Buy gate ${gate} for $${price} to prepare two flights at once.`,
              `Compra la puerta ${gate} por $${price} para preparar dos vuelos a la vez.`,
            ),
          )
        : cue(
            3,
            "gate:1",
            t(
              `First takeoff! You have $${cash}. Tap gate ${gate} to expand.`,
              `¡Primer despegue! Ya tienes $${cash}. Toca la puerta ${gate} para ampliar.`,
            ),
          );
    }
    if (a.assigned(short) < 0)
      return cue(
        5,
        "flight:" + short,
        t(
          `Pick ${route(short)}. A second Island flight earns a $${a.reward} contract bonus.`,
          `Elige ${route(short)}. El segundo vuelo de Isla te da $${a.reward} por contrato.`,
        ),
      );
    if (a.assigned(long) < 0) {
      const second = a.offer(long);
      return cue(
        6,
        "flight:" + long,
        t(
          `Also pick ${route(long)}. ${second.seats} more passengers in ${second.hours} h at the free gate.`,
          `Añade ${route(long)} en la puerta libre. Costa lleva ${second.seats} pasajeros en ${second.hours} h.`,
        ),
      );
    }
    return cue(
      7,
      "next",
      t(
        "Advance 1 h. Both gates work together. Island takes off first.",
        "Avanza 1 h. Las dos puertas trabajan a la vez. Isla despega primero.",
      ),
    );
  }
  const pending = a.jobs.find((j) => j?.line === long);
  if (!pending || !a.contract || !a.has("b")) return;
  return {
    step: total,
    total,
    complete: true,
    target: "dismiss",
    message: t(
      `${passengers} passengers flown. Coast leaves in ${pending.left} h. Fill the free gate for another flight!`,
      `Ya llevas ${passengers} pasajeros. Costa sale en ${pending.left} h. ¡Usa la puerta libre para otro vuelo!`,
    ),
  };
}
