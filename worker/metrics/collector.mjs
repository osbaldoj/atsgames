import site from "../../content/site.json" with { type: "json" };
const hosts = new Set([
  new URL(site.domain).hostname,
  "www." + new URL(site.domain).hostname,
]);
const key = /^[a-f0-9]{32}$/;
const reply = (status) =>
  new Response(null, { status, headers: { "Cache-Control": "no-store" } });
const bounds = {
  seconds: 86400,
  load: 120000,
  fps: 240,
  stars: 5,
  revision: 10000,
  restart: 1,
};
const all = ["actor", "run", "game", "device", "state", ...Object.keys(bounds)];
export function valid(data) {
  return (
    !!data &&
    typeof data === "object" &&
    Object.keys(data).length === all.length &&
    all.every((k) => Object.hasOwn(data, k)) &&
    [data.run, data.actor].every((k) => typeof k === "string" && key.test(k)) &&
    typeof data.game === "string" &&
    /^[a-z][a-z0-9-]{0,60}$/.test(data.game) &&
    ["desktop", "mobile", "tablet"].includes(data.device) &&
    ["start", "end", "exit", "error", "failed"].includes(data.state) &&
    Object.entries(bounds).every(
      ([k, max]) => Number.isInteger(data[k]) && data[k] >= 0 && data[k] <= max,
    )
  );
}
export const insert = `INSERT INTO plays (run,actor,day,game,version,device,country,started,ended,abandoned,error,restart,seconds,load_ms,fps,stars,revision)
 SELECT ?,?,date('now'),?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE (SELECT value FROM settings WHERE key='enabled')='1'
 ON CONFLICT(run) DO UPDATE SET
 ended=max(plays.ended,excluded.ended),abandoned=max(plays.abandoned,excluded.abandoned),
 error=max(plays.error,excluded.error),seconds=max(plays.seconds,excluded.seconds),
 fps=excluded.fps,stars=excluded.stars,revision=excluded.revision
 WHERE plays.actor=excluded.actor AND plays.game=excluded.game AND plays.revision<excluded.revision`;
let manifest;
export async function catalog(env, url) {
  if (!manifest) {
    const res = await env.ASSETS.fetch(
      new Request(new URL("/games/bin/titles.json", url)),
    );
    if (!res.ok) throw new Error("Catalog unavailable");
    manifest = await res.json();
  }
  return manifest;
}
// A successful HTTP response may be a no-op (stop switch or stale revision).
// Confirm only a write that actually changed the destination row.
export function recorded(result) {
  return new Response(null, {
    status: 204,
    headers: { "Cache-Control": "no-store", "X-ATS-Recorded": result?.meta?.changes > 0 ? "1" : "0" },
  });
}
export function trusted(req, url) {
  return (
    hosts.has(url.hostname) &&
    url.protocol === "https:" &&
    !url.search &&
    req.headers.get("Sec-GPC") !== "1" &&
    req.headers.get("DNT") !== "1" &&
    !/atsreleasecheck|ats-qa|bot|crawler|spider|headless|playwright|curl|wget/i.test(
      req.headers.get("User-Agent") || "",
    )
  );
}
export async function collect(req, env) {
  const url = new URL(req.url);
  if (
    req.method !== "POST" ||
    !env.METRICS ||
    !trusted(req, url) ||
    req.headers.get("Origin") !== url.origin ||
    req.headers.get("Content-Type") !== "application/json"
  )
    return reply(403);
  const size = Number(req.headers.get("Content-Length"));
  if (!(size > 0 && size <= 512)) return reply(413);
  try {
    const data = await req.json().catch(() => null);
    if (!valid(data)) return reply(400);
    if (
      !(await env.ARCADE_LIMIT.limit({ key: data.actor })).success ||
      !(await env.SITE_LIMIT.limit({ key: "global" })).success
    )
      return reply(429);
    const titles = await catalog(env, url);
    if (!Object.hasOwn(titles, data.game)) return reply(400);
    const bytes = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(data.actor),
    );
    const actor = Array.from(new Uint8Array(bytes).slice(0, 16), (x) =>
      x.toString(16).padStart(2, "0"),
    ).join("");
    const {
      state,
      run,
      device,
      game,
      restart,
      seconds,
      load,
      fps,
      stars,
      revision,
    } = data;
    const country = /^[A-Z]{2}$/.test(req.cf?.country) ? req.cf.country : "XX";
    const result = await env.METRICS.prepare(insert)
      .bind(
        run,
        actor,
        game,
        titles[game].version,
        device,
        country,
        +(state !== "failed"),
        +(state === "end"),
        +(state === "exit"),
        +(state === "error" || state === "failed"),
        restart,
        seconds,
        load,
        fps,
        stars,
        revision,
      )
      .run();
    return recorded(result);
  } catch {
    return reply(503);
  }
}
export async function popular(env) {
  try {
    const { results } = await env.METRICS.prepare(
      `SELECT game FROM plays WHERE day>=date('now','-6 day') AND started=1 AND seconds>=5
 GROUP BY game HAVING count(distinct actor)>=10 ORDER BY count(distinct actor) DESC, game LIMIT 8`,
    ).all();
    return Response.json(
      results.map((x) => x.game),
      { headers: { "Cache-Control": "public, max-age=1800" } },
    );
  } catch {
    return Response.json([]);
  }
}

export async function expire(db) {
  await db.batch([
    ...["sh_marks", "sh_discovery", "sh_audience_daily"].map((table) =>
      db.prepare(
        "DELETE FROM " + table + " WHERE day<date('now','+8 hours','-34 days')",
      ),
    ),
    db.prepare(
      "DELETE FROM sh_traffic WHERE day<date('now','+8 hours','-89 days')",
    ),
    db.prepare("DELETE FROM round_times WHERE day<date('now','-34 days')"),
    db.prepare("DELETE FROM audience_daily WHERE day<date('now','-34 days')"),
    db.prepare("DELETE FROM plays WHERE day<date('now','-34 days')"),
    db.prepare("DELETE FROM traffic WHERE day<date('now','-89 days')"),
  ]);
}
