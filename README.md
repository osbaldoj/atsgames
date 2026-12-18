# ATS Games & Apps

Static website for **After The Singularity Games Limited**, built for Cloudflare Workers Static Assets. ATS Arcade opens directly at `/`. The studio and app catalogue are available at `/studio/` and `/es/studio/`. **Lost Galaxy: Survivors** is featured in development with a gameplay trailer and a Steam wishlist link. Other Steam listings remain hidden. **Swipe to Clean Up Photos** is listed as preparing for launch.

## Content and generation

- `content/site.json`: company identity, product catalogue and locale configuration. The catalogue controls public app names independently of their stable route IDs. Set `catalogOnly` on an app to show its card without product or legal pages. Set a game’s `published` flag to control whether its listing and navigation appear.
- `content/apps/*-legal.json`: imported snapshots of each app's canonical legal content. Do not maintain a separate policy by hand.
- `templates/page.html`: shared HTML shell.
- `assets/site.css`: responsive design and shared tokens. Local assets include the studio artwork and app artwork.
- `scripts/build.py`: generates the static corporate pages, sitemap, robots and Cloudflare headers. Only the Arcade and Meeting Playground use JavaScript in the browser.
- `scripts/check.py`: verifies local links, scoped script policy and placeholders and the unfinished-policy publication boundary.

```sh
npm run validate
python3 -m http.server 4177 --bind 127.0.0.1 --directory dist
```

The public output is `dist/`, never the repository root. GitHub Actions validates and packages only this folder; it no longer deploys via GitHub Pages. The previous Pages deployment is not deleted by this change.

For a **local-only** view of unfinished documents:

```sh
npm run preview:build
python3 -m http.server 4178 --bind 127.0.0.1 --directory dist-preview
```

Never upload `dist-preview`. It contains draft notices and `noindex`, which is not an access-control mechanism. Wrangler points exclusively at `dist`.

## Meeting Playground beta

The independent English host tools live in `meetings/`. Build with `npm run build` and open `/meetings` via Wrangler. Keep the route out of navigation, sitemaps, search and offline manifests. The Worker sets a scoped script policy and a noindex header. Anyone with the URL can open it. Never embed team names or a private roster in these files.

The soundboard loads the local WAVs in `sounds.json`. Local names stay in memory unless the host selects browser storage. Shared wheels use the WHEELS database separately from Arcade metrics. Import and export use newline-delimited text. Only the optional Pro mix opens the microphone. It routes a selected mic and effects to a supported virtual output and leaves call playback on the host's headphones.

A shared link carries its secret in the URL fragment. Anyone with the full link can read, edit or delete that wheel. Only a derived capability and encrypted snapshot go to the API. Each successful change increments the revision. Reload the list after a conflict. Do not log or commit shared links.

Team wheels open at `/meetings-<slug>`. The case-insensitive slug and a separately distributed, high-entropy random team code derive the wheel secret in the browser via `teamSecret`. Provision each team with a unique random code and `sharedList` before sharing the URL. The code grants access to anyone who has it and does not authenticate employee identity. Never commit a code or put it in a URL. Refresh or select Lock to end the session. Rotating a code requires re-encrypting the current roster and its policy under the new secret.

For local shared-wheel tests, initialize the schema with `npx wrangler d1 execute ats-meeting-wheels --local --file worker/meeting-wheels.sql` and run `node tests/shared-wheels.mjs` and `node tests/team-wheel.mjs` against the local Worker. Each test creates and deletes a synthetic wheel across isolated browser contexts.

Run `node tests/meetings.mjs`, `ENGINE=webkit node tests/meetings.mjs` and `node tests/meeting-audio.mjs` with the local Worker on port 8792, or set `BASE` to its origin. The audio tests simulate the two cable types and use synthetic signals. A live call still requires a separate listening check.

## Languages

The public Arcade starts at `/`, with a Spanish entry at `/es/`. The default page respects a saved Arcade language or the browser language. Use `?lang=en` or `?lang=es` to set the local preference explicitly. Studio, product and legal pages use ordinary reciprocal language links and do not require JavaScript. The studio link is visible in the Arcade header in both languages. Old links to sections such as `/#apps` and `/es/#contact` still open their corporate section.

