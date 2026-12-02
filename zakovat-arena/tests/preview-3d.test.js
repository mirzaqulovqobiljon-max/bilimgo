import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {resolve} from 'node:path';
import {applyTranslations,manifest} from '../scripts/prepare-3d.mjs';
import {safePath,createPreviewServer} from '../scripts/serve-3d.mjs';
test('3D manbalar aniq commitlarga bog‘langan',()=>{
 assert.equal(manifest.length,4);
 assert.equal(new Set(manifest.map(g=>g.id)).size,4);
 for(const g of manifest){assert.match(g.commit,/^[0-9a-f]{40}$/);assert.ok(['MIT','Apache-2.0'].includes(g.license));}
});
test('Tarjima aniqligi: topilmagan matn xato beradi',()=>{
 assert.equal(applyTranslations('Play Play',{Play:'O‘ynash'}),'O‘ynash O‘ynash');
 assert.throws(()=>applyTranslations('Play',{Other:'Boshqa'}),/Manbada matn topilmadi/);
});
test('Mahalliy server katalogdan tashqariga chiqmaydi',()=>{
 const root=resolve('test-root');
 assert.equal(safePath(root,'../secret'),null);
 assert.equal(safePath(root,'nested/../../secret'),null);
 assert.equal(safePath(root,'..\\secret'),null);
 assert.equal(safePath(root,'assets/game.js'),resolve(root,'assets/game.js'));
});
test('3D katalog, izolyatsiya va faqat o‘qish HTTP sinovi',async()=>{
 const server=createPreviewServer().listen(0,'127.0.0.1');await once(server,'listening');
 const url='http://127.0.0.1:'+server.address().port;
 try{
  const r=await fetch(url+'/api/games');assert.equal(r.status,200);assert.equal((await r.json()).length,4);
  assert.match(r.headers.get('content-security-policy'),/connect-src 'self'/);
  assert.equal(r.headers.get('access-control-allow-origin'),null);
  assert.equal((await fetch(url+'/')).status,200);
  assert.equal((await fetch(url+'/preview.js')).status,200);
  assert.equal((await fetch(url+'/api/games',{method:'POST'})).status,405);
  assert.equal((await fetch(url+'/games/unknown/')).status,404);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
