# Next 05 tests

- Node syntax validation: passed.
- Real Chromium WebGL2 (Xvfb + SwiftShader): title/lobby, spawn island, leave, second match and no captured JS errors: passed.
- Accelerated simulation with stub renderer: practice inventory contains 3 weapons; fire consumes round without stats; wall placement consumes 5 wood; obstacle steering diverts from staging prop; boarding removes practice wall, inventory and extra material and preserves zero match stats. Shared flight, free-look, marker, staggered deployment, all 16 contestants landed and 14 of 15 bots armed by sampled endpoint. Controller B closes map without building; next B enters build mode: passed.
- Zero Build simulated practice fire, no build mode, boarding reset: passed.
- Six isolated live-match inventory/ammo/cache/drop checks: passed.
- Bot finite ammo test (1 magazine + 2 reserve gives 3 shots, no shot during reload, stops empty): passed.
- Transfer verification: game.js, game.css and Worker exact Git blob hashes match local tested files. A preliminary mismatched game blob was corrected before commit.
- Not verified: actual controller hardware, full-render match, live Cloudflare, FPS target.
