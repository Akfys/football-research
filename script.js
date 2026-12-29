'use strict';
const POS=['Goalkeepers','Right Backs','Centre Backs','Left Backs','Defensive Midfielders','Central Midfielders','Attacking Midfielders','Right Wingers','Left Wingers','Strikers'];
const TEAMSEC=['Club History','Stadium Information','City Information','Club Legends','Arabic Players Who Represented the Club','Current Transfers','Historical Transfers','Club Records','Tactical Information','Other Information'];
const MATCH=['تاريخ {A}','تاريخ {B}','تاريخ مواجهات الفريقين','مباريات لا تنسى (إن وجدت)','أساطير {A}','أساطير {B}','لعيبة لعبت للفريقين','لعيبة عرب لعبت لـ {A}','لعيبة عرب لعبت لـ {B}','صفقات {A}','صفقات {B}','أداء {A} الموسم الماضي','أداء {B} الموسم الماضي','أداء {A} الموسم الحالي','أداء {B} الموسم الحالي','مدرب {A}','مدرب {B}','مواجهات المدربين','بطولات {A}','بطولات {B}','حكم المباراة','ملعب المباراة','مدينة المباراة','معلومات عن البطولة'];
const MATCH_EN=['{A}: Club History', '{B}: Club History', 'Head-to-Head History', 'Memorable Matches (if any)', '{A}: Legends', '{B}: Legends', 'Players Who Played for Both Clubs', 'Arab Players at {A}', 'Arab Players at {B}', '{A}: Transfers', '{B}: Transfers', '{A}: Last Season', '{B}: Last Season', '{A}: Current Season', '{B}: Current Season', '{A}: Coach', '{B}: Coach', 'Coaches Head-to-Head', '{A}: Trophies', '{B}: Trophies', 'Match Referee', 'Match Stadium', 'Match City', 'Competition Information'];
const DOT=['⚪','🟡','🟢'], STN=['Empty','Needs editing','Verified'];
const dot=x=>`<button data-a="st" data-id="${x.id}" title="${STN[x.st||0]}" aria-label="Status: ${STN[x.st||0]}">${DOT[x.st||0]}</button>`;
const $=s=>document.querySelector(s);
const E=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
let db, R=new Map(), editing=false, teamSort='manual';
const chan='BroadcastChannel' in window?new BroadcastChannel('frdb'):null;

/* ---------- storage: one IndexedDB record per country, team or player ---------- */
const open=()=>new Promise((ok,no)=>{const q=indexedDB.open('football-research',1);
  q.onupgradeneeded=()=>q.result.createObjectStore('r',{keyPath:'id'});q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});
function write(puts=[],dels=[],clear=false){return new Promise((ok,no)=>{
  const t=db.transaction('r','readwrite'),s=t.objectStore('r');
  if(clear){const keep=new Set(puts.map(x=>x.id));dels=[...R.keys()].filter(i=>i!=='meta'&&!keep.has(i))}
  puts.forEach(x=>{if(x.type!=='meta'){x.u=Math.max(Date.now(),(x.u||0)+1);x.dirty=1}s.put(x)});
  dels.forEach(id=>s.put({id,type:'gone',u:Date.now(),dirty:1}));
  t.oncomplete=()=>{chan&&chan.postMessage(1);later();ok()};
  t.onabort=t.onerror=()=>{alert('NOT SAVED: '+(t.error?.message||'storage error')+'. Keep this page open and copy your text.');no(t.error)};
})}
async function load(){const a=await new Promise((ok,no)=>{const q=db.transaction('r').objectStore('r').getAll();q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});R=new Map(a.filter(x=>x.type!=='gone').map(x=>[x.id,x]));
  for(const m of R.values())if(m.type==='match'){const [A,B]=m.name.split(' × '),fill=t=>t.replace('{A}',()=>A).replace('{B}',()=>B);
    m.sections.forEach(x=>{const k=MATCH_EN.findIndex(t=>fill(t)===x.title);if(k>=0)x.title=fill(MATCH[k])})}
  for(const p of R.values())if(p.type==='player'&&typeof p.text!=='string'){
    p.text=[...p.fields.filter(f=>f.v).map(f=>f.k+': '+f.v),...p.sections.filter(x=>x.text).map(x=>x.title+'\n'+x.text)].join('\n\n');p.fields=[];p.sections=[]}}
