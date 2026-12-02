import {art,cover,raceArt,houseArt} from '/game-art.js';
import {gameRequest,rewardText,errorText} from '/game-api.js';
const $=id=>document.getElementById(id);
const t=await fetch('/i18n/arcade.json').then(r=>r.json());
const colors=['#ff6479','#55c8ff','#4ee6a1','#ffd467','#c68aff'];
const shapes=[[[0,0]],[[0,0],[0,1]],[[0,0],[1,0]],[[0,0],[0,1],[1,0]],[[0,0],[0,1],[0,2]],[[0,0],[1,0],[2,0]],[[0,0],[0,1],[1,0],[1,1]]];
for(const id of ['subtitle','title','intro','practice','back','restart','footer','accountLink','duelLink','duelTitle','duelIntro','duelPlay'])$(id).textContent=t[id];$('catalogTitle').textContent=t.catalog;
function el(tag,cls='',text=''){const e=document.createElement(tag);if(cls)e.className=cls;e.textContent=text;return e;}
function button(text,fn,cls='',label=text){const b=el('button',cls,text);b.type='button';b.setAttribute('aria-label',label);b.addEventListener('click',fn);return b;}
for(const id of [...Object.keys(t.gameNames),'math']){const tile=el('article','tile');tile.dataset.game=id;const image=el('div','cover');image.append(cover(id));const name=id==='math'?t.practice:t.gameNames[id];const play=button(t.play,()=>id==='math'?location.assign('/math'):start(id),'primary',name+' — '+t.play);tile.append(image,el('h3','',name),el('p','',id==='math'?t.mathDescription:t.descriptions[id]),play);$('catalog').append(tile);}
let token='',state=null,busy=false,selected=null,generation=0;
async function api(path,body){return gameRequest(path,body===undefined?'GET':'POST',body,token);}
async function start(id){if(busy)return;busy=true;const g=++generation;selected=null;try{const r=await api('/api/arcade',{game:id});if(g!==generation)return;token=r.token;state=r.state;sessionStorage.setItem('arena_session',token);$('home').hidden=true;$('game').hidden=false;$('notice').textContent='';render();window.scrollTo(0,0);}catch(e){$('notice').textContent=errorText(e,t);if($('game').hidden)alert(errorText(e,t));}finally{busy=false;}}
async function move(a){if(busy||!state||state.done)return;busy=true;const g=generation;try{const r=await api('/api/arcade/move',a);if(g!==generation)return;const old=state;state=r;if(a.type!=='tick')$('notice').textContent='';if(a.type==='tick'&&old.done===r.done&&old.step===r.step&&old.round===r.round){stats(r);}else render();}catch(e){if(g===generation){$('notice').textContent=errorText(e,t);if(e.message==='SESSION_EXPIRED'||e.message==='SESSION'){state.done=true;sessionStorage.removeItem('arena_session');}}}finally{busy=false;}}
$('back').onclick=()=>{generation++;state=null;selected=null;sessionStorage.removeItem('arena_session');$('home').hidden=false;$('game').hidden=true;};$('restart').onclick=()=>{if(state)start(state.id);};
function grid(values,n,fn,cls=''){const g=el('div','game-grid g'+n+' '+cls);values.forEach((v,i)=>g.append(fn(v,i)));return g;}
function stats(s){const values=[[t.score,s.score],[t.moves,s.moves]];if(s.id==='difference')values.push([t.found,s.found.length+'/5']);if(s.id==='blocks')values.push([t.lines,s.lines+'/5']);if(s.id==='race')values.push([t.health,s.health],[t.distance,s.step+'/24']);if(s.id==='build')values.push([t.budget,s.budget]);if(s.id==='targets')values.push([t.hits,s.hit.length+'/24'],[t.seconds,Math.ceil(s.remaining/1000)]);$('stats').replaceChildren(...values.map(([k,v])=>el('span','',k+': '+v)));}
function choose(index){selected=index;render();}
function render(){const s=state;if(!s)return; $('gameTitle').textContent=t.gameNames[s.id];$('description').textContent=t.descriptions[s.id];stats(s);if(s.done)$('notice').textContent=(s.win?t.win:t.lost)+rewardText(s,t);const out=$('board');out.replaceChildren();out.dataset.game=s.id;$('game').dataset.game=s.id;
 switch(s.id){
 case 'difference':{const wrap=el('div','scenes');for(const [side,arr] of [s.a,s.b].entries()){const section=el('div','scene');section.append(el('h3','scene-title',side?t.sceneB:t.sceneA),grid(arr,4,(v,i)=>{const b=button('',()=>move({index:i}),s.found.includes(i)?'found':'',t.tile+' '+(i+1)+' — '+t.scene[v]);b.append(art('scene',v));b.disabled=s.found.includes(i)||s.done;return b;}));wrap.append(section);}out.append(wrap);break;}
 case 'blocks':{out.append(el('p','',t.selectPiece));const choices=el('div','choices');s.pieces.forEach((p,i)=>{const b=button('',()=>choose(i),selected===i?'selected':'',t.block+' '+(i+1));b.disabled=p===null||s.done;const shape=el('div','shape');for(let y=0;y<3;y++)for(let x=0;x<3;x++)shape.append(el('i',p!==null&&shapes[p].some(([r,c])=>r===y&&c===x)?'filled':''));b.append(shape);choices.append(b);});out.append(choices,grid(s.board,8,(v,i)=>{const b=button('',()=>{if(selected===null||s.pieces[selected]===null){$('notice').textContent=t.selectPiece;return;}const p=selected;selected=null;move({piece:p,row:Math.floor(i/8),col:i%8});},v?'block'+v:'empty',t.tile+' '+(Math.floor(i/8)+1)+', '+(i%8+1));b.disabled=s.done;return b;}));break;}
 case 'numbers':out.append(grid(s.board,3,(v,i)=>{const z=s.board.indexOf(0);const legal=Math.abs(Math.floor(z/3)-Math.floor(i/3))+Math.abs(z%3-i%3)===1;const b=button(v?String(v):'',()=>move({index:i}),v?'number-tile':'empty',v?String(v):t.empty);b.disabled=s.done||!legal;return b;}));break;
 case 'ropes':{out.append(el('p','',t.selectRope));const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 320 220');svg.setAttribute('class','rope-svg');function draw(tag,attrs){const a=document.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))a.setAttribute(k,v);svg.append(a);}for(let i=0;i<5;i++){const x=32+i*64,y=32+s.ends[i]*64;draw('path',{d:'M '+x+' 18 C '+x+' 100 '+y+' 120 '+y+' 202',stroke:'#081221','stroke-width':17,fill:'none','stroke-linecap':'round'});draw('path',{d:'M '+x+' 18 C '+x+' 100 '+y+' 120 '+y+' 202',stroke:colors[i],'stroke-width':12,fill:'none','stroke-linecap':'round'});draw('path',{d:'M '+x+' 18 C '+x+' 100 '+y+' 120 '+y+' 202',stroke:'#ffffff','stroke-opacity':'.32','stroke-width':2,'stroke-dasharray':'3 7',fill:'none','stroke-linecap':'round'});draw('circle',{cx:x,cy:18,r:12,fill:colors[i],stroke:'#fff'});draw('circle',{cx:y,cy:202,r:12,fill:colors[i],stroke:'#fff'});}out.append(svg);const c=el('div','choices');for(let i=0;i<5;i++){const b=button((i+1)+' · '+t.ropeColors[s.ends.indexOf(i)],()=>{const rope=s.ends.indexOf(i);if(selected===null){choose(rope);return;}const from=selected;selected=null;if(from!==rope)move({from,to:rope});else render();},selected===s.ends.indexOf(i)?'selected':'');b.disabled=s.done;c.append(b);}out.append(c);break;}
 case 'race':{const road=el('div','race-stage');road.append(raceArt(s));const c=el('div','choices');[t.left,t.middle,t.right].forEach((v,l)=>{const b=button(v,()=>move({lane:l}),s.lane===l?'selected':'');b.disabled=s.done;c.append(b);});out.append(road,c);break;}
 case 'build':{out.append(el('p','',t.buildHelp));const c=el('div','choices');t.materials.forEach((v,i)=>{const b=button(v+' ('+[2,4,6,3][i]+')',()=>choose(i+1),selected===i+1?'selected':'');b.disabled=s.done;c.append(b);});const construction=el('div','construction');const plan=el('div','plan-preview');plan.append(el('h3','',t.buildPreview),houseArt(s.board));construction.append(plan,grid(s.board,4,(v,i)=>{const b=button('',()=>{if(selected!==null)move({index:i,part:selected});},'part'+v,t.tile+' '+(i+1)+': '+(v?t.materials[v-1]:t.empty));if(v)b.append(art('material',v));b.disabled=s.done;return b;},'build-grid'));out.append(c,construction);break;}
 case 'targets':out.append(grid(Array(12).fill(0),4,(_,i)=>{const hit=s.hit.includes(s.round),active=s.target===i&&!hit&&!s.done;const b=button('',()=>move({index:i,round:s.round}),active?'target':'empty',t.target+' '+(i+1)+(active?' — '+t.activeTarget:''));if(active)b.append(art('robot'));else b.append(el('span','target-cross','+'));b.disabled=s.done||hit;return b;},'target-grid'));break;
 }
}
setInterval(()=>{if(state&&!state.done&&['race','targets'].includes(state.id)&&!busy)move({type:'tick'});},250);
window.addEventListener('keydown',e=>{if(state?.id==='race'&&!state.done&&!e.repeat&&['ArrowLeft','ArrowRight','ArrowDown'].includes(e.key)){e.preventDefault();move({lane:e.key==='ArrowDown'?1:Math.max(0,Math.min(2,state.lane+(e.key==='ArrowLeft'?-1:1)))});}});
const saved=sessionStorage.getItem('arena_session');if(saved){token=saved;busy=true;try{state=await api('/api/arcade/state');$('home').hidden=true;$('game').hidden=false;render();}catch{sessionStorage.removeItem('arena_session');token='';}finally{busy=false;}}

// Mahalliy 3D sinov havolasi faqat kompyuter yoki xususiy LAN manzilida ko‘rinadi.
const localHost=location.hostname;
const octets=localHost.split('.').map(Number);
const privateIPv4=/^\d{1,3}(\.\d{1,3}){3}$/.test(localHost)&&octets.every(n=>n>=0&&n<=255)&&(
 octets[0]===10||octets[0]===127||(octets[0]===192&&octets[1]===168)||(octets[0]===172&&octets[1]>=16&&octets[1]<=31));
if(location.protocol==='http:'&&(localHost==='localhost'||privateIPv4)){
 $('threeDTitle').textContent=t.threeDTitle;
 $('threeDIntro').textContent=t.threeDIntro;
 $('threeDLink').textContent=t.threeDLink;
 $('threeDLink').href='http://'+localHost+':3080/';
 $('threeDPreview').hidden=false;
}

/* Nashr qilingan 3D o‘yinlar faqat haqiqiy yig‘ilmalar mavjud bo‘lsa ko‘rinadi. */
try{
 const response=await fetch('/games/catalog.json',{credentials:'omit'});
 if(response.ok){
  const games=await response.json();
  const allowed=new Set(['sky-isles','pocket-peak','domino-topple','tilt-maze']);
  if(Array.isArray(games)&&games.length===4&&new Set(games.map(g=>g.id)).size===4&&games.every(g=>allowed.has(g.id)&&typeof g.title==='string'&&typeof g.description==='string')){
   $('web3DTitle').textContent=t.web3DTitle;
   $('web3DHelp').textContent=t.web3DHelp;
   for(const g of games){
    const tile=el('article','tile');
    const image=el('div','cover');image.append(cover(({ 'sky-isles':'difference','pocket-peak':'race','domino-topple':'blocks','tilt-maze':'numbers'})[g.id]));
    const link=el('a','primary web3d-play',t.play);
    link.href='/games/'+g.id+'/';link.target='_blank';link.rel='noopener noreferrer';
    tile.append(image,el('h3','',g.title),el('p','',g.description),el('p','',g.control),link);
    $('web3DCatalog').append(tile);
   }
   $('web3D').hidden=false;$('threeDPreview').hidden=true;
  }
 }
}catch{/* Mahalliy asosiy serverda 3D server alohida ishlaydi. */}
