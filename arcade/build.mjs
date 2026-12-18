import { arcadePath, pageData, siteName, homeCover, homeMetadata, collectionTitle, gameTitle } from "./metadata.mjs";
import {design} from "./catalog/build.mjs";
import { build } from "esbuild";
import { indexEntries, indexPath } from "../worker/arcade-entries.mjs";
import * as fs from "node:fs/promises";
import { createHash } from "node:crypto";
import sharp from "sharp";
const read = (path) => fs.readFile(path, "utf8");
const weights = JSON.parse(await read("arcade/kit/type.json"));
const typeScale = Object.entries(weights)
  .map(([name, value]) => `--weight-${name}: ${value};`)
  .join(" ");
// A static font face must declare the weight of the bundled file.
const displayFace = `@font-face {
  font-family: Race;
  src: url(display.woff2);
  font-weight: ${weights.display};
  font-style: italic;
  font-display: swap;
}`;
const root = process.argv[2] + "/games";
const games = JSON.parse(await read("arcade/catalog.json")).filter(
  (g) => g.status === "live",
);
const sources = JSON.parse(await read("arcade/releases.json"));
for (const source of sources) {
  if (!/^[a-z0-9-]+$/.test(source)) throw Error("Invalid game folder");
  const g = JSON.parse(await read("arcade/" + source + "/listing.json"));
  games.push({ offline: true, ...g, source, status: "live" });
}
const collections = JSON.parse(await read("arcade/collections.json"));
const visibility = JSON.parse(await read("arcade/catalog/visibility.json"));
const unlisted = new Set(visibility.unlisted);
const boardModes = JSON.parse(await read("arcade/boards/manifest.json"));
const classics = JSON.parse(await read("arcade/classics/catalog.json"));
const classicThemes = new Map();
const needsCapture = (g) => g.classic || g.family === "quick";
const capture =
  process.env.ATS_CAPTURE === "1" && process.argv[2] === "dist-preview";
