export const wheelRoute = "/meetings/wheels";
function reply(status, data = {}) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

// Keep the editing credential out of URL paths, query parameters and access logs.
export async function wheelRequest(request, env) {
  if (request.method !== "POST") return reply(405);
  if (
    request.headers.get("Origin") !== new URL(request.url).origin ||
    request.headers.get("Content-Type") !== "application/json"
  )
    return reply(403);
  if (!env.WHEELS) return reply(503);
  const size = Number(request.headers.get("Content-Length"));
  if (!size || size > 12500) return reply(413);
  const ip = request.headers.get("CF-Connecting-IP") || "local";
  if (
    env.SITE_LIMIT &&
    !(await env.SITE_LIMIT.limit({ key: "wheel:" + ip })).success
  )
    return reply(429);
  const data = await request.json().catch(() => null);
  if (!data || typeof data.key !== "string" || !/^[a-f0-9]{64}$/.test(data.key))
    return reply(400);
  const { action, key, version, sealed } = data;
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode("wheel:" + key),
  );
  const id = Array.from(new Uint8Array(hash), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  const db = env.WHEELS;
  try {
    if (action === "read") {
      const row = await db
        .prepare(
          "SELECT revision AS version, sealed FROM meeting_wheels WHERE id=?",
        )
        .bind(id)
        .first();
      return row ? reply(200, row) : reply(404);
    }
    if (!Number.isSafeInteger(version) || version < 0) return reply(400);
    if (action === "delete" && version > 0) {
      const deleted = await db
        .prepare("DELETE FROM meeting_wheels WHERE id=? AND revision=?")
        .bind(id, version)
        .run();
      return reply(deleted.meta.changes === 1 ? 200 : 409);
    }
    if (
      action !== "save" ||
      typeof sealed !== "string" ||
      !/^[-_a-zA-Z0-9]{40,12000}$/.test(sealed)
    )
      return reply(400);
    // A stale editor cannot overwrite a newer draw or recreate a deleted wheel.
    if (
      !version &&
      env.WHEEL_CREATE_LIMIT &&
      !(await env.WHEEL_CREATE_LIMIT.limit({ key: "wheel-create:" + ip }))
        .success
    )
      return reply(429);
    const statement =
      version === 0
        ? db
            .prepare(
              "INSERT INTO meeting_wheels (id,revision,sealed) VALUES (?,1,?) ON CONFLICT(id) DO NOTHING",
            )
            .bind(id, sealed)
        : db
            .prepare(
              "UPDATE meeting_wheels SET sealed=?, revision=revision+1 WHERE id=? AND revision=?",
            )
            .bind(sealed, id, version);
    const saved = await statement.run();
    return saved.meta.changes === 1
      ? reply(200, { version: version + 1 })
      : reply(409);
  } catch {
    return reply(503);
  }
}
