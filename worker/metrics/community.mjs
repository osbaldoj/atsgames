import channels from "../../arcade/referrals.json" with { type: "json" };
import site from "../../content/site.json" with { type: "json" };
const hosts = [site.domain, site.domain.replace("://", "://www.")];
const events = new Set(
  "impression click detail start banner surprise search zero category filter sort favorite unfavorite vote revote continue device pad nav".split(
    " ",
  ),
);
const sources = new Set(
  "direct browse search category featured continue".split(" "),
);
const referralEvents = new Set([
  "referral_landing",
  "referral_start",
  "referral_surprise",
]);
function validEvent(name, source, game) {
  if (referralEvents.has(name))
    return (
      typeof source === "string" &&
      Object.hasOwn(channels, source) &&
      (name === "referral_landing" ? !game : !!game)
    );
  return events.has(name) && sources.has(source);
}
const respond = (status, body) =>
  new Response(body ? JSON.stringify(body) : null, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/json",
    },
  });
const stats = `SELECT game, count(*) count, round(avg(stars),2) avg, json_array(sum(stars=1),sum(stars=2),sum(stars=3),sum(stars=4),sum(stars=5)) bins FROM ratings`;
const decode = (r) => ({ ...r, bins: JSON.parse(r.bins) });
const publicScores = async (db, req, ctx) => {
  const cache = globalThis.caches?.default;
  const cached = await cache?.match(req);
  if (cached) return cached;
  const [ratings, plays] = await Promise.all([
    db.prepare(stats + " GROUP BY game").all(),
    db
      .prepare(
        `SELECT game,count(*) played,CASE WHEN count(distinct case when day>=date('now','-6 days') then actor end)>=10 THEN sum(day>=date('now','-6 days')) ELSE 0 END trend FROM plays WHERE started=1 AND seconds>=5 AND day>=date('now','-29 days') GROUP BY game HAVING count(distinct actor)>=10`,
      )
      .all(),
  ]);
  const out = Object.fromEntries(
    ratings.results.map((r) => [r.game, decode(r)]),
  );
  for (const row of plays.results) out[row.game] = { ...out[row.game], ...row };
  const response = Response.json(out, {
    headers: { "Cache-Control": "public, max-age=60" },
  });
  if (cache) ctx.waitUntil(cache.put(req, response.clone()));
  return response;
};
let catalog;
export async function community(req, env, ctx) {
  const db = env.METRICS,
    u = new URL(req.url),
    voting = u.pathname === "/games/ratings";
  if (!db || u.search) return respond(400);
  try {
    if (voting && req.method === "GET") return await publicScores(db, req, ctx);
    if (
      req.method !== "POST" ||
      !hosts.includes(u.origin) ||
      req.headers.get("Origin") !== u.origin ||
      req.headers.get("Content-Type") !== "application/json" ||
      /atsreleasecheck|ats-qa|bot|crawler|headless|playwright|curl|wget|spider/i.test(
        req.headers.get("User-Agent") || "",
      )
    )
      return respond(403);
    if (
      !voting &&
      (req.headers.get("Sec-GPC") === "1" || req.headers.get("DNT") === "1")
    )
      return respond(403);
    const len = Number(req.headers.get("Content-Length"));
    if (!(len > 0 && len <= 512)) return respond(413);
    const data = await req.json().catch(() => null);
    if (
      !data ||
      typeof data.game !== "string" ||
      !["desktop", "mobile", "tablet"].includes(data.device)
    )
      return respond(400);
    const { game, device, stars, actor, name, source, n, returning, filtered } =
      data;
    if (voting) {
      if (
        Object.keys(data).length !== 4 ||
        typeof actor !== "string" ||
        !/^([0-9a-f]{32})$/.test(actor) ||
        !Number.isInteger(stars) ||
        stars < 1 ||
        stars > 5
      )
        return respond(400);
    } else if (
      Object.keys(data).length !== 7 ||
      !validEvent(name, source, game) ||
      typeof returning !== "boolean" ||
      typeof filtered !== "boolean" ||
      !Number.isInteger(n) ||
      n < 0 ||
      n > 5000
    )
      return respond(400);
    const limiter = voting ? env.VOTE_LIMIT : env.DISCOVERY_LIMIT;
    if (
      !(
        await limiter.limit({
          key: req.headers.get("CF-Connecting-IP") || "guest",
        })
      ).success
    )
      return respond(429);
    if (!catalog) {
      const response = await env.ASSETS.fetch(
        new Request(new URL("/games/bin/titles.json", u)),
      );
      if (!response.ok) return respond(503);
      catalog = await response.json();
    }
    if ((game || voting) && !Object.hasOwn(catalog, game)) return respond(400);
    if (!voting) {
      await db
        .prepare(
          `INSERT INTO discovery(day,game,device,source,filtered,returning_player,event,detail)
SELECT date('now'),?,?,?,?,?,?,? WHERE (SELECT value FROM settings WHERE key='enabled')='1'
ON CONFLICT DO UPDATE SET hits=hits+1`,
        )
        .bind(game, device, source, +filtered, +returning, name, n)
        .run();
      return respond(204);
    }
    const hash = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(game + ":" + actor),
    );
    const voter = Array.from(new Uint8Array(hash), (v) =>
      v.toString(16).padStart(2, "0"),
    ).join("");
    await db
      .prepare(
        `INSERT INTO ratings(game,voter,stars,version,device,day) VALUES(?,?,?,?,?,date('now'))
ON CONFLICT(game,voter) DO UPDATE SET stars=excluded.stars,version=excluded.version,device=excluded.device,day=excluded.day WHERE ratings.stars<>excluded.stars`,
      )
      .bind(game, voter, stars, catalog[game].version, device)
      .run();
    return respond(
      200,
      decode(
        await db
          .prepare(stats + " WHERE game=? GROUP BY game")
          .bind(game)
          .first(),
      ),
    );
  } catch {
    return respond(503);
  }
}
