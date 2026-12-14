# Next 04 tests

- Node game.js syntax: passed.
- Real Chromium WebGL2 (Xvfb + SwiftShader): lobby, spawn island, exit, second match, no page errors: passed.
- Accelerated fixed-step match with stub renderer: all regular contestants unarmed at warmup/bus, shared route, free look, map waypoint, staggered jumps, all 16 regular contestants landed, 11 of 15 bots acquired a weapon by sampled endpoint, marker persisted: passed for tested run.
- Map close B did not enter build mode; next B did: passed.
- Actual AI combat logic with simulated target: one loaded round plus two reserve rounds resulted in exactly three shots, no shot during reload, partial reload consumed remaining reserves, no firing at zero: passed.
- Six existing isolated player inventory/loot/ammunition tests: passed.
- Next 03 rig transform tests previously passed. No performance or full-render combat certification. Cloudflare live deployment not verified.