for (const [
  id,
  group,
  en,
  es,
  desc,
  summary,
  players,
  engine = id,
  { aliases, subtitle, mode, version, controls, theme } = {},
] of classics) {
  const genre = {
    board: ["Board", "Tablero"],
    cards: ["Cards", "Cartas"],
    numbers: ["Numbers", "Números"],
    puzzles: ["Puzzles", "Ingenio"],
  }[group];
  if (theme) {
    if (!/^[a-z][a-z0-9-]+$/.test(theme)) throw Error("Invalid classic theme");
    classicThemes.set(id, theme);
  }
  if (!genre || !/^[a-z][a-z0-9-]+$/.test(engine))
    throw Error("Invalid classic");
  games.push({
    id,
    source: "classics",
    engine,
    aliases,
    subtitle,
    mode,
    version,
    classic: true,
    opponent: boardModes[id] ? true : undefined,
    title: en,
    names: [en, es],
    genre,
    category: group,
    players,
    inputs: ["touch", "mouse", "keyboard"],
    status: "live",
    offline: true,
    readySelector: ".tabletop",
    description: [desc, summary],
    controls: controls ?? (
      group === "cards"
        ? id === "card-run"
          ? [
              "Tap a neighboring rank. Finish plays a winning run.",
              "Toca un valor consecutivo. Terminar juega una secuencia ganadora.",
            ]
          : [
              "Drag or tap to move. Double-click or double-tap for a quick move. Finish appears when the board can be cleared.",
              "Arrastra o toca para mover. Haz doble clic o doble toque para una jugada rápida. Terminar aparece cuando ya puedes ganar.",
            ]
        : [
            "Tap or use arrows and Enter. Open Rules for this variant.",
            "Toca o usa flechas e Intro. Consulta Reglas para esta variante.",
          ]),
    cover: id + "-cover.webp",
    shots: [1, 2, 3].map((n) => id + "-" + n + ".webp"),
  });
}
const featured = JSON.parse(await read("arcade/featured.json"));
for (const [rank, id] of featured.entries()) {
  const game = games.find((g) => g.id === id);
  if (!game) throw Error("Missing featured title " + id);
  game.feature = rank + 1;
}
const seen = new Set(["main", "bin", "art", ...collections.map((c) => c.id)]);
for (const g of games) {
  if (
    seen.has(g.id) ||
    ![g.id, g.source].every((x) => /^[a-z][a-z0-9-]+$/.test(x))
  )
    throw Error("Invalid or duplicate game ID");
  seen.add(g.id);
  if (
    !g.readySelector ||
    !g.controls ||
    !g.category ||
    g.shots.length !== 3 ||
    ![g.title, ...g.genre, ...g.description].every(
      (x) => x && !/[<>]/.test(x),
    ) ||
    g.description.length !== 2 ||
    g.genre.length !== 2
  )
    throw Error("Missing bilingual listing or captures: " + g.id);
}
const output = await build({
  entryPoints: {
    main: "arcade/main.ts",
    opponent: "arcade/boards/worker.ts",
    ...Object.fromEntries(
      games.map((g) => [
        g.id,
        g.opponent
          ? "arcade/boards/game.ts"
          : g.classic
            ? "arcade/classics/rules/" + g.engine + ".ts"
            : "arcade/" + g.source + (g.standalone ? "/game.js" : "/game.ts"),
      ]),
    ),
  },
  bundle: true,
  format: "esm",
  target: "es2022",
  outdir: root + "/bin",
  loader: { ".webp": "file", ".woff2": "file" },
  entryNames: "[name]-[hash]",
  splitting: true,
  minify: true,
  metafile: true,
  legalComments: "eof",
  define: {
    __ROOMS__: String(process.env.ATS_ROOMS === "1"),
    __QA__: String(
      process.env.ATS_QA === "1" && process.argv[2] === "dist-preview",
    ),
  },
});
const files = output.metafile.outputs;
const entry = (name) =>
  Object.keys(files).find(
    (key) => key.startsWith(root + "/bin/" + name + "-") && key.endsWith(".js"),
  );
const deps = (file) => [
  file,
  ...files[file].imports.flatMap((i) => deps(i.path)),
];
const url = (path) => path.slice(process.argv[2].length);
const save = (path, data) =>
  fs.writeFile(
    root + "/" + path,
    typeof data === "string" ? data : JSON.stringify(data),
  );
