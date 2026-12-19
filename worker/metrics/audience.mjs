import { trusted, catalog, recorded } from "./collector.mjs";

// One atomic addition. No event log, token, geographic breakdown or joins to plays.
const add = `INSERT INTO audience_daily(day,game,device,starts,ends,exits,seconds)
 SELECT date('now'),?,?,?,?,?,? WHERE (SELECT value FROM settings WHERE key='enabled')='1'
 ON CONFLICT(day,game,device) DO UPDATE SET
 starts=starts+excluded.starts, ends=ends+excluded.ends,
 exits=exits+excluded.exits, seconds=seconds+excluded.seconds`;

function device(agent) {
  if (/ipad|tablet|android(?!.*mobile)/i.test(agent)) return "tablet";
  return /mobile|iphone|ipod/i.test(agent) ? "mobile" : "desktop";
}
const marks = new Set(["effective", "engaged", "early", "replay"]);
const milestone = `INSERT INTO sh_marks(day,game,device,kind,hits)
 SELECT date('now','+8 hours'),?,?,?,1 WHERE (SELECT value FROM settings WHERE key='enabled')='1'
 ON CONFLICT DO UPDATE SET hits=hits+1`;
function valid(data) {
  return (
    data &&
    Object.keys(data).length === 3 &&
    typeof data.game === "string" &&
    /^[a-z][a-z0-9-]{0,60}$/.test(data.game) &&
    (["start", "time", "end", "exit"].includes(data.kind) ||
      (marks.has(data.kind) && data.seconds === 0)) &&
    Number.isInteger(data.seconds) &&
    data.seconds >= 0 &&
    data.seconds <= 86400 &&
    (data.kind !== "start" || data.seconds === 0) &&
    (data.kind !== "time" || data.seconds > 0)
  );
}
const headers = { "Cache-Control": "private, no-store" };
const reply = (status) => new Response(null, { status, headers });

export async function audience(req, env) {
  const url = new URL(req.url);
  const automatic = !!(
    env.METRICS &&
    trusted(req, url) &&
    Array.isArray(env.AUDIENCE_MARKETS) &&
    env.AUDIENCE_MARKETS.includes(req.cf?.country)
  );
  if (req.method === "GET") return Response.json({ automatic }, { headers });
  if (
    !(
      automatic ||
      (env.METRICS &&
        trusted(req, url) &&
        req.headers.get("X-ATS-Totals") === "opt-in")
    ) ||
    req.method !== "POST" ||
    req.headers.get("Origin") !== url.origin ||
    req.headers.get("Content-Type") !== "application/json"
  )
    return reply(403);
  const size = Number(req.headers.get("Content-Length"));
  if (!(size > 0 && size <= 160)) return reply(413);
  try {
    const data = await req.json().catch(() => null);
    if (!valid(data)) return reply(400);
    const { game, kind, seconds } = data;
    if (!Object.hasOwn(await catalog(env, url), game)) return reply(400);
    if (!(await env.AUDIENCE_LIMIT.limit({ key: game })).success)
      return reply(429);
    if (marks.has(kind)) {
      await env.METRICS.prepare(milestone)
        .bind(game, device(req.headers.get("User-Agent") || ""), kind)
        .run();
      return reply(204);
    }
    const result = await env.METRICS.prepare(add)
      .bind(
        game,
        device(req.headers.get("User-Agent") || ""),
        +(kind === "start"),
        +(kind === "end"),
        +(kind === "exit"),
        seconds,
      )
      .run();
    return recorded(result);
  } catch {
    return reply(503);
  }
}
