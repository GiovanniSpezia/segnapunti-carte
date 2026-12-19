{
const K='briscola-v1';
const CARDS=[['Asso',11,'A'],['Tre',10,'3'],['Re',4,'R'],['Cavallo',3,'C'],['Fante',2,'F']];
const MODES={'2':{t:'1 contro 1',s:'2 giocatori',n:2},'4':{t:'2 contro 2',s:'4 giocatori',n:4},'3':{t:'3 giocatori',s:'tutti contro tutti',n:3},'3d':{t:'1 contro 1 contro 1',s:'doppia briscola · 36 carte',n:3},'5':{t:'5 giocatori',s:'briscola chiamata',n:5}};
const TR={'2':20,'4':10,'3':13,'3d':12,'5':8};
const DECK={'2':'40 carte, 3 a testa: 20 giocate.','4':'40 carte, 3 a testa: 10 giocate. Compagni seduti uno di fronte all\'altro.','3':'Si toglie un 2: 39 carte, 13 giocate.','3d':'36 carte senza i 2, 3 a testa: 12 giocate.','5':'40 carte, 8 a testa: 8 giocate. La briscola è il seme della carta chiamata.'};
const FL={all:'Tutte','2':'1 contro 1','4':'2 contro 2','3':'3 giocatori','3d':'Doppia briscola','5':'Chiamata'};
const SUITS=[['Coppe','#c8102e'],['Denari','#b8860b'],['Spade','#1f4e9c'],['Bastoni','#2e6b2a']];
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sg=x=>x>0?'+'+x:String(x);
const low=s=>String(s).trim().toLowerCase();

let canStore=true;
try{localStorage.setItem('__bt','1');canStore=localStorage.getItem('__bt')==='1';localStorage.removeItem('__bt')}catch(e){canStore=false}
function load(){try{return JSON.parse(localStorage.getItem(K))}catch(e){return null}}
function save(){try{localStorage.setItem(K,JSON.stringify(S))}catch(e){}if(LV&&LV.code)pushLive()}
const DEF=()=>({mode:'2',names:{},roster:[],log:[],gid:1,sf:'all',target:2,started:false,play:null,hands:[],cur:null,man:null,quick:false,call:{caller:0,partner:1,bid:61},bri:null,d0:0,view:'setup',prev:'setup',rules:{cw:2,pw:1,ow:1,solo:4,sw:6},lbn:0,lbd:null,ha:0,hb:1});
function fix(o){const d=DEF();const s={...d,...(o&&typeof o==='object'?o:{})};s.rules={...d.rules,...(s.rules||{})};s.call={...d.call,...(s.call||{})};
  ['roster','log','hands'].forEach(k=>{if(!Array.isArray(s[k]))s[k]=[]});if(!s.names||typeof s.names!=='object')s.names={};if(!MODES[s.mode])s.mode='2';if(s.play&&!MODES[s.play]){s.play=null;s.started=false}return s}
let S=fix(load());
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

S.roster=spNames();
/* mani vecchie compattate dal menu (archivio compresso): contano nelle statistiche come le altre */
let VL=[];spVaultGet('briscola').then(v=>{VL=v;if(VL.length&&S.view==='stats')render()});
addEventListener('storage',e=>{if(e.key===SP_KEY){S.roster=spNames();if(S.view!=='game')render()}});
const UI={rc:false,ri:false,code:'',pin:'',msg:'',bmsg:'',tv:false,ro:false,wl:null,busy:false,lmsg:'',dmsg:''};

/* ---------- giocatori e lati ---------- */
function names(m){m=m||S.play||S.mode;const a=S.names[m]||[];return Array.from({length:MODES[m].n},(_,i)=>(a[i]||'').trim()||'Giocatore '+(i+1))}
function sides(){const p=names(),m=S.play;
  if(m==='4')return[p[0]+' e '+p[1],p[2]+' e '+p[3]];
  if(m==='5'){const c=S.call;return[c.caller===c.partner?p[c.caller]+' (da solo)':p[c.caller]+' e '+p[c.partner],'Gli altri']}
  return p}
const seat=()=>S.play==='4'?[0,2,1,3]:names().map((_,i)=>i);
const dealer=()=>{const s=seat();return s[(S.d0+S.hands.length)%s.length]};
const starter=()=>{const s=seat();return s[(S.d0+S.hands.length+1)%s.length]};
const nb=()=>({a:null,b:null,g:0});
const blank=()=>Array.from({length:sides().length-1},()=>[0,0,0,0,0]);
const mblank=()=>Array.from({length:sides().length-1},()=>'');
function ensure(){const k=sides().length-1;if(!Array.isArray(S.cur)||S.cur.length!==k)S.cur=blank();if(!Array.isArray(S.man)||S.man.length!==k)S.man=mblank();if(!S.bri)S.bri=nb()}
const pts=c=>c.reduce((s,x,i)=>s+x*CARDS[i][1],0);
function syncMan(){if(!S.quick||!Array.isArray(S.man))return;document.querySelectorAll('[data-m]').forEach(el=>{const i=+el.dataset.m;if(i<S.man.length)S.man[i]=String(el.value||'').replace(/[^0-9]/g,'')})}
function handPts(){const t=S.quick?S.man.map(x=>Math.max(0,Math.min(120,parseInt(x,10)||0))):S.cur.map(pts);return[...t,120-t.reduce((a,b)=>a+b,0)]}
/* carte di quel tipo ancora libere: ce ne sono 4 in tutto il mazzo, contando anche quelle già segnate a questo lato */
const left=(k,s)=>4-S.cur.reduce((a,c)=>a+c[k],0);
function wins(){const w=sides().map(()=>0);let d=0;S.hands.forEach(h=>h.w>=0&&h.w<w.length?w[h.w]++:d++);return{w,d}}
function totals(){const t=names().map(()=>0);S.hands.forEach(h=>(h.d||[]).forEach((x,i)=>{if(i<t.length)t[i]+=x}));return t}
const isOver=()=>S.play!=='5'&&wins().w.some(x=>x>=S.target);
const sw=()=>Math.min(11,Math.max(1,S.rules.sw|0));
const chip=s=>s==null?'<span class="chip none">?</span>':`<span class="chip" style="color:${SUITS[s][1]}">${SUITS[s][0][0]}</span>`;
const sname=s=>s==null?'da scegliere':SUITS[s][0];
const curSuit=()=>S.play==='3d'?(S.bri.g<sw()?S.bri.a:S.bri.b):S.bri.a;
const verb=()=>S.play==='4'?'vincono':'vince';

/* ---------- impostazioni ---------- */
function renderSetup(){
  $('modes').innerHTML=Object.entries(MODES).map(([k,m])=>`<button data-a="mode" data-m="${k}" aria-pressed="${S.mode===k}">${m.t}<small>${m.s}</small></button>`).join('');
  const a=S.names[S.mode]||[],inp=i=>`<input data-i="${i}" placeholder="Giocatore ${i+1}" value="${esc(a[i]||'')}" autocomplete="off" aria-label="Giocatore ${i+1}">`;
  let h;
  if(S.mode==='4')h=[0,1].map(t=>`<div class="grp"><h3>Squadra ${t+1}</h3><div class="names">${inp(t*2)}${inp(t*2+1)}</div></div>`).join('');
  else h=`<div class="grp"><h3>Giocatori, in ordine di come siete seduti</h3><div class="names">${Array.from({length:MODES[S.mode].n},(_,i)=>inp(i)).join('')}</div></div>`;
  h+=`<p class="note" style="margin:-4px 0 12px">${DECK[S.mode]}</p>`;
  $('nameBox').innerHTML=h;
  const used=(S.names[S.mode]||[]).map(low);
  const pool=spPool();
  $('rosterBox').innerHTML=S.roster.length?`${spChips('data-a')}<div class="chips">${pool.map(x=>`<span class="pl${used.includes(low(x))?' used':''}"><button data-a="pick" data-nm="${esc(x)}">${esc(x)}</button><button class="x" data-a="rmp" data-nm="${esc(x)}" aria-label="Elimina ${esc(x)}">×</button></span>`).join('')||'<span class="note">Nessun giocatore in questo gruppo.</span>'}<button class="tiny" data-a="draw">Sorteggia posti</button><button class="tiny" data-a="clrn">Svuota nomi</button></div>${UI.dmsg?`<p class="note"><b>${esc(UI.dmsg)}</b></p>`:''}<p class="note">Tocca un nome per metterlo nel primo posto libero. I nomi nuovi si salvano quando inizi. La lista è in comune con gli altri giochi; i gruppi si creano in ‹ Giochi → Giocatori.</p>`:`<p class="note" style="margin:0">Nessuno ancora: i nomi si salvano quando inizi la partita, oppure aggiungili in ‹ Giochi → Giocatori.</p>`;
  $('tgtBox').hidden=S.mode==='5';$('tgt').textContent=S.target;
  const R=S.rules,rn=(k,l,mn,mx)=>`<label>${l}<input type="number" inputmode="numeric" data-r="${k}" min="${mn}" max="${mx}" value="${R[k]}"></label>`;
  $('rules').innerHTML=`<details id="rulesD"${UI.ro?' open':''}><summary>Regole della casa</summary><h3 style="margin-top:6px">Briscola chiamata (5 giocatori)</h3><div class="rg">${rn('cw','Chiamante',0,20)}${rn('pw','Socio',0,20)}${rn('ow','Ognuno degli altri',0,20)}${rn('solo','Chiamante da solo',0,20)}</div><p class="note">Punti a chi vince la mano; chi perde li toglie. Se la chiamata fallisce si invertono.</p><h3 style="margin-top:12px">Doppia briscola</h3><div class="rg">${rn('sw','Cambio dopo la giocata n°',1,11)}</div></details>`;
  $('resumeBtn').hidden=!(S.started&&S.play===S.mode);
}

/* ---------- backup ---------- */
function b64(u){let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)}
async function enc(o){const s=JSON.stringify(o),raw=new TextEncoder().encode(s);
  if(window.CompressionStream){try{const z=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());return'B1Z:'+b64(z)}catch(e){}}
  return'B1J:'+b64(raw)}