const manifest = {
  name: siteName,
  short_name: siteName,
  start_url: "/games/",
  scope: "/games/",
  display: "standalone",
  background_color: "#0b0c10",
  theme_color: "#0b0c10",
  icons: [],
};
for (const size of [180, 192, 512]) {
  const src = Buffer.from(
    `<svg width="512" height="512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#0b0c10"/><circle cx="256" cy="250" r="118" fill="none" stroke="#ff6a32" stroke-width="24"/><ellipse cx="256" cy="272" rx="189" ry="34" fill="none" stroke="#ff8a43" stroke-width="18"/><path d="M140 250a116 116 0 0 1 232 0v19H140" fill="#0b0c10"/><path d="M229 181l102 59-102 59z" fill="#fff"/></svg>`,
  );
  const name = "icon-" + size + ".png";
  await sharp(src)
    .resize(size)
    .png()
    .toFile(root + "/" + name);
  manifest.icons.push({
    src: name,
    sizes: size + "x" + size,
    type: "image/png",
    purpose: size === 512 ? "any maskable" : "any",
  });
}
await save("app.webmanifest", manifest);
await fs.mkdir(root + "/art", { recursive: true });
await fs.copyFile("arcade/art/" + homeCover, root + "/art/" + homeCover);
for (const g of games) {
  const local = sources.includes(g.source);
  const copy = async (file) => {
    if (!/^[a-z0-9-]+[.]webp$/.test(file))
      throw Error("Unapproved artwork path");
    const unique = local ? g.id + "-" + file : file;
    if (capture && needsCapture(g)) return unique;
    await fs.copyFile(
      "arcade/" +
        (g.classic ? "classics/captures" : local ? g.source : "art") +
        "/" +
        file,
      root + "/art/" + unique,
    );
    return unique;
  };
  g.cover = await copy(g.cover);
  g.shots = await Promise.all(g.shots.map(copy));
  const theme = classicThemes.get(g.id);
  const styleSource = theme ? "classics/" + theme : g.family === "quick" ? g.family : g.source;
  let css = await read("arcade/" + styleSource + "/style.css").catch((e) => {
    if (theme || e.code !== "ENOENT") throw e;
  });
  if (g.opponent) {
    for (const file of [
      "style",
      "puzzles/style",
      "chess/style",
      "dots/style",
      "marks/style",
      "backgammon/style",
      ...(process.env.ATS_ROOMS === "1" ? ["online/style"] : []),
    ])
      css += "\n" + (await read("arcade/boards/" + file + ".css"));
  }
  if (css) {
    const name =
      (g.opponent ? "boards" : needsCapture(g) && !theme ? styleSource : g.mode?.parent ?? g.id) +
      "-" +
      createHash("sha256").update(css).digest("hex").slice(0, 10) +
      ".css";
    await save("bin/" + name, css);
    g.css = "/games/bin/" + name;
  }
}
for (const [family, file, local] of [
  ["@fontsource-variable/inter", "inter-latin-wght-normal", "interface"],
  [
    "@fontsource/barlow-condensed",
    `barlow-condensed-latin-${weights.display}-italic`,
    "display",
  ],
  [
    "@fontsource-variable/space-grotesk",
    "space-grotesk-latin-wght-normal",
    "sans",
  ],
]) {
  await fs.copyFile(
    "node_modules/" + family + "/files/" + file + ".woff2",
    root + "/" + local + ".woff2",
  );
  await fs.copyFile(
    "node_modules/" + family + "/LICENSE",
    root + "/" + local + "-license.txt",
  );
}
const options = JSON.parse(await read("arcade/catalog/options.json"));
const colors = Object.entries(options.genres).map(([id,values])=>'.catalog [data-genre="'+id+'"]{--tone:'+values[2]+'}').join("\n");
await save(
  "style.css",
  [
    `:root { ${typeScale} }`,
    displayFace,
    colors,
    await read("arcade/style.css"),
    await read("arcade/kit/measurement.css"),
    await read("arcade/catalog/style.css"),
  ].join("\n"),
);
const shell = [
  "/games/",
  ...new Set(deps(entry("main")).map(url)),
  ...[
    "app.webmanifest",
    "icon-180.png",
    "icon-192.png",
    "icon-512.png",
    "style.css",
    "display.woff2",
    "sans.woff2",
    "interface.woff2",
  ].map((n) => "/games/" + n),
];
await design(root,shell);
const enginePath = "engines/sf19";
await fs.cp("arcade/" + enginePath, root + "/" + enginePath, {
  recursive: true,
});
for (const g of games) {
  const path = entry(g.id),
    group = [
      ...new Set([
        ...deps(path),
        ...(g.opponent ? deps(entry("opponent")) : []),
      ]),
    ];
  if (g.opponent) g.brain = url(entry("opponent"));
  g.url = url(path);
  g.assets = ["/games/" + g.id + "/", ...group.map(url)];
  g.bytes = group.reduce((n, p) => n + files[p].bytes, 0);
  if (g.bytes > 15 * 1024 * 1024)
    throw Error("Game exceeds initial size target: " + g.id);
  if (g.css) g.assets.push(g.css);
  // A standalone game has its own document, outside the Arcade runtime.
  // Keep the catalog detail as assets[0] for the offline navigation handler.
  if (g.standalone) {
    if (!g.css || g.mode || g.classic) throw Error("Invalid standalone listing: " + g.id);
    g.playPath = g.assets[0] + "play/";
    const html = (await read("arcade/" + g.source + "/index.html"))
      .replace("$module", g.url)
      .replace("$style", g.css);
    await fs.mkdir(process.argv[2] + g.playPath, { recursive: true });
    await fs.writeFile(process.argv[2] + g.playPath + "index.html", html);
    g.assets.push(g.playPath);
    delete g.standalone;
  }
  if (g.id === "chess")
    for (const file of (await fs.readdir(root + "/" + enginePath)).sort())
      g.assets.push("/games/" + enginePath + "/" + file);
  delete g.source;
  delete g.engine;
  if (capture && needsCapture(g)) {
    g.shots = [];
    g.cover = games[0].cover;
    continue;
  }
  g.assets.push(...g.shots.map((n) => "/games/art/" + n));
  g.thumbnail = g.id + "-tile.webp";
  const artwork = root+"/art/"+g.cover
  g.small=g.id+"-mini.webp"
  await sharp(artwork).resize(300,150).webp({quality:81}).toFile(root+"/art/"+g.small)
  await sharp(artwork)
    .resize({ width: 520, withoutEnlargement: true })
    .webp({ quality: 80 })
    .toFile(root + "/art/" + g.thumbnail);
  g.assets.push("/games/art/" + g.cover);
  g.downloadBytes = (
    await Promise.all(
      g.assets
        .slice(1)
        .map(async (file) => (await fs.stat(process.argv[2] + file + (file.endsWith("/") ? "index.html" : ""))).size),
    )
  ).reduce((a, b) => a + b, 0);
  if (!unlisted.has(g.id)) shell.push("/games/art/" + g.thumbnail);

  delete g.source;
}
// Index all playable entries before alternate modes are folded into parents.
await fs.writeFile(process.argv[2] + indexPath, JSON.stringify(indexEntries(games)));
// Each playable mode keeps its own module and save ID. Only the parent is listed.
const playable = games.filter((g) => !g.mode?.parent);
const byId = new Map(games.map(g => [g.id,g]));
const catalog = playable.filter(g => !unlisted.has(g.id));
const visible = new Set(catalog.map(g => g.id));
for (const id of unlisted)
  if (!byId.has(id) || byId.get(id).mode)
    throw Error("Invalid unlisted title: " + id);
