import {avatar,displayName,characters,characterId,itemName} from '/avatar.js';
const URL_BASE='https://odwlpldmbpharllbtnvk.supabase.co';
const KEY="sb_publishable_VOxt3HLKiilJuAUV-bYt7w_NLxUZYkw";
const $=id=>document.getElementById(id);
const t=await fetch('/i18n/account.json').then(r=>r.json());
for(const id of ['home','duelLink','title','intro','signupTitle','saveCode','newCodeLabel','copyCode','newPassLabel','create','recovery','loginTitle','codeLabel','passwordLabel','enter','logout','charactersTitle','shopTitle','achievementsTitle','footer','pilot','nameTitle','nameHelp','firstLabel','secondLabel','saveName'])$(id).textContent=t[id];
const generated=crypto.randomUUID().replaceAll('-','').slice(0,16);
$('newCode').value=generated;
let session=null,busy=false,profile=null;
const storage='arena-account-session-v1';
try{session=JSON.parse(sessionStorage.getItem(storage)||'null');}catch{}
function save(s){session=s;if(s)sessionStorage.setItem(storage,JSON.stringify(s));else sessionStorage.removeItem(storage);}
function notice(msg){$('notice').textContent=msg;}
function showAuth(){ $('auth').hidden=false;$('dashboard').hidden=true;profile=null; }
function fail(code){const e=Error(code);throw e;}
async function request(path,body,token=''){const res=await fetch(URL_BASE+path,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});let data;try{data=await res.json();}catch{fail('REQUEST');}if(!res.ok)fail(data.error==='SIGNUP_LIMIT'?'SIGNUP_LIMIT':res.status===401?'SESSION':res.status===429?'LIMIT':data.error||'REQUEST');return data;}
async function login(code,password){const r=await request('/auth/v1/token?grant_type=password',{email:code.toLowerCase()+'@arena.example.com',password});save({access_token:r.access_token,refresh_token:r.refresh_token,expires_at:r.expires_at||Math.floor(Date.now()/1000)+r.expires_in});}
async function refresh(){if(!session?.refresh_token)fail('SESSION');try{const r=await request('/auth/v1/token?grant_type=refresh_token',{refresh_token:session.refresh_token});save({access_token:r.access_token,refresh_token:r.refresh_token,expires_at:r.expires_at||Math.floor(Date.now()/1000)+r.expires_in});}catch{fail('SESSION');}}
async function call(body){if(!session?.access_token)fail('SESSION');if(session.expires_at<=Math.floor(Date.now()/1000)+30)await refresh();return request('/functions/v1/arena-account',body,session.access_token);}
function el(tag,text='',cls=''){const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;}
function button(label,fn,disabled=false){const b=el('button',label,'primary');b.type='button';b.disabled=disabled;b.addEventListener('click',()=>run(fn));return b;}
for(const [id,words] of [['nameFirst',t.nameFirst],['nameSecond',t.nameSecond]]){for(const word of words){const o=el('option',word);o.value=word;$(id).append(o);}}
function namePreview(){$('namePreview').textContent=t.namePreview+': '+$('nameFirst').value+' '+$('nameSecond').value;}
$('nameFirst').onchange=namePreview;$('nameSecond').onchange=namePreview;
function syncName(p){const parts=p.profile.nickname.split('_');if(t.nameFirst.includes(parts[0])&&t.nameSecond.includes(parts[1])){$('nameFirst').value=parts[0];$('nameSecond').value=parts[1];}namePreview();}
async function customize(id){await call({action:'customize',character:id,first:$('nameFirst').value,second:$('nameSecond').value});await load();notice(t.saved);}
$('nicknameForm').onsubmit=e=>{e.preventDefault();run(async()=>{if(profile)await customize(characterId(profile.loadout?.character_id));});};
const itemIcons={'neon-armor':'🦺','cyber-mask':'🎭','fire-wings':'🪽','storm-shoes':'👟','nova-aura':'✨','blue-frame':'🖼️'};
function render(p){profile=p;$('auth').hidden=true;$('dashboard').hidden=false;$('nickname').textContent=displayName(p.profile.nickname);syncName(p);
$('balance').replaceChildren(...[[t.coins,p.wallet.coins],[t.xp,p.wallet.xp],[t.level,p.wallet.level]].map(([k,v])=>el('span',k+': '+v,'wallet')));
const current=characterId(p.loadout?.character_id);const equippedItems=p.equipped.filter(x=>x.character_id===current);const preview=el('div','','identity-art');preview.append(avatar(current),el('strong',characters[current]),el('p',t.wearing));const wear=el('div','','wear-tags');wear.append(...(equippedItems.length?equippedItems.map(x=>el('span',itemName(x.item_id))):[el('span',t.noItems)]));preview.append(wear);$('identityPreview').replaceChildren(preview);
const owned=new Set(p.characters.map(c=>c.character_id));
const inventory=new Set(p.inventory.map(i=>i.item_id));
$('characters').replaceChildren(...p.catalog.map(c=>{const card=el('article','','tile'+(current===c.id?' selected-card':''));const body=el('div','','card-body');body.append(el('h3',characters[characterId(c.id)]),button(current===c.id?t.chosen:t.choose,async()=>{await customize(c.id);},!owned.has(c.id)||current===c.id));card.append(avatar(c.id),body);return card;}));
$('shop').replaceChildren(...p.items.map(i=>{const card=el('article','','tile');const body=el('div','','card-body');const equipped=p.equipped.some(x=>x.character_id===current&&x.item_id===i.id);body.append(el('h3',itemName(i.id)),el('p',i.price+' '+t.coins+' · '+t.level+' '+i.min_level));if(inventory.has(i.id))body.append(button(equipped?t.equipped:t.equip,async()=>{await call({action:'equip',character:current,item:i.id});await load();notice(t.saved);},equipped||!current));else body.append(button(t.buy,async()=>{await call({action:'buy',item:i.id});await load();notice(t.saved);},Number(p.wallet.coins)<i.price||Number(p.wallet.level)<i.min_level));card.append(el('div',itemIcons[i.id]||'🎁','avatar'),body);return card;}));
$('achievements').replaceChildren(...(p.achievements.length?p.achievements.map(a=>el('span',t.achievements[a.achievement_id]||t.achievement)):[el('p',t.empty)]));}
async function load(){render(await call({action:'profile'}));}
async function run(fn){if(busy)return;busy=true;notice('');try{await fn();}catch(e){if(e.message==='SESSION'){save(null);showAuth();notice(t.session);}else notice(({SIGNUP_LIMIT:t.limit,LIMIT:t.limit,CREDENTIALS:t.credentials,INSUFFICIENT:t.insufficient,ALREADY_OWNED:t.already,NOT_OWNED:t.notOwned,INVALID_NICKNAME:t.invalidName,NAME_UNAVAILABLE:t.nameUnavailable,invalid_credentials:t.credentials})[e.message]||t.error);}finally{busy=false;}}
$('copyCode').onclick=()=>run(async()=>{await navigator.clipboard.writeText($('newCode').value);notice(t.copied);});
$('signup').onsubmit=e=>{e.preventDefault();run(async()=>{const code=$('newCode').value;const password=$('newPass').value;await request('/functions/v1/arena-account',{action:'signup',code,password});$('code').value=code;$('newPass').value='';notice(t.created);$('signup').hidden=true;});};
$('login').onsubmit=e=>{e.preventDefault();run(async()=>{const code=$('code').value.trim();const pass=$('password').value;$('password').value='';await login(code,pass);await load();});};
$('logout').onclick=()=>run(async()=>{const token=session?.access_token;save(null);sessionStorage.removeItem('arena_session');sessionStorage.removeItem('arena-duel-room-v1');showAuth();if(token)try{await request('/auth/v1/logout',{},token);}catch{}});
if(session)run(load);