async function dec(t){t=String(t).replace(/\s+/g,'');const i=t.indexOf('B1Z:')>=0?t.indexOf('B1Z:'):t.indexOf('B1J:');if(i<0)throw new Error('codice');
  const p=t.slice(i,i+4),bin=atob(t.slice(i+4));let u=Uint8Array.from(bin,c=>c.charCodeAt(0));
  if(p==='B1Z:'){if(!window.DecompressionStream)throw new Error('vecchio');u=new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())}
  return JSON.parse(new TextDecoder().decode(u))}
function renderBk(){
  const pend=S.log.length-(S.lbn||0),empty=!S.roster.length&&!S.log.length;
  const last=S.lbd?new Date(S.lbd).toLocaleDateString('it-IT',{day:'numeric',month:'long'})+' alle '+new Date(S.lbd).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'}):'mai';
  let h=`<h2>Backup dei dati</h2><p style="margin:0">I dati restano salvati sul telefono. Ti serve un backup solo quando ricevi una versione nuova del file o cambi telefono: crea il codice qui con il file vecchio, mandalo in chat e incollalo nel file nuovo.</p><p class="note">Ultimo backup: ${last}${S.lbd&&pend>0?` · ${pend} mani dopo`:''}.</p>
  <div class="bkrow"><button class="pri" data-a="mkbk">${UI.busy?'Preparo il codice…':'Crea codice di backup'}</button></div>`;
  if(UI.code){const wa='https://wa.me/?text='+encodeURIComponent('Backup segnapunti briscola '+UI.code);
    h+=`<textarea id="bkout" readonly aria-label="Codice di backup">${esc(UI.code)}</textarea><div class="bkrow"><button class="sec" data-a="cpbk">Copia codice</button>${UI.code.length<15000?`<a class="wa" href="${esc(wa)}" target="_blank" rel="noopener">Mandalo su WhatsApp</a>`:''}</div>${UI.bmsg?`<p class="msg">${esc(UI.bmsg)}</p>`:''}`}
  h+=`<h3 style="margin-top:14px">Ripristina da un codice</h3><textarea id="bkin" data-bk="1" placeholder="Incolla qui il codice che inizia con B1" aria-label="Codice da ripristinare">${esc(UI.pin)}</textarea><div class="bkrow"><button class="${UI.ri?'pri':'sec'}" data-a="rsbk">${UI.ri?'Tocca di nuovo: sostituisce i dati attuali':'Ripristina backup'}</button></div>${UI.msg?`<p class="msg">${esc(UI.msg)}</p>`:''}`;
  const bk=$('bk');bk.innerHTML=h;bk.className='panel'+(empty?' hl':'');
}
async function copyText(t){try{await navigator.clipboard.writeText(t);return true}catch(e){const ta=$('bkout');if(ta){ta.focus();ta.select();try{if(document.execCommand('copy'))return true}catch(_){}}return false}}

/* ---------- partita ---------- */
function statusText(p){const sd=sides(),L=p.length-1;
  if(p[L]<0)return'I punti scritti superano 120: controlla';
  if(UI.z)return`Non hai segnato nessun punto: ${esc(sd[L])} prenderebbe tutti i 120. Tocca di nuovo «Registra mano» solo se è un cappotto.`;
  if(S.play==='5'){const t=p[0],bd=S.call.bid;return t>=bd?`La squadra del chiamante è a ${t}: soglia ${bd} raggiunta`:`Alla squadra del chiamante mancano ${bd-t} punti per arrivare a ${bd}`}
  const mx=Math.max(...p),top=p.map((x,i)=>x===mx?i:-1).filter(i=>i>=0);
  return top.length>1?`Se registri ora: patta (${top.map(i=>esc(sd[i])).join(', ')} a ${mx})`:`Se registri ora: ${esc(sd[top[0]])} ${verb()} la mano con ${mx}`}
