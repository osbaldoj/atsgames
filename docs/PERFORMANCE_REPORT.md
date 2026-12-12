# Performance

Measure actual gameplay callbacks and loading separately. Do not infer GPU frame time or phone thermal stability from browser emulation. Production builds split modules by game. The starting PWA installs all screenshots, which must change as the catalog expands.

Release 1 expansion moves screenshots and game styles to game-specific caches. Initial JS module totals including shared dependencies are 2,226,346 bytes Highway, 526,613 golf, 520,422 port and 11,087 Honey. Local Chromium 90-callback offline samples at 390×844 were 60, 60, 60 and 54 Hz respectively. Highway startup to a positive score measured 467 ms Chromium, 322 ms WebKit. Short desktop observations only.
