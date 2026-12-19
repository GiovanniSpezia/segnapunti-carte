{
/* giocatori in comune tra i giochi, con i gruppi (amici, famiglia…).
   Tutto in un'unica voce di localStorage: { players:[nomi], groups:[{id,name,m:[nomi]}], sel:'all'|id del gruppo scelto } */
const SP_KEY='segnapunti-giocatori-v1';
const spLow=s=>String(s).trim().toLowerCase();
const spEsc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function spGet(){
  let o=null;try{o=JSON.parse(localStorage.getItem(SP_KEY))}catch(e){}
  o=o&&typeof o==='object'?o:{};
  const seen=new Set(),players=[];
  for(let x of Array.isArray(o.players)?o.players:[]){x=String(x??'').trim().slice(0,20);if(x&&!seen.has(spLow(x))){seen.add(spLow(x));players.push(x)}}
  players.sort((a,b)=>a.localeCompare(b,'it'));
  const groups=(Array.isArray(o.groups)?o.groups:[]).filter(g=>g&&typeof g==='object'&&g.id).slice(0,50).map(g=>({id:String(g.id).slice(0,24),name:String(g.name??'').trim().slice(0,30)||'Gruppo',
    m:(Array.isArray(g.m)?g.m:[]).map(x=>String(x)).filter(x=>seen.has(spLow(x)))}));
  /* same: omonimi che nelle statistiche generali contano come una sola persona { nome in minuscolo: nome a cui si uniscono } */
  const same={};
  if(o.same&&typeof o.same==='object')for(const [k,v] of Object.entries(o.same)){
    const a=players.find(p=>spLow(p)===spLow(k)),b=players.find(p=>spLow(p)===spLow(v));
    if(a&&b&&a!==b)same[spLow(a)]=b;
  }
  return{players,groups,sel:groups.some(g=>g.id===o.sel)?o.sel:'all',same};
}
function spPut(o){try{localStorage.setItem(SP_KEY,JSON.stringify(o))}catch(e){}}
/* nome senza l'aggiunta tra parentesi: «Marco (Famiglia)» → «Marco» */
const spBase=n=>String(n??'').replace(/\s*\([^()]*\)\s*$/,'').trim()||String(n??'').trim();
/* nome con cui una persona conta nelle statistiche generali */
function spWhoFn(){const s=spGet().same;return n=>s[spLow(n)]||n}
const spNames=()=>spGet().players;
/* aggiunge i nomi nuovi; se è scelto un gruppo, i giocatori nuovi entrano anche lì */
function spAdd(list){
  const o=spGet(),have=new Set(o.players.map(spLow)),g=o.groups.find(x=>x.id===o.sel);let n=0;
  for(let x of list){x=String(x??'').trim().slice(0,20);if(!x||/^(Giocatore \d+|Squadra [A-C])$/.test(x)||have.has(spLow(x)))continue;
    o.players.push(x);have.add(spLow(x));n++;if(g)g.m.push(x)}
  if(n)spPut(o);return n;
}
function spRemove(x){const o=spGet(),k=spLow(x);o.players=o.players.filter(p=>spLow(p)!==k);o.groups.forEach(g=>g.m=g.m.filter(m=>spLow(m)!==k));
  for(const [a,b] of Object.entries(o.same))if(a===k||spLow(b)===k)delete o.same[a];spPut(o)}
function spSetSel(id){const o=spGet();o.sel=o.groups.some(g=>g.id===id)?id:'all';spPut(o)}
function spPool(){const o=spGet();if(o.sel==='all')return o.players;const m=new Set(o.groups.find(g=>g.id===o.sel).m.map(spLow));return o.players.filter(p=>m.has(spLow(p)))}
/* spazio: Chrome dà a ogni pagina circa 5 milioni di caratteri. Sopra l'80% il menu sposta le partite
   vecchie in un archivio compresso (deflate), che occupa circa un decimo: le statistiche lo leggono come prima */
const SP_QUOTA=5e6,SP_VKEY=g=>g+'-compresse-v1';
function spUsage(){let n=0;try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);n+=k.length+(localStorage.getItem(k)||'').length}}catch(e){}return n}
async function spZip(s){
  if(!window.CompressionStream)return null;
  const z=new Uint8Array(await new Response(new Blob([new TextEncoder().encode(s)]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  let b='';for(let i=0;i<z.length;i+=8192)b+=String.fromCharCode.apply(null,z.subarray(i,i+8192));return 'Z1:'+btoa(b);
}
async function spUnzip(s){
  if(!s||!s.startsWith('Z1:')||!window.DecompressionStream)return null;
  const u=Uint8Array.from(atob(s.slice(3)),c=>c.charCodeAt(0));
  return new TextDecoder().decode(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
}
async function spVaultGet(g){try{const s=await spUnzip(localStorage.getItem(SP_VKEY(g)));const a=s?JSON.parse(s):[];return Array.isArray(a)?a:[]}catch(e){return[]}}
async function spVaultPut(g,a){try{if(!a.length){localStorage.removeItem(SP_VKEY(g));return true}const z=await spZip(JSON.stringify(a));if(!z)return false;localStorage.setItem(SP_VKEY(g),z);return true}catch(e){return false}}
/* sul telefono la tastiera copre la parte bassa dello schermo: il gioco (che sta in una cornice) si
   restringe allo spazio sopra la tastiera, e il campo in cui si scrive viene portato in vista */
(function(){
  if(window.parent===window&&window.visualViewport){
    const vv=window.visualViewport;
    const fit=()=>{for(const f of document.querySelectorAll('iframe.app')){f.style.height=Math.round(vv.height)+'px';f.style.top=Math.round(vv.offsetTop)+'px'}};
    vv.addEventListener('resize',fit);vv.addEventListener('scroll',fit);
  }
  document.addEventListener('focusin',e=>{
    const t=e.target;
    if(!t||!t.matches||!t.matches('input:not([type=checkbox]):not([type=radio]),textarea'))return;
    setTimeout(()=>{try{if(document.activeElement===t)t.scrollIntoView({block:'center',behavior:'smooth'})}catch(_){}},350);
  });
})();
/* riga di bottoni per filtrare i nomi per gruppo; attr è l'attributo azione del gioco (data-act o data-a) */
function spChips(attr){
  const o=spGet();if(!o.groups.length)return'';
  return`<div class="spg" role="group" aria-label="Gruppo">${[{id:'all',name:'Tutti'},...o.groups].map(g=>`<button type="button" ${attr}="grp" data-g="${spEsc(g.id)}" aria-pressed="${o.sel===g.id}">${spEsc(g.name)}</button>`).join('')}</div>`;
}

/* collegamento al server della diretta (il servizio sul NAS di casa): un WebSocket che si ricollega da solo */
const LIVE_DEFAULT="https://segnapunti.tailfa770e.ts.net";
const LIVE_SRV_KEY='segnapunti-server-v1',LIVE_DEV_KEY='segnapunti-dispositivo-v1';
function liveBase(){let u='';try{u=localStorage.getItem(LIVE_SRV_KEY)||''}catch(e){}u=String(u||LIVE_DEFAULT).trim();if(!u)return'';if(!/^[a-z]+:\/\//i.test(u))u='https://'+u;return u.replace(/\/+$/,'')}
function liveWsUrl(){const b=liveBase();return b?b.replace(/^http/i,'ws')+'/ws':''}
function liveKey(){
  let k='';try{k=localStorage.getItem(LIVE_DEV_KEY)||''}catch(e){}
  if(!/^[a-z0-9]{24}$/.test(k)){const r=new Uint8Array(24);crypto.getRandomValues(r);k=Array.from(r,x=>'abcdefghijklmnopqrstuvwxyz0123456789'[x%36]).join('');try{localStorage.setItem(LIVE_DEV_KEY,k)}catch(e){}}
  return k;
}
function liveClient(){
  const h={connect:[],close:[],message:[]},acks=new Map();
  let ws=null,seq=0,delay=1000,timer=null,rx=0,up=false;
  const c={
    on(e,f){h[e].push(f);return c},
    subscribe(t){tx({t:'sub',k:t})},
    unsubscribe(t){tx({t:'unsub',k:t})},
    publish(t,v,o,cb){const id=++seq;if(cb)acks.set(id,cb);if(!tx({t:'pub',k:t,v:String(v),key:liveKey(),id})){acks.delete(id);if(cb)cb(new Error('scollegato'))}}
  };
  function tx(m){if(ws&&ws.readyState===1){try{ws.send(JSON.stringify(m));return true}catch(e){}}return false}
  function closed(){
    if(ws){ws.onopen=ws.onmessage=ws.onclose=ws.onerror=null;try{ws.close()}catch(e){}ws=null}
    for(const cb of acks.values())cb(new Error('scollegato'));acks.clear();
    if(up){up=false;h.close.forEach(f=>f())}
    clearTimeout(timer);timer=setTimeout(open,delay);delay=Math.min(delay*2,15000);
  }
  function open(){
    clearTimeout(timer);if(ws)return;
    const u=liveWsUrl();if(!u){timer=setTimeout(open,5000);return}
    try{ws=new WebSocket(u)}catch(e){ws=null;closed();return}
    rx=Date.now();
    ws.onopen=()=>{delay=1000;rx=Date.now();up=true;h.connect.forEach(f=>f())};
    ws.onmessage=e=>{rx=Date.now();let m;try{m=JSON.parse(e.data)}catch(x){return}
      if(m.t==='msg')h.message.forEach(f=>f(String(m.k),String(m.v||'')));
      else if(m.t==='ack'){const cb=acks.get(m.id);acks.delete(m.id);if(cb)cb(m.ok?null:new Error(m.e||'rifiutato'))}};
    ws.onclose=closed;ws.onerror=()=>{};
  }
  /* sui telefoni la rete cade senza avvisare: un "ping" ogni 20 s, e se il server tace da 50 s si riparte */
  setInterval(()=>{if(!ws)return;if(ws.readyState===1)tx({t:'ping'});if(Date.now()-rx>50000)closed()},20000);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)return;if(!ws){delay=1000;open()}else if(ws.readyState===1)tx({t:'ping'})});
  window.addEventListener('online',()=>{if(!ws){delay=1000;open()}});
  open();
  return c;
}

const $=id=>document.getElementById(id);
const esc=spEsc;
const UI={tab:null,arm:'',ren:false,sg:'all',bkArm:false};
let canStore=true;
try{localStorage.setItem('__t','1');canStore=localStorage.getItem('__t')==='1';localStorage.removeItem('__t')}catch(e){canStore=false}
$('warn').hidden=canStore;

/* una volta sola: porta qui i nomi già salvati dai segnapunti separati */
try{if(!localStorage.getItem('segnapunti-migr-v1')){
  const old=[];
  try{old.push(...(JSON.parse(localStorage.getItem('cirulla-rubrica-v1'))||[]))}catch(e){}
  try{old.push(...((JSON.parse(localStorage.getItem('briscola-v1'))||{}).roster||[]))}catch(e){}
  if(old.length)spAdd(old);
  localStorage.setItem('segnapunti-migr-v1','1');
}}catch(e){}

/* ---------- stato delle partite sulle carte dei giochi ---------- */
function readJ(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}}
function renderGames(){
  let t;
  for(const g of ['cirulla','scopa','scopone']){
    const c=readJ(g+'-v1');t='';
    if(c&&Array.isArray(c.rounds)&&c.rounds.length&&Array.isArray(c.names)){
      const tot=c.names.map((_,i)=>c.rounds.reduce((a,r)=>a+(Number((r.p||[])[i])||0),0));
      t=(c.over?'Ultima partita: ':'In corso: ')+c.names.map((n,i)=>String(n).slice(0,24)+' '+tot[i]).join(' – ');
    }
    $('st-'+g).textContent=t||'Nessuna partita in corso';
  }
  const b=readJ('briscola-v1');t='';
  if(b&&b.started&&Array.isArray(b.hands)&&b.hands.length)t='In corso: '+b.hands.length+(b.hands.length===1?' mano giocata':' mani giocate');
  $('st-briscola').textContent=t||'Nessuna partita in corso';
  for(const g of GAMES){let on=false;try{on=!!localStorage.getItem(g+'-diretta-v2')}catch(e){}$('lv-'+g).hidden=!on}
}

/* ---------- statistiche di tutti i giochi, per giocatore e per gruppo ---------- */
const GNAME={cirulla:'Cirulla',scopa:'Scopa',scopone:'Scopone',briscola:'Briscola'};
const isDefName=n=>/^(Giocatore \d+|Squadra [A-C])$/.test(String(n).trim());
function finishedGames(){
  const out=[];
  for(const g of ['cirulla','scopa','scopone']){
    for(const a of [...(readJ(g+'-archivio-v1')||[]),...(VA[g]||[])]){
      if(!a||!Array.isArray(a.names)||a.names.length<2)continue;
      const sides=a.names.map((n,i)=>{const p=((a.pl||[])[i]||[]).map(x=>String(x??'').trim()).filter(Boolean);return p.length?p:[String(n??'')]});
      const w=Math.max(0,Math.min(sides.length-1,Number(a.w)||0));
      /* se la squadra ha il nome predefinito (Squadra A…) mostro i giocatori */
      const lab=a.names.map((n,i)=>isDefName(n)&&!isDefName(sides[i][0])?sides[i].join(' e '):String(n));
      out.push({g,date:Number(a.date)||0,sides,w,txt:lab.map((n,i)=>n+' '+((a.tot||[])[i]??'')).join(' – '),win:lab[w]});
    }
  }
  /* briscola: una partita è finita quando un lato arriva alle mani vinte richieste (la chiamata a 5 non ha partite) */
  const b=readJ('briscola-v1');
  if(b&&Array.isArray(b.log)){
    const grp={};
    for(const e of [...(VA.briscola||[]),...b.log]){if(!e||e.mode==='5'||!Array.isArray(e.sp))continue;(grp[e.gid+'|'+e.mode]=grp[e.gid+'|'+e.mode]||[]).push(e)}
    for(const G of Object.values(grp)){
      const sides=G[0].sp.map(s=>(Array.isArray(s)?s:[]).map(String)),w=sides.map(()=>0);
      for(const e of G){if(e.w>=0&&e.w<w.length)w[e.w]++;const i=w.findIndex(x=>x>=(Number(e.tg)||2));
        if(i>=0){out.push({g:'briscola',date:Number(e.t)||0,sides,w:i,txt:sides.map((s,j)=>s.join(' e ')+' '+w[j]).join(' – '),win:sides[i].join(' e ')});break}}
    }
  }
  return out.sort((x,y)=>y.date-x.date);
}
/* ---------- spazio usato e compattazione ---------- */
const VA={};
/* sopra l'80% sposta nell'archivio compresso le partite più vecchie di un anno; se non basta accorcia la finestra.
   Gira all'apertura, prima che si apra un gioco, così nessun gioco riscrive i dati spostati. La partita in corso non si tocca. */
async function compact(){
  if(spUsage()<0.8*SP_QUOTA||!window.CompressionStream)return 0;
  let moved=0;
  for(const days of [365,180,90,30]){
    const cut=Date.now()-days*864e5;
    for(const g of ['cirulla','scopa','scopone']){
      const k=g+'-archivio-v1',a=readJ(k);if(!Array.isArray(a))continue;
      const old=a.filter(x=>x&&Number(x.date)<cut);if(!old.length)continue;
      const v=await spVaultGet(g),ids=new Set(v.map(x=>x.id));for(const x of old)if(!ids.has(x.id))v.push(x);
      v.sort((x,y)=>y.date-x.date);
      if(!await spVaultPut(g,v))return moved; /* prima si scrive l'archivio compresso, poi si toglie dall'altro */
      localStorage.setItem(k,JSON.stringify(a.filter(x=>!old.includes(x))));moved+=old.length;
    }
    const b=readJ('briscola-v1');
    if(b&&Array.isArray(b.log)){
      const old=b.log.filter(e=>e&&Number(e.t)<cut&&e.gid!==b.gid);
      if(old.length){
        const v=await spVaultGet('briscola'),ids=new Set(v.map(x=>x.id));for(const x of old)if(!ids.has(x.id))v.push(x);
        v.sort((x,y)=>x.t-y.t);
        if(!await spVaultPut('briscola',v))return moved;
        b.log=b.log.filter(e=>!old.includes(e));b.lbn=Math.max(0,(b.lbn||0)-old.length);
        localStorage.setItem('briscola-v1',JSON.stringify(b));moved+=old.length;
      }
    }
    if(spUsage()<0.7*SP_QUOTA)break;
  }
  return moved;
}
async function loadVA(){for(const g of ['cirulla','scopa','scopone','briscola'])VA[g]=await spVaultGet(g)}
function renderUsage(moved){
  const u=spUsage(),pc=Math.min(100,Math.round(u/SP_QUOTA*100)),mb=x=>x<1e5?Math.max(1,Math.round(x/1e3))+' KB':(x/1e6).toFixed(1).replace('.',',')+' MB';
  const nv=Object.values(VA).reduce((s,a)=>s+(a?a.length:0),0);
  $('spUse').innerHTML=`<div class="ubar" role="img" aria-label="Spazio usato ${pc}%"><i style="width:${Math.max(pc,1)}%"></i></div><p class="hint" style="margin-top:0">Spazio usato: <b>${mb(u)} su circa 5 MB (${pc}%)</b>. Sopra l'80% le partite più vecchie vengono compresse da sole, senza perdere statistiche.${nv?` Partite e mani già compresse: ${nv}.`:''}${moved?` Appena compresse: ${moved}.`:''}</p>`;
}
const ready=compact().catch(()=>0).then(async n=>{await loadVA();renderUsage(n);if(!$('home').hidden)renderStats();return n});
function renderStats(){
  const o=spGet(),grp=o.groups.find(g=>g.id===o.sel);
  const mem=grp?new Set(grp.m.map(spLow)):null,inG=p=>!mem||mem.has(spLow(p));
  let games=finishedGames();
  const have=[...new Set(games.map(x=>x.g))];
  if(UI.sg!=='all'&&!have.includes(UI.sg))UI.sg='all';
  $('stGames').innerHTML=have.length>1?[['all','Tutti i giochi'],...have.map(g=>[g,GNAME[g]])].map(([k,n])=>`<button data-sg="${k}" aria-selected="${UI.sg===k}">${n}</button>`).join(''):'';
  if(UI.sg!=='all')games=games.filter(x=>x.g===UI.sg);
  if(mem)games=games.filter(x=>x.sides.flat().some(inG));
  if(mem){const w=spWhoFn();for(const p of o.players)if(mem.has(spLow(p)))mem.add(spLow(w(p)))}
  $('stHint').textContent=(grp?`Giocatori del gruppo «${grp.name}»`:'Tutti i giocatori')+' · contano le partite finite. Il gruppo si sceglie qui sopra, in Giocatori.';
  if(!games.length){$('stBody').innerHTML='<p class="empty">Ancora nessuna partita finita'+(grp?' con questo gruppo':'')+'. Le statistiche si riempiono da sole a ogni partita conclusa.</p>';return}
  const P={},C={},who=spWhoFn();
  for(const x of games)x.sides.map(s=>s.map(p=>isDefName(p)?p:who(p))).forEach((s,i)=>{
    const won=i===x.w;
    for(const p of s){if(!p||isDefName(p)||!inG(p))continue;const k=spLow(p);const r=P[k]=P[k]||{n:p,g:0,v:0,by:{}};r.g++;if(won)r.v++;const b=r.by[x.g]=r.by[x.g]||[0,0];b[1]++;if(won)b[0]++}
    if(s.length===2&&s.every(p=>p&&!isDefName(p)&&inG(p))){const k=s.map(spLow).sort().join('|');const c=C[k]=C[k]||{n:[...s].sort((a,b)=>a.localeCompare(b,'it')).join(' e '),g:0,v:0};c.g++;if(won)c.v++}
  });
  const pct=r=>Math.round(r.v/r.g*100);
  const L=Object.values(P).sort((a,b)=>b.v-a.v||pct(b)-pct(a)||b.g-a.g);
  const CL=Object.values(C).sort((a,b)=>pct(b)-pct(a)||b.g-a.g).slice(0,5);
  const row=(r,extra)=>`<div class="srow"><b>${esc(r.n)}</b><span class="pct">${pct(r)}%</span><div class="bar"><i style="width:${pct(r)}%"></i></div><small>${r.v} ${r.v===1?'vinta':'vinte'} su ${r.g} ${r.g===1?'partita':'partite'}${extra||''}</small></div>`;
  $('stBody').innerHTML=`<p class="lbl" style="margin-top:4px">Classifica</p><div class="list">${L.map((r,i)=>row({...r,n:(i+1)+'. '+r.n},UI.sg==='all'&&Object.keys(r.by).length>1?' · '+Object.entries(r.by).map(([g,[v,n]])=>`${GNAME[g]} ${v}/${n}`).join(' · '):'')).join('')||'<p class="empty">Nessun giocatore con nome in queste partite.</p>'}</div>
    ${CL.length?`<p class="lbl">Coppie</p><div class="list">${CL.map(c=>row(c)).join('')}</div>`:''}
    <p class="lbl">Ultime partite</p><div class="last">${games.slice(0,8).map(x=>{const d=new Date(x.date);return`<div><b>${esc(GNAME[x.g])}</b> · vince ${esc(x.win)}<span>${esc(x.txt)}${x.date?' · '+d.toLocaleDateString('it-IT',{day:'numeric',month:'short'}):''}</span></div>`}).join('')}</div>`;
}

/* ---------- backup unico: tutte le voci salvate dai giochi e dai giocatori ---------- */
const BKRE=/^(segnapunti|cirulla|scopa|scopone|briscola)-/;
function collectAll(){const d={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(BKRE.test(k))d[k]=localStorage.getItem(k)}return d}
async function packAll(){
  const raw=new TextEncoder().encode(JSON.stringify({app:'segnapunti',v:1,date:Date.now(),data:collectAll()}));
  let bytes=raw,p='SEGNA1J:';
  if(window.CompressionStream)try{bytes=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());p='SEGNA1Z:'}catch(e){bytes=raw}
  let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode.apply(null,bytes.subarray(i,i+8192));
  return p+btoa(s);
}
async function unpackAll(t){
  const m=String(t).replace(/\s+/g,'').match(/SEGNA1([ZJ]):([A-Za-z0-9+/=]+)/);if(!m)throw new Error('codice');
  let u=Uint8Array.from(atob(m[2]),c=>c.charCodeAt(0));
  if(m[1]==='Z'){if(!window.DecompressionStream)throw new Error('vecchio');u=new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())}
  const o=JSON.parse(new TextDecoder().decode(u));
  if(!o||o.app!=='segnapunti'||!o.data||typeof o.data!=='object')throw new Error('codice');
  return o;
}
function bkMsg(t,bad){const e=$('bkMsg');e.textContent=t;e.className='msg'+(bad?' bad':'')}
async function bkAction(k){
  if(k==='file'||k==='copy'){
    const code=await packAll(),out=$('bkOut');
    if(k==='file'){
      const d=new Date(),name=`segnapunti-backup-${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}.txt`;
      const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([code],{type:'text/plain'}));a.download=name;document.body.appendChild(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(a.href),5000);
      bkMsg(`File «${name}» salvato nei Download.`);return;
    }
    out.value=code;out.hidden=false;
    let ok=false;try{await navigator.clipboard.writeText(code);ok=true}catch(e){out.select();try{ok=document.execCommand('copy')}catch(x){}}
    bkMsg(ok?'Codice copiato: incollalo dove vuoi (per esempio in una chat con te stesso).':'Non riesco a copiare da qui: tieni premuto sul codice qui sopra e copialo a mano.',!ok);return;
  }
  if(k==='restore'){
    const txt=$('bkIn').value;
    if(!txt.trim()){bkMsg('Incolla prima il codice, oppure carica il file.',true);return}
    let o;try{o=await unpackAll(txt)}catch(e){bkMsg(e.message==='vecchio'?'Questo browser è troppo vecchio per leggere il codice: aggiorna Chrome.':'Il codice non è valido o è incompleto.',true);UI.bkArm=false;return}
    const n=Object.keys(o.data).filter(x=>BKRE.test(x)).length;
    if(!UI.bkArm){UI.bkArm=true;const b=document.querySelector('[data-bk=restore]');b.textContent='Tocca di nuovo: sostituisce tutti i dati';b.className='btn arm';bkMsg(`Backup del ${new Date(o.date).toLocaleDateString('it-IT')} valido (${n} voci). I dati attuali di questo telefono verranno sostituiti.`);return}
    for(const key of Object.keys(collectAll()))localStorage.removeItem(key);
    for(const [key,val] of Object.entries(o.data))if(BKRE.test(key)&&typeof val==='string')localStorage.setItem(key,val);
    location.reload();
  }
}
$('bkFile').addEventListener('change',async e=>{const f=e.target.files&&e.target.files[0];if(!f)return;try{$('bkIn').value=(await f.text()).slice(0,5e6);bkMsg('File caricato: ora tocca «Ripristina».')}catch(x){bkMsg('Non riesco a leggere il file.',true)}e.target.value=''});
$('bkIn').addEventListener('input',()=>{if(UI.bkArm){UI.bkArm=false;const b=document.querySelector('[data-bk=restore]');b.textContent='Ripristina';b.className='btn del'}});

