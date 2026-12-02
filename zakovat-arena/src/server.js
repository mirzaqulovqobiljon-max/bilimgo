import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { readFile } from 'node:fs/promises';
import { createSession, snapshot, submit, next } from './games/math.js';
import {createArcade,snapshotArcade,moveArcade} from './games/arcade.js';
const arcadeSessions=new Map();
const assets = new Map([['/', ['index.html','text/html']], ['/math',['math.html','text/html']], ['/arena.js',['arena.js','text/javascript']], ['/arena.css',['arena.css','text/css']], ['/i18n/arcade.json',['i18n/arcade.json','application/json']], ['/game-api.js',['game-api.js','text/javascript']], ['/app.js',['app.js','text/javascript']], ['/style.css',['style.css','text/css']], ['/i18n/uz.json',['i18n/uz.json','application/json']]]);
for(const [file,type] of [['duel.html','text/html'],['duel.css','text/css'],['duel.js','text/javascript'],['i18n/duel.json','application/json'],['account.html','text/html'],['account.css','text/css'],['account.js','text/javascript'],['i18n/account.json','application/json']])assets.set('/'+file,[file,type]);
assets.set('/game-art.js',['game-art.js','text/javascript']);
assets.set('/i18n/characters.json',['i18n/characters.json','application/json']);
assets.set('/avatar.js',['avatar.js','text/javascript']);
for(const id of ['titan','phoenix','shadow','cyber','nova','storm'])assets.set('/avatars/'+id+'.svg',['avatars/'+id+'.svg','image/svg+xml']);
const sessions = new Map();
const TTL = 30 * 60 * 1000;
function send(res, status, body) { res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}); res.end(JSON.stringify(body)); }
async function readJson(req) {
  let size = 0; const chunks = [];
  for await (const chunk of req) { size += chunk.length; if (size > 2048) throw new Error('BODY'); chunks.push(chunk); }
  const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('BODY');
  return parsed;
}
export function createServer() {
  return http.createServer(async (req,res) => {
    res.setHeader('X-Content-Type-Options','nosniff'); res.setHeader('Referrer-Policy','no-referrer'); res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self' https://odwlpldmbpharllbtnvk.supabase.co; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    const path = new URL(req.url, 'http://localhost').pathname;
    try {
      if (req.method === 'GET' && assets.has(path)) {
        const [file,type] = assets.get(path); const body = await readFile(new URL(`../public/${file}`, import.meta.url)); res.writeHead(200, {'Content-Type':`${type}; charset=utf-8`,'Cache-Control':'no-cache'}); return res.end(body);
      }
      if (req.method === 'GET' && path === '/api/health') return send(res,200,{ok:true,version:'0.8.0',storage:'memory'});
      if (req.method === 'POST' && path === '/api/arcade') {
        const now=Date.now();for(const [k,v] of arcadeSessions)if(now-v.createdAt>TTL)arcadeSessions.delete(k);
        if(arcadeSessions.size>=300)return send(res,429,{error:'LIMIT'});
        const {game}=await readJson(req);const s=createArcade(game,now);arcadeSessions.set(s.token,s);return send(res,201,{token:s.token,state:snapshotArcade(s,now)});
      }
      if(path==='/api/arcade/state'||path==='/api/arcade/move'){
        const token=req.headers.authorization?.match(/^Bearer ([a-f0-9-]{36})$/)?.[1];const s=arcadeSessions.get(token);
        if(!s||Date.now()-s.createdAt>TTL)return send(res,401,{error:'SESSION'});
        if(path.endsWith('/state')&&req.method==='GET')return send(res,200,snapshotArcade(s));
        if(path.endsWith('/move')&&req.method==='POST')return send(res,200,moveArcade(s,await readJson(req)));
        return send(res,405,{error:'METHOD'});
      }
      if (req.method === 'POST' && path === '/api/practice') {
        const now = Date.now(); for (const [key,s] of sessions) if (now-s.createdAt > TTL) sessions.delete(key);
        if (sessions.size >= 300) return send(res,429,{error:'LIMIT'});
        const s = createSession(now); sessions.set(s.token,s); return send(res,201,{token:s.token,state:snapshot(s,now)});
      }
      if (!['/api/practice/state','/api/practice/answer','/api/practice/next'].includes(path)) return send(res,404,{error:'NOT_FOUND'});
      const token = req.headers.authorization?.match(/^Bearer ([a-f0-9-]{36})$/)?.[1];
      const s = sessions.get(token); if (!s || Date.now()-s.createdAt > TTL) { if (s) sessions.delete(token); return send(res,401,{error:'SESSION'}); }
      if (path === '/api/practice/state' && req.method === 'GET') return send(res,200,snapshot(s));
      if (path === '/api/practice/answer' && req.method === 'POST') return send(res,200,submit(s,await readJson(req)));
      if (path === '/api/practice/next' && req.method === 'POST') return send(res,200,next(s));
      return send(res,405,{error:'METHOD'});
    } catch(e) {
      const known = ['ROUND','OPTION','BODY','MOVE'].includes(e.message) || e instanceof SyntaxError;
      if (!known) console.error(e);
      if (!res.headersSent && !res.destroyed) send(res,known?400:500,{error:known?'INVALID':'SERVER'});
    }
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 3000), host = process.env.HOST || '0.0.0.0';
  createServer().listen(port,host,()=>console.log(`Zakovat Arena: http://${host}:${port}`));
}