Public game and collection pages use `/games/<id>/` in English and `/games/<id>/es/` in Spanish. Both pages contain readable HTML, a self-canonical, reciprocal alternates and structured data. The generator lists both in the sitemap. Unlisted games and legacy mode URLs stay out. Keep title and tip pairs in `arcade/catalog/search-copy.json` in English, Spanish order. Default descriptions come from the game catalog. Collection titles use `searchNames` in `arcade/collections.json`. Run `npm run validate` and then `BASE=http://localhost:8787 node scripts/check_home.mjs` with the local Worker running to check both static and JavaScript navigation.

The installed app continues to open at `/games/`. This URL serves the same HTML as the main entry, declares `/` as its canonical URL and stays out of the sitemap. The service worker remains confined to `/games/`. The new public homepage and the studio require a network connection. Existing offline games and saves use their original identifiers. Game pages, categories, Daily, shared challenges, support, privacy and terms keep their existing URLs.

Arcade HTML goes through the same regional naming and script policies at all three entries. Static images, fonts and the shared Arcade stylesheet bypass the custom worker. Video previews keep the existing byte range handler for Safari. Corporate documents continue to disallow scripts. When changing locales, keep the explicit entry rules in both Wrangler configurations and the entry checks in `worker/media.mjs` aligned with the locale prefixes.

- Shared product identities live in `content/site.json`; translated marketing and interface copy lives in `content/locales/`.
- Add a locale by adding its unique code, path prefix and catalog to `locales`, translating all catalog fields and adding each app’s legal translation file. The default locale alone uses the root path.
- Legal content is authored in Spanish in the native app. Reviewed translations in `content/apps/` record the SHA-256 of that imported source. After syncing changes, review the full translation before updating its checksum; do not merely refresh the checksum to bypass review.
- Builds reject incomplete catalogs, missing legal paragraphs, changed placeholders and translations tied to an old source. The native app’s language is unaffected.
- Canonical links, reciprocal `hreflang`, English `x-default` and the sitemap are generated from locale configuration.

## Swipe to Clean Up Photos legal source

Sync from the native application's `FotoSwipe/Resources/LegalContent.json`:

```sh
python3 scripts/sync_legal.py fotoswipe /absolute/path/to/LegalContent.json
```

The existing `/fotoswipe/` URLs use the stable app ID. Legal templates take their public app name from the catalogue.

`build-manifest.json` records the source checksum and which pages were generated. Privacy, support and terms are now complete and publicly available. The owner selected up to 12 months after case closure for support email retention, with early deletion of unnecessary attachments and limited exceptions. Public URLs and provider details match the native canonical JSON. Future changes must still be imported from that source.

The published website uses only local assets. Hidden game listings do not emit images or links into the output. Re-enabling those Steam-hosted images requires reviewing the website privacy disclosure first. The arcade bundles its fonts and licenses locally. There are no remote font requests, counters, analytics scripts, forms or Steam iframes. Outbound links open the relevant external service only when selected.

## Homepage release checks and rollback

Run `npm run validate` and start the local Worker with `npx wrangler dev --local`. The default verification script uses the local Worker at port 8787. Set `BASE` to target a different origin. Static Python preview alone cannot test Worker headers or clean legal URLs.

The commands below use an isolated Playwright profile. Prime it on the existing site **before** publishing. Run the other two commands **after** the new revision goes live on the same origin.

```sh
BASE=https://atsgames.com node scripts/check_home.mjs --prime
BASE=https://atsgames.com node scripts/check_home.mjs
BASE=https://atsgames.com node scripts/check_home.mjs --upgrade
```

The fresh run requests uncached documents and checks both desktop Chromium and mobile WebKit, including the Studio links, canonical URLs, legacy deep links and return from a game. The upgrade run reopens the same test profile and verifies that a saved game, favorite and download survive the new service worker. It then takes Chromium offline and checks the installed start URL with standalone mode simulated. Results are under ignored `arcade-results/boards/home/`. Keep this directory private and retain the test profile until the upgrade check finishes. Physical installation and browser chrome still need a device check.

Keep the homepage migration in its own revision. If a regression requires rollback, redeploy the last validated revision immediately before that migration or revert just the migration commit and run the normal release checks. Restore its HTML, Worker, configuration, modules and service worker together. Leave DNS, local storage, downloaded games, the app manifest start URL and the worker scope unchanged. Verify the previous studio home and policy links in both languages, then test the existing installed app at `/games/` online and offline. An open client can keep the prior worker until it closes or accepts the normal update.

