{
const FORMATS=[
 {id:'1v1',t:2,s:1,d:'Testa a testa'},
 {id:'1v1v1',t:3,s:1,d:'Tre giocatori'},
 {id:'1v1v1v1',t:4,s:1,d:'Tutti contro tutti'},
 {id:'2v2',t:2,s:2,d:'Due coppie'},
 {id:'2v2v2',t:3,s:2,d:'Tre coppie'},
 {id:'3v3',t:2,s:3,d:'Due squadre da tre'}
];
/* lo stesso motore fa Cirulla, Scopa e Scopone: il menu sceglie il gioco sostituendo il valore qui sotto */
const GAME=(()=>{const g=new URLSearchParams(location.search).get('g');return['cirulla','scopa','scopone'].includes(g)?g:'cirulla'})();document.title=GAME[0].toUpperCase()+GAME.slice(1)+' · Segnapunti';
const GAMES={
 cirulla:{name:'Cirulla',fmts:['1v1','1v1v1','1v1v1v1','2v2','2v2v2','3v3'],targets:[21,51,101],def:51,cir:true},
 scopa:{name:'Scopa',fmts:['1v1','1v1v1','2v2'],targets:[11,21,31],def:11,cir:false},
 scopone:{name:'Scopone',fmts:['2v2'],targets:[11,21,31],def:11,cir:false}
};
const GC=GAMES[GAME]||GAMES.cirulla;
const FMTS=FORMATS.filter(f=>GC.fmts.includes(f.id));
const TARGETS=GC.targets;
const COLORS=['#2850b0','#e0a21b','#2a8a5a','#8a8d96'];
const SUITS=['Denari','Coppe','Spade','Bastoni'];
const PCARDS=[[0,'—'],[21,'7'],[18,'6'],[16,'Asso'],[15,'5'],[14,'4'],[13,'3'],[12,'2'],[10,'Figura']];
const CATS=[
 {k:'carte',n:'Carte',h:'più carte prese',v:()=>1},
 {k:'denari',n:'Denari',h:'più denari',v:()=>1},
 {k:'sette',n:'Settebello',h:'7 di denari',v:()=>1},
 {k:'prim',n:'Primiera',h:'miglior primiera',v:()=>1},
 {k:'grande',n:'Grande',h:'R, C, F di denari',v:()=>S.o.grande,on:()=>GC.cir},
 /* in Cirulla è la piccola; in Scopa e Scopone la napola (variante), che vale da 3 a 10 */
 {k:'piccola',get n(){return GC.cir?'Piccola':'Napola'},h:'A, 2, 3 di denari',v:d=>GC.cir?S.o.piccola+(d||D).pv-3:(d||D).pv,on:()=>GC.cir||S.v.nap}
];
const ACT=()=>CATS.filter(c=>!c.on||c.on());
const PVS=()=>GC.cir?[[3,'A 2 3'],[4,'fino al 4'],[5,'fino al 5'],[6,'fino al 6']]
  :[[3,'A 2 3'],[4,'fino al 4'],[5,'fino al 5'],[6,'fino al 6'],[7,'fino al 7'],[8,'fino al Fante'],[9,'fino al Cavallo'],[10,'fino al Re']];
const KEY=GAME+'-v1',AKEY=GAME+'-archivio-v1',GKEY=GAME+'-salvate-v1';
const GAME_KEYS=['fmt','names','pl','target','mode','rounds','over','gid','dealer0','o','v'];
const defNames=f=>Array.from({length:f.t},(_,i)=>f.s>1?'Squadra '+'ABC'[i]:'Giocatore '+(i+1));
const defPl=f=>Array.from({length:f.t},()=>Array(f.s>1?f.s:0).fill(''));
const fresh=()=>({fmt:'2v2',names:defNames(FORMATS[3]),pl:defPl(FORMATS[3]),target:51,mode:'det',rounds:[],over:false});
const DEF={o:{grande:5,piccola:3,busso:3,tris:10,acc:true},v:{asso:false,capp:false},p:{theme:'auto',sound:true,vib:true},dealer0:0};
let S,D,E=null,A=[],V=[],R=[],G=[],PR=null,wake=null,ac=null;
/* pulizia dei dati (da memoria o backup) */
const num=(x,d=0)=>{x=Number(x);return Number.isFinite(x)?Math.round(x):d};
const str=(x,n)=>String(x??'').slice(0,n);
function cleanD(d,T){
  if(!d||typeof d!=='object')return null;
  const t=Array.from({length:T},(_,i)=>{const o=(d.t||[])[i]||{};return{scope:Math.max(0,num(o.scope)),asso:Math.max(0,num(o.asso)),busso:Math.max(0,num(o.busso)),tris:Math.max(0,num(o.tris)),q:num(o.q)}});
  const c={};for(const k of ['carte','denari','sette','prim','grande','piccola','capp']){const v=num((d.c||{})[k],-1);c[k]=v>=0&&v<T?v:-1}
  const pv=num(d.pv,3);return{t,c,pv:pv>=3&&pv<=10?pv:3};
}
function cleanGame(x){
  x=x&&typeof x==='object'?x:{};
  const f=FMTS.find(f=>f.id===x.fmt)||FMTS.find(f=>f.id==='2v2')||FMTS[0],T=f.t;
  const dn=defNames(f);
  const g={fmt:f.id,names:dn.map((n,i)=>str((x.names||[])[i],24).trim()||n),
    pl:Array.from({length:T},(_,i)=>Array.from({length:f.s>1?f.s:0},(_,j)=>str(((x.pl||[])[i]||[])[j],20).trim())),
    target:Math.min(999,Math.max(5,num(x.target,GC.def))),mode:x.mode==='quick'?'quick':'det',
    rounds:(Array.isArray(x.rounds)?x.rounds:[]).slice(0,500).map(r=>({p:Array.from({length:T},(_,i)=>num((r&&r.p||[])[i])),d:r&&r.d?cleanD(r.d,T):null})),
    over:!!x.over,gid:num(x.gid,Date.now())||Date.now(),dealer0:Math.max(0,num(x.dealer0))%(T*f.s),
    o:{grande:Math.max(0,num((x.o||{}).grande,5)),piccola:Math.max(0,num((x.o||{}).piccola,3)),busso:Math.max(0,num((x.o||{}).busso,3)),tris:Math.max(0,num((x.o||{}).tris,10)),acc:GC.cir&&(x.o||{}).acc!==false},
    v:{asso:GC.cir&&!!(x.v||{}).asso,capp:GC.cir&&!!(x.v||{}).capp,nap:!GC.cir&&!!(x.v||{}).nap}};
  return g;
}
function cleanPrefs(p){p=p||{};return{theme:['auto','light','dark'].includes(p.theme)?p.theme:'auto',sound:p.sound!==false,vib:p.vib!==false}}
function cleanArch(a){
  if(!a||typeof a!=='object')return null;
  const n=(a.names||[]).slice(0,4).map(x=>str(x,24));if(n.length<2)return null;
  const st=a.st&&typeof a.st==='object'?Object.fromEntries(Object.entries(a.st).slice(0,20).map(([k,v])=>[str(k,10),n.map((_,i)=>num((v||[])[i]))])):null;
  return{id:num(a.id),date:num(a.date),fmt:str(a.fmt,8),target:num(a.target,51),names:n,pl:n.map((_,i)=>((a.pl||[])[i]||[]).slice(0,3).map(x=>str(x,20))),tot:n.map((_,i)=>num((a.tot||[])[i])),w:Math.min(n.length-1,Math.max(0,num(a.w))),why:a.why==='cappotto'?'cappotto':'punti',n:num(a.n),st};
}
try{S=JSON.parse(localStorage.getItem(KEY))}catch(e){}
S=Object.assign(cleanGame(S),{p:cleanPrefs(S&&S.p)});
try{A=(JSON.parse(localStorage.getItem(AKEY))||[]).map(cleanArch).filter(Boolean)}catch(e){A=[]}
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

R=spNames();
/* partite vecchie compattate dal menu: si leggono dopo, senza bloccare l'avvio */
spVaultGet(GAME).then(v=>{V=v.map(cleanArch).filter(Boolean);if(V.length){if(!$('stats').hidden)renderStats();if(!$('players').hidden)renderPlayers()}});
try{G=(JSON.parse(localStorage.getItem(GKEY))||[]).map(g=>Object.assign(cleanGame(g),{savedAt:num(g&&g.savedAt)}))}catch(e){G=[]}
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=()=>FORMATS.find(f=>f.id===S.fmt);
const blank=()=>({t:S.names.map(()=>({scope:0,asso:0,busso:0,tris:0,q:0})),c:{carte:-1,denari:-1,sette:-1,prim:-1,grande:-1,piccola:-1,capp:-1},pv:3,cnt:{t:{c:false,d:false},c:S.names.map(()=>0),d:S.names.map(()=>0)}});
const blankPR=()=>S.names.map(()=>[0,0,0,0]);
D=blank();PR=blankPR();
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}if(LV&&LV.code)pushLive()};
const saveA=()=>{try{localStorage.setItem(AKEY,JSON.stringify(A))}catch(e){}};
const saveG=()=>{try{localStorage.setItem(GKEY,JSON.stringify(G))}catch(e){}};
const gameOf=x=>{const g={};for(const k of GAME_KEYS)g[k]=JSON.parse(JSON.stringify(x[k]));return g};
const totOf=g=>g.names.map((_,i)=>g.rounds.reduce((a,r)=>a+(r.p[i]||0),0));
const M=()=>E!=null?(S.rounds[E].d?'det':'quick'):S.mode;
const totals=()=>S.names.map((_,i)=>S.rounds.reduce((a,r)=>a+(r.p[i]||0),0));
const plOf=i=>(S.pl[i]||[]).filter(Boolean);
const fullName=i=>{const p=plOf(i);return p.length?S.names[i]+' ('+p.join(', ')+')':S.names[i]};

/* posti a tavola e mazziere */
function seats(){
  const f=fmt(),out=[];
  for(let j=0;j<f.s;j++)for(let t=0;t<f.t;t++)out.push({t,j});
  return out;
}
const seatName=s=>fmt().s>1?(S.pl[s.t][s.j]||'Giocatore '+(s.j+1))+' · '+S.names[s.t]:S.names[s.t];
const dealerAt=k=>{const z=seats();return z[(S.dealer0+k)%z.length]};
const deals=()=>Math.floor(36/(3*seats().length));

