"""Step real frames between batches of fixed ticks, using the Worker shell."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
script=(root/'game.js').read_text()
hook="""
window.advance=(seconds,observe)=>{
 let begin=performance.now()
 for(let step=0;step<seconds*60&&!ne;step++)lt(1/60)
 if(ne)return 'results'
 const sim=performance.now()-begin
 u(x);We()
 const armed=be.slice(1).filter(b=>!b.boss&&b.hp>0&&b.weapon)
 if(observe&&!finalPlace&&armed.length){
   const b=armed[0]
   f.position.copy(b.p).add(Gt(2,1.6,3))
   f.lookAt(b.p.clone().add(Gt(0,1,0)))
 }
 i.render(l,f)
 return [N,armed.length,$e().length,Math.round(sim),i.info.render.calls,i.info.render.triangles,i.info.memory.textures]
}
"""
assert script.count('        requestAnimationFrame(Hn);\n        } catch')==1
script=script.replace('        requestAnimationFrame(Hn);\n        } catch',hook+'\n        } catch')
def route(r):
 path=r.request.url.split('?')[0].split('.test/')[1]
 if not path:r.fulfill(body=(root/'_worker.js').read_text().split(chr(96))[1],content_type='text/html')
 elif path=='game.js':r.fulfill(body=script,content_type='application/javascript')
 else:r.fulfill(path=str(root/path))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':640,'height':360})
 errors=[]
 page.on('pageerror',lambda e: (errors.append(str(e)),print(e)))
 page.route('https://webnite.test/**',route)
 page.add_init_script('let seed=7;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)')
 page.goto('https://webnite.test/')
 page.locator('.primary').last.evaluate('e=>e.click()')
 page.wait_for_function('!!window.advance',timeout=90000)
 for j,seconds in enumerate([0,12,9,4,5,10,4,8,30,60,65,75]):
  state=page.evaluate('([s,o])=>advance(s,o)',[seconds,j>=5])
  print(j,state,flush=True)
  if state=='results':break
  page.screenshot(path=f'/tmp/webnite{j}.jpg')
 assert not errors and state=='results'
 b.close()
