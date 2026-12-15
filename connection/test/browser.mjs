import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const origin='http://localhost:8790';
const browser=await chromium.launch({headless:true,channel:'chromium',args:['--no-sandbox','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
async function player(username){
  const context=await browser.newContext();
  const page=await context.newPage();
  const cdp=await context.newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  const {authenticatorId}=await cdp.send('WebAuthn.addVirtualAuthenticator',{options:{protocol:'ctap2',transport:'internal',hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}});
  // Use the actual shipped social module with a small same-origin host.
  // Separately check the full game lobby mount below.
  await page.route(origin+'/connection-test-host',route=>route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><div id="host"></div><script src="/src/connection.js"></script><script>WebniteConnection.mount(document.querySelector("#host"))</script>'}));
  await page.goto(origin+'/connection-test-host');
  await page.getByPlaceholder('Your username').fill(username);
  await page.getByRole('button',{name:'Create account',exact:true}).click();
  await page.getByText('Signed in',{exact:true}).waitFor().catch(async error=>{console.log('Browser state:',await page.locator('#host').innerText());throw error;});
  const cookie=(await context.cookies()).find(c=>c.name==='__Host-webnite_session');
  assert(cookie&&cookie.httpOnly&&cookie.secure);
  assert.equal((await cdp.send('WebAuthn.getCredentials',{authenticatorId})).credentials.length,1);
  await page.getByRole('button',{name:'Sign out',exact:true}).click();
  await page.getByPlaceholder('Your username').fill(username);
  await page.getByRole('button',{name:'Sign in with passkey',exact:true}).click();
  await page.getByText('Signed in',{exact:true}).waitFor();
  return {page,context};
}
async function api(page,path,data){
  return page.evaluate(async({path,data})=>{
    const r=await fetch('/api/connection'+path,data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    return {status:r.status,data:await r.json()};
  },{path,data});
}
try{
  const alice=await player('browser_alice');
  const bob=await player('browser_bob');
  await alice.page.getByPlaceholder('Add by username').fill('browser_bob');
  await alice.page.getByRole('button',{name:'Send friend request'}).click();
  await alice.page.getByText('Request sent',{exact:true}).waitFor();
  // Reopening the panel forces immediate synchronization rather than waiting for polling.
  await bob.page.evaluate(()=>{WebniteConnection.mount(null);WebniteConnection.mount(document.querySelector('#host'));});
  await bob.page.getByRole('button',{name:'Accept',exact:true}).click();
  const b=await api(bob.page,'/state');
  assert.equal(b.status,200);
  assert.equal(b.data.friends[0].state,'accepted');
  await alice.page.evaluate(()=>{WebniteConnection.mount(null);WebniteConnection.mount(document.querySelector('#host'));});
  await alice.page.getByRole('button',{name:'Create Duos',exact:true}).click();
  await alice.page.getByRole('button',{name:'Invite',exact:true}).click();
  await bob.page.evaluate(()=>{WebniteConnection.mount(null);WebniteConnection.mount(document.querySelector('#host'));});
  await bob.page.getByRole('button',{name:'Join',exact:true}).click();
  await bob.page.getByRole('button',{name:'Ready up',exact:true}).click();
  let a;
  for(let i=0;i<30;i++){a=await api(alice.page,'/state');if(a.data.party?.members.some(m=>m.username==='browser_bob'&&m.ready))break;await new Promise(r=>setTimeout(r,100));}
  assert.equal(a.data.party.members.length,2);
  assert(a.data.party.members.some(m=>m.username==='browser_bob'&&m.ready));
  assert.equal(a.data.onlineMatches,false);
  await alice.page.goto(origin+'/');
  await alice.page.getByRole('button',{name:'Social',exact:true}).click();
  await alice.page.locator('#webnite-connection').getByText('Signed in',{exact:true}).waitFor({timeout:30000});
  assert(await alice.page.locator('#webnite-connection').getByText('browser_bob',{exact:true}).count());
  console.log('Real Chromium virtual-passkey registration, logout/login, cross-context friendship, Duos party and full game social drawer passed.');
}finally{await browser.close();}
