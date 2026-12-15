"""Step real frames between batches of fixed ticks, using the Worker shell."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
script=(root/'game.js').read_text()
hook="""
window.motion=(ticks,held=[],tap=[],view="")=>{
 dt.clear()
 held.forEach(code=>dt.add(code))
 tap.forEach(code=>G.add(code))
 for(let tick=0;tick<ticks;tick++)lt(1/60)
 if(view){
   u(x);We()
   if(view==="portrait"){
     f.position.copy(ae).add(Gt(-1.24,1.06,-2.28))
     f.lookAt(ae.clone().add(Gt(0,1,0)))
     f.fov=49;f.updateProjectionMatrix()
   }
   if(view==="hall"){
     f.position.set(13,6.4,21);f.lookAt(0,4,0)
   }
   i.render(l,f)
 }
 return {height:ae.y-stagingY,speed:Math.hypot(oe.v.x,oe.v.z),vy:oe.v.y,
         grounded:oe.on,eye:locomotion.eye,boom:locomotion.boom,crouch:Ve,aim:Z}
}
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
 capture=os.getenv('WEBNITE_CAPTURE')
 page=b.new_page(viewport={'width':960,'height':540} if capture else {'width':640,'height':360})
 page.on('console',lambda msg: errors.append(msg.text) if msg.type=='error' else None)
 errors=[]
 page.on('pageerror',lambda e: (errors.append(str(e)),print(e)))
 page.route('https://webnite.test/**',route)
 page.add_init_script('let seed=7;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)')
 page.add_init_script('''window.pad={id:"DualSense",index:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};navigator.getGamepads=()=>[pad]''')
 page.goto('https://webnite.test/?diagnostics')
 page.locator('.primary').last.evaluate('e=>e.click()')
 page.wait_for_function('!!window.advance',timeout=90000)
 def move(ticks,held=(),tap=(),view=''):
  return page.evaluate('args=>motion(...args)',[ticks,held,tap,view])
 if capture:
  out=Path(capture)
  out.mkdir(exist_ok=True,parents=True)
  page.add_style_tag(content='#device-check{display:none!important}')
  for frame in range(90):
   held=['KeyW'] if 25<=frame<54 else ['KeyD'] if 57<=frame<71 else []
   tap={34:['Space'],72:['KeyC'],83:['KeyC']}.get(frame,[])
   move(3,held,tap,'portrait' if frame<22 else 'play')
   page.screenshot(path=str(out/f'{frame:03}.jpg'),quality=92)
  move(1,view='hall')
  page.screenshot(path=str(out/'hall.jpg'),quality=94)
  assert not errors,errors
  b.close()
  raise SystemExit
 if os.getenv('WEBNITE_MOTION'):
  assert move(2)['grounded']
  assert 5.6<move(14,['KeyW'])['speed']<6.1
  assert move(9)['speed']<.2
  assert move(15,[],['KeyC'])['eye']<1.17
  assert move(15,[],['KeyC'])['eye']>1.5
  move(20,['KeyW'])
  takeoff=move(1,['KeyW'],['Space'])
  assert takeoff['vy']>7
  assert move(12)['speed']>4
  assert move(27)['height']<.5
  assert move(8,[],['Space'])['vy']>4, 'buffered jump'
  assert move(60)['grounded']
  move(290,['KeyS'])
  move(15,[],['KeyC'])
  assert move(1)['boom']<1.2
  assert move(22,['KeyW'],['KeyC'])['boom']>1.3
  assert move(35,['KeyW'])['boom']>3
  assert not errors,errors
  print('Motion, takeoff momentum, buffered landing jump, crouch and camera recovery passed')
  b.close()
  raise SystemExit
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
