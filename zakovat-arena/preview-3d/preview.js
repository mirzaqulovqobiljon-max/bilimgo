const catalog=document.getElementById('catalog'),status=document.getElementById('status');
function el(tag,text='',className=''){const n=document.createElement(tag);n.textContent=text;n.className=className;return n;}
try{
 const r=await fetch('/api/games');if(!r.ok)throw Error('API');
 const games=await r.json();
 for(const g of games){
  const tile=el('article','','tile');
  tile.append(el('span',g.engine,'engine'),el('h3',g.title),el('p',g.description),el('p',g.control,'control'),el('span',g.ready?'Yig‘ilma tayyor':'Hali yig‘ilmagan','badge'+(g.ready?' ready':'')),el('span',g.license+' · '+g.repo,'source'));
  const play=el(g.ready?'a':'span',g.ready?'O‘ynash':'Yig‘ilma kerak','play');
  if(g.ready){play.href='/games/'+g.id+'/';play.target='_blank';play.rel='noopener noreferrer';}else play.setAttribute('aria-disabled','true');
  tile.append(play);catalog.append(tile);
 }
 const count=games.filter(g=>g.ready).length;status.textContent=count+'/'+games.length+' o‘yin tayyor. '+(count<games.length?'Yetishmaganlarini npm run prepare:3d orqali yig‘ing.':'O‘ynash tugmasini bosing.');
}catch{status.textContent='Mahalliy server bilan ulanishda xato.';}
