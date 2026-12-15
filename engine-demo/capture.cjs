const {chromium}=require('playwright');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try {
 for(const [name,url] of [['babylon','http://127.0.0.1:8080/'],['godot','http://127.0.0.1:8080/godot-web/']]){
  const page=await browser.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
  page.on('console',m=>{if(m.type()==='error')console.error(name,m.text());});
  page.on('pageerror',e=>console.error(name,e));
  await page.addInitScript(()=>{window.demoTime=0;});
  await page.goto(url,{waitUntil:'load',timeout:120000});
  await page.waitForFunction(()=>window.demoReady===true,{},{timeout:120000});
  fs.mkdirSync('frames/'+name,{recursive:true});
  for(let i=0;i<192;i++){
   await page.evaluate(t=>window.demoTime=t,i/24);
   await page.waitForTimeout(85);
   await page.screenshot({path:'frames/'+name+'/'+String(i).padStart(4,'0')+'.png',timeout:30000});
  }
  await page.close();
  console.log(name+' captured 192 frames');
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
