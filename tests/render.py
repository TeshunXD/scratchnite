"""Step real frames between batches of fixed ticks, using the Worker shell."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
script=(root/'game.js').read_text()
hook="""
window.probe=(button)=>{
 window.pad.buttons[button].pressed=true
 _n();lt(1/60)
 window.pad.buttons[button].pressed=false
 _n();lt(1/60)
 return [me,mapZoom,$,N]
}
window.victory=()=>{
 for(const actor of be)if(actor.team>0)actor.hp=0
 lt(1/60)
}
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
 page.add_init_script('''window.pad={id:"DualSense",index:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};navigator.getGamepads=()=>[pad]''')
 page.goto('https://webnite.test/?diagnostics')
 page.locator('.primary').last.evaluate('e=>e.click()')
 page.wait_for_function('!!window.advance',timeout=90000)
 for j,seconds in enumerate([0,12,9,4,5,10,4,8,30,60,65,75]):
  state=page.evaluate('([s,o])=>advance(s,o)',[seconds,j>=5])
  print(j,state,flush=True)
  if state=='results':break
  page.screenshot(path=f'/tmp/webnite{j}.jpg')
 assert not errors and state=='results'
 assert page.evaluate("JSON.parse(localStorage.webnite).history.length")==1
 page.evaluate("window.advance=null")
 page.get_by_text('Play again',exact=True).evaluate('e=>e.click()')
 page.wait_for_function('!!window.advance',timeout=90000)
 assert page.evaluate('probe(12)')[0]
 assert page.evaluate('probe(5)')[1]>1
 assert page.evaluate('probe(1)')[:3]==[False,1,False]
 assert page.evaluate('probe(1)')[2]
 assert page.evaluate('advance(20,false)')[0]=='flight'
 assert page.evaluate('probe(0)')[3]=='drop'
 page.evaluate('advance(8,false)')
 page.evaluate('victory()')
 assert page.evaluate("JSON.parse(localStorage.webnite).history.map(h=>h.place===1)")==[False,True]
 page.get_by_text('Return to lobby',exact=True).evaluate('e=>e.click()')
 assert not page.locator('#arena').count() and not errors
 print('Replay, gamepad map isolation, building, jump, controlled victory and lobby passed')
 b.close()