function updNums(){const p=handPts();p.forEach((x,i)=>{const el=$('hp'+i);if(el)el.textContent=x});const st=$('status');st.innerHTML=statusText(p);st.className='status'+(p[p.length-1]<0||UI.z?' bad':'');$('recBtn').disabled=isOver()||p[p.length-1]<0}

function renderGame(){ensure();
  const sd=sides(),m=S.play,pl=names();
  let b='';
  if(m==='5'){const t=totals();
    b=`<div class="lb">${pl.map((x,i)=>[x,t[i]]).sort((a,c)=>c[1]-a[1]).map(([x,v])=>`<div><span>${esc(x)}</span><span>${sg(v)}</span></div>`).join('')}</div><p class="meta">Mani giocate: ${S.hands.length}</p>`}
  else{const {w,d}=wins(),mx=Math.max(...w),ch=w.findIndex(x=>x>=S.target);
    if(ch>=0)b+=`<div class="champ"><b>${esc(sd[ch])} ${verb()} la partita!</b><button data-a="again">Rivincita</button></div>`;
    b+=`<div class="board">${sd.map((x,i)=>`<div class="sc${w[i]===mx&&mx>0?' lead':''}"><span class="nm">${esc(x)}</span><span class="w">${w[i]}</span><span class="dots">${Array.from({length:S.target},(_,j)=>`<i class="${j<w[i]?'on':''}"></i>`).join('')}</span></div>`).join('')}</div><p class="meta">Si chiude a ${S.target} ${S.target===1?'mano vinta':'mani vinte'}${d?` · patte: ${d}`:''}</p>`}
  $('board').innerHTML=b;
  $('nudge').innerHTML='';

  const cb=$('callBox');cb.hidden=m!=='5';
  if(m==='5'){const c=S.call,opt=sel=>pl.map((x,i)=>`<option value="${i}"${i===sel?' selected':''}>${esc(x)}</option>`).join('');
    cb.innerHTML=`<h2>Chiamata</h2><div class="call"><label>Chi chiama<select id="caller">${opt(c.caller)}</select></label><label>Socio chiamato<select id="partner">${opt(c.partner)}</select></label><label>Soglia da raggiungere<span class="bid"><button data-a="bid" data-d="-5">−5</button><button data-a="bid" data-d="-1">−1</button><b>${c.bid}</b><button data-a="bid" data-d="1">+1</button><button data-a="bid" data-d="5">+5</button></span></label></div>`}

  /* mazziere, briscola, giocate */
  const B=S.bri,G=TR[m],W=sw(),cur=curSuit(),dd=m==='3d';
  const pick=(k,v)=>`<div class="suits">${SUITS.map((s,i)=>`<button data-a="suit" data-w="${k}" data-v="${i}" aria-pressed="${v===i}">${s[0]}</button>`).join('')}</div>`;
  let msg='';
  if(B.g>=G)msg='<div class="flash">Mazzo finito: conta le carte e registra la mano</div>';
  else if(dd&&B.g===W)msg=`<div class="flash">Cambio briscola! ${B.b==null?'Scegli la seconda briscola qui sotto':'Ora vale '+SUITS[B.b][0]}</div>`;
  $('trk').innerHTML=`<div class="deal"><div><span>Mescola e dà le carte</span><b>${esc(pl[dealer()])}</b></div><div><span>Gioca per primo</span><b>${esc(pl[starter()])}</b></div><button data-a="dealer">Cambia</button></div>
  <div class="now">${chip(cur)}<div><span class="lbl">${m==='5'?'Briscola (seme chiamato)':dd?'Briscola attuale · '+(B.g<W?'prima':'seconda')+' parte':'Briscola'}</span><span class="suit">${sname(cur)}</span></div></div>${msg}
  <div class="gc"><button class="st" data-a="g" data-d="-1" ${B.g?'':'disabled'} aria-label="Togli una giocata">−</button><b>${B.g} / ${G}</b><span>giocate</span><button class="pri" data-a="g" data-d="1" ${B.g<G?'':'disabled'}>Giocata fatta</button></div>
  <div class="track" style="grid-template-columns:repeat(${G},minmax(0,1fr))">${Array.from({length:G},(_,i)=>`<i class="${i<B.g?(dd&&i>=W?'b':'a'):''}"${dd&&i===W?' style="margin-left:5px"':''}></i>`).join('')}</div>
  ${dd?`<div class="picks"><div><h3>Prima briscola · giocate 1–${W}</h3>${pick('a',B.a)}</div><div><h3>Seconda briscola · giocate ${W+1}–${G}</h3>${pick('b',B.b)}</div></div>`:`<div><h3>${m==='5'?'Seme chiamato':'Briscola di questa mano'}</h3>${pick('a',B.a)}</div>`}`;

  /* conteggio */
  const p=handPts(),L=sd.length-1;
  $('handTitle').textContent='Mano '+(S.hands.length+1);
  $('seg').innerHTML=`<div class="seg"><button data-a="quick" data-v="0" aria-pressed="${!S.quick}">Conta le carte</button><button data-a="quick" data-v="1" aria-pressed="${S.quick}">Scrivi i punti</button></div>`;
  const tracked=S.quick?S.man.map((v,s)=>`<div class="side"><div class="sh"><b>${esc(sd[s])}</b></div><label class="mi">Punti presi<input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" autocomplete="off" data-m="${s}" value="${esc(v)}" placeholder="0"></label></div>`).join('')
    :S.cur.map((c,s)=>`<div class="side"><div class="sh"><b>${esc(sd[s])}</b><span class="big" id="hp${s}">${p[s]}</span></div>${CARDS.map((cd,k)=>`<div class="row"><span class="mc">${cd[2]}</span><span class="cn">${cd[0]} <small>${cd[1]} pt</small></span><button class="st" data-a="dec" data-s="${s}" data-k="${k}" ${c[k]?'':'disabled'} aria-label="Togli ${cd[0]}">−</button><span class="ct">${c[k]}</span><button class="st" data-a="inc" data-s="${s}" data-k="${k}" ${left(k,s)>0?'':'disabled'} aria-label="Aggiungi ${cd[0]}">+</button></div>`).join('')}</div>`).join('');
  $('hand').innerHTML=tracked+`<div class="side rest"><div class="sh"><b>${esc(sd[L])}</b><span class="big" id="hp${L}">${p[L]}</span></div><p class="note">Calcolato da solo: 120 meno gli altri punti.</p></div>`;
  $('handNote').textContent=(m==='3d'?'Senza i 2 i punti restano 120: ':'In tutto 120 punti: ')+'Asso 11, Tre 10, Re 4, Cavallo 3, Fante 2; le altre carte valgono zero.';
  updNums();

  $('log').innerHTML=S.hands.length?S.hands.map((h,i)=>({h,i})).reverse().map(({h,i})=>{
    if(h.c){const c=h.c,team=c.caller===c.partner?`${esc(pl[c.caller])} da solo`:`${esc(pl[c.caller])} chiama ${esc(pl[c.partner])}`;
      return `<li><b>Mano ${i+1}</b> · ${team}, soglia ${c.bid}: ${h.pts[0]} punti → ${h.pts[0]>=c.bid?'vinta':'persa'}<small>${pl.map((x,j)=>esc(x)+' '+sg((h.d||[])[j]||0)).join(' · ')}</small></li>`}
    const s=h.names||sd,br=h.bri?` · briscole ${sname(h.bri[0])} poi ${sname(h.bri[1])}`:'';
    return `<li><b>Mano ${i+1}</b> · ${s.map((x,j)=>esc(x)+' '+h.pts[j]).join(' – ')}<small>${h.w>=0?'Vince '+esc(s[h.w]):'Patta'}${br}</small></li>`}).join(''):'<li><small>Nessuna mano registrata.</small></li>';
  $('undoBtn').disabled=!S.hands.length;
}

