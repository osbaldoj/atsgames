# ATS Games & Apps

Static website for **After The Singularity Games Limited**, built for Cloudflare Workers Static Assets. Game listings are retained in the catalogue and are currently hidden. **Swipe to Clean Up Photos** is listed as preparing for launch.

## Content and generation

- `content/site.json`: company identity, product catalogue and locale configuration. The catalogue controls public app names independently of their stable route IDs. Set `catalogOnly` on an app to show its card without product or legal pages. Set a game’s `published` flag to control whether its listing and navigation appear.
- `content/apps/*-legal.json`: imported snapshots of each app's canonical legal content. Do not maintain a separate policy by hand.
- `templates/page.html`: shared HTML shell.
- `assets/site.css`: responsive design and shared tokens. Local assets include the studio artwork and app artwork.
- `scripts/build.py`: generates the static corporate pages, sitemap, robots and Cloudflare headers. Only the arcade uses JavaScript in the browser.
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

## Languages

English is the default at `/`; Spanish is available at `/es/`. Every page includes a language selector that preserves the current page. Language choices are ordinary links, without JavaScript, cookies or automatic redirects.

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