## Publish through GitHub and Cloudflare

The production Worker is `atsgames`, with `atsgames.com` and `www.atsgames.com` as custom domains. Configure its Git connection in **Workers & Pages → atsgames → Settings → Build**.

| Setting | Value |
| --- | --- |
| GitHub repository | `osbaldoj/atsgames` |
| Production branch | `main` |
| Root directory | Repository root |
| Build command | Leave blank |
| Deploy command | `npm run deploy` |
| Preview branches | Off |

The deploy command rebuilds the site, checks the generated pages and runs the locale tests before publishing. Once connected, merge a reviewed pull request or push to `main` to trigger a production deployment. Check the Worker build status, then run the public verification command below. [Cloudflare Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)

For a manual deploy from an authenticated workstation:

```sh
npm ci --ignore-scripts
npx wrangler login
npm run deploy
```

Both custom domains are declared in `wrangler.jsonc`. To roll back a production release, revert its Git commit and let the resulting push to `main` deploy the prior content again.

The product teaser uses local MP4 clips under `assets/video/` and captions, posters and screenshots under `assets/swipe-photos/`. `content/site.json` maps these assets to each locale. Visitors initiate playback from the browser’s video controls. The Worker handles byte ranges for video paths so Safari can start and seek; other paths continue to use static assets. Use `npm run dev` to preview this behavior locally and keep each clip under the budget enforced by the build check.

## Migration state

Updated 2026-10-23 on `codex/cloudflare-fotoswipe`:

- Live at https://atsgames.com/ and https://www.atsgames.com/ on Cloudflare Workers Static Assets. The dashboard confirms the zone is active and both domains route to production. GoDaddy remains the registrar; Cloudflare is the DNS/hosting provider on Free.
- GoDaddy accepted the assigned nameservers `kia.ns.cloudflare.com` and `wells.ns.cloudflare.com`. Resolver caches can retain the prior delegation temporarily.
- With the owner's explicit confirmation, the two imported parking A records and `www` CNAME were replaced by Worker custom domains. `_domainconnect` remains DNS-only and `_dmarc` is preserved. No mail service was configured.
- Public HTTPS checks for both homepages, FotoSwipe, support and CSS match the local build. The platform canonicalizes `/fotoswipe/support.html` to `/fotoswipe/support` (307, then 200). Unknown paths return 404. Always Use HTTPS is enabled on the zone.
- The fallback https://atsgames.jorgere-1.workers.dev/ remains available (dashboard asset version `2493c531`). No paid plan, dynamic worker code or analytics script was enabled.
- PR #1 records the move to Cloudflare. GitHub Actions validates and packages the site. Workers Builds handles publication after the Git connection is configured.
- Privacy, support and terms are published at `/fotoswipe/privacy`, `/fotoswipe/support` and `/fotoswipe/terms`. Public responses match the generated files. This does not mean the app is submitted or approved by Apple.

Official references: [static assets setup](https://developers.cloudflare.com/workers/static-assets/get-started/), [pricing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), [custom domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/).

## Release verification · 2026-10-25

The corporate contact is now `support@atsgames.com`, and the legal name is **After The Singularity Games Limited**. The reviewed Spanish legal source and English translation were updated together and deployed to the existing Worker (dashboard version `bc7b987f`).

A public response check found an automatically injected Cloudflare Web Analytics beacon despite clean local output. RUM had been enabled excluding EU visitors; it is now **Disabled** in Web Analytics → Manage site. The existing CSP also disallows scripts, but we do not rely on CSP alone as proof of clean public HTML. All ten public content pages were subsequently verified byte-for-byte against `dist`, with zero script tags. No claim is made about historical beacon execution or historical visitor data.

After each deployment, verify CDN output as well as the local build:

```sh
python3 scripts/verify_public.py --output /path/to/new-public-verification.json
```

The read-only check derives URLs from the configured domain and generated pages. It fails on missing pages, changed content, injected scripts, or network errors; it does not modify Cloudflare. Keep Web Analytics/RUM disabled unless the owner deliberately chooses a new measurement setup and reviews the privacy policy.

## ATS Arcade

Use Node 22.12+ and npm ci before building. Use npm run build for the complete site including games. The Python generator alone only builds corporate pages. Read [the arcade release and development guide](docs/ARCADE.md) before adding content.
