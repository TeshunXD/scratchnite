# Next 06 tests

- Node syntax validation: passed.
- Accelerated browser simulation with stub renderer: practice fire/build/reset, obstacle steering, shared bus, free-look, all 16 contestants landed and 7 of 15 bots armed at sampled endpoint: passed. This count varies by route and loot.
- Mouse map tests: zoom about chosen point, drag pan without moving marker, zoomed click mapped to correct world coordinates: passed.
- Simulated controller inputs: shoulder zoom, right-stick pan, left-stick cursor, mark/clear, return to overview and map close without triggering building; subsequent B enters building: passed.
- Real Chromium WebGL2 (Xvfb + SwiftShader): title/lobby, spawn island, tactical map open, mouse-wheel zoom, marker click, map close, leave and second match; no captured JS errors: passed.
- Exact Git blob hashes match locally tested game.js, CSS and Worker.
- Previous Next 05 regressions: isolated live-match inventory/ammo/cache/drop, finite AI ammo, practice reset and Zero Build: passed in prior release. Full visual match, physical controller, live deployment and FPS target remain unverified.
