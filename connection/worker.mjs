import {
  generateRegistrationOptions, verifyRegistrationResponse,
  generateAuthenticationOptions, verifyAuthenticationResponse
} from '@simplewebauthn/server';

const SESSION = '__Host-webnite_session';
const DAY = 86400000;
const encoder = new TextEncoder();
const now = () => Date.now();
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const unb64 = value => Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')), c => c.charCodeAt(0));
const random = () => b64(crypto.getRandomValues(new Uint8Array(32)));
const digest = async value => b64(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(value))));
const stmt = (db,sql,...args) => db.prepare(sql).bind(...args);
const one = (db,sql,...args) => stmt(db,sql,...args).first();
const all = async (db,sql,...args) => (await stmt(db,sql,...args).all()).results;
const run = (db,sql,...args) => stmt(db,sql,...args).run();
const changed = result => Number(result?.meta?.changes || 0);
const pair = (a,b) => a<b ? [a,b] : [b,a];
class ApiError extends Error { constructor(status,message){super(message);this.status=status;} }
const fail = (status,message) => { throw new ApiError(status,message); };
function json(data,status=200,headers={}) {
  return Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
}
function username(value) {
  if(typeof value !== 'string' || !/^[a-zA-Z0-9_]{3,24}$/.test(value.trim())) fail(400,'Use 3–24 letters, numbers or underscores.');
  return value.trim().toLowerCase();
}
function id(value) {
  if(typeof value!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(value)) fail(400,'Invalid identifier.');
  return value;
}
async function body(request) {
  if(!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) fail(415,'JSON required.');
  if(Number(request.headers.get('Content-Length')||0)>65536) fail(413,'Request too large.');
  const reader=request.body?.getReader(); if(!reader)fail(400,'JSON required.');
  const decoder=new TextDecoder();let value='',size=0;
  try { for(;;){const {done,value:chunk}=await reader.read();if(done)break;size+=chunk.byteLength;if(size>65536){await reader.cancel();fail(413,'Request too large.');}value+=decoder.decode(chunk,{stream:true});}value+=decoder.decode(); } finally {reader.releaseLock();}
  try {const data=JSON.parse(value);if(!data||typeof data!=='object'||Array.isArray(data))throw Error();return data;} catch {fail(400,'Invalid JSON.');}
}
async function rate(db,key,limit,windowMs) {
  const time=now(),bucket=Math.floor(time/windowMs),hash=await digest(key+':'+bucket);
  const row=await one(db,'INSERT INTO rate_windows(key,count,expires_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count',hash,(bucket+1)*windowMs);
  if(row.count>limit)fail(429,'Too many requests. Try again later.');
}
async function consume(db,data,purpose) {
  const c=await one(db,'DELETE FROM challenges WHERE id=? AND purpose=? AND expires_at>? RETURNING *',id(data.challengeId),purpose,now());
  if(!c)fail(400,'This passkey request expired or was already used.');
  if(!data.response||typeof data.response!=='object')fail(400,'Passkey response required.');
  return c;
}
async function issueSession(db,accountId) {
  const token=random(),time=now();
  await db.batch([stmt(db,'INSERT INTO sessions VALUES(?,?,?)',await digest(token),accountId,time+30*DAY),stmt(db,'UPDATE accounts SET last_seen=? WHERE id=?',time,accountId)]);
  return json({ok:true},200,{'Set-Cookie':SESSION+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=2592000'});
}
async function auth(db,request) {
  const token=request.headers.get('Cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(SESSION+'='))?.slice(SESSION.length+1);
  if(!token||!/^[A-Za-z0-9_-]{43}$/.test(token))fail(401,'Sign in first.');
  const hash=await digest(token);
  const user=await one(db,'SELECT a.id,a.username,a.last_seen FROM sessions s JOIN accounts a ON a.id=s.account_id WHERE s.token_hash=? AND s.expires_at>?',hash,now());
  if(!user)fail(401,'Session expired. Sign in again.');
  return {user,hash};
}
async function passkey(db,path,data,rp) {
  if(path==='/register/options'){
    const name=username(data.username);
    if(await one(db,'SELECT id FROM accounts WHERE username=?',name))fail(409,'That username is already registered.');
    const accountId=crypto.randomUUID(),challengeId=random();
    const options=await generateRegistrationOptions({rpName:'Webnite',rpID:rp.hostname,userName:name,userID:encoder.encode(accountId),attestationType:'none',authenticatorSelection:{residentKey:'required',userVerification:'required'},timeout:60000});
    await run(db,'INSERT INTO challenges VALUES(?,?,?,?,?,?)',challengeId,'register',accountId,name,options.challenge,now()+300000);
    return json({challengeId,options});
  }
  if(path==='/register/verify'){
    const c=await consume(db,data,'register');
    let verification;
    try {verification=await verifyRegistrationResponse({response:data.response,expectedChallenge:c.challenge,expectedOrigin:rp.origin,expectedRPID:rp.hostname,requireUserVerification:true});} catch {fail(400,'Passkey verification failed.');}
    if(!verification.verified||!verification.registrationInfo)fail(400,'Passkey verification failed.');
    const credential=verification.registrationInfo.credential;
    const transports=Array.isArray(data.response.response?.transports)?data.response.response.transports.filter(t=>typeof t==='string').slice(0,10):[];
    try {await db.batch([stmt(db,'INSERT INTO accounts VALUES(?,?,?,?)',c.account_id,c.username,now(),now()),stmt(db,'INSERT INTO credentials VALUES(?,?,?,?,?)',credential.id,c.account_id,b64(credential.publicKey),credential.counter,JSON.stringify(transports))]);}
    catch(error){if(/unique|constraint/i.test(String(error)))fail(409,'Username or credential is already registered.');throw error;}
    return issueSession(db,c.account_id);
  }
  if(path==='/login/options'){
    const name=username(data.username),account=await one(db,'SELECT id FROM accounts WHERE username=?',name);
    if(!account)fail(404,'Account not found.');
    const credentials=await all(db,'SELECT id,transports FROM credentials WHERE account_id=?',account.id);
    const options=await generateAuthenticationOptions({rpID:rp.hostname,userVerification:'required',allowCredentials:credentials.map(c=>({id:c.id,transports:JSON.parse(c.transports)})),timeout:60000});
    const challengeId=random();
    await run(db,'INSERT INTO challenges VALUES(?,?,?,?,?,?)',challengeId,'login',account.id,name,options.challenge,now()+300000);
    return json({challengeId,options});
  }
  if(path==='/login/verify'){
    const c=await consume(db,data,'login'),credentialId=data.response.id;
    if(typeof credentialId!=='string'||credentialId.length>2048)fail(400,'Invalid credential.');
    const credential=await one(db,'SELECT * FROM credentials WHERE id=? AND account_id=?',credentialId,c.account_id);
    if(!credential)fail(401,'Passkey does not belong to that account.');
    let verification;
    try {verification=await verifyAuthenticationResponse({response:data.response,expectedChallenge:c.challenge,expectedOrigin:rp.origin,expectedRPID:rp.hostname,requireUserVerification:true,credential:{id:credential.id,publicKey:unb64(credential.public_key),counter:credential.counter,transports:JSON.parse(credential.transports)}});} catch {fail(401,'Passkey verification failed.');}
    if(!verification.verified)fail(401,'Passkey verification failed.');
    const update=await run(db,'UPDATE credentials SET counter=? WHERE id=? AND counter=?',verification.authenticationInfo.newCounter,credential.id,credential.counter);
    if(!changed(update))fail(409,'Concurrent sign-in. Try again.');
    return issueSession(db,c.account_id);
  }
  fail(404,'Unknown account endpoint.');
}
async function membership(db,uid){
  return one(db,'SELECT p.*,m.ready FROM party_members m JOIN parties p ON p.id=m.party_id WHERE m.account_id=?',uid);
}
async function state(db,user){
  const uid=user.id,time=now();
  const [friends,party,invites]=await Promise.all([
    all(db,'SELECT a.id,a.username,a.last_seen,f.state,f.requested_by FROM friendships f JOIN accounts a ON a.id=CASE WHEN f.a=? THEN f.b ELSE f.a END WHERE f.a=? OR f.b=? ORDER BY a.username',uid,uid,uid),
    membership(db,uid),
    all(db,'SELECT p.id,p.capacity,a.username AS leader FROM party_invites i JOIN parties p ON p.id=i.party_id JOIN accounts a ON a.id=p.leader_id JOIN friendships f ON f.a=min(p.leader_id,i.account_id) AND f.b=max(p.leader_id,i.account_id) AND f.state=? WHERE i.account_id=? AND i.expires_at>?','accepted',uid,time)
  ]);
  const members=party?await all(db,'SELECT a.id,a.username,a.last_seen,m.ready FROM party_members m JOIN accounts a ON a.id=m.account_id WHERE m.party_id=? ORDER BY m.joined_at,a.id',party.id):[];
  return {user:{id:uid,username:user.username},friends:friends.map(f=>({id:f.id,username:f.username,state:f.state,incoming:f.requested_by!==uid,online:f.state==='accepted'&&f.last_seen>time-90000})),party:party?{id:party.id,leaderId:party.leader_id,capacity:party.capacity,members:members.map(m=>({id:m.id,username:m.username,ready:!!m.ready,online:m.last_seen>time-90000}))}:null,invites,onlineMatches:false};
}
async function action(db,path,data,user){
  const uid=user.id,time=now();
  if(path==='/presence'){
    await run(db,'UPDATE accounts SET last_seen=? WHERE id=? AND last_seen<?',time,uid,time-30000);
  } else if(path==='/friends/request'){
    const other=await one(db,'SELECT id FROM accounts WHERE username=?',username(data.username));
    if(!other||other.id===uid)fail(400,'No eligible player with that username.');
    const [a,b]=pair(uid,other.id);
    const result=await run(db,'INSERT INTO friendships(a,b,requested_by,state,created_at) SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM friendships WHERE a=? OR b=?)<100 AND (SELECT COUNT(*) FROM friendships WHERE a=? OR b=?)<100 ON CONFLICT(a,b) DO NOTHING',a,b,uid,'pending',time,uid,uid,other.id,other.id);
    if(!changed(result))fail(409,'Request already exists or friend limit reached.');
  } else if(path==='/friends/accept'||path==='/friends/remove'){
    const other=id(data.id),[a,b]=pair(uid,other);
    const result=path.endsWith('/accept')?await run(db,'UPDATE friendships SET state=? WHERE a=? AND b=? AND requested_by=? AND state=?','accepted',a,b,other,'pending'):await run(db,'DELETE FROM friendships WHERE a=? AND b=?',a,b);
    if(!changed(result))fail(409,'No matching request or friendship.');
  } else if(path==='/party/create'){
    const capacity=data.capacity;
    if(![2,3,4].includes(capacity))fail(400,'Choose Duos, Trios or Squads.');
    if(await membership(db,uid))fail(409,'Leave your existing party first.');
    const partyId=crypto.randomUUID();
    await db.batch([stmt(db,'INSERT INTO parties VALUES(?,?,?,?)',partyId,uid,capacity,time),stmt(db,'INSERT INTO party_members VALUES(?,?,0,?)',partyId,uid,time)]);
  } else if(path==='/party/invite'){
    const other=id(data.id),p=await membership(db,uid);
    if(!p||p.leader_id!==uid||other===uid)fail(403,'Only the party leader can invite friends.');
    const [a,b]=pair(uid,other);
    const result=await run(db,'INSERT INTO party_invites(party_id,account_id,expires_at) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM friendships WHERE a=? AND b=? AND state=?) AND EXISTS(SELECT 1 FROM parties WHERE id=? AND leader_id=? AND capacity>(SELECT COUNT(*) FROM party_members WHERE party_id=?)) AND NOT EXISTS(SELECT 1 FROM party_members WHERE account_id=?) ON CONFLICT(party_id,account_id) DO UPDATE SET expires_at=excluded.expires_at',p.id,other,time+300000,a,b,'accepted',p.id,uid,p.id,other);
    if(!changed(result))fail(409,'Friend is unavailable or the party is full.');
  } else if(path==='/party/accept'){
    const partyId=id(data.id);
    if(await membership(db,uid))fail(409,'Leave your existing party first.');
    let result;
    try{result=await run(db,'INSERT INTO party_members(party_id,account_id,ready,joined_at) SELECT p.id,?,0,? FROM parties p JOIN party_invites i ON p.id=i.party_id JOIN friendships f ON f.a=min(p.leader_id,i.account_id) AND f.b=max(p.leader_id,i.account_id) AND f.state=? WHERE p.id=? AND i.account_id=? AND i.expires_at>? AND p.capacity>(SELECT COUNT(*) FROM party_members WHERE party_id=p.id)',uid,time,'accepted',partyId,uid,time);}catch(error){if(/constraint|party full/i.test(String(error)))fail(409,'Party is full or you already joined one.');throw error;}
    if(!changed(result))fail(409,'Invite expired or party is full.');
    await run(db,'DELETE FROM party_invites WHERE account_id=?',uid);
  } else if(path==='/party/decline'){
    await run(db,'DELETE FROM party_invites WHERE account_id=? AND party_id=?',uid,id(data.id));
  } else if(path==='/party/leave'){
    const p=await membership(db,uid);
    if(!p)fail(409,'You are not in a party.');
    if(p.leader_id===uid)await run(db,'DELETE FROM parties WHERE id=? AND leader_id=?',p.id,uid);
    else await run(db,'DELETE FROM party_members WHERE account_id=? AND party_id=?',uid,p.id);
  } else if(path==='/party/mode'){
    const p=await membership(db,uid);
    if(!p||p.leader_id!==uid)fail(403,'Only the leader can change the mode.');
    if(![2,3,4].includes(data.capacity))fail(400,'Invalid team size.');
    const result=await run(db,'UPDATE parties SET capacity=? WHERE id=? AND leader_id=? AND (SELECT COUNT(*) FROM party_members WHERE party_id=?)<=?',data.capacity,p.id,uid,p.id,data.capacity);
    if(!changed(result))fail(409,'Too many party members for that mode.');
  } else if(path==='/party/ready'){
    if(typeof data.ready!=='boolean')fail(400,'Invalid readiness.');
    const result=await run(db,'UPDATE party_members SET ready=? WHERE account_id=?',data.ready?1:0,uid);
    if(!changed(result))fail(409,'Join a party first.');
  } else fail(404,'Unknown social endpoint.');
  return json(await state(db,user));
}
export default {
  async fetch(request,env,ctx){
    try {
      if(!env.DB||!env.APP_ORIGIN)fail(503,'Online services are not configured.');
      const rp=new URL(env.APP_ORIGIN),url=new URL(request.url);
      if(url.origin!==rp.origin||!url.pathname.startsWith('/api/connection/'))fail(404,'Unknown endpoint.');
      const path=url.pathname.slice('/api/connection'.length);
      if(request.method==='GET'&&path==='/status')return json({available:true,onlineMatches:false});
      if(request.method==='POST'){
        if(request.headers.get('Origin')!==rp.origin)fail(403,'Invalid request origin.');
        if(path.startsWith('/register/')||path.startsWith('/login/')){
          await rate(env.DB,'auth:'+ (request.headers.get('CF-Connecting-IP')||'local'),24,600000);
          const data=await body(request);
          if(Math.random()<.05)ctx.waitUntil(env.DB.batch([stmt(env.DB,'DELETE FROM challenges WHERE expires_at<?',now()),stmt(env.DB,'DELETE FROM sessions WHERE expires_at<?',now()),stmt(env.DB,'DELETE FROM rate_windows WHERE expires_at<?',now()),stmt(env.DB,'DELETE FROM party_invites WHERE expires_at<?',now())]).catch(()=>{}));
          return await passkey(env.DB,path,data,rp);
        }
      } else if(request.method!=='GET')fail(405,'Method not allowed.');
      const {user,hash}=await auth(env.DB,request);
      if(request.method==='GET'&&path==='/state')return json(await state(env.DB,user));
      if(request.method!=='POST')fail(404,'Unknown endpoint.');
      if(path==='/logout'){
        await run(env.DB,'DELETE FROM sessions WHERE token_hash=?',hash);
        return json({ok:true},200,{'Set-Cookie':SESSION+'=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0'});
      }
      await rate(env.DB,'user:'+user.id,60,60000);
      return await action(env.DB,path,await body(request),user);
    }catch(error){
      if(error instanceof ApiError)return json({error:error.message},error.status);
      console.error('Connection request failed',error?.name);
      return json({error:'Online service could not complete the request.'},500);
    }
  }
};