for (const id of [...options.featured, ...options.order, ...featured])
  if (!visible.has(id)) throw Error("Invalid pick: " + id);
if (visibility.closedCollections.some(id => seen.has(id) || !/^[a-z0-9-]+$/.test(id)))
  throw Error("Invalid collection redirect");
await fs.writeFile(process.argv[2]+"/_redirects", visibility.closedCollections.flatMap(id =>
  ["/games/"+id+" /games/ 302", "/games/"+id+"/ /games/ 302"]).join("\n")+"\n");
await fs.writeFile(root + "/bin/titles.json",JSON.stringify(Object.fromEntries(playable.map(g=>[g.id,{title:g.title,version:String(g.version ?? "1.0"),listed:visible.has(g.id)}]))))
for (const child of games.filter((g) => g.mode?.parent)) {
  const parent = catalog.find((g) => g.id === child.mode.parent);
  if (
    !parent?.mode ||
    parent.category !== child.category ||
    parent.css !== child.css
  )
    throw Error("Invalid mode parent: " + child.id);
  const modeOf = ({ id, url, mode: { key, label }, cover, shots, controls, description, thumbnail }) => ({
    controls, description, thumbnail,
    id,
    url,
    key,
    label,
    cover,
    shots,
  });
  parent.modes ??= [modeOf(parent)];
  if (parent.modes.some((m) => m.key === child.mode.key))
    throw Error("Duplicate mode");
  parent.modes.push(modeOf(child));
  parent.aliases = [
    ...new Set([...(parent.aliases ?? []), ...(child.aliases ?? [])]),
  ];
  const extra = child.assets
    .slice(1)
    .filter((file) => !parent.assets.includes(file));
  parent.assets.push(...extra);
  for (const file of extra)
    if (!capture)
      parent.downloadBytes += (await fs.stat(process.argv[2] + file)).size;
}
const site = JSON.parse(await read("content/site.json"));
const encode = (value) =>
  value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<","&lt;");
