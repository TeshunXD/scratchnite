(() => {
  'use strict';
  const base='/api/connection';
  let root=null, model=null, available=null, message='', busy=false, entered='', refreshTimer=null, lastView='';
  let epoch=0;
  const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text!=null)node.textContent=text;if(cls)node.className=cls;return node;};
  async function api(path,data){
    const opts={credentials:'same-origin',cache:'no-store'};
    if(data!==undefined){opts.method='POST';opts.headers={'Content-Type':'application/json'};opts.body=JSON.stringify(data);}
    const response=await fetch(base+path,opts);
    let payload;try{payload=await response.json();}catch{payload={error:'Online service unavailable.'};}
    if(!response.ok){const error=new Error(payload.error||'Online request failed.');error.status=response.status;throw error;}
    return payload;
  }
  const bytes=value=>Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
  const encoded=value=>btoa(String.fromCharCode(...new Uint8Array(value))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  function publicKey(options,register){
    const native=register?PublicKeyCredential.parseCreationOptionsFromJSON:PublicKeyCredential.parseRequestOptionsFromJSON;
    if(native)return native.call(PublicKeyCredential,options);
    const copy={...options,challenge:bytes(options.challenge)};
    if(register)copy.user={...options.user,id:bytes(options.user.id)};
    for(const name of ['allowCredentials','excludeCredentials'])if(options[name])copy[name]=options[name].map(c=>({...c,id:bytes(c.id)}));
    return copy;
  }
  function credentialJSON(credential,register){
    if(credential.toJSON)return credential.toJSON();
    const r=credential.response,response={clientDataJSON:encoded(r.clientDataJSON)};
    if(register){response.attestationObject=encoded(r.attestationObject);response.transports=r.getTransports?.()||[];}
    else{response.authenticatorData=encoded(r.authenticatorData);response.signature=encoded(r.signature);response.userHandle=r.userHandle?encoded(r.userHandle):null;}
    return {id:credential.id,rawId:encoded(credential.rawId),type:credential.type,authenticatorAttachment:credential.authenticatorAttachment,clientExtensionResults:credential.getClientExtensionResults(),response};
  }
  async function signIn(register){
    if(!window.PublicKeyCredential||!navigator.credentials||!window.isSecureContext)throw Error('Passkeys require a supported browser and HTTPS.');
    const name=entered.trim();
    if(!/^[A-Za-z0-9_]{3,24}$/.test(name))throw Error('Enter a username with 3–24 letters, numbers or underscores.');
    const prefix=register?'/register':'/login';
    const result=await api(prefix+'/options',{username:name});
    const credential=await navigator.credentials[register?'create':'get']({publicKey:publicKey(result.options,register)});
    if(!credential)throw Error('Passkey request cancelled.');
    await api(prefix+'/verify',{challengeId:result.challengeId,response:credentialJSON(credential,register)});
    model=await api('/state');
    entered='';
  }
  function button(label,action){
    const b=el('button',label,'connection-button');
    b.type='button';b.disabled=busy;
    b.addEventListener('click',event=>{event.stopPropagation();perform(action);});
    return b;
  }
  function textInput(placeholder){
    const input=el('input');input.type='text';input.placeholder=placeholder;input.value=entered;input.maxLength=24;input.autocomplete='username';input.spellcheck=false;
    input.addEventListener('input',()=>{entered=input.value;});
    return input;
  }
  function group(label){const item=el('div',null,'connection-section');item.append(el('h3',label));return item;}
  function playerRow(name,status,...buttons){
    const item=el('div',null,'connection-player');
    const description=el('div');description.append(el('strong',name),el('small',status));item.append(description,...buttons);return item;
  }
  async function perform(action){
    if(busy)return;
    busy=true;message='';const generation=++epoch;render(true);
    try{await action();}catch(error){if(error.status===401)model=null;message=error.name==='NotAllowedError'?'Passkey cancelled or unavailable.':error.message;}
    finally{if(generation===epoch){busy=false;render(true);}}
  }
  const mutate=(path,data={})=>async()=>{model=await api(path,data);};
  function render(force=false){
    if(!root?.isConnected)return;
    const view=JSON.stringify([available,model,message,busy]);
    if(!force&&view===lastView)return;
    lastView=view;
    const active=document.activeElement,focusLabel=root.contains(active)?active.textContent:null;
    const scroll=root.scrollTop;
    root.replaceChildren();
    root.append(el('h3','WEBNITE CONNECTION','connection-title'));
    if(available===null){root.append(el('small','Connecting to online services…'));}
    else if(!available){root.append(el('small','Online services are not configured yet. Offline practice is still available.'),button('Retry connection',async()=>{await refresh(true);}));}
    else if(!model){
      root.append(el('small','Use a passkey to create or access your account. No password needed.'),textInput('Your username'));
      root.append(button('Create account',()=>signIn(true)),button('Sign in with passkey',()=>signIn(false)));
    }else{
      const account=group('Your account');account.append(playerRow(model.user.username,'Signed in'),button('Sign out',async()=>{await api('/logout',{});model=null;entered='';}));root.append(account);
      const party=group('Party');
      if(!model.party){
        party.append(el('small','Create a real online party. Online match transport is not enabled in this build.'));
        for(const [size,label] of [[2,'Duos'],[3,'Trios'],[4,'Squads']])party.append(button('Create '+label,mutate('/party/create',{capacity:size})));
      }else{
        const p=model.party,leader=p.leaderId===model.user.id;
        party.append(el('small',p.members.length+'/'+p.capacity+' · '+(['','','Duos','Trios','Squads'][p.capacity])+' · '+(leader?'Party leader':'Member')));
        for(const member of p.members)party.append(playerRow(member.username,(member.id===p.leaderId?'Leader · ':'')+(member.online?'Online':'Offline')+' · '+(member.ready?'Ready':'Not ready')));
        if(leader)for(const [size,label] of [[2,'Duos'],[3,'Trios'],[4,'Squads']])if(size>=p.members.length&&size!==p.capacity)party.append(button('Switch to '+label,mutate('/party/mode',{capacity:size})));
        const own=p.members.find(m=>m.id===model.user.id);
        if(own)party.append(button(own.ready?'Not ready':'Ready up',mutate('/party/ready',{ready:!own.ready})));
        party.append(button(leader?'Disband party':'Leave party',mutate('/party/leave')),el('small','Party readiness is shared. Playing an online match is not yet supported.'));
      }
      for(const invitation of model.invites)party.append(playerRow(invitation.leader,'Party invitation',button('Join',mutate('/party/accept',{id:invitation.id})),button('Decline',mutate('/party/decline',{id:invitation.id}))));
      root.append(party);
      const friends=group('Friends');friends.append(textInput('Add by username'),button('Send friend request',async()=>{model=await api('/friends/request',{username:entered});entered='';}));
      const friendRows=[...model.friends].sort((a,b)=>Number(b.online)-Number(a.online)||a.username.localeCompare(b.username));
      if(!friendRows.length)friends.append(el('small','No friends added yet.'));
      for(const friend of friendRows){
        const buttons=[];
        if(friend.state==='pending'&&friend.incoming)buttons.push(button('Accept',mutate('/friends/accept',{id:friend.id})));
        if(friend.state==='accepted'&&model.party?.leaderId===model.user.id&&model.party.members.length<model.party.capacity&&!model.party.members.some(m=>m.id===friend.id))buttons.push(button('Invite',mutate('/party/invite',{id:friend.id})));
        buttons.push(button(friend.state==='accepted'?'Remove':friend.incoming?'Decline':'Cancel',mutate('/friends/remove',{id:friend.id})));
        friends.append(playerRow(friend.username,friend.state==='accepted'?(friend.online?'Online':'Offline'):(friend.incoming?'Incoming request':'Request sent'),...buttons));
      }
      root.append(friends);
    }
    if(message){const status=el('div',message,'connection-message');status.setAttribute('role','status');root.append(status);}
    root.scrollTop=scroll;
    if(focusLabel){const candidate=Array.from(root.querySelectorAll('button')).find(b=>b.textContent===focusLabel&&!b.disabled);candidate?.focus();}
  }
  async function refresh(force=false){
    if(busy&&!force)return;
    if(!force&&(!root?.isConnected||root.contains(document.activeElement)&&document.activeElement.tagName==='INPUT'||document.hidden))return;
    const generation=epoch;
    try{
      const health=await api('/status');if(generation!==epoch)return;
      available=!!health.available;
      if(!available){model=null;return;}
      try{
        const next=await api('/state');if(generation!==epoch)return;model=next;
        if(model?.user)await api('/presence',{});
      }catch(error){if(generation!==epoch)return;if(error.status===401)model=null;else throw error;}
    }catch(error){if(generation!==epoch)return;available=false;model=null;}
    finally{if(generation===epoch)render();}
  }
  window.WebniteConnection={
    mount(node){
      if(root===node)return;
      root=node;lastView='';
      if(!node){clearInterval(refreshTimer);refreshTimer=null;return;}
      render(true);refresh(true);
      if(!refreshTimer)refreshTimer=setInterval(()=>refresh(),20000);
    }
  };
})();