function record(){const p=handPts(),L=p.length-1;if(p[L]<0||isOver())return false;
  const empty=S.quick?S.man.every(x=>!String(x).trim()):S.cur.every(c=>c.every(x=>!x));
  if(empty&&!UI.z){UI.z=true;return false}
  UI.z=false;
  const id=Date.now()+'-'+Math.random().toString(36).slice(2,7),pl=names(),t=Date.now();
  if(S.play==='5'){const c={...S.call},win=p[0]>=c.bid,R=S.rules;
    const d=pl.map((_,i)=>c.caller===c.partner?(i===c.caller?(win?R.solo:-R.solo):(win?-R.ow:R.ow)):i===c.caller?(win?R.cw:-R.cw):i===c.partner?(win?R.pw:-R.pw):(win?-R.ow:R.ow));
    S.hands.push({id,pts:p,w:win?0:1,c,d});S.log.push({id,gid:S.gid,mode:'5',pl,pts:p,c,d,t})}
  else{const mx=Math.max(...p),top=p.map((x,i)=>x===mx?i:-1).filter(i=>i>=0),w=top.length===1?top[0]:-1;
    const h={id,pts:p,w,names:sides()};if(S.play==='3d')h.bri=[S.bri.a,S.bri.b];S.hands.push(h);
    const sp=S.play==='4'?[[pl[0],pl[1]],[pl[2],pl[3]]]:pl.map(x=>[x]);S.log.push({id,gid:S.gid,mode:S.play,sp,pts:p,w,tg:S.target,t})}
  S.cur=blank();S.man=mblank();S.bri=nb();return true}

/* ---------- statistiche ---------- */
function eSides(e){if(e.mode!=='5')return{sp:e.sp,w:e.w};const c=e.c,t0=[...new Set([e.pl[c.caller],e.pl[c.partner]])];
  return{sp:[t0,e.pl.filter((_,i)=>i!==c.caller&&i!==c.partner)],w:e.pts[0]>=c.bid?0:1}}
function finished(L){const g={};L.forEach(e=>{if(e.mode!=='5'&&e.sp)(g[e.gid]=g[e.gid]||[]).push(e)});
  const out=[];Object.values(g).forEach(G=>{const w=G[0].sp.map(()=>0);for(const e of G){if(e.w>=0)w[e.w]++;const i=w.findIndex(x=>x>=e.tg);if(i>=0){out.push({sp:G[0].sp,win:i});break}}});return out}
const blankP=n=>({n,h:0,hw:0,pt:0,ptn:0,best:0,g:0,gw:0,cs:0,c5:0,cc:0,ccw:0,cap:0,st:0,bs:0});
function stats(f){const P={},get=n=>P[low(n)]||(P[low(n)]=blankP(n));
  const L=[...VL,...S.log].filter(e=>f==='all'||e.mode===f),rec={best:null,cap:0,patte:0,long:0,streak:null};const len={};
  L.forEach(e=>{len[e.gid+'|'+e.mode]=(len[e.gid+'|'+e.mode]||0)+1;
    const {sp,w}=eSides(e);
    sp.forEach((pl,si)=>{const sidePts=e.pts[si];if(sidePts===120)rec.cap++;
      if(e.mode!=='5'&&(!rec.best||sidePts>rec.best.p))rec.best={p:sidePts,who:pl.join(' e ')};
      pl.forEach(n=>{const s=get(n),won=e.mode==='5'?(e.d[e.pl.indexOf(n)]>0):w===si;s.h++;if(won){s.hw++;s.st++;s.bs=Math.max(s.bs,s.st)}else s.st=0;if(sidePts===120)s.cap++;
        if(e.mode==='5'){s.c5++;s.cs+=e.d[e.pl.indexOf(n)]||0}else{s.pt+=sidePts;s.ptn++;s.best=Math.max(s.best,sidePts)}})});
    if(e.mode!=='5'&&e.w<0)rec.patte++;
    if(e.mode==='5'){const s=get(e.pl[e.c.caller]);s.cc++;if(e.pts[0]>=e.c.bid)s.ccw++}});
  rec.long=Math.max(0,...Object.values(len));
  const F=finished(L);F.forEach(x=>x.sp.forEach((pl,si)=>pl.forEach(n=>{const s=get(n);s.g++;if(si===x.win)s.gw++})));
  Object.values(P).forEach(s=>{if(s.bs&&(!rec.streak||s.bs>rec.streak.n))rec.streak={n:s.bs,who:s.n}});
  return{P,L,F,n:L.length,done:F.length,rec}}