/* calcolo */
function calcOf(d,mode){
  return S.names.map((_,i)=>{
    const t=d.t[i];
    if(mode==='quick')return +t.q||0;
    let p=t.scope+(S.v.asso?(t.asso||0):0)+(S.o.acc?t.busso*S.o.busso+t.tris*S.o.tris:0);
    for(const c of ACT())if(d.c[c.k]===i)p+=c.v(d);
    return p;
  });
}
const calc=()=>calcOf(D,M());

/* tema, suoni */
const origTheme=document.documentElement.getAttribute('data-theme');
function applyTheme(){
  const r=document.documentElement;
  if(S.p.theme==='auto'){origTheme?r.setAttribute('data-theme',origTheme):r.removeAttribute('data-theme')}
  else r.setAttribute('data-theme',S.p.theme);
}
function beep(kind){
  if(S.p.vib&&navigator.vibrate){try{navigator.vibrate(kind==='win'?[80,60,80,60,200]:kind==='scopa'?[40,40,40]:30)}catch(e){}}
  if(!S.p.sound)return;
  try{
    ac=ac||new (window.AudioContext||window.webkitAudioContext)();
    const seq=kind==='win'?[523,659,784,1047]:kind==='scopa'?[880,1175]:kind==='warn'?[330,262]:[660,880];
    seq.forEach((f,i)=>{
      const o=ac.createOscillator(),g=ac.createGain(),t0=ac.currentTime+i*0.11;
      o.type='triangle';o.frequency.value=f;o.connect(g);g.connect(ac.destination);
      g.gain.setValueAtTime(0.0001,t0);g.gain.exponentialRampToValueAtTime(0.18,t0+0.02);g.gain.exponentialRampToValueAtTime(0.0001,t0+0.18);
      o.start(t0);o.stop(t0+0.2);
    });
  }catch(e){}
}

/* vincitore e archivio */
function winner(){
  if(S.v.capp)for(let k=S.rounds.length-1;k>=0;k--){const r=S.rounds[k];if(r.d&&r.d.c.capp>=0)return{w:r.d.c.capp,why:'cappotto'}}
  const tot=totals(),mx=Math.max(...tot);
  if(mx<S.target)return null;
  const w=tot.map((v,i)=>v===mx?i:-1).filter(i=>i>=0);
  return w.length>1?{tie:true}:{w:w[0],why:'punti'};
}
function evalWin(announce){
  const r=winner();
  A=A.filter(a=>a.id!==S.gid);
  if(r&&r.w!=null){
    S.over=true;
    A.unshift({id:S.gid,date:Date.now(),fmt:S.fmt,target:S.target,names:[...S.names],pl:S.pl.map(x=>[...x]),tot:totals(),w:r.w,why:r.why,n:S.rounds.length,st:gameStats(S.rounds,S.names.length)});
    addRoster(usedNames());
    saveA();save();
    if(announce){
      beep('win');
      dialog(r.why==='cappotto'?'Cappotto! Tutti i denari in una mano':'Partita finita dopo '+S.rounds.length+(S.rounds.length===1?' mano':' mani'),'Vince '+S.names[r.w],totals()[r.w]+' punti',[['close','Rivedi'],['export','Esporta'],['rematch','Rivincita','pri']]);
    }
  }else{
    S.over=false;saveA();save();
    if(announce&&r&&r.tie)toast('Parità sopra il traguardo: si gioca un\'altra mano');
  }
}

/* controllo errori */
function warnings(){
  const w=[],m=M(),f=fmt();
  if(m==='quick'){
    if(calc().some(x=>x<0))w.push('C\'è un punteggio negativo.');
    return w;
  }
  if(D.c.sette<0)w.push('Il settebello non è assegnato: qualcuno l\'ha sempre preso.');
  if(f.t===2){
    for(const [k,n] of [['carte','le carte'],['denari','i denari'],['prim','la primiera']])
      if(D.c[k]<0)w.push(`Nessuno ha ${n}: è davvero un pareggio?`);
  }
  if(S.o.acc){
    const max=deals()*f.s;
    D.t.forEach((t,i)=>{if(t.busso+t.tris>max)w.push(`${S.names[i]} ha ${t.busso+t.tris} accusi, ma con ${seats().length} giocatori ne sono possibili al massimo ${max} a mano.`)});
  }
  const sc=D.t.reduce((a,t)=>a+t.scope+(t.asso||0),0);
  if(sc>12)w.push(`${sc} scope in una mano sono moltissime: controlla.`);
  if(D.c.capp>=0&&D.c.denari>=0&&D.c.denari!==D.c.capp)w.push('Il cappotto è assegnato a chi non ha preso i denari.');
  return w;
}

/* render */
function renderBoard(){
  const tot=totals(),mx=Math.max(...tot);
  const lead=S.rounds.length&&tot.filter(x=>x===mx).length===1;
  $('board').innerHTML=S.names.map((n,i)=>{
    const l=lead&&tot[i]===mx,rest=Math.max(0,S.target-tot[i]),pl=plOf(i).join(' & ');
    return `<button class="team${l?' lead':''}" data-act="rename" data-i="${i}" aria-label="Modifica nomi di ${esc(n)}">${l?'<span class="crown">In testa</span>':''}
      <div class="nm"><span class="dot" style="background:${COLORS[i]}"></span>${esc(n)}<span class="ed" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg></span></div>${pl?`<div class="pl">${esc(pl)}</div>`:''}<div class="sc">${tot[i]}</div>
      <div class="bar"><i style="width:${Math.min(100,tot[i]/S.target*100)}%"></i></div>
      <div class="rest">${rest?'mancano '+rest:'traguardo raggiunto'}</div></button>`}).join('');
  $('meta').textContent=`${S.fmt} · a ${S.target} punti · ${S.rounds.length} ${S.rounds.length===1?'mano':'mani'}`+(LV&&LV.code?' · in diretta '+LV.code:'');
}

const stepper=(i,k,v)=>`<div class="step"><button data-act="dec" data-i="${i}" data-k="${k}" aria-label="meno">−</button><output>${v}</output><button data-act="inc" data-i="${i}" data-k="${k}" aria-label="più">+</button></div>`;
const pick=(k,extraNone)=>`<div class="seg">${S.names.map((n,i)=>`<button data-act="cat" data-k="${k}" data-i="${i}" aria-pressed="${D.c[k]===i}">${esc(n)}</button>`).join('')}<button class="none" data-act="cat" data-k="${k}" data-i="-1" aria-pressed="${!(D.c[k]>=0)}">${extraNone||'Nessuno'}</button></div>`;

function renderEntry(){
  const ed=E!=null,k=ed?E:S.rounds.length;
  $('roundTitle').textContent=ed?'Modifica mano '+(E+1):'Mano '+(k+1);
  $('modeLbl').innerHTML=ed?'<span class="ebadge">Stai modificando</span>':(S.mode==='det'?'Modalità dettagliata':'Modalità rapida');
  $('entryPanel').classList.toggle('editing',ed);
  $('eActs').innerHTML=ed
    ?'<button class="btn" data-act="cancelEdit">Annulla modifica</button><button class="btn pri" data-act="confirm">Salva modifiche</button>'
    :'<button class="btn" data-act="clear">Azzera</button><button class="btn pri" data-act="confirm">Conferma mano</button>';
  const dz=dealerAt(k);
  $('dealer').innerHTML=`<div>Mazziere: <b>${esc(seatName(dz))}</b>${GC.cir?'<small>Se le prime 4 in tavola fanno 15 o 30, segnagli 1 o 2 scope</small>':''}</div>${ed?'':'<button class="btn" data-act="nextDealer">Cambia</button>'}`;
  if(M()==='quick'){
    $('entry').innerHTML=`<div class="tg">${S.names.map((n,i)=>`<div class="tbox"><h3>${esc(n)}</h3>
      <div class="row"><span class="l">Punti della mano</span>${stepper(i,'q',D.t[i].q)}</div></div>`).join('')}</div>`;
  }else{
    $('entry').innerHTML=`<div class="tg">${S.names.map((n,i)=>`<div class="tbox"><h3>${esc(n)}</h3>
      <div class="row"><span class="l">Scope<small>1 punto ciascuna</small></span>${stepper(i,'scope',D.t[i].scope)}</div>
      ${S.v.asso?`<div class="row"><span class="l">Scope d'asso<small>asso piglia tutto · 1 punto</small></span>${stepper(i,'asso',D.t[i].asso||0)}</div>`:''}
      ${S.o.acc?`<div class="row"><span class="l">Busso<small>somma ≤ 9 · ${S.o.busso} punti</small></span>${stepper(i,'busso',D.t[i].busso)}</div>
      <div class="row"><span class="l">Tris<small>tre uguali · ${S.o.tris} punti</small></span>${stepper(i,'tris',D.t[i].tris)}</div>`:''}
    </div>`).join('')}</div>
    ${cntPanel()}
    <div class="cats">${ACT().map(c=>`<div class="cat"><div class="l">${c.n}${c.k==='carte'&&D.cnt.t.c||c.k==='denari'&&D.cnt.t.d?'<span class="auto">auto</span>':''} <small>${c.h} · ${c.k==='piccola'?'da '+(GC.cir?S.o.piccola:3):c.v()} pt</small></div>
      <div>${pick(c.k)}
      ${c.k==='piccola'&&D.c.piccola>=0?`<div class="seg small" style="margin-top:8px">${PVS().map(([v,l])=>`<button data-act="pv" data-v="${v}" aria-pressed="${D.pv===v}">${l} · ${GC.cir?S.o.piccola+v-3:v}</button>`).join('')}</div>`:''}
      </div></div>`).join('')}
      ${S.v.capp?`<div class="cat"><div class="l">Cappotto <small>tutti i 10 denari · vince la partita</small></div><div>${pick('capp')}</div></div>`:''}
    </div>`;
  }
  renderPreview();
}

function renderPreview(){
  const p=calc();
  $('preview').innerHTML=S.names.map((n,i)=>`<span class="chip">${esc(n)}<b>${p[i]>=0?'+':''}${p[i]}</b></span>`).join('');
}

