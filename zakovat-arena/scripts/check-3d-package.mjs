// Haqiqiy yig‘ilmalarni tekshirish, faqat lokal HTTP.
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createPreviewServer} from './serve-3d.mjs';
const s=createPreviewServer().listen(0,'127.0.0.1');await once(s,'listening');
const origin='http://127.0.0.1:'+s.address().port;
try{
 const games=await (await fetch(origin+'/api/games')).json();
 assert.equal(games.length,4);
 for(const g of games){
  assert.equal(g.ready,true,g.id+' yig‘ilmagan');
  const url=origin+'/games/'+g.id+'/';
  const page=await fetch(url);assert.equal(page.status,200);
  const html=await page.text();assert.match(html,/<html\b[^>]*lang="uz"/);
  const paths=[...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css|svg|png|ico))"/g)].map(m=>m[1]);
  assert.ok(paths.some(p=>p.endsWith('.js')),g.id+' JS fayli yo‘q');
  for(const path of paths){const target=new URL(path,url);assert.equal(target.origin,origin);assert.ok(target.pathname.startsWith('/games/'+g.id+'/'));const res=await fetch(target);assert.equal(res.status,200,target.pathname);await res.arrayBuffer();}
  assert.equal((await fetch(url+'LICENSE')).status,200);
  console.log(g.id+': HTML, JS/CSS, litsenziya, lokal manzillar — OK');
 }
}finally{await new Promise(resolve=>s.close(resolve));}
