'use strict';
// Offline first: everything is saved on the device, then sent to Supabase. The newest edit of an item wins.
const ls={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch{}}};
let syncing=null, syncNote='', timer;
const configured=()=>Boolean(window.CLOUD?.url&&window.CLOUD?.key);
function cloudLine(){
  if(!configured())return '<p class="d">Cloud is not set up yet: your data is only on this device. See README.</p>';
  if(!ls.get('code'))return '<p class="d">This device is not connected to the cloud. '+btn('cloud','Connect','','p')+'</p>';
  return '<p id="cloud" class="mute">'+E(syncNote||'Cloud: connecting…')+'</p>'}
function note(t){syncNote=t;const el=$('#cloud');if(el)el.textContent=t}
async function rpc(changes,since){
  const r=await fetch(CLOUD.url.replace(/\/+$/,'')+'/rest/v1/rpc/frdb_sync',{method:'POST',headers:{apikey:CLOUD.key,'Content-Type':'application/json'},
    body:JSON.stringify({code:ls.get('code'),changes,since})});
  if(!r.ok)throw Error((await r.json().catch(()=>({}))).message||'server error '+r.status);
  return r.json()}
const raw=()=>new Promise((ok,no)=>{const q=db.transaction('r').objectStore('r').getAll();q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});
// apply changes to stored records without overwriting anything newer
const merge=(list,fn)=>new Promise((ok,no)=>{const t=db.transaction('r','readwrite'),s=t.objectStore('r');
  list.forEach(x=>{const q=s.get(x.id);q.onsuccess=()=>{const v=fn(x,q.result);if(v)s.put(v)}});t.oncomplete=ok;t.onabort=()=>no(t.error)});
async function run(pullOnly){
  const sent=pullOnly?[]:(await raw()).filter(x=>x.dirty&&x.type!=='meta');
  for(let i=0;i<sent.length;i+=10){const part=sent.slice(i,i+10);
    await rpc(part.map(({dirty,...x})=>x),null);
    await merge(part,(x,now)=>now&&now.u===x.u?{...now,dirty:0}:null)}
  const res=await rpc([],ls.get('since2')||'1970-01-01');
  const got=res.records.filter(valid);
  await merge(got,(x,now)=>!now||x.u>(now.u||0)?x:null);
  ls.set('since2',res.now);
  await load();
  note('Cloud: synced at '+new Date().toLocaleTimeString());
  if(got.length&&!$('#editor')&&!$('#dlg').open&&!['q','s'].includes(route[0]))render()}
function sync(){
  if(!configured()||!ls.get('code')||!db)return Promise.resolve();
  if(syncing)return syncing.then(()=>{},()=>{});
  return syncing=run().catch(e=>note('Cloud: not synced yet ('+e.message+'). Saved on this device; will retry.')).finally(()=>syncing=null)}
const later=()=>{clearTimeout(timer);timer=setTimeout(sync,1500)};
async function connect(){
  const v=await ask('Connect to cloud',[['code','Secret code (16 characters or more, same on every device)','password']]);
  if(!v)return;if(v.code.length<16)return alert('Use at least 16 characters.');
  await syncing;const old=ls.get('code');ls.set('code',v.code);ls.set('since2','');
  try{await run(true)}catch(e){ls.set('code',old||'');return alert('Could not connect: '+e.message)}
  // a new device has its own empty default countries: drop the duplicates
  const cs=all('country').sort((a,b)=>inC(b.id).length-inC(a.id).length||a.id.localeCompare(b.id)),seen=new Set(),extra=[];
  cs.forEach(c=>{const n=c.name.toLowerCase();if(seen.has(n)&&!inC(c.id).length)extra.push(c.id);seen.add(n)});
  if(extra.length){await write([],extra);extra.forEach(i=>R.delete(i))}
  await merge((await raw()).filter(x=>x.type!=='meta'),(x,now)=>({...now,u:now.u||1,dirty:1}));
  await sync();render();toast('Connected')}
addEventListener('online',sync);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
setInterval(()=>{if(!document.hidden)sync()},60000);