function roundBits(r,i){
  if(!r.d)return '';
  const t=r.d.t[i],bits=[];
  if(t.scope)bits.push(t.scope+' scop'+(t.scope>1?'e':'a'));
  if(t.asso)bits.push(t.asso+' d\'asso');
  if(t.busso)bits.push(t.busso>1?t.busso+' busso':'busso');
  if(t.tris)bits.push(t.tris>1?t.tris+' tris':'tris');
  for(const c of CATS)if(r.d.c[c.k]===i)bits.push(c.k==='piccola'&&r.d.pv>3?c.n.toLowerCase()+' al '+r.d.pv:c.n.toLowerCase());
  if(r.d.c.capp===i)bits.push('cappotto');
  return bits.join(', ');
}

function renderHistory(){
  if(!S.rounds.length){$('history').innerHTML='<div class="empty">Nessuna mano ancora. Inserisci i punti sopra e conferma.</div>';return}
  const tot=totals();
  $('history').innerHTML=`<table><thead><tr><th>Mano</th>${S.names.map(n=>`<th>${esc(n)}</th>`).join('')}<th></th></tr></thead>
  <tbody>${S.rounds.map((r,k)=>`<tr${E===k?' class="editing"':''}><td>${k+1}</td>${r.p.map((v,i)=>{const b=roundBits(r,i);return `<td><b>${v}</b>${b?`<span class="det">${esc(b)}</span>`:''}</td>`}).join('')}<td class="ac"><button class="x e" data-act="edit" data-k="${k}" aria-label="Modifica mano ${k+1}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg></button><button class="x" data-act="del" data-k="${k}" aria-label="Elimina mano ${k+1}">✕</button></td></tr>`).join('')}</tbody>
  <tfoot><tr><td>Totale</td>${tot.map(v=>`<td>${v}</td>`).join('')}<td></td></tr></tfoot></table>`;
}

function renderSetup(){
  $('fmt').innerHTML=FMTS.map(f=>`<button data-act="fmt" data-f="${f.id}" aria-pressed="${S.fmt===f.id}"><b>${f.id}</b><span>${f.d}</span></button>`).join('');
  const f=fmt();
  $('names').innerHTML=S.names.map((n,i)=>f.s>1
    ?`<div class="nbox"><span>Squadra ${i+1}</span><input data-name="${i}" value="${esc(isDef(n)?'':n)}" placeholder="${esc(defNames(f)[i])}" maxlength="24" aria-label="Nome squadra ${i+1}" autocomplete="off">
      ${S.pl[i].map((p,j)=>`<input data-pl="${i}" data-j="${j}" value="${esc(p)}" maxlength="20" placeholder="Giocatore ${j+1}" aria-label="Squadra ${i+1}, giocatore ${j+1}" list="rosterList" autocomplete="off">`).join('')}</div>`
    :`<input data-name="${i}" value="${esc(isDef(n)?'':n)}" maxlength="24" aria-label="Nome giocatore ${i+1}" placeholder="${esc(defNames(f)[i])}" list="rosterList" autocomplete="off">`).join('');
  renderNameTools();
  markDups();
  renderDealerSel();
  $('modeSeg').innerHTML=[['det','Dettagliata'],['quick','Rapida']].map(([k,n])=>`<button data-act="mode" data-m="${k}" aria-pressed="${S.mode===k}">${n}</button>`).join('');
  const custom=!TARGETS.includes(S.target);
  $('tgtSeg').innerHTML=TARGETS.map(t=>`<button data-act="tgt" data-t="${t}" aria-pressed="${S.target===t}">${t}</button>`).join('')+`<button data-act="tgt" data-t="c" aria-pressed="${custom}">Altro</button>`;
  $('tgtCustom').hidden=!custom;$('tgtCustom').value=S.target;
  $('oG').value=S.o.grande;$('oP').value=S.o.piccola;$('oB').value=S.o.busso;$('oT').value=S.o.tris;
  $('oAcc').checked=S.o.acc;$('vAsso').checked=S.v.asso;$('vCapp').checked=S.v.capp;$('vNap').checked=S.v.nap;
  $('pSound').checked=S.p.sound;$('pVib').checked=S.p.vib;
  $('themeSeg').innerHTML=[['auto','Automatico'],['light','Chiaro'],['dark','Scuro']].map(([k,n])=>`<button data-act="theme" data-m="${k}" aria-pressed="${S.p.theme===k}">${n}</button>`).join('');
}
function renderNameTools(){
  const f=fmt();
  const used=new Set(usedNames().map(x=>x.toLowerCase())),free=spPool().filter(n=>!used.has(n.toLowerCase()));
  $('nameTools').innerHTML=(R.length?`<span class="muted" style="font-size:13px">Dalla rubrica: tocca per riempire il primo posto libero</span>${spChips('data-act')}<div class="rchips">${free.length?free.map(n=>`<button type="button" data-act="spick" data-n="${esc(n)}">${esc(n)}</button>`).join(''):'<span class="muted" style="font-size:14px">Nessun altro giocatore in questo gruppo</span>'}</div>`:'<span class="muted" style="font-size:13px">Aggiungi giocatori dalla schermata iniziale (‹ Giochi → Giocatori) per inserirli con un tocco.</span>')+
    `<div class="acts" style="margin-top:4px"><button type="button" class="btn felt" data-act="sdraw">Sorteggia posti e mazziere</button>${f.s>1?'<button type="button" class="btn" data-act="sshuffle">Mescola squadre</button>':''}<button type="button" class="btn" data-act="sclear">Svuota nomi</button></div>`;
}
function renderDealerSel(){
  $('dealer0').innerHTML=seats().map((s,i)=>`<option value="${i}"${i===S.dealer0?' selected':''}>${esc(seatName(s))}</option>`).join('');
}

/* statistiche */
function gameStats(rounds,T){
  const z=()=>Array(T).fill(0);
  const st={scope:z(),asso:z(),busso:z(),tris:z(),won:z()};
  CATS.forEach(c=>st[c.k]=z());st.capp=z();
  for(const r of rounds){
    const mx=Math.max(...r.p);if(r.p.filter(x=>x===mx).length===1)st.won[r.p.indexOf(mx)]++;
    if(!r.d)continue;
    r.d.t.forEach((t,i)=>{st.scope[i]+=t.scope;st.asso[i]+=t.asso||0;st.busso[i]+=t.busso;st.tris[i]+=t.tris});
    CATS.forEach(c=>{if(r.d.c[c.k]>=0)st[c.k][r.d.c[c.k]]++});
    if(r.d.c.capp>=0)st.capp[r.d.c.capp]++;
  }
  return st;
}
function renderStats(){
  drawChart();
  const T=S.names.length,tot=totals(),n=S.rounds.length,st=gameStats(S.rounds,T);
  if(!n){$('statTable').innerHTML='<div class="empty">Le statistiche compaiono dopo la prima mano.</div>'}
  else{
    const rows=[['Punti',tot],['Media a mano',tot.map(v=>(v/n).toFixed(1).replace('.',','))],['Mani vinte',st.won],['Scope',st.scope]];
    if(S.v.asso)rows.push(["Scope d'asso",st.asso]);
    if(S.o.acc)rows.push(['Busso',st.busso],['Tris',st.tris]);
    ACT().forEach(c=>rows.push([c.n,st[c.k]]));
    if(S.v.capp)rows.push(['Cappotti',st.capp]);
    $('statTable').innerHTML=`<table class="statt"><thead><tr><th></th>${S.names.map((x,i)=>`<th><span class="dot" style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${COLORS[i]};margin-right:4px"></span>${esc(x)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(([l,v])=>{const mx=Math.max(...v.map(Number));return `<tr><td>${l}</td>${v.map(x=>`<td${+x===mx&&mx>0?' style="color:var(--acc);font-weight:700"':''}>${x}</td>`).join('')}</tr>`}).join('')}</tbody></table>`;
  }
  /* classifica */
  const R={};
  for(const a of [...A,...V]){
    a.names.forEach((nm,i)=>{
      const pl=(a.pl&&a.pl[i]||[]).filter(Boolean);
      for(const p of (pl.length?pl:[nm])){if(isDef(p))continue;const key=p.trim().toLowerCase();R[key]=R[key]||{n:p,g:0,w:0};R[key].g++;if(a.w===i)R[key].w++}
    });
  }
  const rk=Object.values(R).sort((a,b)=>b.w-a.w||b.w/b.g-a.w/a.g||b.g-a.g);
  $('ranking').innerHTML=rk.length?`<table><thead><tr><th>Giocatore</th><th>Partite</th><th>Vinte</th><th>%</th></tr></thead><tbody>${rk.map((p,i)=>`<tr><td>${i+1}. ${esc(p.n)}</td><td>${p.g}</td><td><b>${p.w}</b></td><td>${Math.round(p.w/p.g*100)}%</td></tr>`).join('')}</tbody></table>`
    :'<div class="empty">La classifica si riempie con le partite finite.</div>';
  /* archivio */
  $('archive').innerHTML=A.length+V.length?[...A,...V].map(a=>{
    const d=new Date(a.date);
    const sc=a.names.map((nm,i)=>esc(nm)+' '+a.tot[i]).join(' · ');
    return `<div class="ag"><div><b>Vince ${esc(a.names[a.w])}${a.why==='cappotto'?' (cappotto)':''}</b><small>${sc}</small><small>${d.toLocaleDateString('it-IT')} ${d.toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'})} · ${esc(a.fmt)} a ${a.target} · ${a.n} mani</small></div><button class="x" data-act="delArch" data-k="${a.id}" aria-label="Elimina partita">✕</button></div>`}).join('')
    :'<div class="empty">Le partite finite vengono salvate qui.</div>';
}

function drawChart(){
  const svg=$('chart'),W=svg.clientWidth,H=svg.clientHeight;
  if(!W)return;
  const n=S.rounds.length,T=S.names.length;
  const series=S.names.map((_,i)=>{let a=0;return [0,...S.rounds.map(r=>a+=r.p[i])]});
  const ymax=Math.max(S.target,...series.flat())*1.05;
  const L=34,Rr=12,Tp=12,B=26,x=k=>L+(W-L-Rr)*(n?k/n:0),y=v=>Tp+(H-Tp-B)*(1-v/ymax);
  const step=ymax>60?20:10;
  let g='';
  for(let v=0;v<=ymax;v+=step)g+=`<line x1="${L}" x2="${W-Rr}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L-6}" y="${y(v)+4}" text-anchor="end" font-size="11" fill="var(--mute)">${v}</text>`;
  g+=`<line x1="${L}" x2="${W-Rr}" y1="${y(S.target)}" y2="${y(S.target)}" stroke="var(--red)" stroke-dasharray="5 5"/><text x="${W-Rr}" y="${y(S.target)-6}" text-anchor="end" font-size="11" fill="var(--red)">traguardo ${S.target}</text>`;
  const every=Math.ceil(n/10)||1;
  for(let k=0;k<=n;k+=every)g+=`<text x="${x(k)}" y="${H-8}" text-anchor="middle" font-size="11" fill="var(--mute)">${k}</text>`;
  series.forEach((s,i)=>{
    g+=`<polyline fill="none" stroke="${COLORS[i]}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="${s.map((v,k)=>x(k)+','+y(v)).join(' ')}"/>`;
    if(n)g+=`<circle cx="${x(n)}" cy="${y(s[n])}" r="5" fill="${COLORS[i]}"/>`;
  });
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
  svg.innerHTML=g;
  $('legend').innerHTML=S.names.map((nm,i)=>`<span><i style="background:${COLORS[i]}"></i>${esc(nm)}</span>`).join('');
  $('chartSub').textContent=n?n+(n===1?' mano':' mani'):'nessuna mano';
}

/* primiera */
function renderPrim(){
  if(PR.length!==S.names.length)PR=blankPR();
  const sums=PR.map(r=>r.every(v=>v>0)?r.reduce((a,b)=>a+b,0):null);
  $('primCalc').innerHTML=S.names.map((nm,i)=>`<div class="tbox"><h3>${esc(nm)}</h3>
    ${SUITS.map((su,s)=>`<div class="suitrow"><span>${su}</span><select data-pr="${i}" data-s="${s}" aria-label="${esc(nm)}, ${su}">${PCARDS.map(([v,l])=>`<option value="${v}"${PR[i][s]===v?' selected':''}>${l}${v?' · '+v:''}</option>`).join('')}</select></div>`).join('')}
    <div class="ptot"><span class="muted">${sums[i]==null?'Manca un seme':'Totale'}</span><b>${sums[i]==null?PR[i].reduce((a,b)=>a+b,0)||'—':sums[i]}</b></div></div>`).join('');
  const valid=sums.filter(v=>v!=null);
  let msg,w=-1;
  if(!valid.length)msg='Nessuno ha tutti e quattro i semi';
  else{const mx=Math.max(...valid),ws=sums.map((v,i)=>v===mx?i:-1).filter(i=>i>=0);
    if(ws.length>1)msg='Pareggio a '+mx+': primiera a nessuno';else{w=ws[0];msg='Primiera a '+S.names[w]+' con '+mx}}
  $('primRes').innerHTML=`<h3>${esc(msg)}</h3><button class="btn" data-act="primUse" data-i="${w}">Usa nella mano</button>`;
  const P=[['7',21],['6',18],['Asso',16],['5',15],['4',14],['3',13],['2',12],['Figure',10]];
  $('prim').innerHTML=P.map(([n,v])=>`<div><span>${n}</span><i style="width:${v/21*100}%"></i><b>${v}</b></div>`).join('');
}

/* vista tavolo */
function renderTable(){if(FW.code){renderFollow();return}drawTv(liveData(),LV.code,'')}
function drawTv(d,code,note){
  const tot=d.tot,mx=Math.max(...tot),lead=d.n&&tot.filter(x=>x===mx).length===1;
  $('tvGrid').innerHTML=d.names.map((n,i)=>{const pl=(d.pl[i]||[]).join(' & ');return `<div class="tvt${lead&&tot[i]===mx?' lead':''}"><div class="n">${esc(n)}</div>${pl?`<div class="r">${esc(pl)}</div>`:''}<div class="s">${tot[i]}</div><div class="r">${tot[i]>=d.target?'traguardo raggiunto':'mancano '+(d.target-tot[i])}</div></div>`}).join('');
  $('tvMeta').innerHTML=(code?`<span class="lvdot">In diretta ${esc(code)}</span> `:'')+esc(d.w>=0?'Partita finita':`Mano ${d.n+1} · a ${d.target}`);
  const last=d.rs[d.rs.length-1];
  $('tvDealer').textContent=d.w>=0?`Vince ${d.names[d.w]}${d.why==='cappotto'?' per cappotto':''} · ${d.n} mani`:'Mazziere: '+d.dealer+(last?' · ultima mano: '+d.names.map((n,i)=>n+' '+(last[i]>=0?'+':'')+last[i]).join(', '):'');
  $('tvNote').textContent=note||'';
  /* storico mano per mano, dalla più recente */
  const off=d.n-d.rs.length;
  $('tvHist').innerHTML=d.rs.length>1?`<table><thead><tr><th>Mano</th>${d.names.map(n=>`<th>${esc(n)}</th>`).join('')}</tr></thead><tbody>${d.rs.map((r,k)=>({r,k})).reverse().map(({r,k})=>`<tr><td>${off+k+1}</td>${r.map(v=>`<td>${v>=0?'+':''}${v}</td>`).join('')}</tr>`).join('')}</tbody></table>`:'';
}

/* esporta */
function exportText(){
  const tot=totals(),d=new Date(),r=winner();
  const lines=[`${GC.name} · ${d.toLocaleDateString('it-IT')}`,`${S.fmt} a ${S.target} punti · ${S.rounds.length} ${S.rounds.length===1?'mano':'mani'}`,''];
  S.names.map((_,i)=>i).sort((a,b)=>tot[b]-tot[a]).forEach(i=>lines.push(`${fullName(i)}: ${tot[i]}`));
  lines.push('');
  if(r&&r.w!=null)lines.push(`Vince ${S.names[r.w]}${r.why==='cappotto'?' per cappotto':''}`);
  else lines.push('Partita in corso');
  if(S.rounds.length){lines.push('','Mano per mano:');S.rounds.forEach((rr,k)=>lines.push(`${k+1}) ${rr.p.join(' - ')}`))}
  return lines.join('\n');
}

function all(){renderLive();renderBoard();renderEntry();renderHistory();renderSetup();renderPrim();renderSaved();renderRoster();if(!$('stats').hidden)renderStats();if(!$('players').hidden)renderPlayers();if(!$('tv').hidden)renderTable()}

function showTab(t){
  for(const b of document.querySelectorAll('nav button'))b.setAttribute('aria-selected',b.dataset.tab===t);
  const nb=document.querySelector(`nav [data-tab=${t}]`),nv=nb.parentElement;nv.scrollTo({left:nb.offsetLeft-nv.clientWidth/2+nb.offsetWidth/2,behavior:'smooth'});
  for(const s of ['gioco','stats','players','tools','regole','setup'])$(s).hidden=s!==t;
  if(t==='stats')renderStats();
  if(t==='players')renderPlayers();
}

let tt;
function toast(m){const e=$('toast');e.textContent=m;e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),2600)}

