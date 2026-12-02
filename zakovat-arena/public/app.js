import {cover} from '/game-art.js';
import {gameRequest,rewardText,errorText} from '/game-api.js';
const $ = id => document.getElementById(id);
const t = await fetch('/i18n/uz.json').then(r=>r.json());
for (const id of ['phase','kicker','heading','intro','catalogTitle','footer']) $(id).textContent=t[id];
$('start').textContent=t.start;$('mathArt').append(cover('math'));
for (const [i,name] of t.games.entries()) { const tile=document.createElement('article'); tile.className='tile'+(i===1?' active':''); const title=document.createElement('strong'); title.textContent=name; const label=document.createElement('span'); label.textContent=i===1?t.ready:t.planned; tile.append(title,label); $('catalog').append(tile); }
let token='', state=null, deadline=0, busy=false;
async function api(path,method='GET',data){return gameRequest(path,method,data,token);}
function render(s) {
state=s; deadline=performance.now()+s.remainingMs; $('game').hidden=false; $('round').textContent=t.round+': '+s.round+'/'+s.count; $('total').textContent=t.total+': '+s.total; $('options').replaceChildren(); $('next').hidden=!s.result||s.done; $('next').textContent=s.round===s.count?t.finish:t.next;
$('mathTimer').hidden=s.done||!!s.result;if(s.done){$('question').textContent=t.complete; $('feedback').textContent=t.result+': '+s.correct+'/'+s.count+'. '+t.total+': '+s.total+'.'+rewardText(s,t); $('timer').textContent=''; $('start').hidden=false; $('start').textContent=t.again; return;}
$('question').textContent=s.question.prompt; $('feedback').textContent=s.result?(s.result.expired?t.expired:s.result.correct?t.correct:t.incorrect)+' +'+s.result.points+' '+t.points+'. '+s.result.explanation:'';
for(const option of s.question.options){const b=document.createElement('button'); b.type='button'; b.textContent=option; b.disabled=Boolean(s.result);if(s.result&&option===s.result.answer)b.classList.add('correct-option'); b.addEventListener('click',()=>answer(option)); $('options').append(b);}
}
async function action(fn){if(busy)return;busy=true;$('status').textContent='';try{await fn();}catch(e){$('status').textContent=errorText(e,t);if(['SESSION','SESSION_EXPIRED'].includes(e.message)){$('start').hidden=false;state=null;$('game').hidden=true;}}finally{busy=false;}}
async function answer(option){if(!state||state.result||state.done)return; await action(async()=>render(await api('/api/practice/answer','POST',{questionId:state.question.id,option})));}
$('start').addEventListener('click',()=>action(async()=>{const r=await api('/api/practice','POST');token=r.token; $('start').hidden=true; render(r.state); $('game').scrollIntoView({block:'nearest'});}));
$('next').addEventListener('click',()=>action(async()=>render(await api('/api/practice/next','POST'))));
setInterval(()=>{if(!state||state.done)return; if(state.result){$('timer').textContent='';return;}const ms=Math.max(0,deadline-performance.now());$('timer').textContent=Math.ceil(ms/1000)+' '+t.seconds;$('mathTimer').value=ms;if(ms===0&&!busy) answer(null);},500);
