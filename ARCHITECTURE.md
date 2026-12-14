# Architecture

Cloudflare Pages advanced-mode `_worker.js` serves the HTML shell for `/` and `/play`; other routes use `env.ASSETS`. `game.js` is a bundled Three.js game and UI with local simulation; `game.css` styles the interface. No build step or external server is required for current local AI matches. No online multiplayer is implemented. Save data is stored locally with a Webnite key and legacy fallback. Random route direction and position are shared by player, bots, bus and map.