function dialog(sub,title,big,btns,fields){
  $('dS').textContent=sub;$('dT').textContent=title;$('dT').hidden=!title;
  $('dB').textContent=big;$('dB').hidden=!big;$('dF').innerHTML=fields||'';
  $('dA').innerHTML=btns.map(([a,n,c])=>`<button class="btn ${c||''}" data-act="${a}">${n}</button>`).join('');
  $('ov').hidden=false;
}

function newGame(){E=null;S.rounds=[];S.over=false;S.gid=Date.now();D=blank();PR=blankPR();save();all();showTab('gioco')}

function commit(){
  const p=calc(),ed=E!=null,n=ed?E+1:S.rounds.length+1;
  const rec={p,d:M()==='det'?JSON.parse(JSON.stringify(D)):null};
  if(rec.d)delete rec.d.cnt;
  const hadScopa=rec.d&&rec.d.t.some(t=>t.scope||t.asso);
  if(ed)S.rounds[E]=rec;else S.rounds.push(rec);
  E=null;D=blank();save();all();
  toast(ed?'Mano '+n+' aggiornata':'Mano '+n+' registrata');
  const before=S.over;evalWin(true);
  if(!S.over||before)beep(hadScopa?'scopa':'ok');
  if(!$('stats').hidden)renderStats();
}

async function toggleWake(){
  const b=$('wakeBtn');
  if(wake){try{await wake.release()}catch(e){}wake=null;b.setAttribute('aria-pressed','false');toast('Schermo normale');return}
  try{
    if(!('wakeLock' in navigator))throw 0;
    wake=await navigator.wakeLock.request('screen');
    b.setAttribute('aria-pressed','true');toast('Lo schermo resterà acceso');
    wake.addEventListener('release',()=>{if(document.visibilityState==='visible'){wake=null;b.setAttribute('aria-pressed','false')}});
  }catch(e){wake=null;b.setAttribute('aria-pressed','false');toast('Questo browser non permette di tenere lo schermo acceso da qui')}
}
document.addEventListener('visibilitychange',async()=>{
  if(document.visibilityState==='visible'&&$('wakeBtn').getAttribute('aria-pressed')==='true'&&wake&&wake.released){try{wake=await navigator.wakeLock.request('screen')}catch(e){}}
});