/* ---------- giocatori e gruppi ---------- */
/* omonimi: stesso nome in gruppi diversi */
function dupAsk(o,u){
  const gs=o.groups.filter(g=>g.m.some(m=>spLow(m)===spLow(u.ex))).map(g=>g.name);
  return `<div class="ask"><p><b>C'è già un giocatore che si chiama «${esc(u.ex)}»</b>${gs.length?' (gruppo '+esc(gs.join(', '))+')':''}. È la stessa persona?</p><div class="seg2"><button data-dup="same">Sì, è lui</button><button data-dup="new">No, è un'altra persona</button></div></div>`;
}
function homonyms(o){
  const by={};for(const p of o.players){const k=spLow(spBase(p));(by[k]=by[k]||[]).push(p)}
  const rows=Object.values(by).filter(a=>a.length>1).map(a=>{
    const base=a.find(p=>spLow(p)===spLow(spBase(p)))||a[0];
    return a.filter(p=>p!==base).map(p=>{const on=spLow(o.same[spLow(p)]||'')===spLow(base);
      return `<div class="hrow"><span><b>${esc(p)}</b> e <b>${esc(base)}</b></span><div class="seg2"><button data-same="${esc(p)}" data-to="" aria-pressed="${!on}">Persone diverse</button><button data-same="${esc(p)}" data-to="${esc(base)}" aria-pressed="${on}">Stessa persona</button></div></div>`}).join('')}).join('');
  return rows?`<div class="ask"><p><b>Stesso nome</b><br><small>Nelle statistiche generali scegli se sono la stessa persona o due persone diverse.</small></p>${rows}</div>`:'';
}
function editGroups(fn){const o=spGet();fn(o);spPut(o);renderPlayers()}
function renderPlayers(){
  const o=spGet();
  if(UI.tab==null||(UI.tab!=='new'&&UI.tab!=='all'&&!o.groups.some(g=>g.id===UI.tab)))UI.tab=o.sel;
  $('tabs').innerHTML=[{id:'all',name:'Tutti',n:o.players.length},...o.groups.map(g=>({id:g.id,name:g.name,n:g.m.length}))]
    .map(g=>`<button role="tab" data-tab="${esc(g.id)}" aria-selected="${UI.tab===g.id}">${esc(g.name)}<small>${g.n}</small></button>`).join('')
    +`<button role="tab" class="new" data-tab="new" aria-selected="${UI.tab==='new'}">+ Nuovo gruppo</button>`;
  const body=$('gbody');
  if(UI.tab==='new'){
    body.dataset.k='new';
    body.innerHTML=`<form id="fNew" class="row"><input id="iNew" maxlength="30" placeholder="Es. Amici uni, Famiglia" aria-label="Nome del nuovo gruppo" autocomplete="off"><button class="btn pri" type="submit">Crea</button></form>
      <p class="empty">Dopo averlo creato aggiungi i giocatori, scegliendoli dalla lista o scrivendo nomi nuovi.</p>`;
    return;
  }
  const tagsOf=p=>o.groups.filter(g=>g.m.some(m=>spLow(m)===spLow(p))).map(g=>`<span>${esc(g.name)}</span>`).join('');
  /* il modulo per aggiungere si crea una volta per sezione: ricrearlo a ogni nome farebbe chiudere la tastiera del telefono */
  const form=`<form id="fAdd" class="row"${UI.tab==='all'?'':' style="margin-top:6px"'}><input id="iAdd" maxlength="20" placeholder="Nome del giocatore" aria-label="${UI.tab==='all'?'Nuovo giocatore':'Nuovo giocatore nel gruppo'}" autocomplete="off" enterkeyhint="done"><button class="btn pri" type="submit">Aggiungi</button></form>`;
  if(body.dataset.k!==UI.tab||!$('gpart')){
    body.dataset.k=UI.tab;
    body.innerHTML=UI.tab==='all'?`${form}<div id="gask"></div><div id="gpart"></div>`
      :`<div id="gpart"></div><p class="lbl">Nuovo giocatore in questo gruppo</p><div id="gask"></div>${form}<p class="empty" style="font-size:13px">Togliere qualcuno dal gruppo non lo cancella: resta in «Tutti». Eliminare il gruppo non cancella i giocatori.</p>`;
  }
  const part=$('gpart'),ask=$('gask');
  if(ask){ask.innerHTML=(UI.note?`<p class="empty" style="margin:8px 0 0">${esc(UI.note)}</p>`:'')+(UI.dup&&UI.dup.g===UI.tab?dupAsk(o,UI.dup):'');UI.note=''}
  if(UI.tab==='all'){
    part.innerHTML=homonyms(o)+`<div class="list">${o.players.length?o.players.map(p=>`<div class="pl"><b>${esc(p)}</b><span class="tags">${tagsOf(p)}</span><button class="x${UI.arm==='p:'+p?' arm':''}" data-del="${esc(p)}" aria-label="Elimina ${esc(p)}">${UI.arm==='p:'+p?'Elimina?':'✕'}</button></div>`).join(''):'<p class="empty">Nessun giocatore ancora. Aggiungili qui o scrivi i nomi quando inizi una partita: si salvano da soli.</p>'}</div>`;
    return;
  }
  const g=o.groups.find(x=>x.id===UI.tab),inG=new Set(g.m.map(spLow)),others=o.players.filter(p=>!inG.has(spLow(p))),mem=o.players.filter(p=>inG.has(spLow(p)));
  part.innerHTML=`<div class="gh">${UI.ren
      ?`<form id="fRen" class="row" style="flex:1"><input id="iRen" maxlength="30" value="${esc(g.name)}" aria-label="Nuovo nome del gruppo" autocomplete="off"><button class="btn pri" type="submit">Salva</button></form>`
      :`<h3>${esc(g.name)}</h3><div class="row"><button class="btn" data-ren="1">Rinomina</button><button class="btn ${UI.arm==='g:'+g.id?'arm':'del'}" data-gdel="${esc(g.id)}">${UI.arm==='g:'+g.id?'Elimina il gruppo?':'Elimina'}</button></div>`}</div>
    <div class="list">${mem.length?mem.map(p=>`<div class="pl"><b>${esc(p)}</b><span class="tags"></span><button class="x" data-out="${esc(p)}" aria-label="Togli ${esc(p)} dal gruppo">Togli</button></div>`).join(''):'<p class="empty">Il gruppo è vuoto.</p>'}</div>
    ${others.length?`<p class="lbl">Aggiungi al gruppo</p><div class="chips">${others.map(p=>`<button data-in="${esc(p)}">+ ${esc(p)}</button>`).join('')}</div>`:''}`;
}
async function srvSave(){
  const m=$('srvMsg'),say=(t,bad)=>{m.textContent=t;m.className='msg'+(bad?' bad':'')};
  let v=$('iSrv').value.trim().replace(/\/+$/,'');
  if(v&&!/^[a-z]+:\/\//i.test(v))v='https://'+v;
  if(v&&!/^https?:\/\/[a-z0-9.-]+(:\d{1,5})?$/i.test(v)){say('Indirizzo non valido: scrivi solo nome e porta, per esempio https://nome.myqnapcloud.com:8443',true);return}
  try{if(v&&v!==LIVE_DEFAULT)localStorage.setItem(LIVE_SRV_KEY,v);else localStorage.removeItem(LIVE_SRV_KEY)}catch(e){}
  $('iSrv').value=liveBase();
  if(!liveBase()){say('Nessun server impostato: la diretta non funzionerà.',true);return}
  say('Provo il collegamento…');
  try{const r=await fetch(liveBase()+'/salute',{cache:'no-store'});if(!r.ok)throw 0;say('Salvato. Il server risponde: la diretta è pronta.')}
  catch(e){say('Salvato, ma il server non risponde. Controlla l\'indirizzo, che il NAS sia acceso e che la porta sia aperta sul router.',true)}
}
$('iSrv').value=liveBase();
function selectTab(id){
  UI.tab=id;UI.arm='';UI.ren=false;
  if(id!=='new')spSetSel(id);
  renderPlayers();renderStats();
}
document.addEventListener('click',e=>{
  const t=e.target.closest('button');if(!t)return;
  const d=t.dataset;
  if(d.go){ready.then(()=>openGame(d.go));return}
  if(d.sg){UI.sg=d.sg;renderStats();return}
  if(d.bk){bkAction(d.bk);return}
  if(d.tab!=null){selectTab(d.tab);return}
  if(d.del!=null){if(UI.arm==='p:'+d.del){spRemove(d.del);UI.arm=''}else UI.arm='p:'+d.del;renderPlayers();return}
  if(d.gdel!=null){if(UI.arm==='g:'+d.gdel){editGroups(o=>{o.groups=o.groups.filter(g=>g.id!==d.gdel);if(o.sel===d.gdel)o.sel='all'});UI.tab='all';UI.arm='';renderPlayers()}else{UI.arm='g:'+d.gdel;renderPlayers()}return}
  if(d.ren){UI.ren=true;UI.arm='';renderPlayers();$('iRen').focus();$('iRen').select();return}
  if(d.dup){const u=UI.dup;UI.dup=null;if(!u){renderPlayers();return}
    editGroups(o=>{const g=o.groups.find(x=>x.id===u.g);if(!g)return;
      if(d.dup==='same'){if(!g.m.some(m=>spLow(m)===spLow(u.ex)))g.m.push(u.ex);return}
      /* persona diversa: stesso nome con il gruppo tra parentesi, nei 20 caratteri dei nomi */
      const b=spBase(u.ex),room=20-b.length-3;let n=room>=2?b+' ('+g.name.slice(0,room).trim()+')':b.slice(0,17)+' 2',i=2;
      while(o.players.some(p=>spLow(p)===spLow(n)))n=b.slice(0,16)+' '+(++i);
      o.players.push(n);g.m.push(n);UI.note='Aggiunto come «'+n+'»: nelle statistiche conta come una persona diversa.'});
    return}
  if(d.same!=null){editGroups(o=>{const k=spLow(d.same);if(d.to)o.same[k]=d.to;else delete o.same[k]});renderStats();return}
  if(d.out!=null){editGroups(o=>{const g=o.groups.find(x=>x.id===UI.tab);if(g)g.m=g.m.filter(m=>spLow(m)!==spLow(d.out))});return}
  if(d.in!=null){editGroups(o=>{const g=o.groups.find(x=>x.id===UI.tab);if(g&&!g.m.some(m=>spLow(m)===spLow(d.in)))g.m.push(d.in)});return}
  if(UI.arm){UI.arm='';renderPlayers()}
});
document.addEventListener('submit',e=>{
  e.preventDefault();const f=e.target;
  if(f.id==='fSrv'){srvSave();return}
  if(f.id==='fAdd'){
    const v=$('iAdd').value.trim();if(!v)return;
    const o=spGet(),k=spLow(v),ex=o.players.find(p=>spLow(p)===k);
    UI.dup=null;
    if(ex){ /* esiste già: in un gruppo chiedo se è la stessa persona */
      const g=o.groups.find(x=>x.id===UI.tab);
      if(!g)UI.note='«'+ex+'» c\'è già nella lista.';
      else if(g.m.some(m=>spLow(m)===k))UI.note='«'+ex+'» è già in questo gruppo.';
      else UI.dup={ex,g:g.id};
    }else spAdd([v]);
    $('iAdd').value='';renderPlayers();return;
  }
  if(f.id==='fNew'){
    const v=$('iNew').value.trim().slice(0,30);if(!v)return;
    const id='g'+Date.now().toString(36);
    editGroups(o=>{o.groups.push({id,name:v,m:[]});o.sel=id});
    UI.tab=id;renderPlayers();return;
  }
  if(f.id==='fRen'){
    const v=$('iRen').value.trim().slice(0,30);
    if(v)editGroups(o=>{const g=o.groups.find(x=>x.id===UI.tab);if(g)g.name=v});
    UI.ren=false;renderPlayers();return;
  }
});
addEventListener('storage',e=>{if(e.key===SP_KEY&&!$('home').hidden){renderPlayers();renderStats()}});

/* ---------- giochi: ognuno è una pagina del sito ---------- */
const GAMES=['cirulla','scopa','scopone','briscola'];
const gameUrl=g=>g==='briscola'?'briscola.html':'cirulla.html?g='+g;
function openGame(g){
  if(!GAMES.includes(g))return;
  try{localStorage.setItem('segnapunti-ultimo',g)}catch(e){}
  location.href=gameUrl(g);
}
function showHome(){
  $('home').hidden=false;renderGames();renderPlayers();renderStats();
  ready.then(()=>loadVA()).then(()=>{renderUsage(0);renderStats()});
}
/* tornando dal gioco col tasto indietro la pagina può arrivare dalla cache: la riaggiorno */
addEventListener('pageshow',e=>{if(e.persisted)showHome()});
renderGames();renderPlayers();renderStats();
}
