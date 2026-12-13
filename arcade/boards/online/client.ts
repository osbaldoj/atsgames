import { read, store } from "../config";
import type { Position } from "../match";
import {
  codePattern,
  endpoint,
  keyBytes,
  keyPattern,
  inactivity,
} from "./protocol";

type Result = {
  winner: number;
  reason: string;
  players: string[];
  when: number;
  round: number;
  count: number;
};
export type Room = {
  code: string;
  id: string;
  control: string;
  version: number;
  phase: "lobby" | "playing" | "finished";
  me: number;
  names: string[];
  ready: boolean[];
  round: number;
  position: Position | null;
  log: { turn: number; text: string; taps: number[] }[];
  results: Result[];
  offer: number;
  winner: number | null;
  reason: string;
  now: number;
  expires: number;
  deadline: number;
  banks: number[];
};
type Ticket = Pick<
  Room,
  | "code"
  | "control"
  | "version"
  | "phase"
  | "me"
  | "names"
  | "expires"
  | "winner"
> & { turn: number; key: string };

export const newKey = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(keyBytes)), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
export const link = (code: string) =>
  location.origin + location.pathname + "?boardRoom=" + code;

export function shelf(id: string) {
  const name = "ats.board.rooms.1." + id;
  function list() {
    const all = read<Ticket[]>(name, []);
    return Array.isArray(all)
      ? all.filter(
          (r) =>
            r &&
            typeof r.code === "string" &&
            codePattern.test(r.code) &&
            typeof r.key === "string" &&
            keyPattern.test(r.key) &&
            Array.isArray(r.names) &&
            r.names.length === 2 &&
            [1, -1].includes(r.me) &&
            Number.isSafeInteger(r.expires) &&
            r.names.every((n) => typeof n === "string") &&
            r.expires + inactivity > Date.now(),
        )
      : [];
  }
  const find = (code: string) => list().find((r) => r.code === code);
  function update(code: string, key?: string, r?: Room) {
    const tickets = list();
    const old = tickets.find((v) => v.code === code);
    if (r && old && old.version >= r.version) return true;
    const rest = tickets.filter((v) => v.code !== code);
    if (r && key) {
      const { control, version, phase, me, names, expires, winner } = r;
      rest.unshift({
        code,
        key,
        control,
        version,
        phase,
        me,
        names,
        expires,
        winner,
        turn: r.position?.turn ?? 0,
      });
    }
    // Never displace an active correspondence ticket for a new lobby.
    let kept = 0;
    return store(
      name,
      rest.filter((v) => v.phase !== "finished" || ++kept <= 32),
    );
  }
  // The first response to a join can be lost after the server takes the seat.
  // Retry the same invitation with the original credential.
  function pending(code: string) {
    const prior = read<{ code: string; key: string } | null>(
      name + ".pending",
      null,
    );
    if (
      prior?.code === code &&
      typeof prior.key === "string" &&
      keyPattern.test(prior.key)
    )
      return prior.key;
    const key = newKey();
    store(name + ".pending", { code, key });
    return key;
  }
  function clearPending(code: string) {
    if (read<{ code: string } | null>(name + ".pending", null)?.code === code)
      store(name + ".pending", null);
  }
  return { list, find, update, pending, clearPending };
}

export class RoomError extends Error {
  constructor(readonly status: number) {
    super(String(status));
  }
}
export async function send(
  id: string,
  code: string,
  key: string,
  op: string,
  fields: object,
  abort: AbortController,
  prior?: Room,
): Promise<Room> {
  const timeout = setTimeout(() => abort.abort(), 12000);
  try {
    const response = await fetch(endpoint + id + "/" + code, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ op, key, since: prior?.version, ...fields }),
      referrerPolicy: "no-referrer",
      redirect: "error",
      cache: "no-store",
      signal: abort.signal,
    });
    if (!response.ok) throw new RoomError(response.status);
    const r = (await response.json()) as Room & { unchanged?: boolean };
    if (
      !r ||
      !codePattern.test(r.code) ||
      (code !== "new" && r.code !== code) ||
      r.id !== id
    )
      throw new Error("Unexpected reply");
    if (r.unchanged) {
      if (!prior || r.code !== prior.code || r.version !== prior.version)
        throw new Error("Snapshot mismatch");
      return { ...prior, now: r.now };
    }
    // JSON cannot represent the unused intersections in a Morris board.
    if (Array.isArray(r.position?.b))
      r.position.b = r.position.b.map((v) => (v === null ? NaN : v));
    return r;
  } finally {
    clearTimeout(timeout);
  }
}
