// Player API only. No Unity service account, project secret, or player ID in the client.
import { readAlias } from "../arcade/fruit/aliases.mjs";
const project = "7cabcda2-5a4a-4a65-87bf-5c502fe91675";
const auth = "https://player-auth.services.api.unity.com/v1/authentication/";
const api =
  "https://leaderboards.services.api.unity.com/v1/projects/" +
  project +
  "/leaderboards/";
const cookie = "__Secure-fmh";
export const route = "/games/fruit-merge/ranking";
const boards = {
  classic: "fruit_classic",
  weekly: "fruit_weekly",
  daily: "fruit_daily",
};
const week = (day) => Math.floor((day + 3) / 7);
const valid = (board, run, today) => {
  if (!Object.hasOwn(boards, board) || !run) return false;
  const { day, score, merges, drops } = run;
  return (
    [day, score, merges, drops].every(Number.isSafeInteger) &&
    day > 0 &&
    day <= today &&
    (board !== "daily" || (day === today && drops <= 30)) &&
    (board !== "weekly" || week(day) === week(today)) &&
    drops > 0 &&
    drops <= 100000 &&
    merges > 0 &&
    merges <= drops + 6 &&
    score >= 10 * merges &&
    score <= 9000 * merges
  );
};
// Only display known, versioned keys, including for names written outside ATS.
const decode = (value) =>
  typeof value === "string" ? readAlias(value.replace(/#[0-9]+$/, "")) : null;
async function legacyAlias(id) {
  const bytes = new Uint8Array(
    await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(project + ":" + id),
    ),
  );
  const fruit = ["🍊", "🍐", "🍎", "🍓", "🍇", "🍑", "🍉", "🍒"][bytes[0] % 8];
  return (
    fruit +
    " " +
    Array.from(bytes.slice(1, 4), (n) => n.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}
const response = (data, status = 200, session) => {
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (session !== undefined)
    headers["Set-Cookie"] =
      cookie +
      "=" +
      encodeURIComponent(session) +
      "; Path=" +
      route +
      "; HttpOnly; Secure; SameSite=Strict; Max-Age=" +
      (session ? 31536000 : 0);
  return Response.json(data, { status, headers });
};
export async function rankings(request, env, send = fetch) {
  const { origin } = new URL(request.url);
  if (
    request.method !== "POST" ||
    request.headers.get("Content-Type") !== "application/json" ||
    (request.headers.has("Origin") && request.headers.get("Origin") !== origin)
  )
    return response({}, 403);
  if (
    env.ARCADE_LIMIT &&
    !(
      await env.ARCADE_LIMIT.limit({
        key: "fruit:" + request.headers.get("CF-Connecting-IP"),
      })
    ).success
  )
    return response({}, 429);
  if (Number(request.headers.get("Content-Length")) > 2048)
    return response({}, 413);
  const body = await request.text();
  if (body.length > 2048) return response({}, 413);
  const data = await Promise.resolve()
    .then(() => JSON.parse(body))
    .catch(() => null);
  if (!data || (data.board !== null && !Object.hasOwn(boards, data.board)))
    return response({}, 400);
  const choice = readAlias(data.alias);
  if (
    "alias" in data &&
    (!choice || data.board !== null || data.runs !== undefined)
  )
    return response({}, 400);
  const today = Math.floor(Date.now() / 86400000);
  const submissions = Object.entries(data.runs ?? {}).filter(([board, run]) =>
    valid(board, run, today),
  );
  let token;
  try {
    const sessionToken = decodeURIComponent(
      request.headers
        .get("Cookie")
        ?.split(/; */)
        .find((v) => v.startsWith(cookie + "="))
        ?.slice(cookie.length + 1) ?? "",
    );
    const signal = AbortSignal.timeout(9500);
    const login = await send(
      auth + (sessionToken ? "session-token" : "anonymous"),
      {
        method: "POST",
        headers: {
          ProjectId: project,
          UnityEnvironment: "production",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(sessionToken ? { sessionToken } : {}),
        signal,
      },
    );
    if (sessionToken && [400, 401].includes(login.status))
      return response({}, 401, "");
    if (!login.ok) throw Error("Authentication");
    const { userId, idToken, sessionToken: renewed } = await login.json();
    if (!userId || !idToken || !renewed) throw Error("Missing session");
    token = renewed;
    // Only retry transient reads. A write whose response was lost is checked
    // against the profile instead of issuing a second mutation.
    const query = async (url, options) => {
      if (options.method === "POST") return send(url, options);
      try {
        const r = await send(url, options);
        if (r.status < 500) return r;
        await r.body?.cancel();
      } catch (error) {
        if (signal.aborted) throw error;
      }
      return send(url, options);
    };
    const playerName = async (update) => {
      const endpoint =
        "https://social.services.api.unity.com/v1/names/" +
        encodeURIComponent(userId);
      const r = await query(endpoint + (update ? "" : "?autoGenerate=false"), {
        signal,
        headers: {
          Authorization: "Bearer " + idToken,
          "Content-Type": "application/json",
        },
        ...(update
          ? { method: "POST", body: JSON.stringify({ name: update.key }) }
          : {}),
      });
      const result = await r.json();
      if (!update && r.status === 404 && result.code === 33000) return null;
      if (!r.ok) throw Error("Player name unavailable");
      return decode(result.name);
    };
    if (choice) {
      const saved = await playerName(choice).catch(() => playerName());
      if (saved?.key !== choice.key) throw Error("Unconfirmed player name");
      return response(
        { ok: true, alias: saved.key, name: saved.name },
        200,
        token,
      );
    }
    const scores = async (board, path, score) => {
      const r = await query(api + boards[board] + "/scores" + path, {
        signal,
        headers: {
          Authorization: "Bearer " + idToken,
          "Content-Type": "application/json",
        },
        ...(score ? { method: "POST", body: JSON.stringify({ score }) } : {}),
      });
      const result = await r.json();
      if (!r.ok && result.code === 27009 && !score) return null;
      if (!r.ok) throw Error("Ranking unavailable");
      return result;
    };
    const mine = "/players/" + encodeURIComponent(userId);
    await Promise.all(
      submissions.map(([board, run]) => scores(board, mine, run.score)),
    );
    if (!data.board) return response({ ok: true }, 200, token);
    const [profile, top, own] = await Promise.all([
      playerName(),
      scores(data.board, "?limit=10"),
      scores(data.board, mine),
    ]);
    const name = profile?.name ?? (await legacyAlias(userId));
    const entry = async (row) => ({
      name:
        row.playerId === userId
          ? name
          : (decode(row.playerName)?.name ?? (await legacyAlias(row.playerId))),
      rank: row.rank + 1,
      score: row.score,
      me: row.playerId === userId,
    });
    return response(
      {
        ok: true,
        name,
        alias: profile?.key,
        rows: await Promise.all(top.results.map(entry)),
        own: own ? await entry(own) : null,
      },
      200,
      token,
    );
  } catch {
    return response({}, 503, token);
  }
}