document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act],[data-tab]');if(!b)return;
  if(b.dataset.tab){showTab(b.dataset.tab);return}
  const a=b.dataset.act,i=+b.dataset.i,k=b.dataset.k;
  if(a==='inc'||a==='dec'){
    const t=D.t[i],d=a==='inc'?1:-1;
    t[k]=k==='q'?(t[k]||0)+d:Math.max(0,(t[k]||0)+d);
    b.parentElement.querySelector('output').textContent=t[k];renderPreview();return;
  }
  if(a==='cat'){D.c[k]=i;if(k==='capp'&&i>=0){D.c.denari=i;D.c.sette=i}renderEntry();return}
  if(a==='pv'){D.pv=+b.dataset.v;renderEntry();return}
  if(a==='cnt'){
    const T=S.names.length,tot=k==='c'?40:10,arr=D.cnt[k],others=arr.slice(0,T-1).reduce((x,y)=>x+y,0)-arr[i];
    arr[i]=Math.max(0,Math.min(tot-others,arr[i]+(+b.dataset.d)));
    D.cnt.t[k]=true;cntOpen=true;autoAssign();renderEntry();return;
  }
  if(a==='sdraw'){
    const pool=[...spPool()],sl=slots();
    if(pool.length<2){toast('Servono almeno 2 giocatori nel gruppo scelto');return}
    for(let x=pool.length-1;x>0;x--){const y=Math.floor(Math.random()*(x+1));[pool[x],pool[y]]=[pool[y],pool[x]]}
    /* un giocatore a turno per squadra, così le squadre restano bilanciate */
    const ord=fmt().s>1?sl.sort((x,y)=>x.j-y.j||x.t-y.t):sl;
    ord.forEach(z=>setSlot(z,''));pool.slice(0,ord.length).forEach((n,q)=>setSlot(ord[q],n));
    if(!S.rounds.length)S.dealer0=Math.floor(Math.random()*seats().length);
    save();renderSetup();renderBoard();renderEntry();
    toast(pool.length<ord.length?`Nel gruppo ci sono ${pool.length} giocatori per ${ord.length} posti`:'Sorteggio fatto · primo mazziere: '+seatName(dealerAt(S.rounds.length)));return;
  }
  if(a==='clear'){D=blank();renderEntry();return}
  if(a==='nextDealer'){S.dealer0=(S.dealer0+1)%seats().length;save();renderEntry();renderDealerSel();return}
  if(a==='edit'){
    E=+k;const r=S.rounds[E];
    if(r.d){D=JSON.parse(JSON.stringify(r.d));D.c.capp=D.c.capp??-1;D.cnt=blank().cnt}
    else{D=blank();r.p.forEach((v,j)=>D.t[j].q=v)}
    renderEntry();renderHistory();showTab('gioco');
    $('entryTop').scrollIntoView({behavior:'smooth',block:'start'});return;
  }
  if(a==='cancelEdit'){E=null;D=blank();renderEntry();renderHistory();return}
  if(a==='confirm'||a==='force'){
    if(a==='force'){$('ov').hidden=true;commit();return}
    if(S.over&&E==null){toast('La partita è finita: avvia una rivincita');return}
    const p=calc();
    if(E==null&&p.every(x=>x===0)){toast('Nessun punto inserito');return}
    const w=warnings();
    if(w.length){beep('warn');dialog('Controlla prima di confermare','Qualcosa non torna','',[['close','Correggi'],['force','Conferma comunque','pri']],`<ul>${w.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`);return}
    commit();return;
  }
  if(a==='undo'){if(!S.rounds.length)return;E=null;D=blank();S.rounds.pop();save();evalWin(false);all();toast('Ultima mano annullata');return}
  if(a==='del'){E=null;D=blank();S.rounds.splice(+k,1);save();evalWin(false);all();toast('Mano eliminata');return}
  if(a==='newgame'){
    const can=S.rounds.length&&!S.over;
    dialog('Nuova partita',can?'E questa partita?':'Azzerare i punti?','',can?[['close','Annulla'],['saveLater','Salva per dopo'],['rematch','Butta via','pri']]:[['close','Annulla'],['rematch','Azzera','pri']],can?'<p class="muted" style="margin:0;text-align:center">Puoi salvarla e riprenderla quando vuoi.</p>':'');return;
  }
  if(a==='saveLater'){
    $('ov').hidden=true;
    if(!S.rounds.length){toast('Partita vuota, niente da salvare');return}
    if(S.over){toast('La partita è finita: è già nell\'archivio');return}
    stashCurrent();newGame();toast('Partita salvata: la trovi in fondo alla pagina');return;
  }
  if(a==='resume'){
    const g=G.find(x=>x.gid==k);if(!g)return;
    if(S.rounds.length&&!S.over)stashCurrent();
    G=G.filter(x=>x.gid!=k);saveG();
    Object.assign(S,cleanGame(g));E=null;D=blank();PR=blankPR();save();evalWin(false);all();showTab('gioco');
    window.scrollTo({top:0,behavior:'smooth'});toast('Partita ripresa');return;
  }
  if(a==='delSaved'){dialog('Partita salvata','Eliminarla?','',[['close','Annulla'],['delSavedOk','Elimina','pri']],'<p class="muted" style="margin:0;text-align:center">Non si può annullare.</p>');$('ov').dataset.k=k;return}
  if(a==='delSavedOk'){G=G.filter(x=>x.gid!=$('ov').dataset.k);saveG();$('ov').hidden=true;renderSaved();toast('Partita eliminata');return}
  if(a==='rDel'){spRemove(b.dataset.n);R=spNames();renderRoster();return}
  if(a==='grp'){spSetSel(b.dataset.g);renderNameTools();refreshDlgChips();return}
  if(a==='home'){location.href='index.html';return}
  if(a==='backup'){
    const code=makeBackup();
    dialog('Copialo e incollalo sull\'altro telefono','Codice di backup','',[['close','Chiudi'],['copy','Copia','pri']],`<textarea id="exTxt" readonly aria-label="Codice di backup">${esc(code)}</textarea><p class="muted" style="margin:0;font-size:13px">${A.length+V.length} partite in archivio · ${G.length} salvate · ${R.length} giocatori in rubrica</p>`);return;
  }
  if(a==='import'){
    dialog('Incolla qui il codice di backup','Importa','',[['close','Annulla'],['imMerge','Unisci'],['imReplace','Sostituisci tutto','pri']],'<textarea id="imTxt" aria-label="Codice di backup" placeholder="CIRULLA1:..."></textarea><p class="muted" style="margin:0;font-size:13px"><b>Unisci</b> aggiunge archivio, partite salvate e rubrica a quelli che hai. <b>Sostituisci tutto</b> cancella i dati di questo telefono e mette quelli del codice, partita in corso compresa.</p>');return;
  }
  if(a==='imMerge'||a==='imReplace'){
    const o=readBackup($('imTxt').value);
    if(!o){toast('Codice non valido: controlla di averlo copiato tutto');return}
    importBackup(o,a==='imReplace');$('ov').hidden=true;return;
  }
  if(a==='close'){$('ov').hidden=true;return}
  if(a==='rematch'){$('ov').hidden=true;newGame();toast('Nuova partita');return}
  if(a==='rename'){
    const f=fmt();
    const team=f.s>1;
    const fl=`<label>${team?'Nome squadra':'Nome giocatore'}<input id="rnN" value="${esc(isDef(S.names[i])?'':S.names[i])}" placeholder="${esc(defNames(f)[i])}" maxlength="24" autocomplete="off"${team?'':' list="rosterList"'}></label>`+
      S.pl[i].map((p,j)=>`<label>Giocatore ${j+1}<input class="rnP" value="${esc(p)}" maxlength="20" placeholder="Nome" list="rosterList" autocomplete="off"></label>`).join('')+
      `<div id="rnChipsBox"><span class="muted" style="font-size:13px">Dalla rubrica: tocca un nome per inserirlo${team?' nel primo posto libero (o in quello selezionato)':''}</span><div id="rnGrp"></div><div class="rchips" id="rnChips"></div></div>`;
    lastF=null;
    dialog('Modifica nomi','','',[['close','Annulla'],['rnSave','Salva','pri']],fl);
    $('ov').dataset.i=i;refreshDlgChips();return;
  }
  if(a==='rnSave'){
    const j=+$('ov').dataset.i,f=fmt(),v=$('rnN').value.trim();
    const pl=[...document.querySelectorAll('.rnP')].map(x=>x.value.trim());
    const names=S.names.map((n,t)=>t===j?(v||defNames(f)[t]):n);
    if(f.s>1&&names.filter((n,t)=>n.toLowerCase()===names[j].toLowerCase()).length>1){toast('C\'è già una squadra che si chiama '+names[j]);return}
    const all2=f.s>1?S.pl.map((x,t)=>t===j?pl:x).flat().filter(Boolean):names.filter(x=>!isDef(x));
    const dup=findDup(all2);
    if(dup){toast(dup+' è già in gioco: ogni giocatore può stare in un solo posto');return}
    S.names=names;S.pl[j]=pl;
    $('ov').hidden=true;addRoster(usedNames());save();all();toast('Nomi aggiornati');return;
  }
  if(a==='rpick'){
    const team=fmt().s>1,ins=[...document.querySelectorAll(team?'.rnP':'#rnN')];
    const t=lastF&&ins.includes(lastF)?lastF:(ins.find(x=>!x.value.trim())||ins[ins.length-1]);
    /* niente focus: sul telefono aprirebbe la tastiera sopra i nomi */
    if(t){t.value=b.dataset.n;const nx=ins.find(x=>!x.value.trim());lastF=nx||null;refreshDlgChips()}
    return;
  }
  if(a==='spick'){
    const sl=slots().find(x=>!getSlot(x));
    if(!sl){toast('Tutti i posti sono già occupati: svuotane uno prima');return}
    setSlot(sl,b.dataset.n);save();addRoster(usedNames());renderSetup();renderBoard();renderEntry();return;
  }
  if(a==='sclear'){for(const sl of slots())setSlot(sl,'');if(fmt().s>1)S.names=defNames(fmt());save();renderSetup();renderBoard();renderEntry();toast('Nomi svuotati');return}
  if(a==='sshuffle'){
    const f=fmt(),ps=S.pl.flat().filter(Boolean);
    if(ps.length<2){toast('Inserisci almeno due giocatori per mescolare');return}
    for(let x=ps.length-1;x>0;x--){const y=Math.floor(Math.random()*(x+1));[ps[x],ps[y]]=[ps[y],ps[x]]}
    const sl=slots().sort((x,y)=>x.j-y.j||x.t-y.t);sl.forEach(z=>setSlot(z,''));
    /* un giocatore a turno per squadra, così le squadre restano bilanciate */
    ps.forEach((n,k)=>setSlot(sl[k],n));
    save();renderSetup();renderBoard();renderEntry();toast('Squadre mescolate');return;
  }
  if(a==='table'){
    renderTable();$('tv').hidden=false;
    try{const p=$('tv').requestFullscreen?.();p&&p.catch(()=>{})}catch(e){}
    return;
  }
  if(a==='tableExit'){$('tv').hidden=true;if(FW.code)unfollow();try{document.fullscreenElement&&document.exitFullscreen().catch(()=>{})}catch(e){}return}
  if(a==='wake'){toggleWake();return}
  if(a==='liveStart'){startLive();return}
  if(a==='liveStop'){stopLive();toast('Diretta fermata');return}
  if(a==='liveInvite'){showInvite('Invito alla diretta');return}
  if(a==='followOpen'){
    dialog('Guarda i punti dal tuo telefono','Segui una partita','',[['close','Annulla'],['followGo','Segui','pri']],'<label>Codice della partita<input id="fwCode" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="K7QX2M"></label><p class="muted" style="margin:0;font-size:13px">Il codice te lo dà chi segna i punti: lo vede nel riquadro «Punti in diretta».</p>');
    setTimeout(()=>$('fwCode')?.focus(),50);return;
  }
  if(a==='followGo'){const c=($('fwCode')?.value||'').trim().toUpperCase();if(!validCode(c)){toast('Il codice è di 6 caratteri, per esempio K7QX2M');return}follow(c);return}
  if(a==='export'){
    dialog('Copia e incolla dove vuoi','Risultato','',[['close','Chiudi'],['copy','Copia','pri']],`<textarea id="exTxt" readonly aria-label="Testo del risultato">${esc(exportText())}</textarea>`);return;
  }
  if(a==='copy'){
    const ta=$('exTxt');
    const done=()=>toast('Copiato');
    try{navigator.clipboard.writeText(ta.value).then(done,()=>{ta.select();document.execCommand('copy')?done():toast('Seleziona il testo e copialo a mano')})}
    catch(err){ta.select();try{document.execCommand('copy')?done():toast('Seleziona il testo e copialo a mano')}catch(x){toast('Seleziona il testo e copialo a mano')}}
    return;
  }
  if(a==='fmt'||a==='fmtOk'){
    const id=a==='fmt'?b.dataset.f:$('ov').dataset.f;
    if(id===S.fmt)return;
    if(a==='fmt'&&S.rounds.length&&!S.over){
      dialog('Cambia formato','Ricominciare da zero?','',[['close','Annulla'],['fmtOk','Cambia formato','pri']],'<p class="muted" style="margin:0;text-align:center">La partita in corso viene azzerata. Se vuoi tenerla, prima usa "Salva per dopo". I giocatori restano.</p>');
      $('ov').dataset.f=id;return;
    }
    $('ov').hidden=true;
    const keep=usedNames(),f=FORMATS.find(x=>x.id===id);
    E=null;S.fmt=f.id;S.names=defNames(f);S.pl=defPl(f);S.dealer0=0;S.rounds=[];S.over=false;S.gid=Date.now();
    const sl=slots();keep.slice(0,sl.length).forEach((n,k)=>setSlot(sl[k],n));
    D=blank();PR=blankPR();save();all();
    if(keep.length>sl.length)toast('Formato '+f.id+': '+(keep.length-sl.length===1?'1 giocatore non entra':(keep.length-sl.length)+' giocatori non entrano'));
    return;
  }
  if(a==='mode'){E=null;S.mode=b.dataset.m;D=blank();save();all();return}
  if(a==='theme'){S.p.theme=b.dataset.m;applyTheme();save();renderSetup();if(!$('stats').hidden)renderStats();return}
  if(a==='tgt'){
    if(b.dataset.t==='c'){$('tgtCustom').hidden=false;$('tgtCustom').focus();for(const x of $('tgtSeg').children)x.setAttribute('aria-pressed',x===b);return}
    S.target=+b.dataset.t;save();evalWin(false);all();return;
  }
  if(a==='apply'){save();all();showTab('gioco');toast('Impostazioni salvate');return}
  if(a==='restart'){newGame();toast('Nuova partita');return}
  if(a==='primReset'){PR=blankPR();renderPrim();return}
  if(a==='primUse'){
    if(E==null&&S.over){toast('La partita è finita');return}
    D.c.prim=i;renderEntry();showTab('gioco');$('entryTop').scrollIntoView({behavior:'smooth',block:'start'});
    toast(i>=0?'Primiera assegnata a '+S.names[i]:'Primiera a nessuno');return;
  }
  if(a==='delArch'){A=A.filter(x=>x.id!=k);saveA();if(V.some(x=>x.id==k)){V=V.filter(x=>x.id!=k);spVaultPut(GAME,V)}renderStats();toast('Partita eliminata dall\'archivio');return}
  if(a==='clearArch'){if(!A.length)return;dialog('Archivio','Svuotare l\'archivio?','',[['close','Annulla'],['clearArchOk','Svuota','pri']],'<p class="muted" style="margin:0">Si cancellano tutte le partite salvate e la classifica. Non si può annullare.</p>');return}
  if(a==='clearArchOk'){A=[];saveA();V=[];spVaultPut(GAME,[]);$('ov').hidden=true;renderStats();toast('Archivio svuotato');return}
});

