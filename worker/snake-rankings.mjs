import { modes, replay, version, maxReplay } from "../arcade/snake/rules.ts";
export const snakeRoute = "/games/snake/ranking";
const cookie = "__Secure-atsSnake";
const result = (data, status = 200, session) => {
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (session)
    headers["Set-Cookie"] =
      cookie +
      "=" +
      session +
      "; Path=" +
      snakeRoute +
      "; HttpOnly; Secure; SameSite=Strict; Max-Age=31536000";
  return Response.json(data, { status, headers });
};
async function playerKey(token) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode("snake:" + token),
  );
  return Array.from(new Uint8Array(hash), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
const alias = (key) => "🐍 " + key.slice(0, 8).toUpperCase();
export async function snakeRankings(request, env) {
  if (
    request.method !== "POST" ||
    request.headers.get("Origin") !== new URL(request.url).origin ||
    request.headers.get("Content-Type") !== "application/json"
  )
    return result({}, 403);
  if (!env.METRICS) return result({}, 503);
  if (
    env.ARCADE_LIMIT &&
    !(
      await env.ARCADE_LIMIT.limit({
        key: "snake:" + request.headers.get("CF-Connecting-IP"),
      })
    ).success
  )
    return result({}, 429);
  const max = maxReplay + 256;
  if (+request.headers.get("Content-Length") > max) return result({}, 413);
  const raw = await request.text();
  if (raw.length > max) return result({}, 413);
  const data = await Promise.resolve()
    .then(() => JSON.parse(raw))
    .catch(() => null);
  if (
    data?.consent !== true ||
    !Number.isInteger(data.mode) ||
    !modes[data.mode] ||
    data.version !== version
  )
    return result({}, 400);
  const run = data.run;
  if (
    run !== undefined &&
    (!run || run.mode !== data.mode || !(run.score > 0) || !replay(run, true))
  )
    return result({}, 422);
  const previous = request.headers
    .get("Cookie")
    ?.split(/;\s*/)
    .find((c) => c.startsWith(cookie + "="))
    ?.slice(cookie.length + 1);
  const token =
    previous && /^[a-f0-9-]{36}$/.test(previous)
      ? previous
      : crypto.randomUUID();
  const key = await playerKey(token),
    board = version + ":" + modes[data.mode].id;
  const sql = (text, ...args) => env.METRICS.prepare(text).bind(board, ...args);
  try {
    const tasks = [];
    if (run)
      tasks.push(
        sql(
          "INSERT INTO snake_scores(board,player,score) VALUES(?,?,?) ON CONFLICT(board,player) DO UPDATE SET score=excluded.score WHERE excluded.score>snake_scores.score",
          key,
          run.score,
        ),
      );
    tasks.push(
      sql(
        "SELECT player,score FROM snake_scores WHERE board=? ORDER BY score DESC,player LIMIT 10",
      ),
      sql(
        "SELECT score,1+(SELECT COUNT(*) FROM snake_scores b WHERE b.board=a.board AND b.score>a.score) AS rank FROM snake_scores a WHERE board=? AND player=?",
        key,
      ),
    );
    const batch = await env.METRICS.batch(tasks);
    const own = batch.at(-1).results[0] ?? null;
    let rank = 1,
      prior = 0;
    const rows = batch.at(-2).results.map(({ player, score }, i) => {
      if (score !== prior) rank = i + 1;
      prior = score;
      return { rank, name: alias(player), score, me: player === key };
    });
    return result(
      { ok: true, name: alias(key), rows, own, mode: data.mode },
      200,
      token,
    );
  } catch {
    return result({}, 503);
  }
}