const save=async(...x)=>{await write(x);x.forEach(o=>R.set(o.id,o))};
const drop=async(ids)=>{await write([],ids);ids.forEach(i=>R.delete(i))};
const all=t=>[...R.values()].filter(x=>x.type===t).sort((a,b)=>a.order-b.order);
const inC=c=>all('team').filter(t=>t.countryId===c);
const squad=t=>all('player').filter(p=>p.teamId===t);

/* ---------- helpers ---------- */
function toast(m){const t=$('#toast');t.textContent=m;t.style.display='block';clearTimeout(t.h);t.h=setTimeout(()=>t.style.display='none',2200)}
async function copy(text){
  try{await navigator.clipboard.writeText(text)}catch{
    const a=document.createElement('textarea');a.value=text;document.body.append(a);a.select();
    const ok=document.execCommand('copy');a.remove();if(!ok)return toast('Copy failed. Select the text and copy it by hand.')}
  toast('Copied successfully')}
const svg=s=>'data:image/svg+xml,'+encodeURIComponent(s);
const SIL=svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" fill="#a8976f"><circle cx="40" cy="30" r="15"/><path d="M12 80c0-40 56-40 56 0"/></svg>');
const SHIELD=svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" fill="#b7a57b"><path d="M12 8h56v32q-4 24-28 34Q16 64 12 40z"/></svg>');
const stripes=(c,v)=>svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3 3" preserveAspectRatio="none">'+c.map((f,i)=>`<rect fill="${f}" ${v?`x="${i}" width="1" height="3"`:`y="${i}" height="1" width="3"`}/>`).join('')+'</svg>');
const ENG=svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20"><path fill="#fff" d="M0 0h30v20H0z"/><path fill="#c8102e" d="M13 0h4v8h13v4H17v8h-4v-8H0V8h13z"/></svg>');
function shrink(file){return new Promise((ok,no)=>{const u=URL.createObjectURL(file),i=new Image();
  i.onload=()=>{const k=Math.min(1,360/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=i.width*k;c.height=i.height*k;c.getContext('2d').drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(u);ok(c.toDataURL('image/webp',.88))};
  i.onerror=()=>no(toast('That image could not be read'));i.src=u})}

/* one dialog for every form. field: [key,label,type,value,options] */
function ask(title,fields){return new Promise(ok=>{const d=$('#dlg');
  d.innerHTML=`<form><h3>${E(title)}</h3>${fields.map(([k,l,t='text',v='',o])=>`<label>${E(l)}${t==='select'
    ?`<select name="${k}">${o.map(([val,n])=>`<option value="${E(val)}"${val===v?' selected':''}>${E(n)}</option>`).join('')}</select>`
    :`<input name="${k}" type="${t}" dir="auto" ${t==='file'?'accept="image/*"':`value="${E(v)}"`}>`}</label>`).join('')}
    <div class="bar"><button class="p">Save</button><button type="button" id="no">Cancel</button></div></form>`;
  const done=v=>{d.close();d.oncancel=null;ok(v)};
  d.querySelector('#no').onclick=()=>done(null);d.oncancel=()=>ok(null);
  d.querySelector('form').onsubmit=async e=>{e.preventDefault();const out={};
    try{for(const [k,,t] of fields){const el=e.target.elements[k];out[k]=t==='file'?(el.files[0]?await shrink(el.files[0]):''):el.value.trim()}}catch{return}
    done(out)};
  d.showModal()})}

const sections=names=>names.map(n=>({id:uid(),title:n,text:''}));
const posOpts=POS.map((p,i)=>[String(i),p]);
async function countryForm(c){const v=await ask(c?'Edit country':'Add country',[['name','Name','text',c?.name],['emoji','Flag emoji (optional)'],['img','Or flag image','file']]);
  if(!v?.name)return;const o=c||{id:uid(),type:'country',order:Date.now()};o.name=v.name;
  if(v.img){o.flag=v.img;o.emoji=''}else if(v.emoji){o.emoji=v.emoji;o.flag=''}await save(o)}
async function teamForm(t,countryId){const v=await ask(t?'Edit team':'Add team',[['name','Club name','text',t?.name],['label','Competition or division (optional)','text',t?.label],['logo','Club logo','file']]);
  if(!v?.name)return;const o=t||{id:uid(),type:'team',countryId,order:Date.now(),sections:sections(TEAMSEC),fields:[]};
  o.name=v.name;o.label=v.label;if(v.logo)o.logo=v.logo;await save(o)}
async function playerForm(p,teamId){const v=await ask(p?'Edit player':'Add player',[['name','Common name','text',p?.name],['num','Shirt number','number',p?.num],['pos','Main position','select',String(p?.pos??0),posOpts],['sec','Secondary positions','text',p?.sec],['photo','Photo','file']]);
  if(!v?.name)return;const o=p||{id:uid(),type:'player',teamId,order:Date.now(),text:'',sections:[],fields:[],transfers:[]};
  Object.assign(o,{name:v.name,num:v.num,pos:+v.pos,sec:v.sec});if(v.photo)o.photo=v.photo;await save(o)}
async function matchForm(){
  const teams=all('team');if(teams.length<2)return alert('Add at least two clubs first.');
  const o=teams.map(t=>[t.id,t.name+' ('+(R.get(t.countryId)?.name||'')+')']);
  const v=await ask('New match',[['a','First team','select',o[0][0],o],['b','Second team','select',o[1][0],o]]);if(!v)return;
  if(v.a===v.b)return alert('Choose two different teams.');
  const A=R.get(v.a).name,B=R.get(v.b).name,id=uid();
  await save({id,type:'match',name:A+' × '+B,order:Date.now(),archived:0,fields:[],sections:sections(MATCH.map(t=>t.replace('{A}',()=>A).replace('{B}',()=>B)))});
  location.hash='m/'+id}
const done=m=>m.sections.filter(x=>x.st===2).length+' / '+m.sections.length+' 🟢';
const mcard=m=>`<div class="card"><a href="#m/${m.id}"><b dir="auto">${E(m.name)}</b><span class="mute">${done(m)}</span></a>${m.archived?`<div class="bar">${btn('restore','Restore',m.id,'')}${btn('del','Delete forever',m.id,'d')}</div>`:''}</div>`;
async function transfer(p){
  const teams=all('team').filter(t=>t.id!==p.teamId);if(!teams.length)return alert('Add the destination club first.');
  const cs=all('country').filter(c=>teams.some(t=>t.countryId===c.id));
  const a=await ask('Transfer: choose country',[['c','Destination country','select',cs[0].id,cs.map(c=>[c.id,c.name])]]);if(!a)return;
  const list=teams.filter(t=>t.countryId===a.c);
  const v=await ask('Transfer '+p.name,[['t','Destination club','select',list[0].id,list.map(t=>[t.id,t.name])],['date','Date','date',new Date().toISOString().slice(0,10)],['note','Fee or notes']]);if(!v)return;
  const from=R.get(p.teamId)?.name||'No club';
  p.transfers.push({id:uid(),from,to:R.get(v.t).name,date:v.date,note:v.note});p.teamId=v.t;p.order=Date.now();await save(p);toast('Transferred')}

/* ---------- pages ---------- */
const btn=(a,label,id='',cls='m')=>`<button class="${cls}" data-a="${a}" data-id="${id}">${label}</button>`;
const tools=id=>`<div class="tools">${btn('up','↑',id)}${btn('down','↓',id)}${btn('edit','Edit',id)}${btn('del','Delete',id,'m d')}</div>`;
const flag=c=>c.flag?`<img class="flag" src="${E(c.flag)}" alt="">`:`<span style="font-size:2.4rem">${E(c.emoji||'⚽')}</span>`;
const pcard=p=>`<div class="card"><a href="#p/${p.id}"><img class="av" src="${E(p.photo||SIL)}" alt=""><b dir="auto">${E(p.name)}</b><span class="mute">${p.num?'No. '+E(p.num)+', ':''}${POS[p.pos].replace(/s$/,'')}</span></a>${tools(p.id)}</div>`;
const clubName=p=>R.get(p.teamId)?.name||'No club';
const head=(title,back,actions='')=>`${back?`<a class="mute" href="${back}">‹ Back</a>`:''}<h1 dir="auto">${E(title)}</h1><div class="bar">${actions}${btn('mode',editing?'Done editing':'Edit mode','','')}</div>`;
const extras=o=>`<h3>Details</h3>${(o.fields||[]).map(f=>`<div class="row"><span dir="auto"><b>${E(f.k)}:</b> ${E(f.v)}</span>${btn('fedit','Edit',f.id,'')}${btn('fup','↑',f.id)}${btn('fdown','↓',f.id)}${btn('fdel','✕',f.id,'m d')}</div>`).join('')}${btn('fadd','Add field','','')}
<h3>Research sections</h3>${o.sections.map(s=>`<div class="row"><a href="#s/${o.id}/${s.id}" dir="auto">${E(s.title)} ${s.text?'':'<span class="mute">(empty)</span>'}</a>${btn('scopy','Copy',s.id,'p')}${btn('sup','↑',s.id)}${btn('sdown','↓',s.id)}${btn('sren','Rename',s.id)}${btn('sdel','✕',s.id,'m d')}</div>`).join('')}${btn('sadd','Add section','','')}`;

const pages={
  '':()=>head('Countries','',btn('addc','Add country','','p')+btn('export','Download backup','','p')+btn('import','Restore from file','',''))+cloudLine()+backupNote()+`<div class="grid">${all('country').map(c=>`<div class="card"><a href="#c/${c.id}">${flag(c)}<b dir="auto">${E(c.name)}</b><span class="mute">Teams: ${inC(c.id).length}</span></a>${tools(c.id)}</div>`).join('')}</div>`,
  c:id=>{const c=R.get(id);let t=inC(id);if(teamSort==='az')t.sort((a,b)=>a.name.localeCompare(b.name));
    return head(c.name,'#',btn('addt','Add team',id,'p')+btn('sort',teamSort==='az'?'Manual order':'Sort A to Z','',''))+`<input id="filter" placeholder="Filter teams" aria-label="Filter teams"><p></p><div class="grid">${t.map(t=>`<div class="card team"><a href="#t/${t.id}"><img class="logo" src="${E(t.logo||SHIELD)}" alt=""><b dir="auto">${E(t.name)}</b><span class="mute">${E(t.label)}</span></a>${tools(t.id)}</div>`).join('')||'<p>No teams yet. Press Add team.</p>'}</div>`},
  t:id=>{const t=R.get(id),s=squad(id);return head(t.name,'#c/'+t.countryId,btn('addp','Add player',id,'p')+btn('edit','Edit club',id,''))+`<img class="logo" src="${E(t.logo||SHIELD)}" alt=""> <span class="mute">${E(t.label)}</span>${extras(t)}<h3>Squad</h3>${POS.map((n,i)=>{const g=s.filter(p=>p.pos===i);return `<h4>${n}</h4><div class="grid">${g.map(pcard).join('')||'<span class="mute">None yet</span>'}</div>`}).join('')}`},
  p:id=>{const p=R.get(id);return head(p.name,p.teamId?'#t/'+p.teamId:'#data',btn('scopy','Copy',id,'p')+btn('write','Edit text',id,'')+btn('move','Transfer player',id,'')+btn('edit','Edit player',id,''))+`<img class="av" src="${E(p.photo||SIL)}" alt=""><p>${E(clubName(p))}, ${POS[p.pos]}${p.num?', No. '+E(p.num):''}${p.sec?'<br>Also plays: '+E(p.sec):''}</p><div class="read" id="text">${E(p.text)||'Nothing here yet. Press Edit text and paste your research.'}</div><h3>Transfer history</h3>${p.transfers.map(x=>`<div class="row"><span dir="auto">${E(x.date)}: ${E(x.from)} to ${E(x.to)} ${E(x.note)}</span>${btn('xedit','Edit',x.id)}${btn('xdel','✕',x.id,'m d')}</div>`).join('')||'<p class="mute">No transfers recorded.</p>'}${btn('xadd','Add past transfer')}`},
  s:(oid,sid)=>{const o=R.get(oid),s=o.sections.find(x=>x.id===sid),back=`#${{team:'t',player:'p',match:'m'}[o.type]}/${oid}`;
    return `<a class="mute" href="${back}">‹ ${E(o.name)}</a><h1 dir="auto">${E(s.title)}</h1><div class="bar">${o.type==='match'?dot(s):''}${btn('scopy','Copy',sid,'p')}${btn('write','Edit',sid,'')}${btn('sren','Rename',sid,'')}${btn('sdel','Delete',sid,'d')}</div><div class="read" id="text" data-s="${sid}">${E(s.text)||'Nothing here yet. Press Edit and paste your research.'}</div>`},
  m:id=>{
    if(!id){const l=all('match').filter(m=>!m.archived);return head('Matches','',btn('addm','Add match','','p')+'<a href="#ar">Archive</a>')+`<div class="grid">${l.map(mcard).join('')||'<p>No matches yet.</p>'}</div>`}
    const m=R.get(id);return head(m.name,m.archived?'#ar':'#m',m.archived?btn('restore','Restore',id,''):btn('arch','Archive',id,''))+`<p class="mute">${done(m)}</p><div dir="rtl">${m.sections.map(x=>`<div class="row">${dot(x)}<a href="#s/${id}/${x.id}">${E(x.title)}</a>${btn('scopy','Copy',x.id,'p')}</div>`).join('')}</div>`},
  ar:()=>head('Match archive','#m')+`<div class="grid">${all('match').filter(m=>m.archived).map(mcard).join('')||'<p>The archive is empty.</p>'}</div>`,
  q:()=>`<h1>Search</h1><div class="bar"><input id="q" placeholder="Name or any research text" dir="auto"><select id="fc"><option value="">All countries</option>${all('country').map(c=>`<option value="${c.id}">${E(c.name)}</option>`)}</select><select id="ft"><option value="">All teams</option>${all('team').map(t=>`<option value="${t.id}">${E(t.name)}</option>`)}</select><select id="fp"><option value="">All positions</option>${POS.map((p,i)=>`<option value="${i}">${p}</option>`)}</select></div><div id="res"></div>`,
  data:()=>{const free=all('player').filter(p=>!R.get(p.teamId)),last=R.get('meta')?.backup;
    return head('Database and backup','',btn('export','Export backup','','p')+btn('import','Restore from file','',''))+`<input type="file" id="file" accept=".json" hidden><p>Last backup exported: <b>${last?new Date(last).toLocaleString():'never'}</b></p><p>${all('country').length} countries, ${all('team').length} teams, ${all('player').length} players.</p><p class="mute">A copy is kept on this device, and in your cloud once connected. Keep exporting backups as well.</p><h3>Players without a club</h3><div class="grid">${free.map(pcard).join('')||'<span class="mute">None</span>'}</div>`},
  settings:()=>`<h1>Settings</h1><p id="persist">Checking storage protection…</p><p class="mute">Protected storage asks the browser not to clear your library when space runs low. Keep exporting backups either way.</p>`
};
function backupNote(){const last=R.get('meta')?.backup,days=last?Math.floor((Date.now()-last)/864e5):null;
  return `<input type="file" id="file" accept=".json" hidden><p class="${days===null||days>=7?'d':'mute'}">${days===null?'You have not downloaded a backup yet.':'Last backup downloaded: '+new Date(last).toLocaleString()+(days>=7?' ('+days+' days ago). Download a new one.':'')}</p>`}
let route=[''];
function render(){
  document.body.classList.toggle('edit',editing);document.body.classList.remove('open');
  route=location.hash.slice(1).split('/');
  const [p,a,b]=route;let html;try{html=(pages[p]||pages[''])(a,b)}catch{html='<h1>Not found</h1><a href="#">Back to countries</a>'}
  $('#main').innerHTML=html;
  $('#side').innerHTML=`<h2>Research Library</h2><a href="#q">Search</a><a href="#">Dashboard</a><a href="#m">Matches</a><p class="mute">Countries</p>${all('country').map(c=>`<a href="#c/${c.id}">${E(c.name)}</a>`).join('')}<hr><a href="#data">Database, backup and restore</a><a href="#settings">Settings</a>`;
  if(p==='q'){search();$('#q').focus()}
  if(p==='settings')navigator.storage?.persisted().then(ok=>ok||navigator.storage.persist()).then(ok=>{const e=$('#persist');if(e)e.textContent=ok?'Storage protection is on.':'This browser has not granted storage protection. Installing the app may help.'});
}
function search(){
  const q=$('#q').value.toLowerCase(),c=$('#fc').value,t=$('#ft').value,p=$('#fp').value,out=[];
  const add=(h,t)=>out.push(`<div class="row"><a href="${h}" dir="auto">${E(t)}</a></div>`);
  const text=o=>[o.name,o.label,o.text,...(o.fields||[]).map(f=>f.k+' '+f.v)].join(' ').toLowerCase();
  if(q||c||t||p)for(const o of R.values()){
    if(o.type==='meta')continue;
    const team=o.type==='player'?R.get(o.teamId):o.type==='team'?o:null;
    if(c&&(team?.countryId??o.id)!==c)continue;if(t&&team?.id!==t)continue;if(p&&(o.type!=='player'||o.pos!==+p))continue;
    const link=`#${{country:'c',team:'t',player:'p',match:'m'}[o.type]}/${o.id}`;
    if(text(o).includes(q))add(link,o.name+(o.type==='player'?' ('+clubName(o)+')':''));
    for(const s of o.sections||[])if(q&&(s.title+' '+s.text).toLowerCase().includes(q))add(`#s/${o.id}/${s.id}`,o.name+': '+s.title);
  }
  $('#res').innerHTML=out.join('')||'<p class="mute">No results. Type a name or choose a filter.</p>'}

/* ---------- actions ---------- */
async function swap(a,b){if(!a||!b)return;[a.order,b.order]=[b.order,a.order];await save(a,b)}
const move=(arr,i,d)=>{const j=i+d;if(j>=0&&j<arr.length)[arr[i],arr[j]]=[arr[j],arr[i]]};
async function act(a,id){
  const [page,oid]=route,o=R.get(oid),rec=R.get(id);
  if(a==='mode'){editing=!editing}
  else if(a==='cloud'){await connect();return}
  else if(a==='addm'){await matchForm()}
  else if(a==='arch'||a==='restore'){rec.archived=a==='arch'?1:0;await save(rec);if(a==='arch'){location.hash='m';toast('Moved to archive')}}
  else if(a==='sort')teamSort=teamSort==='az'?'manual':'az';
  else if(a==='addc')await countryForm();
  else if(a==='addt')await teamForm(null,id);
  else if(a==='addp')await playerForm(null,id);
  else if(a==='move')await transfer(rec);
  else if(a==='edit')await({country:countryForm,team:teamForm,player:playerForm})[rec.type](rec);
  else if(a==='up'||a==='down'){
    if(rec.type==='team'&&teamSort==='az')return toast('Switch to manual order first');
    const l=rec.type==='country'?all('country'):rec.type==='team'?inC(rec.countryId):squad(rec.teamId).filter(p=>p.pos===rec.pos);
    await swap(rec,l[l.indexOf(rec)+(a==='up'?-1:1)])}
  else if(a==='del'){
    const msg={country:'Delete this country and its teams? Player profiles are kept under "without a club".',team:'Delete this team and its research? Player profiles are kept under "without a club".',match:'Permanently delete this match and all its research?',player:'Permanently delete this player and all his research?'}[rec.type];
    if(!confirm(msg))return;
    const teams=rec.type==='country'?inC(id):rec.type==='team'?[rec]:[];
    const freed=teams.flatMap(t=>squad(t.id));freed.forEach(p=>p.teamId=null);
    const gone=[id,...teams.map(t=>t.id)];await write(freed,gone);gone.forEach(i=>R.delete(i));if(rec.type==='match'&&page==='m')location.hash='ar'}
  else if(a==='export'){await exportData()}
  else if(a==='import'){$('#file').click();return}
  else if(o){
    const s=o.type==='player'&&(a==='scopy'||a==='write')?o:o.sections.find(x=>x.id===id);
    if(a==='scopy')return copy($('#editor')?.value??s.text);
    if(a==='write'){const el=$('#text');if(!el)return;
      el.outerHTML=`<textarea id="editor" class="big" dir="auto">${E(s.text).replace(/^\n/,'\n\n')}</textarea><div class="bar"><button class="p" id="done">Save</button><span class="mute" id="state">Saves as you type</span></div>`;
      let h;const commit=async()=>{clearTimeout(h);const v=$('#editor')?.value??last;last=v;s.text=v;await save(o);const st=$('#state');if(st)st.textContent='Saved'};
      let last=s.text;$('#editor').oninput=e=>{last=s.text=e.target.value;$('#state').textContent='Saving…';clearTimeout(h);h=setTimeout(commit,500)};
      $('#done').onclick=async()=>{await commit();render();toast('Saved')};$('#editor').onblur=commit;return}
    if(a==='st'){s.st=((s.st||0)+1)%3}
    else if(a==='sadd'||a==='sren'){const v=await ask('Section title',[['t','Title','text',s?.title]]);if(!v?.t)return;if(a==='sren')s.title=v.t;else o.sections.push(...sections([v.t]))}
    else if(a==='sup'||a==='sdown')move(o.sections,o.sections.indexOf(s),a==='sup'?-1:1);
    else if(a==='sdel'){if(!confirm('Delete the section "'+s.title+'" and its text?'))return;o.sections=o.sections.filter(x=>x!==s)}
    else if(a[0]==='f'){o.fields||=[];const i=o.fields.findIndex(f=>f.id===id),f=o.fields[i];
      if(a==='fadd'||a==='fedit'){const v=await ask('Field',[['k','Field name','text',f?.k],['v',f?.k==='Date of birth'?'Value (YYYY-MM-DD)':'Value','text',f?.v]]);if(!v?.k)return;f?Object.assign(f,v):o.fields.push({id:uid(),...v})}
      else if(a==='fdel'){if(!confirm('Delete this field?'))return;o.fields.splice(i,1)}
      else move(o.fields,i,a==='fup'?-1:1)}
    else if(a[0]==='x'){const i=o.transfers.findIndex(x=>x.id===id),x=o.transfers[i];
      if(a==='xdel'){if(!confirm('Delete this history entry?'))return;o.transfers.splice(i,1)}
      else{const v=await ask('Transfer record',[['from','From','text',x?.from],['to','To','text',x?.to],['date','Date','date',x?.date],['note','Fee or notes','text',x?.note]]);if(!v)return;x?Object.assign(x,v):o.transfers.push({id:uid(),...v})}}
    await save(o);if(a==='sdel'&&page==='s'){location.hash={team:'t/',player:'p/',match:'m/'}[o.type]+o.id;return}
  }
  render()}

/* ---------- backup ---------- */
async function exportData(){
  const meta={id:'meta',type:'meta',backup:Date.now()};await save(meta);
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'football-research',version:1,records:[...R.values()]})],{type:'application/json'}));
  a.download='football-backup-'+new Date().toISOString().slice(0,19).replace(/:/g,'-')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
