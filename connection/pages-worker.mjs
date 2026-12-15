import connection from './worker.mjs';
import { ensureSchema } from './schema.mjs';
const shell = `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Webnite</title>
<link rel="stylesheet" href="/game.css?v=next-11">
<script defer src="/src/navigation.js?v=next-11"></script>
<script defer src="/src/spatial.js?v=next-11"></script>
<script defer src="/src/diagnostics.js?v=next-11"></script>
<link rel="stylesheet" href="/src/connection.css?v=connection-01">
<script defer src="/src/connection.js?v=connection-01"></script>
<script defer src="/game.js?v=next-11-connection-01"></script></head>
<body><div id="ui"></div><div id="hud"></div></body></html>`

export default {
  async fetch(request, env, ctx) {
    const path = new URL(request.url).pathname
    if (path.startsWith('/api/connection/')) {
      const appOrigin=env.APP_ORIGIN || 'https://webnite.pages.dev';
      const unavailable=()=>Response.json({error:'Online services are not configured or initializing.'},{status:503,headers:{'Cache-Control':'no-store'}});
      if (!env.DB || new URL(request.url).origin!==appOrigin) return unavailable();
      try { await ensureSchema(env.DB); } catch (error) { console.error('Connection database initialization failed',error?.name);return unavailable(); }
      return connection.fetch(request,{DB:env.DB,APP_ORIGIN:appOrigin},ctx);
    }
    if (path === '/connection' || path.startsWith('/connection/')) return new Response('Not found',{status:404});
    if (path !== '/' && path !== '/play') {
      if (!/^\/(?:game\.(?:js|css)|src\/[a-zA-Z0-9_-]+\.(?:js|css))$/.test(path)) return new Response('Not found',{status:404});
      return env.ASSETS.fetch(request);
    }
    return new Response(request.method === 'HEAD' ? null : shell, {
      headers: {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache'}
    })
  }
}
