import {avatar,characters,characterId} from '/avatar.js';
const base='https://odwlpldmbpharllbtnvk.supabase.co';
const key="sb_publishable_VOxt3HLKiilJuAUV-bYt7w_NLxUZYkw";
const $=id=>document.getElementById(id);
const t=await fetch('/i18n/duel.json').then(r=>r.json());
for(const id of ['homeLink','accountLink','kicker','title','intro','authText','signIn','createTitle','createInfo','create','joinTitle','codeLabel','join','roomTitle','exit','copy','ready','start','again','rankTitle','rank','footer'])$(id).textContent=t[id];
const storage='arena-account-session-v1', roomKey='arena-duel-room-v1';
let session=null,room=null,busy=false,deadline=0,drawKey='';
try{session=JSON.parse(sessionStorage.getItem(storage)||'null')}catch{}
function notice(msg){$('notice').textContent=msg}
function el(tag,text='',cls=''){const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e}
async function request(path,body,token){
 const r=await fetch(base+path,{method:'POST',headers:{apikey:key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
 let v;try{v=await r.json()}catch{throw Error('REQUEST')}
 if(!r.ok)throw Error(r.status===401?'SESSION':v.error||'REQUEST');return v;
}
async function access(){
 if(!session?.access_token||!session?.refresh_token)throw Error('SESSION');
 if(session.expires_at<=Math.floor(Date.now()/1000)+30){try{
 const r=await request('/auth/v1/token?grant_type=refresh_token',{refresh_token:session.refresh_token});
 session={access_token:r.access_token,refresh_token:r.refresh_token,expires_at:r.expires_at||Math.floor(Date.now()/1000)+r.expires_in};
 sessionStorage.setItem(storage,JSON.stringify(session));
 }catch{throw Error('SESSION')}}
 return session.access_token;
}
async function api(data){return request('/functions/v1/arena-duel',data,await access())}
function clearRoom(){room=null;drawKey='';sessionStorage.removeItem(roomKey);$('room').hidden=true;$('lobby').hidden=!session}
function authFailed(){session=null;sessionStorage.removeItem(storage);clearRoom();$('authNeeded').hidden=false;$('rankPanel').hidden=true;notice(t.session)}
const errors={ROOM_UNAVAILABLE:t.roomUnavailable,ROOM_FULL:t.roomFull,ROOM_LIMIT:t.roomLimit,DAILY_LIMIT:t.dailyLimit,NOT_READY:t.notReadyError,MATCH_ACTIVE:t.activeError,INVALID_CODE:t.invalidCode};
async function run(fn,{silent=false}={}){
 if(busy)return;busy=true;if(!silent)notice('');
 try{await fn()}catch(e){if(e.message==='SESSION')authFailed();else{if(e.message==='ROOM_UNAVAILABLE'&&silent)clearRoom();notice(errors[e.message]||t.error)}}finally{busy=false}
}
function render(v){
 room=v;sessionStorage.setItem(roomKey,v.id);$('lobby').hidden=true;$('room').hidden=false;
 const q=v.question;if(q)deadline=performance.now()+q.remainingMs;
 const signature=JSON.stringify({...v,question:q?{...q,remainingMs:0}:null});
 if(signature===drawKey)return;drawKey=signature;
 $('roomCode').textContent=v.code;$('statusText').textContent=t[v.status]||t.error;
 $('players').replaceChildren(...v.players.map(p=>{
  const card=el('div','','duel-player'+(p.me?' me':''));
  const identity=el('div','','duel-identity'), info=el('div');info.append(el('strong',p.nickname+(p.me?' · '+t.you:'')),el('p',characters[characterId(p.character)]+' · '+t.level+' '+(p.level||1)));identity.append(avatar(p.character,'duel-portrait'),info);card.append(identity,el('p',(p.owner?t.owner+' · ':'')+(v.status==='waiting'?(p.ready?t.readyStatus:t.waitStatus):t.score)),el('div',String(p.score),'duel-score'));return card;
 }));
 $('waitingActions').hidden=v.status!=='waiting';const me=v.players.find(p=>p.me);
 $('ready').textContent=me?.ready?t.notReady:t.ready;$('start').hidden=!v.owner;$('start').disabled=v.players.length!==2||!v.players.every(p=>p.ready);
 $('questionPanel').hidden=v.status!=='playing'||!q;
 if(q&&v.status==='playing'){
  $('round').textContent=t.round+' '+q.round+'/5';$('prompt').textContent=q.prompt;$('answerStatus').textContent=q.answered?t.answered:t.choose;
  $('options').replaceChildren(...q.options.map(value=>{const b=el('button',String(value),'primary');b.type='button';b.disabled=q.answered;b.onclick=()=>run(async()=>render(await api({action:'answer',room:v.id,round:q.round,choice:value})));return b}));
 }
 $('result').hidden=v.status!=='finished'&&v.status!=='closed';if(v.status==='finished'||v.status==='closed'){
  $('resultTitle').textContent=v.status==='closed'?t.closed:v.result?.won?t.victory:t.participated;
  $('reward').textContent=v.status==='closed'?'':v.result?t.reward+' +'+v.result.coins+' '+t.coins+', +'+v.result.xp+' '+t.xp:t.noReward;
 }
}
$('create').onclick=()=>run(async()=>render(await api({action:'create'})));
$('joinForm').onsubmit=e=>{e.preventDefault();run(async()=>render(await api({action:'join',code:$('code').value.trim()})))};
$('ready').onclick=()=>run(async()=>{if(room)render(await api({action:'ready',room:room.id,ready:!room.players.find(p=>p.me)?.ready}))});
$('start').onclick=()=>run(async()=>{if(room)render(await api({action:'start',room:room.id}))});
$('copy').onclick=()=>run(async()=>{if(room){await navigator.clipboard.writeText(room.code);notice(t.copied)}});
$('exit').onclick=()=>run(async()=>{if(room){await api({action:'leave',room:room.id});clearRoom()}});
$('again').onclick=()=>run(async()=>{if(room){await api({action:'leave',room:room.id});clearRoom()}});
$('rank').onclick=()=>run(async()=>{const ranks=await api({action:'leaderboard'});$('ranking').replaceChildren(...(ranks.length?ranks.map((p,i)=>{const row=el('div','','rank-row');const identity=el('div','','rank-identity');identity.append(avatar(p.character,'rank-portrait'),el('span',p.nickname+' · '+t.level+' '+p.level));row.append(el('span',String(i+1)),identity,el('strong',p.xp+' '+t.xp));return row}):[el('p',t.rankEmpty)]))});
setInterval(()=>{if(room?.status==='playing'&&room.question){const ms=Math.max(0,deadline-performance.now());$('clock').textContent=Math.ceil(ms/1000)+' '+t.seconds;$('progress').value=ms}},200);
setInterval(()=>{if(session&&room&&['waiting','playing'].includes(room.status)&&!document.hidden)run(async()=>render(await api({action:'state',room:room.id})),{silent:true})},3000);
if(session?.access_token){$('rankPanel').hidden=false;$('lobby').hidden=false;const saved=sessionStorage.getItem(roomKey);if(saved)await run(async()=>render(await api({action:'state',room:saved})),{silent:true});$('rank').click();}else{$('authNeeded').hidden=false}
