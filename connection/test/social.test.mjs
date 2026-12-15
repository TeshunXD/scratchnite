import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../worker.mjs';

const origin='https://webnite.pages.dev';
const schema=readFileSync(new URL('../migrations/0001_social.sql',import.meta.url),'utf8');
const now=()=>Date.now();
const tokens={alice:'a'.repeat(43),bob:'b'.repeat(43),carol:'c'.repeat(43),dave:'d'.repeat(43),erin:'e'.repeat(43)};
const hash=async token=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))).toString('base64url');
function d1(sqlite){
  const wrap=(sql,params=[])=>({
    bind:(...args)=>wrap(sql,args),
    first:async()=>sqlite.prepare(sql).get(...params)??null,
    all:async()=>({results:sqlite.prepare(sql).all(...params)}),
    run:async()=>({meta:{changes:Number(sqlite.prepare(sql).run(...params).changes)}}),
    _run:()=>sqlite.prepare(sql).run(...params)
  });
  return {prepare:sql=>wrap(sql),batch:async statements=>{
    sqlite.exec('BEGIN');
    try{const result=statements.map(s=>s._run());sqlite.exec('COMMIT');return result;}
    catch(error){sqlite.exec('ROLLBACK');throw error;}
  }};
}
async function fixture(){
  const sqlite=new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys=ON;'+schema);
  for(const [name,token] of Object.entries(tokens)){
    sqlite.prepare('INSERT INTO accounts VALUES(?,?,?,?)').run(name,name,now(),now());
    sqlite.prepare('INSERT INTO sessions VALUES(?,?,?)').run(await hash(token),name,now()+86400000);
  }
  const env={DB:d1(sqlite),APP_ORIGIN:origin},ctx={waitUntil(){}};
  async function request(path,user,data,requestOrigin=origin){
    const headers={};
    if(user)headers.Cookie='__Host-webnite_session='+tokens[user];
    if(data!==undefined){headers.Origin=requestOrigin;headers['Content-Type']='application/json';}
    const r=await worker.fetch(new Request(origin+'/api/connection'+path,{method:data===undefined?'GET':'POST',headers,body:data===undefined?undefined:JSON.stringify(data)}),env,ctx);
    return {status:r.status,data:await r.json(),cookie:r.headers.get('Set-Cookie')};
  }
  async function friends(a,b){
    assert.equal((await request('/friends/request',a,{username:b})).status,200);
    assert.equal((await request('/friends/accept',b,{id:a})).status,200);
  }
  return {sqlite,request,friends};
}
test('anonymous and cross-origin requests are denied; logout revokes a session',async()=>{
  const {request,sqlite}=await fixture();
  assert.equal((await request('/state')).status,401);
  assert.equal((await request('/friends/request','alice',{username:'bob'},'https://evil.example')).status,403);
  assert.equal((await request('/state','alice')).status,200);
  const result=await request('/logout','alice',{});
  assert.equal(result.status,200);assert.match(result.cookie,/Max-Age=0/);
  assert.equal((await request('/state','alice')).status,401);
  sqlite.close();
});
test('friend requests cannot be self-accepted, duplicated or forged',async()=>{
  const {request,sqlite}=await fixture();
  assert.equal((await request('/friends/request','alice',{username:'alice'})).status,400);
  assert.equal((await request('/friends/request','alice',{username:'bob'})).status,200);
  assert.equal((await request('/friends/request','bob',{username:'alice'})).status,409);
  assert.equal((await request('/friends/accept','alice',{id:'bob'})).status,409);
  assert.equal((await request('/friends/accept','carol',{id:'alice'})).status,409);
  assert.equal((await request('/friends/accept','bob',{id:'alice'})).status,200);
  const a=await request('/state','alice');
  assert.equal(a.data.friends[0].state,'accepted');
  assert.equal(a.data.friends[0].username,'bob');
  assert.equal((await request('/friends/remove','bob',{id:'alice'})).status,200);
  assert.equal((await request('/state','alice')).data.friends.length,0);
  sqlite.close();
});
for(const capacity of [2,3,4])test('real party membership cap '+capacity+', invitation and leader checks',async()=>{
  const {request,friends,sqlite}=await fixture();
  const others=['bob','carol','dave','erin'];
  for(const other of others)await friends('alice',other);
  let result=await request('/party/create','alice',{capacity});
  assert.equal(result.status,200);const party=result.data.party.id;
  assert.equal((await request('/party/accept','bob',{id:party})).status,409);
  for(const other of others)assert.equal((await request('/party/invite','alice',{id:other})).status,200);
  for(const other of others.slice(0,capacity-1))assert.equal((await request('/party/accept',other,{id:party})).status,200);
  assert.equal((await request('/party/accept',others[capacity-1],{id:party})).status,409);
  assert.equal((await request('/party/mode','bob',{capacity:4})).status,403);
  assert.equal((await request('/party/ready','bob',{ready:true})).status,200);
  result=await request('/state','alice');
  assert.equal(result.data.party.members.length,capacity);
  assert.equal(result.data.party.members.find(m=>m.id==='bob').ready,true);
  assert.equal(result.data.onlineMatches,false);
  if(capacity>2)assert.equal((await request('/party/mode','alice',{capacity:2})).status,409);
  assert.equal((await request('/party/leave','alice',{})).status,200);
  assert.equal((await request('/state','bob')).data.party,null);
  sqlite.close();
});
test('expired challenges, expired invites, and missing configuration fail closed',async()=>{
  const {request,friends,sqlite}=await fixture();
  sqlite.prepare('INSERT INTO challenges VALUES(?,?,?,?,?,?)').run('expired','register','unused','unused','invalid',now()-1);
  assert.equal((await request('/register/verify',null,{challengeId:'expired',response:{}})).status,400);
  await friends('alice','bob');
  const party=(await request('/party/create','alice',{capacity:2})).data.party.id;
  await request('/party/invite','alice',{id:'bob'});
  sqlite.prepare('UPDATE party_invites SET expires_at=?').run(now()-1);
  assert.equal((await request('/party/accept','bob',{id:party})).status,409);
  const unavailable=await worker.fetch(new Request(origin+'/api/connection/status'),{},{});
  assert.equal(unavailable.status,503);
  sqlite.close();
});
