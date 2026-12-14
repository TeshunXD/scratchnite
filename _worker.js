const shell = `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Webnite</title>
<link rel="stylesheet" href="/game.css?v=next-09">
<script defer src="/src/navigation.js?v=next-09"></script>
<script defer src="/src/spatial.js?v=next-09"></script>
<script defer src="/src/diagnostics.js?v=next-09"></script>
<script defer src="/game.js?v=next-09"></script></head>
<body><div id="ui"></div><div id="hud"></div></body></html>`

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname
    if (path !== '/' && path !== '/play') return env.ASSETS.fetch(request)
    return new Response(request.method === 'HEAD' ? null : shell, {
      headers: {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache'}
    })
  }
}