function renderStats(){
  $('filt').innerHTML=Object.entries(FL).map(([k,v])=>`<button data-a="sf" data-f="${k}" aria-pressed="${S.sf===k}">${v}</button>`).join('');
  const {P,L,F,n,done,rec}=stats(S.sf);
  $('sum').textContent=`Mani registrate: ${n} · Partite concluse: ${done}`;
  $('recs').innerHTML=n?`<div class="panel"><h2>Record</h2><div class="kv">${rec.best?`<div class="wide"><span>Miglior mano</span><b>${rec.best.p} punti · ${esc(rec.best.who)}</b></div>`:''}${rec.streak?`<div class="wide"><span>Serie più lunga di mani vinte</span><b>${rec.streak.n} di fila · ${esc(rec.streak.who)}</b></div>`:''}<div><span>Cappotti (120 a 0)</span><b>${rec.cap}</b></div><div><span>Patte</span><b>${rec.patte}</b></div><div><span>Partita più lunga</span><b>${rec.long} ${rec.long===1?'mano':'mani'}</b></div></div></div>`:'';
  /* testa a testa */
  const R=S.roster;
  if(R.length>=2){const ha=Math.min(S.ha,R.length-1),hb=Math.min(S.hb,R.length-1),A=low(R[ha]),Bn=low(R[hb]);
    const opt=sel=>R.map((x,i)=>`<option value="${i}"${i===sel?' selected':''}>${esc(x)}</option>`).join('');
    let hn=0,aw=0,bw=0,ma=0,mb=0;
    if(A!==Bn){const side=(sp,x)=>sp.findIndex(pl=>pl.some(q=>low(q)===x));
      L.forEach(e=>{const {sp,w}=eSides(e),ia=side(sp,A),ib=side(sp,Bn);if(ia<0||ib<0||ia===ib)return;hn++;if(w===ia)aw++;else if(w===ib)bw++});
      F.forEach(x=>{const ia=side(x.sp,A),ib=side(x.sp,Bn);if(ia<0||ib<0||ia===ib)return;if(x.win===ia)ma++;else if(x.win===ib)mb++})}
    $('h2h').innerHTML=`<div class="panel"><h2>Testa a testa</h2><div class="h2sel"><select id="ha" aria-label="Primo giocatore">${opt(ha)}</select><span>contro</span><select id="hb" aria-label="Secondo giocatore">${opt(hb)}</select></div>${A===Bn?'<p class="note">Scegli due giocatori diversi.</p>':hn?`<div class="h2res"><div><b>${aw}</b><span>${esc(R[ha])}</span></div><span class="vs">–</span><div><b>${bw}</b><span>${esc(R[hb])}</span></div></div><p class="note" style="text-align:center">Mani vinte su ${hn} giocate da avversari${hn-aw-bw?` (${hn-aw-bw} patte o vinte da altri)`:''} · Partite: ${ma} – ${mb}</p>`:'<p class="note">Non hanno ancora giocato uno contro l\'altro in questa modalità.</p>'}</div>`}
  else $('h2h').innerHTML='';
  /* coppie 2v2 */
  const C={};L.filter(e=>e.mode==='4').forEach(e=>e.sp.forEach((pl,si)=>{const k=pl.map(low).sort().join('|');const c=C[k]||(C[k]={n:pl.join(' e '),h:0,hw:0,g:0,gw:0});c.h++;if(e.w===si)c.hw++}));
  F.forEach(x=>{if(x.sp.length!==2||x.sp[0].length!==2)return;x.sp.forEach((pl,si)=>{const c=C[pl.map(low).sort().join('|')];if(c){c.g++;if(si===x.win)c.gw++}})});
  const cl=Object.values(C).sort((a,b)=>b.hw/b.h-a.hw/a.h||b.h-a.h);
  $('pairs').innerHTML=cl.length?`<div class="panel"><h2>Coppie nel 2 contro 2</h2><div class="prs">${cl.map(c=>`<div><b>${esc(c.n)}</b><em>${Math.round(c.hw/c.h*100)}%</em><small>${c.hw} mani vinte su ${c.h} · partite vinte ${c.gw} su ${c.g}</small></div>`).join('')}</div></div>`:'';
  /* schede giocatori */
  const list=R.map(r=>P[low(r)]||blankP(r)).filter(s=>s.h);
  list.sort((a,b)=>(b.h?b.hw/b.h:-1)-(a.h?a.hw/a.h:-1)||b.h-a.h);
  $('pgrid').innerHTML=list.length?list.map(s=>{const pc=s.h?Math.round(s.hw/s.h*100):0;
    let kv=`<div><span>Mani giocate</span><b>${s.h}</b></div><div><span>Mani vinte</span><b>${s.hw}</b></div><div><span>Serie record</span><b>${s.bs} di fila</b></div><div><span>Cappotti fatti</span><b>${s.cap}</b></div>`;
    if(s.ptn)kv+=`<div><span>Partite vinte</span><b>${s.gw} / ${s.g}</b></div><div><span>Media punti a mano</span><b>${Math.round(s.pt/s.ptn)}</b></div><div><span>Miglior mano</span><b>${s.best}</b></div>`;
    if(s.c5)kv+=`<div><span>Punti chiamata</span><b>${sg(s.cs)}</b></div><div><span>Chiamate riuscite</span><b>${s.ccw} / ${s.cc}</b></div>`;
    return `<div class="panel pc"><div class="top"><b>${esc(s.n)}</b><span class="pct">${s.h?pc+'%':'–'}<small>mani vinte</small></span></div><div class="bar"><i style="width:${pc}%"></i></div><div class="kv">${s.h?kv:'<div class="wide"><span>Nessuna mano in questa modalità</span></div>'}</div></div>`}).join(''):`<div class="panel"><p style="margin:0">Nessun giocatore ha ancora mani registrate in questa modalità.</p></div>`;
  const rb=$('resetBtn');rb.hidden=!S.log.length&&!VL.length;rb.className='danger'+(UI.rc?' arm':'');rb.textContent=UI.rc?'Tocca di nuovo per azzerare tutto':'Azzera statistiche';
}

/* ---------- tabellone ---------- */
function renderTV(){if(FW.code){renderFollow();return}ensure();drawTV(liveData(),LV.code,'')}
function drawTV(d,code,note){
  const five=d.mode==='5',mx=Math.max(...d.rows.map(r=>r[1]));let b;
  if(five)b=[...d.rows].sort((a,c)=>c[1]-a[1]).map(([x,v],i)=>`<div class="${i===0&&v>0?'lead':''}"><b>${sg(v)}</b><span>${esc(x)}</span></div>`).join('');
  else b=d.rows.map(([x,v])=>`<div class="${v===mx&&mx>0?'lead':''}"><b>${v}</b><span>${esc(x)}</span></div>`).join('');
  $('tv').innerHTML=`<div class="tvh"><b>${code?`<span class="lvdot">In diretta ${esc(code)}</span> `:''}Mano ${d.n+1}</b><button data-a="tvx">${FW.code?'Esci':'Chiudi'}</button></div>${d.ch>=0?`<p class="tvi" style="color:var(--gold);font-weight:800">${esc(d.rows[d.ch][0])} ${d.mode==='4'?'vincono':'vince'} la partita!</p>`:''}<div class="tvb">${b}</div><p class="tvi">Carte: <b>${esc(d.dealer)}</b> · Briscola: <b>${sname(d.suit)}</b>${d.G?` · giocate ${d.g}/${d.G}`:''}${!five?` · si chiude a ${d.target}`:''}</p>${d.lastTxt?`<p class="tvi tvs">Ultima mano: ${esc(d.lastTxt)}</p>`:''}${d.hist&&d.hist.length>1?`<div class="tvhist" aria-label="Storico delle mani">${[...d.hist].reverse().map(s=>`<div>${esc(s)}</div>`).join('')}</div>`:''}${note?`<p class="tvi tvs">${esc(note)}</p>`:''}`}
