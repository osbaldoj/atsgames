import assert from "node:assert/strict";
import { FruitLinks } from "../worker/fruit-link.mjs";
import { rankings, route } from "../worker/fruit-rankings.mjs";
const rooms = new Map();
const env = {
  FRUIT_LINKS: {
    idFromName: (id) => id,
    get(id) {
      if (!rooms.has(id)) {
        const data = new Map();
        const storage = {
          get: async (k) =>
            structuredClone(
              Array.isArray(k)
                ? new Map(
                    k.filter((x) => data.has(x)).map((x) => [x, data.get(x)]),
                  )
                : data.get(k),
            ),
          put: async (k, v) => {
            for (const [a, b] of Object.entries(
              typeof k === "string" ? { [k]: v } : k,
            ))
              data.set(a, structuredClone(b));
          },
          delete: async (k) => data.delete(k),
          setAlarm: async () => {},
        };
        const room = new FruitLinks({ storage }, env);
        room.send = mock;
        rooms.set(id, room);
      }
      return {
        fetch: (url, init) => rooms.get(id).fetch(new Request(url, init)),
      };
    },
  },
};
const users = {
  phone: { name: "F1_es_0_0", classic: 212678, weekly: 1234, daily: 310 },
  web: { name: "F1_es_1_0", classic: 190246, weekly: 6700, daily: 210 },
  other: { name: "F1_es_2_0", classic: 12345, weekly: 1000, daily: 150 },
};
const sessions = new Map(Object.keys(users).map((id) => [id, id]));
async function mock(url, options) {
  if (url.includes("/authentication/")) {
    const { sessionToken } = JSON.parse(options.body);
    const userId = sessions.get(sessionToken);
    if (!userId) return Response.json({}, { status: 401 });
    sessions.delete(sessionToken);
    const renewed = crypto.randomUUID();
    sessions.set(renewed, userId);
    return Response.json({ userId, idToken: userId, sessionToken: renewed });
  }
  const id = options.headers.Authorization.split(" ")[1];
  const user = users[id];
  if (url.includes("/names/")) {
    if (options.method === "POST") user.name = JSON.parse(options.body).name;
    return Response.json({ name: user.name });
  }
  const board = url.match(/fruit_(\w+)\//)[1];
  if (options.method === "POST") user[board] = JSON.parse(options.body).score;
  const rows = Object.entries(users)
    .sort((a, b) => b[1][board] - a[1][board])
    .map(([playerId, u], rank) => ({
      playerId,
      playerName: u.name,
      score: u[board],
      rank,
    }));
  return Response.json(
    url.includes("?limit=")
      ? { results: rows }
      : rows.find((r) => r.playerId === id),
  );
}
export function client(key) {
  let cookie = "__Secure-fmh=" + key;
  return async (body, status = 200) => {
    const r = await rankings(
      new Request("https://atsgames.com" + route, {
        method: "POST",
        headers: { Cookie: cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ board: null, ...body }),
      }),
      env,
      mock,
    );
    cookie = r.headers.get("set-cookie")?.split(";")[0] ?? cookie;
    assert.equal(r.status, status);
    const result = await r.json();
    assert(
      !JSON.stringify(result).match(/sessionToken|userId|fm1\.|"key"|idToken/),
    );
    return result;
  };
}
