// Alohida origin: mavjud akkaunt sessionStorage tokenlari bu serverga tegishli emas.
import http from 'node:http';
import {readFile,realpath,stat} from 'node:fs/promises';
import {resolve,join,dirname,relative,isAbsolute,extname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const lobby=join(root,'preview-3d');
const builds=join(root,'.arena-3d','dist');
const games=JSON.parse(await readFile(join(lobby,'games.json'),'utf8'));
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.wasm':'application/wasm','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.ico':'image/x-icon','.ogg':'audio/ogg','.mp3':'audio/mpeg','.wav':'audio/wav','.glb':'model/gltf-binary','.gltf':'model/gltf+json','.txt':'text/plain; charset=utf-8'};
const CSP="default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; font-src 'self' data:; media-src 'self' blob: data:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";
function headers(res){res.setHeader('Content-Security-Policy',CSP);res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=(), payment=(), accelerometer=(self), gyroscope=(self)');res.setHeader('Cache-Control','no-cache');res.setHeader('Cross-Origin-Opener-Policy','same-origin');}
function json(res,status,v){res.writeHead(status,{'Content-Type':MIME['.json']});res.end(JSON.stringify(v));}
export function safePath(base,name){
  if(name.includes('\0')||name.includes('\\')||name.split('/').some(part=>part==='..'))return null;
  const dest=resolve(base,name);const rel=relative(base,dest);
  return rel.startsWith('..')||isAbsolute(rel)?null:dest;
}
async function available(game){
  try{const dir=join(builds,game.id);const info=JSON.parse(await readFile(join(dir,'source-info.json'),'utf8'));return info.commit===game.commit&&(await stat(join(dir,'index.html'))).isFile();}catch{return false;}
}
async function sendFile(req,res,base,name){
  const path=safePath(base,name);if(!path)return json(res,403,{error:'Ruxsat yo‘q'});
  try{
    const realBase=await realpath(base),realFile=await realpath(path),rel=relative(realBase,realFile);
    if(rel.startsWith('..')||isAbsolute(rel)||!(await stat(realFile)).isFile())return json(res,404,{error:'Fayl topilmadi'});
    const type=MIME[extname(realFile).toLowerCase()]??'text/plain; charset=utf-8';
    const data=await readFile(realFile);res.writeHead(200,{'Content-Type':type,'Content-Length':data.length});res.end(req.method==='HEAD'?undefined:data);
  }catch(e){if(e.code==='ENOENT'||e.code==='ENOTDIR')return json(res,404,{error:'Fayl topilmadi'});throw e;}
}
export function createPreviewServer(){
 return http.createServer(async(req,res)=>{
  headers(res);
  try{
   if(!['GET','HEAD'].includes(req.method))return json(res,405,{error:'Faqat o‘qish'});
   let pathname;try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{return json(res,400,{error:'Noto‘g‘ri manzil'});}
   if(pathname==='/api/games')return json(res,200,await Promise.all(games.map(async g=>({...g,ready:await available(g)}))));
   const staticFiles={'/':'index.html','/preview.css':'preview.css','/preview.js':'preview.js'};
   if(Object.hasOwn(staticFiles,pathname))return await sendFile(req,res,lobby,staticFiles[pathname]);
   const match=pathname.match(/^\/games\/([a-z-]+)(\/.*)?$/);
   if(!match)return json(res,404,{error:'Sahifa topilmadi'});
   const game=games.find(g=>g.id===match[1]);if(!game)return json(res,404,{error:'O‘yin topilmadi'});
   if(!match[2]){res.writeHead(302,{Location:'/games/'+game.id+'/'});return res.end();}
   if(!(await available(game)))return json(res,503,{error:'O‘yin hali yig‘ilmagan. npm run prepare:3d'});
   const file=match[2].slice(1)||'index.html';
   return await sendFile(req,res,join(builds,game.id),file);
  }catch(e){console.error(e);if(!res.headersSent)json(res,500,{error:'Mahalliy server xatosi'});else res.end();}
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const lan=process.argv.includes('--lan');const host=lan?'0.0.0.0':'127.0.0.1';
 createPreviewServer().listen(3080,host,()=>console.log('3D sinov: http://'+(lan?'localhost':host)+':3080/'));
}