function openTV(){UI.tv=true;try{const r=document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen();if(r&&r.catch)r.catch(()=>{})}catch(e){}
  try{if(navigator.wakeLock)navigator.wakeLock.request('screen').then(l=>UI.wl=l).catch(()=>{})}catch(e){}}
function closeTV(){UI.tv=false;if(FW.code)unfollow();try{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})}catch(e){}try{if(UI.wl){UI.wl.release();UI.wl=null}}catch(e){}}

/* ---------- render ---------- */
function render(){let v=S.view;if(v==='game'&&!S.started)v='setup';
  $('setupV').hidden=v!=='setup';$('gameV').hidden=v!=='game';$('statsV').hidden=v!=='stats';
  $('settingsBtn').hidden=v!=='game';$('tvBtn').hidden=v!=='game';$('statsBtn').hidden=v==='stats';$('backBtn').hidden=v!=='stats';
  $('warn').hidden=canStore;
  if(v==='game')renderGame();else if(v==='stats')renderStats();else{renderSetup();renderBk()}
  renderLive();
  $('tv').hidden=!UI.tv;if(UI.tv)renderTV();
  save()}

document.addEventListener('click',async e=>{const t=e.target.closest('[data-a]');if(!t||t.disabled)return;const a=t.dataset.a,n=MODES[S.play||S.mode].n;
  if(S.view==='game')syncMan();
  if(a!=='reset')UI.rc=false;if(a!=='draw')UI.dmsg='';if(a!=='rec')UI.z=false;if(a!=='rsbk')UI.ri=false;
  if(a==='mode')S.mode=t.dataset.m;
  else if(a==='tgt')S.target=Math.min(9,Math.max(1,S.target+ +t.dataset.d));
  else if(a==='home'){location.href='index.html';return}
  else if(a==='grp')spSetSel(t.dataset.g);
  else if(a==='pick'){const nm=t.dataset.nm,arr=S.names[S.mode]=S.names[S.mode]||[],k=MODES[S.mode].n;
    if(!arr.some(x=>low(x||'')===low(nm))){for(let i=0;i<k;i++)if(!(arr[i]||'').trim()){arr[i]=nm;break}}}
  else if(a==='rmp'){spRemove(t.dataset.nm);S.roster=spNames()}
  else if(a==='clrn')S.names[S.mode]=[];
  else if(a==='draw'){
    const pool=[...spPool()],k=MODES[S.mode].n;
    for(let x=pool.length-1;x>0;x--){const y=Math.floor(Math.random()*(x+1));[pool[x],pool[y]]=[pool[y],pool[x]]}
    S.names[S.mode]=pool.slice(0,k);S.rd=true;
    UI.dmsg=pool.length<k?`Nel gruppo ci sono ${pool.length} giocatori per ${k} posti: completa i nomi a mano.`:'Posti sorteggiati. Il primo mazziere sarà scelto a caso quando inizi.';
  }
  else if(a==='start'){spAdd(S.names[S.mode]||[]);S.roster=spNames();
    S.play=S.mode;S.started=true;S.hands=[];S.gid++;S.view='game';S.d0=S.rd?Math.floor(Math.random()*MODES[S.mode].n):0;S.rd=false;S.call={caller:0,partner:1,bid:61};S.bri=nb();S.cur=null;S.man=null;scrollTo(0,0)}
  else if(a==='resume'){S.view='game';scrollTo(0,0)}
  else if(a==='settings'){S.view='setup';S.mode=S.play||S.mode}
  else if(a==='stats'){S.prev=S.view;S.view='stats';scrollTo(0,0)}
  else if(a==='back')S.view=S.prev&&S.prev!=='stats'?S.prev:'setup';
  else if(a==='sf')S.sf=t.dataset.f;
  else if(a==='reset'){if(UI.rc){S.log=[];S.lbn=0;VL=[];spVaultPut('briscola',[]);UI.rc=false}else UI.rc=true}
  else if(a==='inc'||a==='dec'){const s=+t.dataset.s,k=+t.dataset.k;if(a==='inc'?left(k,s)>0:S.cur[s][k]>0)S.cur[s][k]+=a==='inc'?1:-1}
  else if(a==='quick'){S.quick=t.dataset.v==='1';S.cur=blank();S.man=mblank()}
  else if(a==='clear'){S.cur=blank();S.man=mblank();S.bri=nb()}
  else if(a==='rec')record();
  else if(a==='undo'){const h=S.hands.pop();if(h&&h.id)S.log=S.log.filter(x=>x.id!==h.id)}
  else if(a==='again'){S.d0=(S.d0+S.hands.length)%n;S.hands=[];S.gid++;S.cur=blank();S.man=mblank();S.bri=nb()}
  else if(a==='bid')S.call.bid=Math.min(120,Math.max(61,S.call.bid+ +t.dataset.d));
  else if(a==='g')S.bri.g=Math.min(TR[S.play],Math.max(0,S.bri.g+ +t.dataset.d));
  else if(a==='suit'){const w=t.dataset.w,v=+t.dataset.v;S.bri[w]=S.bri[w]===v?null:v}
  else if(a==='dealer')S.d0=(S.d0+1)%n;
  else if(a==='lvStart')startLive();
  else if(a==='fwGo'){const c=String(($('fwIn')||{}).value||UI.fw||'').trim().toUpperCase();UI.fw=c;if(!validCode(c))UI.fmsg='Il codice è di 6 caratteri, per esempio K7QX2M.';else{UI.fmsg='';follow(c)}}
  else if(a==='lvStop'){stopLive();UI.lmsg='Diretta fermata.'}
  else if(a==='lvCopy'){UI.lmsg=await copyText(inviteText())?'Invito copiato: incollalo nella chat dei giocatori.':'Non riesco a copiare: usa il pulsante WhatsApp.'}
  else if(a==='tv')openTV();
  else if(a==='tvx')closeTV();
  else if(a==='gobk'){S.view='setup';S.mode=S.play||S.mode;render();const bk=$('bk');if(bk)bk.scrollIntoView({block:'start'});return}
  else if(a==='mkbk'){UI.busy=true;UI.bmsg='';render();try{UI.code=await enc({...S,log:[...VL,...S.log],view:'setup'});S.lbn=S.log.length;S.lbd=Date.now()}catch(err){UI.bmsg='Non sono riuscito a creare il codice.'}UI.busy=false}
  else if(a==='cpbk'){UI.bmsg=await copyText(UI.code)?'Copiato! Incollalo in una chat WhatsApp.':'Non riesco a copiare da qui: tieni premuto sul codice e copialo a mano.'}
  else if(a==='rsbk'){const v=($('bkin')||{}).value||UI.pin;UI.pin=v;
    if(!v.trim())UI.msg='Incolla prima il codice di backup.';
    else if(!UI.ri){UI.ri=true;UI.msg=''}
    else{UI.ri=false;try{const o=await dec(v);if(!o||typeof o!=='object'||!Array.isArray(o.log))throw new Error('x');S=fix({...o,view:'setup'});VL=[];spVaultPut('briscola',[]);spAdd(S.roster);S.roster=spNames();UI.pin='';UI.code='';UI.msg=`Backup caricato: ${S.roster.length} giocatori e ${S.log.length} mani.`}catch(err){UI.msg=err&&err.message==='vecchio'?'Questo browser è troppo vecchio per leggere il codice: prova con Chrome aggiornato.':'Il codice non è valido o è incompleto: ricopialo per intero.'}}}
  render()});
