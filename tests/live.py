"""Check deployed Worker output and run its unmodified responses in Chromium."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import os
import subprocess
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
origin = 'https://webnite.pages.dev/'
shell = (root / '_worker.js').read_bytes().split(b'`')[1]
expected = {'':shell, 'play':shell}
for token in shell.decode().split('"'):
    if token.startswith('/') and '?v=' in token:
        expected[token[1:]] = (root / token[1:].split('?')[0]).read_bytes()

def fetch(path):
    data = subprocess.check_output(['curl','-fsSL','--retry','2','--max-time','25',origin+path])
    if data != expected[path]:
        raise RuntimeError('Deployment mismatch at /'+path)
    return path,data

with ThreadPoolExecutor(7) as pool:
    responses = dict(pool.map(fetch, expected))
print('Matched',len(responses),'live responses',flush=True)

def serve(route):
    path = route.request.url[len(origin):]
    if path not in responses:
        route.abort()
        return
    kind = 'text/html' if path in ('','play') else 'text/css' if '.css?' in path else 'application/javascript'
    route.fulfill(content_type=kind,body=responses[path])

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),
        args=['--no-sandbox','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width':960,'height':540})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type=='error' else None)
    page.route(origin+'**',serve)
    page.goto(origin)
    page.locator('.primary').last.evaluate('e=>e.click()')
    page.get_by_text('WAITING ISLAND',exact=False).first.wait_for(timeout=90000)
    page.screenshot(path='/tmp/webnite-live.jpg')
    browser.close()
    assert not errors, errors
    print('Waiting island rendered from live responses.')
