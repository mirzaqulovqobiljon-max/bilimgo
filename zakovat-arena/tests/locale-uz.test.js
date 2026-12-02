import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const json=async p=>JSON.parse(await readFile(new URL('../'+p,import.meta.url),'utf8'));
test('12 ta o‘yin o‘zbekcha kataloglarda mavjud',async()=>{
 const a=await json('public/i18n/arcade.json'),g=await json('preview-3d/games.json');
 assert.equal(Object.keys(a.gameNames).length+1+g.length,12);
 for(const name of [...Object.values(a.gameNames),a.practice,...g.map(x=>x.title)])assert.ok(name.length>0);
 assert.equal(g.find(x=>x.id==='domino-topple').control.includes('BOSHLASH'),true);
});
test('Qahramon va kiyim identifikatorlari o‘zgarmagan',async()=>{
 const c=await json('public/i18n/characters.json');
 assert.deepEqual(Object.keys(c.characters).sort(),['cyber','nova','phoenix','shadow','storm','titan']);
 assert.deepEqual(Object.keys(c.items).sort(),['blue-frame','cyber-mask','fire-wings','neon-armor','nova-aura','storm-shoes']);
});