const str=v=>typeof v==='string';
const valid=r=>r&&str(r.id)&&/^[\w-]+$/.test(r.id)&&(r.type==='meta'||r.type==='gone'||(['country','team','player','match'].includes(r.type)&&str(r.name)
  &&(r.type==='country'||(Array.isArray(r.sections)&&r.sections.every(s=>s&&/^\w+$/.test(s.id)&&str(s.title)&&str(s.text))&&Array.isArray(r.fields)&&r.fields.every(f=>f&&/^\w+$/.test(f.id))))
  &&(r.type!=='player'||(POS[r.pos]&&Array.isArray(r.transfers)&&r.transfers.every(x=>x&&/^\w+$/.test(x.id))))));
async function importData(file){
  let d;try{d=JSON.parse(await file.text());if(d.app!=='football-research'||d.version!==1||!d.records.every(valid))throw 0}
  catch{return alert('This file is damaged or is not a library backup. Nothing was changed.')}
  const v=await ask(`Restore ${d.records.length} records`,[['mode','How should it be restored?','select','merge',[['merge','Merge: add, and overwrite matching items with the file'],['replace','Replace: erase this library, then load the file']]]]);
  if(!v)return;
  if(!confirm(v.mode==='replace'?'Replace EVERYTHING here with the backup? Export first if unsure.':'Merge the backup? Matching items will be overwritten.'))return;
  await write(d.records,[],v.mode==='replace');await load();render();toast('Backup restored')}