document.addEventListener('input',e=>{
  const t=e.target;
  if(t.dataset.name!=null){S.names[+t.dataset.name]=t.value.trim()||defNames(fmt())[+t.dataset.name];save();renderBoard();renderEntry();renderHistory();renderPrim();markDups();return}
  if(t.dataset.pl!=null){S.pl[+t.dataset.pl][+t.dataset.j]=t.value.trim();save();renderBoard();renderEntry();markDups();return}
  if(t.dataset.o){const v=parseInt(t.value,10);if(!isNaN(v)&&v>=0){S.o[t.dataset.o]=v;save();renderEntry()}return}
  if(t.id==='oAcc'){S.o.acc=t.checked;save();renderEntry();return}
  if(t.id==='vAsso'){S.v.asso=t.checked;save();renderEntry();return}
  if(t.id==='vNap'){S.v.nap=t.checked;save();renderEntry();return}
  if(t.id==='vCapp'){S.v.capp=t.checked;save();evalWin(false);all();return}
  if(t.id==='pSound'){S.p.sound=t.checked;save();if(t.checked)beep('ok');return}
  if(t.id==='pVib'){S.p.vib=t.checked;save();if(t.checked)beep('ok');return}
  if(t.id==='dealer0'){S.dealer0=+t.value;save();renderEntry();return}
  if(t.id==='tgtCustom'){const v=parseInt(t.value,10);if(v>=5){S.target=v;save();renderBoard()}return}
  if(t.dataset.pr!=null){PR[+t.dataset.pr][+t.dataset.s]=+t.value;renderPrim();return}
});
document.addEventListener('change',e=>{
  if(e.target.id==='tgtCustom'){evalWin(false);all()}
  const t=e.target;
  if(t.dataset.name!=null||t.dataset.pl!=null){
    /* stesso nome della rubrica scritto con maiuscole diverse: uso quello della rubrica */
    const v=t.value.trim(),m=R.find(x=>x.toLowerCase()===v.toLowerCase());
    const isPlayer=t.dataset.pl!=null||fmt().s===1;
    if(m&&m!==v&&isPlayer){
      t.value=m;
      if(t.dataset.pl!=null)S.pl[+t.dataset.pl][+t.dataset.j]=m;else S.names[+t.dataset.name]=m;
      save();renderBoard();renderEntry();
    }
    const d=markDups();if(d)toast(d+' è inserito due volte: correggi uno dei due');
    if(isPlayer)addRoster(usedNames().filter(n=>n.toLowerCase()!==(d||'').toLowerCase()));
    renderNameTools();renderDealerSel();renderHistory();
  }
});
document.addEventListener('focusin',e=>{if(e.target.closest('#dF')&&e.target.tagName==='INPUT')lastF=e.target});
document.addEventListener('input',e=>{if(e.target.closest&&e.target.closest('#dF')&&$('rnChips'))refreshDlgChips()});
$('rForm').addEventListener('submit',e=>{e.preventDefault();const v=$('rAdd').value.trim();if(!v)return;addRoster([v],true);$('rAdd').value='';});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){$('ov').hidden=true;if(!$('tv').hidden){$('tv').hidden=true;if(FW.code)unfollow()}}
  if(e.key==='Enter'&&e.target.closest('#dF')&&e.target.tagName==='INPUT'){e.preventDefault();document.querySelector('#dA [data-act=rnSave],#dA [data-act=followGo]')?.click()}
});
const chartRO=new ResizeObserver(()=>{if(!$('stats').hidden)drawChart()});
chartRO.observe($('chart'));

/* rubrica */
let lastF=null;
const isDef=n=>/^(Giocatore \d+|Squadra [A-C])$/.test(String(n).trim());
const usedNames=()=>fmt().s>1?S.pl.flat().filter(Boolean):S.names.filter(n=>!isDef(n));
const slots=()=>{const f=fmt(),o=[];for(let t=0;t<f.t;t++){if(f.s>1)for(let j=0;j<f.s;j++)o.push({t,j});else o.push({t,j:-1})}return o};
const getSlot=z=>z.j<0?(isDef(S.names[z.t])?'':S.names[z.t]):S.pl[z.t][z.j];
const setSlot=(z,v)=>{if(z.j<0)S.names[z.t]=v||defNames(fmt())[z.t];else S.pl[z.t][z.j]=v};
function findDup(list){const seen=new Set();for(const n of list){const k=n.trim().toLowerCase();if(!k)continue;if(seen.has(k))return n.trim();seen.add(k)}return null}
function markDups(){
  let d=null;
  for(const sel of ['#names [data-pl]','#names [data-name]']){
    const ins=[...document.querySelectorAll(sel)];
    const cnt={};ins.forEach(x=>{const k=x.value.trim().toLowerCase();if(k)cnt[k]=(cnt[k]||0)+1});
    ins.forEach(x=>{const k=x.value.trim().toLowerCase(),bad=!!k&&cnt[k]>1;x.setAttribute('aria-invalid',bad);if(bad&&!d)d=x.value.trim()});
  }
  return d;
}
function refreshDlgChips(){
  const box=$('rnChipsBox');if(!box)return;
  const j=+$('ov').dataset.i,team=fmt().s>1;
  const inDlg=[...document.querySelectorAll(team?'.rnP':'#rnN')].map(x=>x.value.trim().toLowerCase());
  const others=team?S.pl.filter((_,t)=>t!==j).flat():S.names.filter((_,t)=>t!==j);
  const used=new Set(inDlg.concat(others.map(x=>x.toLowerCase())));
  const free=spPool().filter(n=>!used.has(n.toLowerCase()));
  box.hidden=!R.length;
  $('rnGrp').innerHTML=spChips('data-act');
  $('rnChips').innerHTML=free.length?free.map(n=>`<button type="button" data-act="rpick" data-n="${esc(n)}">${esc(n)}</button>`).join(''):'<span class="muted" style="font-size:14px">Nessun altro giocatore in questo gruppo</span>';
}
function addRoster(list,manual){
  const added=spAdd(list.map(n=>str(n,20).trim()).filter(n=>n&&!isDef(n)));
  R=spNames();renderRoster();
  if(manual)toast(added?'Aggiunto alla rubrica':'È già in rubrica');
}
addEventListener('storage',e=>{if(e.key===SP_KEY){R=spNames();renderRoster();refreshDlgChips()}});
function renderRoster(){
  renderNameTools();
  $('rosterList').innerHTML=R.map(n=>`<option value="${esc(n)}">`).join('');
  $('rCount').textContent=R.length?R.length+(R.length===1?' giocatore':' giocatori'):'';
  $('roster').innerHTML=R.length?R.map(n=>`<button class="rm" data-act="rDel" data-n="${esc(n)}" aria-label="Togli ${esc(n)} dalla rubrica">${esc(n)} <span aria-hidden="true">✕</span></button>`).join(''):'<span class="muted">Ancora nessun giocatore.</span>';
}