document.addEventListener('input',e=>{const d=e.target.dataset;
  if(d.i!=null){(S.names[S.mode]=S.names[S.mode]||[])[+d.i]=e.target.value;save()}
  else if(d.m!=null){UI.z=false;S.man[+d.m]=String(e.target.value||'').replace(/[^0-9]/g,'');updNums();save()}
  else if(d.r!=null){const k=d.r,v=parseInt(e.target.value,10);if(!isNaN(v)){S.rules[k]=k==='sw'?Math.min(11,Math.max(1,v)):Math.min(20,Math.max(0,v));save()}}
  else if(d.bk!=null){UI.pin=e.target.value;UI.ri=false}
  else if(d.fw!=null){UI.fw=e.target.value.toUpperCase()}});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target&&e.target.id==='fwIn'){e.preventDefault();const b=document.querySelector('[data-a=fwGo]');if(b)b.click()}});
document.addEventListener('change',e=>{const id=e.target.id;
  if(id==='caller'||id==='partner'){S.call[id]=+e.target.value;render()}
  else if(id==='ha'||id==='hb'){S[id]=+e.target.value;render()}});
['keyup','change','compositionend','blur'].forEach(ev=>document.addEventListener(ev,e=>{if(e.target&&e.target.dataset&&e.target.dataset.m!=null){S.man[+e.target.dataset.m]=String(e.target.value||'').replace(/[^0-9]/g,'');updNums();save()}},true));
document.addEventListener('toggle',e=>{if(e.target.id==='rulesD')UI.ro=e.target.open},true);

/* ---------- diretta: i punti passano dal server della diretta (il servizio sul NAS di casa, vedi liveClient).
   Chi segna invia lo stato della partita; il server lo tiene e lo manda subito a chi segue, anche a chi arriva dopo. ---------- */
var LV={code:null,last:'',sent:0,qr:''},FW={code:null,d:null,state:'',n:-1,timer:null},MQ={c:null,p:null,on:false,subs:new Set()};
const LKEY='briscola-diretta-v2',FKEY='briscola-segui-v2',CODE_CH='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',TOPIC='briscola/';
const validCode=c=>/^[A-HJ-NP-Z2-9]{6}$/.test(String(c||''));
const nn=(v,d=0)=>{v=Math.round(Number(v));return Number.isFinite(v)?v:d};
Object.assign(UI,{fw:'',fmsg:''});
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
  const m=S.play||S.mode,sd=sides(),pl=names(),five=m==='5',B=S.bri||nb();
  const o={app:'briscola',mode:m,n:S.hands.length,target:S.target,dealer:pl[dealer()]||'',suit:(m==='3d'?(B.g<sw()?B.a:B.b):B.a)??null,g:B.g|0,G:TR[m]||0,ch:-1,rows:[],lastTxt:''};
  if(five){const t=totals();o.rows=pl.map((x,i)=>[x,t[i]])}
  else{const {w}=wins();o.rows=sd.map((x,i)=>[x,w[i]]);o.ch=w.findIndex(x=>x>=S.target)}
  const h=S.hands[S.hands.length-1];
  if(h){if(h.c)o.lastTxt=pl.map((x,j)=>x+' '+sg((h.d||[])[j]||0)).join(' · ');
    else{const s=h.names||sd;o.lastTxt=s.map((x,j)=>x+' '+h.pts[j]).join(' – ')+(h.w>=0?' · vince '+s[h.w]:' · patta')}}
  /* storico mano per mano (le ultime 40) per chi segue */
  const st=Math.max(0,S.hands.length-40);
  o.hist=S.hands.slice(st).map((h,j)=>{const s=h.names||sd;return (st+j+1)+'. '+(h.c?pl.map((x,q)=>x+' '+sg((h.d||[])[q]||0)).join(' · '):s.map((x,q)=>x+' '+h.pts[q]).join(' – ')+(h.w>=0?' · vince '+s[h.w]:' · patta'))});
  return o;
}
function cleanLive(x){
  x=x&&typeof x==='object'?x:{};
  const rows=(Array.isArray(x.rows)?x.rows:[]).slice(0,5).map(r=>[String((r||[])[0]??'').slice(0,60),nn((r||[])[1])]);
  const s=x.suit,ch=nn(x.ch,-1);
  return{mode:MODES[x.mode]?x.mode:'2',rows,n:Math.max(0,nn(x.n)),target:nn(x.target,2),dealer:String(x.dealer??'').slice(0,40),
    suit:Number.isInteger(s)&&s>=0&&s<4?s:null,g:Math.max(0,nn(x.g)),G:Math.max(0,nn(x.G)),ch:ch>=0&&ch<rows.length?ch:-1,lastTxt:String(x.lastTxt??'').slice(0,200),hist:(Array.isArray(x.hist)?x.hist:[]).slice(-40).map(s=>String(s??'').slice(0,160)),upd:nn(x.upd)};
}
async function pushLive(){
  if(!LV.code||!S.started)return;
  const d=liveData(),j=JSON.stringify(d);
  if(j===LV.last)return;
  let c;try{c=await mq()}catch(e){UI.lmsg='Diretta: manca l\'indirizzo del server. Chiedi il file aggiornato a chi te lo ha mandato.';renderLive();return}
  if(!LV.code||!MQ.on)return; /* parte da sola appena il collegamento torna */
  const code=LV.code;LV.last=j;
  c.publish(TOPIC+code,JSON.stringify(Object.assign(d,{upd:Date.now()})),{qos:1,retain:true},err=>{
    if(err){LV.last='';return}
    if(LV.code===code){LV.sent=Date.now();if(UI.lmsg&&UI.lmsg!=='Diretta fermata.')UI.lmsg='';renderLive()}
  });
}
function startLive(){
  const r=new Uint32Array(6);crypto.getRandomValues(r);
  LV.code=Array.from(r,x=>CODE_CH[x%CODE_CH.length]).join('');LV.last='';LV.sent=0;UI.lmsg='';
  try{localStorage.setItem(LKEY,LV.code)}catch(e){}
}
function stopLive(){
  const code=LV.code;LV.code=null;LV.last='';
  try{localStorage.removeItem(LKEY)}catch(e){}
  /* un messaggio vuoto cancella quello trattenuto: chi segue vede che la diretta è finita */
  if(code&&MQ.c&&MQ.on)MQ.c.publish(TOPIC+code,'',{qos:1,retain:true});
}
const shareUrl=()=>location.protocol==='https:'&&LV.code?location.href.split('#')[0]+'#segui-'+LV.code:'';
const inviteText=()=>shareUrl()
  ?`Segui in diretta i punti della nostra partita di briscola: ${shareUrl()}`
  :`Segui in diretta i punti della nostra partita di briscola: apri il segnapunti, tocca «Segui una partita» e scrivi il codice ${LV.code}`;