const template = await read("arcade/page.html");
const searchAliases = JSON.parse(await read("arcade/aliases.json"));
const editorial = JSON.parse(await read("arcade/discovery.json"));
const schedule = JSON.parse(await read("arcade/daily.json"));
for (const group of [...schedule.groups, schedule.extras])
  for (const item of group)
    if (!editorial[item.id]?.seeded || !catalog.some((g) => g.id === item.id))
      throw Error("Invalid schedule");
const editions = JSON.parse(await read("arcade/editions.json"));
const releaseOrder = new Map();
for (const edition of editions) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(edition.date))
    throw Error("Bad release date");
  for (const id of edition.games) {
    if (!byId.has(id) || releaseOrder.has(id))
      throw Error("Invalid release " + id);
    releaseOrder.set(id, {
      added: edition.date,
      releaseOrder: releaseOrder.size + 1,
    });
  }
}
const videos = await fs.readdir("arcade/previews").catch(() => []);
await fs.mkdir(root + "/previews", { recursive: true });
async function copyPreview(id) {
  const file = id + ".mp4";
  if (capture || !videos.includes(file)) return;
  const source = "arcade/previews/" + file;
  if ((await fs.stat(source)).size > 1024 * 1024)
    throw Error("Preview exceeds budget: " + file);
  await fs.copyFile(source, root + "/previews/" + file);
  return "/games/previews/" + file;
}
for (const game of playable) {
  const info = editorial[game.id];
  if (
    !info?.tags?.length ||
    !["board", "canvas", "webgl2"].includes(info.engine) ||
    info.similar?.some(
      (id) => id === game.id || !byId.has(id),
    )
  )
    throw Error("Bad discovery row: " + game.id);
  Object.assign(game, info, releaseOrder.get(game.id));
  // A related title may now be a mode, a private bookmark or the current game.
  game.similar = [...new Set((info.similar ?? []).map(id => byId.get(id).mode?.parent ?? id))]
    .filter(id => id !== game.id && visible.has(id));
  game.aliases = [
    ...new Set([...(game.aliases ?? []), ...(searchAliases[game.id] ?? [])]),
  ];
  game.local = game.players === 2 && !!(game.classic || info.local);
  game.hubs = collections
    .filter(
      (h) =>
        (!h.latest || game.added === editions[0]?.date) &&
        (!h.members || h.members.includes(game.id)) &&
        (!h.classic || game.classic) &&
        (!h.original || !game.classic) &&
        (!h.daily ||
          schedule.groups.some((group) =>
            group.some((task) => task.id === game.id),
          )) &&
        (!h.pace || h.pace === game.pace) &&
        (!h.category || game.category === h.category) &&
        (!h.categories || h.categories.includes(game.category)) &&
        (!h.local || game.local) &&
        (!h.offline || game.offline),
    )
    .map((h) => h.id);
  if (unlisted.has(game.id)) game.hubs = [];
  game.preview = await copyPreview(game.id);
  for (const mode of game.modes ?? [])
    if (mode.id !== game.id) mode.preview = await copyPreview(mode.id);
}
const hubs = collections.map(({ id, names, searchNames, copy, picks, members: curated }) => {
  const members = catalog.filter((g) => g.hubs.includes(id));
  if (
    !members.length ||
    curated?.some((key) => !members.some((g) => g.id === key)) ||
    picks?.some((key) => !members.some((g) => g.id === key))
  )
    throw Error("Invalid collection " + id);
  return {
    id,
    title: names[0],
    searchNames,
    names,
    description: copy,
    cover: (members.find((g) => g.id === picks?.[0]) ?? members[0]).cover,
  };
});
const homeEditions = site.locales.map(({ code, prefix }) => ({
  code,
  path: prefix ? "/" + prefix + "/" : "/",
  index: code === "es" ? 1 : 0,
}));
const primary = homeEditions.find((e) => e.code === site.defaultLocale);
const searchCopy = JSON.parse(await read("arcade/catalog/search-copy.json"));
for (const g of catalog) {
  const copy = searchCopy[g.id];
  if (!copy) continue;
  if (
    ![copy.title, copy.tip, copy.description ?? g.description].every(
      (pair) => pair.length === homeEditions.length && pair.every(Boolean),
    )
  )
    throw Error("Incomplete search copy: " + g.id);
  g.searchNames = copy.title;
  g.tip = copy.tip;
  if (copy.description) {
    g.description = copy.description;
    const defaultMode = g.modes?.find((m) => m.id === g.id);
    if (defaultMode) defaultMode.description = g.description;
  }
}
const encodeData = (value) =>
  JSON.stringify(value)
    .replaceAll("&", "&amp;")
    .replaceAll("'", "&#39;")
    .replaceAll("<", "&lt;");
