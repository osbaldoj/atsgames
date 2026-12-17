// The public route never forwards caller-supplied RPC fields to a Durable Object.
// A short-lived code selects a room. Only a verified Unity session can act in it.
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ttl = 10 * 60 * 1000;
const secret = () => crypto.randomUUID().replaceAll("-", "");
export const newCode = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(12)),
    (n) => alphabet[n % 32],
  ).join("");
const validCode = /^[A-HJ-NP-Z2-9]{12}$/;
export const linkedCookie = /^fm1\.([a-f0-9]{64})\.([a-f0-9]{32})$/;
export async function digest(s) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(s),
  );
  return Array.from(new Uint8Array(bytes), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
export async function rpc(env, id, body) {
  const ns = env.FRUIT_LINKS;
  const result = await ns
    .get(ns.idFromName(id))
    .fetch("https://internal/", { method: "POST", body: JSON.stringify(body) });
  if (!result.ok) throw Error("Pairing unavailable");
  return result.json();
}
export async function roomId(code) {
  if (typeof code !== "string" || !validCode.test(code))
    throw Error("Invalid code");
  return digest("fruit:" + code);
}
export const registry = "retired-fruit-profiles";
export class FruitLinks {
  constructor(ctx, env) {
    this.db = ctx.storage;
    this.env = env;
    this.tail = Promise.resolve();
  }
  async alarm() {
    const pending = await this.db.get("invite");
    if (pending && pending.expires <= Date.now())
      await this.db.delete("invite");
  }
  async fetch(req) {
    const data = await req.json();
    // Serialise rotation of the single-use Unity token per linked pair only.
    const task = this.tail.then(() => this.handle(data));
    this.tail = task.catch(() => {});
    return Response.json(await task);
  }
  async handle(data) {
    const { op, who } = data;
    const db = this.db;
    if (op === "hide") {
      await db.put("old:" + who, true);
      return {};
    }
    if (op === "hidden") {
      const ids = await db.get(data.keys.map((key) => "old:" + key));
      return data.keys.map((key) => ids.has("old:" + key));
    }
    if (op === "rank") {
      const account = await db.get("account");
      const hash = await digest(data.key);
      if (!account || !account.devices.includes(hash)) return { status: 401 };
      const { rankings, route } = await import("./fruit-rankings.mjs");
      const request = new Request("https://atsgames.com" + route, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data.payload),
      });
      const update = async (token) => {
        account.token = token;
        await db.put("account", account);
      };
      const res = await rankings(
        request,
        { FRUIT_LINKS: this.env.FRUIT_LINKS },
        this.send ?? fetch,
        { token: account.token, update },
      );
      // If the browser never finishes, return the authenticated iPhone to
      // its original single-device mode so the next invitation can start.
      const abandoned =
        account.devices.length === 1 &&
        !((await db.get("invite"))?.expires > Date.now());
      if (abandoned && res.ok) {
        await db.delete("account");
        return {
          status: res.status,
          result: await res.json(),
          single: account.token,
        };
      }
      return {
        status: res.status,
        result: { ...(await res.json()), linked: true },
      };
    }
    if (op === "open") {
      if ((await db.get("account")) || (await db.get("invite")))
        return { error: true };
      const expires = Date.now() + ttl;
      await db.setAlarm(expires);
      await db.put("invite", { owner: who, expires, name: data.name });
      return { expires };
    }
    const invite = await db.get("invite");
    if (!invite || invite.expires <= Date.now()) return { error: true };
    if (op === "join") {
      if (who === invite.owner || (invite.guest && invite.guest !== who))
        return { error: true };
      if (invite.ready) return { match: invite.match, name: invite.name };
      invite.guest = who;
      invite.profile = data.profile;
      invite.match = secret().slice(0, 6).toUpperCase();
      await db.put("invite", invite);
      return { match: invite.match, name: invite.name };
    }
    if (op === "finish" && who === invite.guest) {
      if (!invite.ready) return { wait: true };
      const account = await db.get("account");
      const key = secret();
      await rpc(this.env, registry, { op: "hide", who });
      account.devices.push(await digest(key));
      await db.put("account", account);
      await db.delete("invite");
      return { key };
    }
    if (who !== invite.owner || invite.ready) return { error: true };
    if (op === "cancel") {
      await db.delete("invite");
      return { cancelled: true };
    }
    if (!invite.guest) return { wait: true };
    if (op === "review")
      return {
        match: invite.match,
        name: invite.profile.name,
        best: invite.profile.scores.classic,
      };
    if (data.match !== invite.match) return { error: true };
    if (op === "snapshot") return { profile: invite.profile };
    if (op === "activate") {
      const key = secret();
      invite.ready = true;
      invite.expires = Date.now() + ttl;
      await db.setAlarm(invite.expires);
      await db.put({
        account: { devices: [await digest(key)], token: data.token },
        invite,
      });
      return { key };
    }
    return { error: true };
  }
}
