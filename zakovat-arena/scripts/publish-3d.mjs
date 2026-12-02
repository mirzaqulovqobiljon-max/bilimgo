// Faqat yig‘ilgan o‘yinlarni nashr katalogiga nusxalash.
import {readFile,writeFile,cp,mkdir,stat,rm} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const games=JSON.parse(await readFile(join(root,'preview-3d','games.json'),'utf8'));
const out=join(root,'public','games');
const ids=new Set(['sky-isles','pocket-peak','domino-topple','tilt-maze']);
if(games.length!==4||new Set(games.map(g=>g.id)).size!==4||games.some(g=>!ids.has(g.id)))throw Error('O‘yinlar katalogi xato');
for(const g of games){
 const src=join(root,'.arena-3d','dist',g.id);
 const info=JSON.parse(await readFile(join(src,'source-info.json'),'utf8'));
 if(info.commit!==g.commit||!(await stat(join(src,'index.html'))).isFile())throw Error(g.id+' tayyor emas');
}
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
for(const g of games){
 const dst=join(out,g.id);
 await cp(join(root,'.arena-3d','dist',g.id),dst,{recursive:true});
 // Alohida oyna ochiladi, sessiya nusxalanmaydi. Qaytish havolasi reklamasiz va lokal.
 const page=join(dst,'index.html');
 let html=await readFile(page,'utf8');
 if(!html.includes('</body>'))throw Error(g.id+' HTML xato');
 html=html.replace('</body>','<a href="/" style="position:fixed;right:8px;top:8px;z-index:2147483647;background:#142536;color:white;padding:9px 12px;border-radius:9px;font:600 13px system-ui;text-decoration:none">← Arena</a></body>');
 await writeFile(page,html);
}
await writeFile(join(out,'catalog.json'),JSON.stringify(games,null,2));
console.log('Nashr katalogida 4 ta 3D o‘yin tayyor.');