/* ---------- start ---------- */
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)act(b.dataset.a,b.dataset.id).catch(console.error);if(e.target.id==='burger')document.body.classList.toggle('open')});
document.addEventListener('input',e=>{if(['q','fc','ft','fp'].includes(e.target.id))search();
  if(e.target.id==='filter')document.querySelectorAll('.team').forEach(c=>c.hidden=!c.textContent.toLowerCase().includes(e.target.value.toLowerCase()))});
document.addEventListener('change',e=>{if(e.target.id==='file'&&e.target.files[0])importData(e.target.files[0])});
addEventListener('hashchange',render);
if(chan)chan.onmessage=async()=>{await load();if(!$('#editor')&&!$('#dlg').open)render()};
(async()=>{try{db=await open();await load();
  if(!R.has('meta')){const c=[['Spain',stripes(['#aa151b','#f1bf00','#aa151b'])],['Germany',stripes(['#000','#d00','#ffce00'])],['Italy',stripes(['#009246','#fff','#ce2b37'],1)],['Egypt',stripes(['#ce1126','#fff','#000'])],['Portugal',stripes(['#046a38','#da291c','#da291c'],1)],['England',ENG]]
    .map(([name,flag],i)=>({id:uid()+i,type:'country',name,flag,order:i}));await save({id:'meta',type:'meta'},...c)}
  render();navigator.storage?.persist?.();sync();
}catch(e){$('#main').textContent='The library could not open its storage. Leave private browsing and reload. '+e}})();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
