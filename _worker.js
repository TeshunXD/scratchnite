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
  async fetch(request, env) {
    const path = new URL(request.url).pathname
    if (path.startsWith('/api/connection/')) {
      if (!env.CONNECTION) return Response.json({error:'Online services are not configured.'},{status:503,headers:{'Cache-Control':'no-store'}});
      return env.CONNECTION.fetch(request);
    }
    if (path === '/connection' || path.startsWith('/connection/')) return new Response('Not found',{status:404});
    if (path !== '/' && path !== '/play') return env.ASSETS.fetch(request)
    return new Response(request.method === 'HEAD' ? null : shell, {
      headers: {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache'}
    })
  }
}