const encodedCatalog = encodeData(catalog);
const pathFor = (g, edition) =>
  g ? arcadePath(g.mode?.parent ?? g.id, edition.code) : edition.path;
const nameOf = (g, index) => g.names?.[index] ?? g.title;
function alternates(g) {
  return [...homeEditions, { ...primary, default: true }]
    .map(
      (e) =>
        `<link rel="alternate" hreflang="${e.default ? "x-default" : e.code}" href="${site.domain + pathFor(g, e)}">`,
    )
    .join("\n");
}
function staticCatalog(g, edition, description) {
  const { path, index, code } = edition;
  const studio = path + site.studioPath + "/";
  const hub = hubs.includes(g);
  const listing = g?.mode?.parent ? byId.get(g.mode.parent) : g;
  const gamesHere = hub
    ? catalog.filter((entry) => entry.hubs.includes(g.id))
    : catalog;
  const links = !g
    ? hubs
    : hub
      ? []
      : hubs.filter((h) => listing.hubs?.includes(h.id));
  const link = (item) =>
    `<a href="${arcadePath(item.id, code)}">${encode(nameOf(item, index))}</a>`;
  const nav = [
    `<a href="${path}">${siteName}</a>`,
    `<a href="${studio}">${index ? "Estudio" : "Studio"}</a>`,
    ...links.map(link),
  ];
  const section = (label, items) =>
    items.length
      ? `<h2>${label}</h2><ul>${items.map((item) => "<li>" + link(item) + "</li>").join("")}</ul>`
      : "";
  let body = "";
  if (!g || hub) body = section(index ? "Juegos" : "Games", gamesHere);
  else {
    const related = [
      ...new Set([
        ...(listing.similar ?? []).map((id) => byId.get(id)),
        ...catalog.filter((x) => x.category === listing.category),
      ]),
    ]
      .filter((x) => x && x.id !== listing.id && visible.has(x.id))
      .slice(0, 4);
    body = `<h2>${index ? "Cómo jugar" : "How to play"}</h2><p>${encode(g.controls[index])}</p>`;
    if (listing.tip) body += "<p>" + encode(listing.tip[index]) + "</p>";
    body += section(index ? "Juegos relacionados" : "Related games", related);
  }
  return `<nav>${nav.join(" · ")}</nav><p>${encode(description)}</p>${body}`;
}
// The installed app still starts at /games/. Keep the first two path segments
// stable for existing bookmarks, challenges and offline downloads.
const pages = [
  ...homeEditions.flatMap((edition) => [
    { path: edition.path, edition },
    ...[...hubs, ...catalog].map((g) => ({
      path: pathFor(g, edition),
      edition,
      g,
    })),
  ]),
  { path: "/games/", edition: primary, alias: true },
  ...games
    .filter((g) => g.mode?.parent || unlisted.has(g.id))
    .map((g) => ({
      path: arcadePath(g.id, primary.code),
      edition: primary,
      g,
      alias: true,
    })),
];
for (const { path, edition, g } of pages) {
  const canonical = pathFor(g, edition);
  const { code, index } = edition;
  const direct = unlisted.has(g?.id);
  const hub = hubs.includes(g);
  const folder = process.argv[2] + path;
  await fs.mkdir(folder, { recursive: true });
  const home = homeMetadata(catalog.length, index);
  const title = !g
    ? home.title
    : hub
      ? collectionTitle(g, index)
      : gameTitle(nameOf(g, index), index, g.searchNames);
  const description = g?.description[index] ?? home.description;
  const cover = g?.cover ?? homeCover;
  const graph = pageData(
    site.domain,
    canonical,
    edition.path,
    code,
    !g ? "WebSite" : hub ? "CollectionPage" : "VideoGame",
    g ? nameOf(g, index) : siteName,
    description,
    cover,
  );
  const seo = direct
    ? '<meta name="robots" content="noindex, follow">'
    : g?.mode?.parent
      ? ""
      : alternates(g) +
        '\n<script type="application/ld+json" id="page-schema">' +
        graph +
        "</script>";
  const html = template
    .replace("</head>", seo + "</head>")
    .replace(
      "<body ",
      direct ? "<body data-direct='" + encodeData(g) + "' " : "<body ",
    )
    .replace('<html lang="en">', `<html lang="${code}">`)
    .replaceAll("$title", encode(title))
    .replaceAll("$siteName", siteName)
    .replaceAll("$canonical", site.domain + canonical)
    .replaceAll("$summary", encode(description))
    .replaceAll("$image", site.domain + "/games/art/" + cover)
    .replace("$main", url(entry("main")))
    .replace("$browse", () => staticCatalog(g, edition, description))
    .replace(
      "Enable JavaScript to play.",
      index ? "Activa JavaScript para jugar." : "Enable JavaScript to play.",
    )
    .replace("$catalog", () => encodedCatalog);
  await fs.writeFile(folder + "index.html", html);
}
const sitemap = process.argv[2] + "/sitemap.xml";
for (const h of hubs) shell.push(pathFor(h, primary));
const paths = pages.filter((p) => !p.alias).map((p) => p.path);
await fs.writeFile(
  sitemap,
  (await read(sitemap)).replace(
    "</urlset>",
    paths
      .map((path) => "<url><loc>" + site.domain + path + "</loc></url>")
      .join("") + "</urlset>",
  ),
);
const sw = await read("arcade/sw.js");
const digest = createHash("sha256").update(sw);
for (const file of shell)
  digest.update(
    await fs.readFile(
      process.argv[2] + file + (file.endsWith("/") ? "index.html" : ""),
    ),
  );
await save(
  "sw.js",
  'const version="' +
    digest.digest("hex").slice(0, 14) +
    '", shell=' +
    JSON.stringify(shell) +
    ", games=" +
    JSON.stringify(
      playable.map(({ id, cover, thumbnail, assets, modes, title, names, downloadBytes }) => ({
        direct: unlisted.has(id) ? { id, title, names, bytes: downloadBytes } : undefined,
        id,
        cover,
        thumbnail,
        assets,
        legacy: modes?.slice(1).map((m) => m.id),
      })),
    ) +
    ";\n" +
    sw,
);
console.log(
  "Game modules",
  games.map((g) => [g.title, g.bytes]),
);
await fs.copyFile("node_modules/three/LICENSE", root + "/three-license.txt");
await fs.copyFile("arcade/rapier-license.txt", root + "/rapier-license.txt");
