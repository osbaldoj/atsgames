export { FruitLinks } from "./fruit-link.mjs";
import { teamSlug } from "../meetings/team-path.mjs";
import { wheelRequest, wheelRoute } from "./meeting-wheels.mjs";
import { audience } from "./metrics/audience.mjs";
import { snakeRankings, snakeRoute } from "./snake-rankings.mjs";
import { collectionTitle, gameTitle } from "../arcade/metadata.mjs";
import { rankings, route as fruitRoute } from "./fruit-rankings.mjs";
import {community} from "./metrics/community.mjs";
import { collect, popular, expire } from "./metrics/collector.mjs";
import { retiredEntry } from "./arcade-entries.mjs";
import site from "../content/site.json" with { type: "json" };
import classics from "../arcade/classics/catalog.json" with { type: "json" };
import collections from "../arcade/collections.json" with { type: "json" };

const entryPaths = new Set(site.locales.map(({prefix}) => prefix ? "/" + prefix + "/" : "/"));
const translations = new Map([
  ...classics.map(([id,,en,es,summary,description])=>[id,[gameTitle(en,0),gameTitle(es,1),summary,description]]),
  ...collections.map(c=>[c.id,[collectionTitle(c,0),collectionTitle(c,1),...c.copy]])
]);
const escaped = value=>value.replaceAll("&","&amp;").replaceAll('"',"&quot;");
async function arcade(request,ASSETS) {
  const url = new URL(request.url);
  const language=request.headers.get("Accept-Language")?.split(/[;,]/)[0]??"";
  const jp=request.cf?.country==="JP" || /^ja(?:-|$)|-JP$/i.test(language);
  const localized=url.searchParams.get("lang")==="es" && translations.get(url.pathname.split("/")[2]);
  let asset=request;
  if((jp||localized)&&url.pathname.endsWith("/")){
    const headers=new Headers(request.headers);
    headers.delete("If-None-Match");
    headers.delete("If-Modified-Since");
    asset=new Request(request,{headers});
  }
  const response=await ASSETS.fetch(asset);
  if (response.status === 404 && ["GET", "HEAD"].includes(request.method)) {
    const redirect = await retiredEntry(url, ASSETS);
    if (redirect) return redirect;
  }
  const headers=new Headers(response.headers);
  headers.set("Content-Security-Policy", "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; frame-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'");
  if(!headers.get("Content-Type")?.startsWith("text/html")||response.status!==200)
    return new Response(response.body,{status:response.status,headers});
  headers.set("Cache-Control","private, no-cache");
  headers.append("Vary","Accept-Language");
  if(!jp&&!localized) return new Response(response.body,{headers});
  for(const key of ["Content-Length","Content-Encoding","ETag","Last-Modified"])headers.delete(key);
  if(request.method==="HEAD")return new Response(null,{headers});
  let html=await response.text();
  if(localized){
    const [en,es,summary,description]=localized;
    html=html.replace('<html lang="en">','<html lang="es">')
      .replaceAll(escaped(en),escaped(es))
      .replaceAll('content="'+escaped(summary)+'"','content="'+escaped(description)+'"')
      .replaceAll('<p>'+escaped(summary)+'</p>','<p>'+escaped(description)+'</p>');
  }
  // Only the generated HTML carries the public titles and search index.
  if(jp) {
    html=html.replace(/sudoku/gi,"Number Place");
    headers.set("X-Arcade-Naming","number-place");
  }
  return new Response(html,{headers});
}
export default {
  async scheduled(_event, env) {
    if (env.METRICS) {
      await expire(env.METRICS);
      await env.METRICS.prepare("DELETE FROM discovery WHERE day<date('now','-34 days')").run()
    }
  },
  async fetch(request, env, ctx) {
    const { ASSETS } = env;
    const { pathname } = new URL(request.url);
    if (pathname === wheelRoute) return wheelRequest(request, env);
    if (pathname === "/meetings" || pathname === "/meetings/" || teamSlug(pathname)) {
      const url = new URL(request.url);
      url.pathname = "/meetings/";
      const asset = await ASSETS.fetch(new Request(url, request));
      const headers = new Headers(asset.headers);
      headers.set("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
      headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
      headers.set("Cache-Control", "no-cache");
      return new Response(asset.body, { status: asset.status, headers });
    }
    if (pathname === snakeRoute) return snakeRankings(request,env);
    if (pathname === fruitRoute) return rankings(request,env);
    if (["/games/ratings","/games/discovery"].includes(pathname)) return community(request,env,ctx);
    if (pathname === "/games/audience") return audience(request, env);
    if (pathname === "/games/measure") return collect(request, env);
    if (pathname === "/games/popular" && request.method === "GET") {
      if (!env.METRICS || new URL(request.url).search) return Response.json([]);
      const cached = await caches.default.match(request);
      if (cached) return cached;
      const response = await popular(env);
      if (response.headers.has("Cache-Control")) ctx.waitUntil(caches.default.put(request,response.clone()));
      return response;
    }
    if (entryPaths.has(pathname) || (pathname.startsWith("/games/") && !pathname.startsWith("/games/previews/"))) {
      return arcade(request, ASSETS);
    }
    const range = request.headers.get("Range");
    const parts = request.method === "GET" && range?.match(/^bytes=(\d*)-(\d*)$/i);
    const isRange = parts && (parts[1] || parts[2]);
    let assetRequest = request;
    if (range) {
      const headers = new Headers(request.headers);
      headers.delete("Range");
      headers.delete("If-Range");
      assetRequest = new Request(request, { headers });
    }

    const asset = await ASSETS.fetch(assetRequest);
    if (asset.status !== 200 || !asset.headers.get("Content-Type")?.startsWith("video/mp4")) {
      return asset;
    }

    const headers = new Headers(asset.headers);
    headers.set("Accept-Ranges", "bytes");
    const validator = request.headers.get("If-Range");
    const matches = !validator || (!validator.startsWith("W/") &&
      (validator === headers.get("ETag") || validator === headers.get("Last-Modified")));
    if (!isRange || !matches) {
      return new Response(asset.body, { headers });
    }

    // The deploy check bounds the size of these local, web-optimized clips.
    const bytes = await asset.arrayBuffer();
    const size = bytes.byteLength;
    const start = parts[1] ? Number(parts[1]) : Math.max(0, size - Number(parts[2]));
    const end = parts[1] && parts[2] ? Math.min(Number(parts[2]), size - 1) : size - 1;
    if (start >= size || end < start) {
      headers.set("Content-Range", `bytes */${size}`);
      headers.set("Content-Length", "0");
      return new Response(null, { headers, status: 416 });
    }

    headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
    headers.set("Content-Length", String(end - start + 1));
    return new Response(bytes.slice(start, end + 1), { headers, status: 206 });
  },
};