function drawQR(){
  const el=$('qr');if(!el)return;
  const url=shareUrl();
  if(!url){el.innerHTML='';LV.qr='';return}
  if(LV.qr===url)return;
  const draw=()=>{if(!window.QRCode||shareUrl()!==url)return;el.innerHTML='';try{new QRCode(el,{text:url,width:180,height:180,correctLevel:QRCode.CorrectLevel.M});LV.qr=url}catch(e){el.innerHTML=''}};
  if(window.QRCode)draw();else loadScript('https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js').then(draw,()=>{});
}
addEventListener('online',()=>renderLive());addEventListener('offline',()=>renderLive());
function renderLive(){
  const el=$('lvBody');
  if(el){
    const msg=UI.lmsg?`<p class="msg">${esc(UI.lmsg)}</p>`:'';
    const st=!liveBase()?'Manca l\'indirizzo del server: chiedi il file aggiornato a chi te lo ha mandato.':!MQ.on?(navigator.onLine?'Mi collego al server…':'Senza internet: per ora gli altri non vedono i punti. La diretta parte da sola appena torna la connessione.'):LV.sent?'Ultimo aggiornamento inviato alle '+new Date(LV.sent).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'}):'Invio i punti…';
    el.innerHTML=LV.code
      ?`<h2>Punti in diretta ${MQ.on?'<span class="lvdot">In onda</span>':'<span class="lvdot off">'+(navigator.onLine?'Mi collego…':'Senza internet')+'</span>'}</h2><p class="note" style="margin:0">Codice della partita: gli altri aprono il segnapunti, toccano «Segui una partita» e lo scrivono${shareUrl()?', oppure inquadrano il QR':''}.</p><div class="lvcode">${esc(LV.code)}</div><p class="note" style="margin:0">${esc(st)}</p><div class="bkrow"><a class="wa" href="${esc('https://wa.me/?text='+encodeURIComponent(inviteText()))}" target="_blank" rel="noopener">Invita su WhatsApp</a><button class="sec" data-a="lvCopy">Copia invito</button><button class="sec" data-a="lvStop">Ferma diretta</button></div>${msg}`
      :`<h2>Punti in diretta</h2><p style="margin:0">Fai vedere mani vinte, mazziere, briscola e giocate sui telefoni degli altri, aggiornati da soli. Nessun account e nessuna app: gli altri aprono questo segnapunti e scrivono un codice. Serve internet.</p><div class="bkrow"><button class="pri" data-a="lvStart">Trasmetti questa partita</button></div>${msg}`;
    drawQR();
  }
  const fp=$('followPanel');
  if(fp&&document.activeElement!==$('fwIn'))fp.innerHTML=`<h2>Segui una partita</h2><p style="margin:0">Guarda dal tuo telefono i punti di una partita che sta segnando un altro giocatore: scrivi il codice che vede nel suo riquadro «Punti in diretta».</p>
    <div class="bkrow"><input id="fwIn" data-fw="1" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="K7QX2M" aria-label="Codice della partita" value="${esc(UI.fw)}"><button class="pri" data-a="fwGo">Segui</button></div>
    ${UI.fmsg?`<p class="msg">${esc(UI.fmsg)}</p>`:''}${LV.code?`<p class="note">Stai trasmettendo la partita ${esc(LV.code)}.</p>`:''}`;
}
function unfollow(){
  if(FW.code){const t=TOPIC+FW.code;MQ.subs.delete(t);if(MQ.c&&MQ.on)MQ.c.unsubscribe(t)}
  clearTimeout(FW.timer);FW.code=null;FW.d=null;FW.n=-1;
  try{localStorage.removeItem(FKEY)}catch(e){}
  if(/^#segui-/.test(location.hash))try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}
}
async function follow(code){
  unfollow();FW.code=code;FW.state='load';try{localStorage.setItem(FKEY,code)}catch(e){}
  renderFollow();
  try{if(navigator.wakeLock&&!UI.wl)navigator.wakeLock.request('screen').then(l=>UI.wl=l).catch(()=>{})}catch(e){}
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
  const d=cleanLive(x);if(!d.rows.length)return;
  clearTimeout(FW.timer);
  if(FW.n>=0&&d.n>FW.n&&navigator.vibrate){try{navigator.vibrate(40)}catch(e){}}
  FW.n=d.n;FW.d=d;FW.state='ok';renderFollow();
}
function renderFollow(){
  UI.tv=true;const tv=$('tv');tv.hidden=false;
  const msg={load:'Mi collego alla partita…',slow:'Non riesco a collegarmi al server della diretta: controlla internet. Se continua, il server potrebbe essere spento.',none:'Nessuna partita con il codice '+FW.code+' per ora: controlla il codice, o aspetta che chi segna avvii la diretta.',ended:'La diretta è finita.',nolib:'Manca l\'indirizzo del server della diretta: chiedi il file aggiornato a chi te lo ha mandato.'}[FW.state]||'';
  if(FW.d){const t=new Date(FW.d.upd).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'});drawTV(FW.d,FW.code,MQ.on?'Aggiornato alle '+t:'Collegamento perso, riprovo… Ultimi punti delle '+t)}
  else tv.innerHTML=`<div class="tvh"><b><span class="lvdot">Segui ${esc(FW.code||'')}</span></b><button data-a="tvx">Esci</button></div><p class="tvi" style="margin:auto 0">${esc(msg)}</p>`;
}

render();
{const h=location.hash.match(/^#segui-([A-HJ-NP-Z2-9]{6})$/);let c=h&&h[1];if(!c)try{c=localStorage.getItem(FKEY)}catch(e){}if(validCode(c))follow(c)}
}