/* statistiche per giocatore */
function renderPlayers(){
  const P={};
  for(const a of [...A,...V]){
    a.names.forEach((nm,i)=>{
      const pl=(a.pl&&a.pl[i]||[]).filter(Boolean);
      for(const p of (pl.length?pl:[nm])){
        if(isDef(p))continue;
        const key=p.trim().toLowerCase();
        const o=P[key]=P[key]||{n:p,g:0,w:0,pts:0,scope:0,sette:0,prim:0,acc:0,grande:0,capp:0};
        o.g++;if(a.w===i)o.w++;o.pts+=a.tot[i]||0;
        const st=a.st;if(st){o.scope+=(st.scope?st.scope[i]:0)+(st.asso?st.asso[i]:0);o.sette+=st.sette?st.sette[i]:0;o.prim+=st.prim?st.prim[i]:0;o.acc+=(st.busso?st.busso[i]:0)+(st.tris?st.tris[i]:0);o.grande+=st.grande?st.grande[i]:0;o.capp+=st.capp?st.capp[i]:0}
      }
    });
  }
  const L=Object.values(P).sort((a,b)=>b.w-a.w||b.w/b.g-a.w/a.g||b.pts/b.g-a.pts/a.g);
  if(!L.length){$('pStats').innerHTML='<div class="empty">Qui trovi le statistiche di ognuno quando finisci la prima partita.</div>';return}
  const best=k=>Math.max(...L.map(o=>o[k]));
  const cell=(o,k,v)=>`<td${o[k]===best(k)&&o[k]>0?' style="color:var(--acc);font-weight:700"':''}>${v??o[k]}</td>`;
  $('pStats').innerHTML=`<table><thead><tr><th>Giocatore</th><th>Partite</th><th>Vinte</th><th>%</th><th>Media punti</th><th>Scope</th><th>Settebelli</th><th>Primiere</th><th>Grandi</th><th>Accusi</th>${S.v.capp||L.some(o=>o.capp)?'<th>Cappotti</th>':''}</tr></thead>
  <tbody>${L.map((o,i)=>`<tr><td><b>${i+1}. ${esc(o.n)}</b></td><td>${o.g}</td>${cell(o,'w')}<td>${Math.round(o.w/o.g*100)}%</td><td>${(o.pts/o.g).toFixed(1).replace('.',',')}</td>${cell(o,'scope')}${cell(o,'sette')}${cell(o,'prim')}${cell(o,'grande')}${cell(o,'acc')}${S.v.capp||L.some(o=>o.capp)?cell(o,'capp'):''}</tr>`).join('')}</tbody></table>`;
}

/* partite salvate */
function stashCurrent(){G=G.filter(x=>x.gid!==S.gid);G.unshift(Object.assign(gameOf(S),{savedAt:Date.now()}));saveG()}
function renderSaved(){
  $('savedPanel').hidden=!G.length;
  $('saved').innerHTML=G.map(g=>{
    const t=totOf(g),d=new Date(g.savedAt||g.gid);
    return `<div class="ag"><div><b>${g.names.map((n,i)=>esc(n)+' '+t[i]).join(' · ')}</b><small>${esc(g.fmt)} a ${g.target} · ${g.rounds.length} mani · salvata il ${d.toLocaleDateString('it-IT')} alle ${d.toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'})}</small></div>
    <div class="acts"><button class="btn felt" data-act="resume" data-k="${g.gid}">Riprendi</button><button class="x" data-act="delSaved" data-k="${g.gid}" aria-label="Elimina partita salvata">✕</button></div></div>`}).join('');
}

/* backup */
function makeBackup(){
  const o={app:GAME,v:1,date:Date.now(),S:Object.assign(gameOf(S),{p:S.p}),A:[...A,...V],R,G};
  const bytes=new TextEncoder().encode(JSON.stringify(o));let bin='';
  for(let i=0;i<bytes.length;i+=8192)bin+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return GAME.toUpperCase()+'1:'+btoa(bin);
}
function readBackup(txt){
  try{
    txt=txt.trim();let json=txt;
    const P=GAME.toUpperCase()+'1:';
    if(txt.startsWith(P)){const bin=atob(txt.slice(P.length).replace(/\s+/g,''));json=new TextDecoder().decode(Uint8Array.from(bin,c=>c.charCodeAt(0)))}
    const o=JSON.parse(json);return o&&o.app===GAME?o:null;
  }catch(e){return null}
}
function importBackup(o,replace){
  const a2=(Array.isArray(o.A)?o.A:[]).map(cleanArch).filter(Boolean);
  const r2=(Array.isArray(o.R)?o.R:[]).map(x=>str(x,20).trim()).filter(Boolean);
  const g2=(Array.isArray(o.G)?o.G:[]).map(g=>Object.assign(cleanGame(g),{savedAt:num(g&&g.savedAt)}));
  if(replace){
    S=Object.assign(cleanGame(o.S),{p:cleanPrefs(o.S&&o.S.p)});A=a2;V=[];spVaultPut(GAME,[]);R=[];G=g2;addRoster(r2);
    E=null;D=blank();PR=blankPR();applyTheme();
    toast('Dati sostituiti');
  }else{
    const ids=new Set([...A,...V].map(x=>x.id));for(const x of a2)if(!ids.has(x.id))A.push(x);A.sort((x,y)=>y.date-x.date);
    const gs=new Set(G.map(x=>x.gid).concat(S.gid));for(const x of g2)if(!gs.has(x.gid))G.push(x);
    const og=o.S&&cleanGame(o.S);
    if(og&&og.rounds.length&&!og.over&&!gs.has(og.gid))G.push(Object.assign(og,{savedAt:Date.now()}));
    addRoster(r2);toast('Dati uniti: '+a2.length+' partite in archivio nel codice');
  }
  saveA();saveG();save();all();
}

/* diretta: i punti passano dal server della diretta (il servizio sul NAS di casa, vedi liveClient).
   Chi segna invia lo stato della partita; il server lo tiene e lo manda subito a chi segue, anche a chi arriva dopo. */
var LV={code:null,last:'',sent:0},FW={code:null,d:null,state:'',n:-1,timer:null},MQ={c:null,p:null,on:false,subs:new Set()};
const LKEY=GAME+'-diretta-v2',FKEY=GAME+'-segui-v2',CODE_CH='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',TOPIC=GAME+'/';
const validCode=c=>/^[A-HJ-NP-Z2-9]{6}$/.test(String(c||''));
try{const c=localStorage.getItem(LKEY);if(validCode(c))LV.code=c}catch(e){}
function loadScript(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=rej;document.head.appendChild(s)})}
function mq(){
  if(MQ.p)return MQ.p;
  MQ.p=(async()=>{
    if(!liveWsUrl())throw new Error('nourl');
    const c=liveClient();
    MQ.c=c;
    c.on('connect',()=>{MQ.on=true;for(const t of MQ.subs)c.subscribe(t,{qos:1});LV.last='';if(LV.code)pushLive();liveChanged()});
    c.on('close',()=>{if(MQ.on){MQ.on=false;liveChanged()}});
    c.on('message',onMsg);
    return c;
  })();
  MQ.p.catch(()=>{MQ.p=null});
  return MQ.p;
}
function liveChanged(){renderLive();if(FW.code)renderFollow()}
function liveData(){
  const r=winner();
  return{app:GAME,fmt:S.fmt,names:[...S.names],pl:S.pl.map(x=>x.filter(Boolean)),target:S.target,tot:totals(),rs:S.rounds.slice(-60).map(x=>[...x.p]),n:S.rounds.length,
    w:r&&r.w!=null?r.w:-1,why:r&&r.why==='cappotto'?'cappotto':'punti',dealer:seatName(dealerAt(S.rounds.length))};
}
function cleanLive(x){
  x=x&&typeof x==='object'?x:{};
  const names=(Array.isArray(x.names)?x.names:[]).slice(0,4).map(n=>str(n,24)),T=names.length,w=num(x.w,-1);
  return{names,pl:names.map((_,i)=>(((x.pl||[])[i])||[]).slice(0,3).map(p=>str(p,20))),target:Math.max(1,num(x.target,51)),
    tot:names.map((_,i)=>num((x.tot||[])[i])),rs:(Array.isArray(x.rs)?x.rs:[]).slice(-60).map(r=>names.map((_,i)=>num((r||[])[i]))),
    n:Math.max(0,num(x.n)),w:w>=0&&w<T?w:-1,why:x.why==='cappotto'?'cappotto':'punti',dealer:str(x.dealer,60),upd:num(x.upd)};
}
async function pushLive(){
  if(!LV.code)return;
  const d=liveData(),j=JSON.stringify(d);
  if(j===LV.last)return;
  let c;try{c=await mq()}catch(e){toast('Diretta: manca l\'indirizzo del server. Chiedi il file aggiornato a chi te lo ha mandato.');return}
  if(!LV.code||!MQ.on)return; /* parte da sola appena il collegamento torna */
  const code=LV.code;LV.last=j;
  c.publish(TOPIC+code,JSON.stringify(Object.assign(d,{upd:Date.now()})),{qos:1,retain:true},err=>{
    if(err){LV.last='';return}
    if(LV.code===code){LV.sent=Date.now();renderLive()}
  });
}
function startLive(){
  const r=new Uint32Array(6);crypto.getRandomValues(r);
  LV.code=Array.from(r,x=>CODE_CH[x%CODE_CH.length]).join('');LV.last='';LV.sent=0;
  try{localStorage.setItem(LKEY,LV.code)}catch(e){}
  renderLive();renderBoard();pushLive();
  showInvite(navigator.onLine?'Diretta attiva':'Diretta pronta: parte appena c\'è internet');
}
function stopLive(){
  const code=LV.code;LV.code=null;LV.last='';
  try{localStorage.removeItem(LKEY)}catch(e){}
  /* un messaggio vuoto cancella quello trattenuto: chi segue vede che la diretta è finita */
  if(code&&MQ.c&&MQ.on)MQ.c.publish(TOPIC+code,'',{qos:1,retain:true});
  renderLive();renderBoard();
}
const shareUrl=()=>location.protocol==='https:'?location.href.split('#')[0]+'#segui-'+LV.code:'';
const inviteText=()=>shareUrl()
  ?`Segui in diretta i punti della nostra partita di ${GC.name}: ${shareUrl()}`
  :`Segui in diretta i punti della nostra partita di ${GC.name}: apri il segnapunti, tocca «Segui una partita» e scrivi il codice ${LV.code}`;
