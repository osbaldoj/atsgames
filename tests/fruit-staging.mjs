// A local adapter for both the website and iOS Simulator. No production traffic.
// Never accept an environment from a request. No credentials or IDs in output.
import { rankings, route } from "../worker/fruit-rankings.mjs";
import { createServer } from "node:http";
import assert from "node:assert/strict";
const host = "127.0.0.1";
const port = Number(process.env.FRUIT_PORT || 8877);
const origin = "http://" + host + ":" + port;
async function staging(url, opts) {
  if (opts.headers.UnityEnvironment) opts.headers.UnityEnvironment = "staging";
  const reply = await fetch(url, opts);
  if (process.env.FM_TRACE)
    console.log(new URL(url).hostname, reply.status, opts.method);
  return reply;
}
async function relay(body, cookie = "", headers = {}) {
  return rankings(
    new Request(origin + route, {
      method: "POST",
      body,
      headers: {
        ...headers,
        Cookie: cookie,
        "Content-Type": "application/json",
      },
    }),
    {},
    staging,
  );
}
function player() {
  let cookie = "";
  return async (data) => {
    const r = await relay(JSON.stringify(data), cookie);
    assert.equal(r.status, 200);
    cookie = r.headers.get("Set-Cookie").split(";")[0];
    return r.json();
  };
}
if (!process.argv.includes("--serve")) {
  const first = player(),
    observer = player();
  const board = "classic";
  const run = {
    score: 380,
    drops: 23,
    merges: 10,
    day: Math.floor(Date.now() / 86400000),
  };
  const previous = await first({ board, runs: { classic: run } });
  assert.equal(previous.own.score, run.score);
  const change = async (alias) => first({ board: null, alias });
  for (const alias of ["F1_es_0_0", "F1_bn_2_4"]) {
    const next = await change(alias);
    const after = await first({ board });
    assert.equal(after.alias, alias);
    assert.equal(after.own.score, previous.own.score);
    assert.equal(after.own.rank, previous.own.rank);
    const publicRow = (await observer({ board })).rows.find(
      (x) => x.rank === after.own.rank,
    );
    console.log("staging", next.name, publicRow);
    assert.equal(publicRow.name, next.name);
  }
} else {
  createServer(async (req, res) => {
    try {
      if (
        req.method === "GET" &&
        req.url.startsWith("/") &&
        !req.url.startsWith("//")
      ) {
        const asset = await fetch("http://127.0.0.1:8866" + req.url);
        res.setHeader(
          "Content-Type",
          asset.headers.get("Content-Type") || "application/octet-stream",
        );
        res.writeHead(asset.status).end(Buffer.from(await asset.arrayBuffer()));
        return;
      }
      if (
        req.url !== route ||
        req.method !== "POST" ||
        req.headers.host !== host + ":" + port ||
        (req.headers.origin && req.headers.origin !== origin)
      ) {
        res.writeHead(404).end();
        return;
      }
      let body = "";
      for await (const chunk of req) body += chunk;
      const reply = await relay(
        body,
        (req.headers.cookie || "").replace("orchard_qa=", "__Secure-fmh="),
      );
      // Only loopback uses a separate HTTP-only QA cookie.
      const cookie = reply.headers
        .get("Set-Cookie")
        ?.replace("__Secure-fmh=", "orchard_qa=")
        .replace("; Secure;", ";");
      if (cookie) res.setHeader("Set-Cookie", cookie);
      res.setHeader("Content-Type", "application/json");
      if (process.env.FM_TRACE)
        console.log("reply", reply.status, Boolean(req.headers.cookie));
      res.writeHead(reply.status).end(await reply.text());
    } catch {
      res.writeHead(500).end();
    }
  }).listen(port, host, () => console.log("staging relay ready", port));
}
