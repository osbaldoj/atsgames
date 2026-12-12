export default {
  async fetch(request, { ASSETS }) {
    if (new URL(request.url).pathname.startsWith("/games/")) {
      const response = await ASSETS.fetch(request);
      const headers = new Headers(response.headers);
      headers.set("Content-Security-Policy", "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; frame-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'");
      return new Response(response.body, {status:response.status,headers});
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