function showInvite(title){
  if(!LV.code)return;
  const wa='https://wa.me/?text='+encodeURIComponent(inviteText());
  dialog('Codice della partita',title,LV.code,[['close','Chiudi'],['copy','Copia invito','pri']],
    `${shareUrl()?'<div id="qr" aria-label="Codice QR del link della diretta"></div>':''}<p class="muted" style="margin:0;text-align:center">Gli altri aprono il segnapunti sul loro telefono, toccano «Segui una partita» e scrivono il codice${shareUrl()?', oppure inquadrano il QR':''}. I punti si aggiornano da soli.</p><textarea id="exTxt" class="inv" readonly aria-label="Testo dell'invito">${esc(inviteText())}</textarea><a class="btn felt" style="justify-content:center;text-decoration:none" href="${esc(wa)}" target="_blank" rel="noopener">Manda su WhatsApp</a>`);
  if(shareUrl())drawQR();
}
function drawQR(){
  const draw=()=>{const el=$('qr');if(!el||!window.QRCode)return;el.innerHTML='';try{new QRCode(el,{text:shareUrl(),width:200,height:200,correctLevel:QRCode.CorrectLevel.M})}catch(e){el.innerHTML=''}};
  if(window.QRCode){draw();return}
  loadScript('https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js').then(draw,()=>{});
}
addEventListener('online',()=>renderLive());addEventListener('offline',()=>renderLive());
function renderLive(){
  const el=$('livePanel');if(!el)return;
  const st=!liveBase()?'Manca l\'indirizzo del server: chiedi il file aggiornato a chi te lo ha mandato.':!MQ.on?(navigator.onLine?'Mi collego al server…':'Senza internet: per ora gli altri non vedono i punti. La diretta parte da sola appena torna la connessione.'):LV.sent?'Ultimo aggiornamento inviato alle '+new Date(LV.sent).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'}):'Invio i punti…';
  el.innerHTML=LV.code
    ?`<div class="ph"><h2>Punti in diretta</h2>${MQ.on?'<span class="lvdot">In onda</span>':'<span class="lvdot off">'+(navigator.onLine?'Mi collego…':'Senza internet')+'</span>'}</div><p class="muted" style="margin:0">Codice della partita, da dare agli altri:</p><div class="lvcode">${esc(LV.code)}</div><p class="muted" style="font-size:13px;margin:0 0 12px">${esc(st)}</p><div class="acts"><button class="btn felt" data-act="liveInvite">Invita gli altri</button><button class="btn" data-act="liveStop">Ferma diretta</button></div>`
    :`<div class="ph"><h2>Punti in diretta</h2></div><p class="muted" style="margin-top:0">Fai vedere il punteggio sui telefoni degli altri, aggiornato da solo a ogni mano. Nessun account e nessuna app: gli altri aprono questo segnapunti e scrivono un codice. Serve internet.</p><div class="acts"><button class="btn felt" data-act="liveStart">Trasmetti questa partita</button><button class="btn" data-act="followOpen">Segui una partita</button></div>`;
}
function unfollow(){
  if(FW.code){const t=TOPIC+FW.code;MQ.subs.delete(t);if(MQ.c&&MQ.on)MQ.c.unsubscribe(t)}
  clearTimeout(FW.timer);FW.code=null;FW.d=null;FW.n=-1;
  try{localStorage.removeItem(FKEY)}catch(e){}
  if(/^#segui-/.test(location.hash))try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}
}
async function follow(code){
  $('ov').hidden=true;unfollow();
  FW.code=code;FW.state='load';try{localStorage.setItem(FKEY,code)}catch(e){}
  renderFollow();
  let c;try{c=await mq()}catch(e){if(FW.code===code){FW.state='nolib';renderFollow()}return}
  if(FW.code!==code)return;
  MQ.subs.add(TOPIC+code);if(MQ.on)c.subscribe(TOPIC+code,{qos:1});
  FW.timer=setTimeout(()=>{if(FW.code===code&&!FW.d){FW.state=MQ.on?'none':'slow';renderFollow()}},8000);
}
function onMsg(topic,buf){
  if(!FW.code||topic!==TOPIC+FW.code)return;
  const s=buf.toString();
  if(!s){FW.d=null;FW.state='ended';renderFollow();return}
  let x;try{x=JSON.parse(s)}catch(e){return}
  const d=cleanLive(x);if(!d.names.length)return;
  clearTimeout(FW.timer);
  if(FW.n>=0&&d.n>FW.n)beep(d.w>=0?'win':'ok');
  FW.n=d.n;FW.d=d;FW.state='ok';renderFollow();
}
function renderFollow(){
  $('tv').hidden=false;
  const msg={load:'Mi collego alla partita…',slow:'Non riesco a collegarmi al server della diretta: controlla internet. Se continua, il server potrebbe essere spento.',none:'Nessuna partita con il codice '+FW.code+' per ora: controlla il codice, o aspetta che chi segna avvii la diretta.',ended:'La diretta è finita.',nolib:'Manca l\'indirizzo del server della diretta: chiedi il file aggiornato a chi te lo ha mandato.'}[FW.state]||'';
  if(FW.d){const t=new Date(FW.d.upd).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'});drawTv(FW.d,FW.code,MQ.on?'Aggiornato alle '+t:'Collegamento perso, riprovo… Ultimi punti delle '+t)}
  else{
    $('tvMeta').innerHTML=`<span class="lvdot">Segui ${esc(FW.code||'')}</span>`;
    $('tvGrid').innerHTML=`<div class="tvt"><div class="r" style="font-size:18px">${esc(msg)}</div></div>`;
    $('tvDealer').textContent='';$('tvNote').textContent='';$('tvHist').innerHTML='';
  }
}

/* conteggio automatico: si scrivono carte e denari presi, l'app assegna i punti di carte e denari */
var cntOpen=false;
function cntPanel(){
  const T=S.names.length,c=D.cnt;
  const rem=(k,tot)=>tot-c[k].slice(0,T-1).reduce((a,b)=>a+b,0);
  const row=(i,k,lab,tot)=>{const last=i===T-1,v=last?rem(k,tot):c[k][i];
    return `<div class="row"><span class="l">${lab}${last?'<small>il resto, calcolato da solo</small>':''}</span>${last
      ?`<output class="cnto${v<0?' bad':''}">${v}</output>`
      :`<div class="step"><button data-act="cnt" data-i="${i}" data-k="${k}" data-d="-1" aria-label="meno">−</button><output>${v}</output><button data-act="cnt" data-i="${i}" data-k="${k}" data-d="1" aria-label="più">+</button></div>`}</div>`};
  return `<details class="cnt" id="cntD"${cntOpen?' open':''}><summary>Conteggio automatico di carte e denari</summary>
    <p class="muted" style="margin:0 0 10px;font-size:14px">Segna quante carte e quanti denari ha preso ciascuno: i punti di carte e denari si assegnano da soli${GC.cir&&S.v.capp?', e anche il cappotto':''}. Settebello e primiera restano da scegliere.</p>
    <div class="tg">${S.names.map((n,i)=>`<div class="tbox"><h3>${esc(n)}</h3>${row(i,'c','Carte prese',40)}${row(i,'d','Denari presi',10)}</div>`).join('')}</div></details>`;
}
function autoAssign(){
  const T=S.names.length;
  for(const [k,key,tot] of [['c','carte',40],['d','denari',10]]){
    if(!D.cnt.t[k])continue; /* si assegna solo ciò che è stato contato */
    const v=D.cnt[k].slice(0,T-1);v.push(tot-v.reduce((a,b)=>a+b,0));
    const mx=Math.max(...v),w=v.map((x,i)=>x===mx?i:-1).filter(i=>i>=0);
    D.c[key]=w.length===1?w[0]:-1;
    if(k==='d'&&GC.cir&&S.v.capp)D.c.capp=v.indexOf(10);
  }
}
document.addEventListener('toggle',e=>{if(e.target.id==='cntD')cntOpen=e.target.open},true);

document.title=GC.name+' segnapunti';$('gTitle').textContent=GC.name;
for(const el of document.querySelectorAll('[data-game]'))el.hidden=!el.dataset.game.split(' ').includes(GAME);
applyTheme();all();
if(LV.code)pushLive();
{const h=location.hash.match(/^#segui-([A-HJ-NP-Z2-9]{6})$/);let c=h&&h[1];if(!c)try{c=localStorage.getItem(FKEY)}catch(e){}if(validCode(c))follow(c)}
}
