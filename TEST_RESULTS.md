# Test results — Next 01

- Node syntax check: game.js and _worker.js passed.
- Isolated JS: empty inventory, pickup, partial reload, ammunition consumption, chest loot and dropping passed.
- Browser simulation with stub renderer: warmup (16 bots), shared randomized bus, free-look, map marker, staggered AI jumps and landing passed.
- Real Chromium WebGL2 smoke test: Webnite title and lobby, Play to waiting island, Escape/Leave Match, return and second match with exactly one arena, no captured page errors: passed.
- Graphics setup: Xvfb virtual display (1280x720x24); Chromium headful with `--ignore-gpu-blocklist --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`; Mesa llvmpipe and SwiftShader separately created real WebGL2 contexts. These are test environment options, not production requirements. Software rendering is not a performance benchmark.
- Physical controllers, full visual match lifecycle and live production deployment: unverified.
