# Performance

Measure actual gameplay callbacks and loading separately. Do not infer GPU frame time or phone thermal stability from browser emulation. Production builds split modules by game. The starting PWA installs all screenshots, which must change as the catalog expands.

Release 1 expansion moves screenshots and game styles to game-specific caches. Initial JS module totals including shared dependencies are 2,226,346 bytes Highway, 526,613 golf, 520,422 port and 11,087 Honey. Local Chromium 90-callback offline samples at 390×844 were 60, 60, 60 and 54 Hz respectively. Highway startup to a positive score measured 467 ms Chromium, 322 ms WebKit. Short desktop observations only.

Second release Chromium local 390×844 startup until first visible game UI, one run. Highway 558 ms, golf 128, port 135, Honey 80, Drift 166, Stand 240, Tower 134 and Miner 128. The last four introduce 526–540 KB each including the shared renderer. Downloads now estimate compressed artwork and game CSS along with raw JS. Shared modules may be reused by browser cache. Audio checks are signal tests only.

Third release. Local 90-frame sampling while offline was 60.0–60.1 callbacks/s across 13 games on Mac Chromium with a 390×844 viewport. These are refresh rates measured by requestAnimationFrame, not GPU timers. Navigation tiles use dedicated 520px thumbnails. A high-resolution key image is now part of the active game's download rather than automatically downloading every full cover. The diagnostic test in racing reported 36 draws and 22 geometries at 844×390 with outlines on.
