import {createArcade,snapshotArcade,moveArcade,ids} from './arcade.js';
import {createSession,snapshot,submit,next} from './math.js';
const url=Deno.env.get('SUPABASE_URL')||'';
const key=(name:string)=>{try{return JSON.parse(Deno.env.get(name)||'{}').default||''}catch{return ''}};
const publicKey=key('SUPABASE_PUBLISHABLE_KEYS')||Deno.env.get('SUPABASE_ANON_KEY')||'';
const serverKey=key('SUPABASE_SECRET_KEYS')||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const origin='https://zakovat-arena.netlify.app';
const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store','Vary':'Origin'};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
class Fail extends Error {status:number;constructor(code:string,status=400){super(code);this.status=status;}}
const uuid=(v:unknown)=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
async function request(path:string,k:string,method='GET',body?:unknown,token?:string){
 const h:Record<string,string>={apikey:k,'Content-Type':'application/json'};
 if(token)h.Authorization='Bearer '+token;else if(k.startsWith('eyJ'))h.Authorization='Bearer '+k;
 const r=await fetch(url+path,{method,headers:h,...(body===undefined?{}:{body:JSON.stringify(body)})});
 const raw=await r.text();let data;try{data=raw?JSON.parse(raw):null}catch{data=null}
 if(!r.ok){const m=data?.message||'';if(r.status===401)throw new Fail('SESSION',401);if(r.status===429||m==='DAILY_LIMIT')throw new Fail('DAILY_LIMIT',429);if(m==='SESSION_EXPIRED')throw new Fail('SESSION_EXPIRED',410);if(m==='CONFLICT')throw new Fail('CONFLICT',409);throw new Fail('REQUEST',400);}
 return data;
}
const row=(x:any)=>Array.isArray(x)?x[0]:x;
const rpc=async(name:string,args:Record<string,unknown>)=>row(await request('/rest/v1/rpc/'+name,serverKey,'POST',args));
function view(r:any,now:number){const s=r.payload;const state=r.game_id==='math'?snapshot(s,now):snapshotArcade(s,now);return {...state,...(r.reward?{reward:r.reward}:{})};}
async function body(req:Request){const rd=req.body?.getReader();if(!rd)throw new Fail('BODY');const chunks:Uint8Array[]=[];let n=0;for(;;){const {done,value}=await rd.read();if(done)break;n+=value.byteLength;if(n>4096){await rd.cancel();throw new Fail('BODY')}chunks.push(value)}const b=new Uint8Array(n);let offset=0;for(const c of chunks){b.set(c,offset);offset+=c.byteLength}const d=JSON.parse(new TextDecoder().decode(b));if(!d||typeof d!=='object'||Array.isArray(d))throw new Fail('BODY');return d;}
Deno.serve(async req=>{
 if(req.headers.get('origin')&&req.headers.get('origin')!==origin)return reply({error:'ORIGIN'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply({error:'METHOD'},405);
 if(!url||!publicKey||!serverKey)return reply({error:'CONFIG'},503);
 try{
  const token=req.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/)?.[1];if(!token)throw new Fail('SESSION',401);
  const user=await request('/auth/v1/user',publicKey,'GET',undefined,token);
  if(!uuid(user?.id)||user.app_metadata?.arena_account!==true)throw new Fail('SESSION',401);
  const d=await body(req);const uid=user.id;
  if(d.action==='start'){
   if(d.game!=='math'&&!ids.includes(d.game))throw new Fail('INVALID_GAME');
   const now=Date.now();const s=d.game==='math'?createSession(now):createArcade(d.game,now);
   const r=await rpc('arena_session_start',{p_user_id:uid,p_game_id:d.game,p_session_id:s.token,p_payload:s});
   return reply({token:r.id,state:view(r,now)},201);
  }
  if(!uuid(d.session)||!['state','move','answer','next'].includes(d.action))throw new Fail('INVALID_ACTION');
  const r=row(await request('/rest/v1/arena_game_sessions?select=*&id=eq.'+d.session+'&user_id=eq.'+uid,serverKey));
  const now=Date.now();
  if(!r||Date.parse(r.expires_at)<=now)throw new Fail('SESSION_EXPIRED',410);
  if(r.finished)return reply(view(r,now));
  const s=r.payload;const before=JSON.stringify(s);
  if(r.game_id==='math'){
    if(d.action==='answer'){if(!d.move||typeof d.move!=='object')throw new Fail('MOVE');submit(s,{questionId:d.move.questionId,option:d.move.option},now);}
    else if(d.action==='next')next(s,now);
    else if(d.action!=='state')throw new Fail('INVALID_ACTION');
  }else{
    if(d.action==='move'){if(!d.move||typeof d.move!=='object'||Array.isArray(d.move))throw new Fail('MOVE');moveArcade(s,d.move,now);}
    else if(d.action==='state')snapshotArcade(s,now);
    else throw new Fail('INVALID_ACTION');
  }
  const won=r.game_id==='math'?s.correct>=3:!!s.win;
  const points=r.game_id==='math'?s.total:s.score;
  // Yutqazganda faqat mazmunli natija uchun mukofot; bo‘sh o‘yindan tanga olinmaydi.
  const eligible=!!s.done&&(won||(r.game_id==='math'?s.correct>=1:r.game_id==='race'?points>=50:r.game_id==='targets'?s.hit.length>=3:points>0&&s.moves>=3));
  if(before===JSON.stringify(s)&&!s.done)return reply(view(r,now));
  const saved=await rpc('arena_session_commit',{p_user_id:uid,p_session_id:r.id,p_revision:r.revision,p_payload:s,p_finished:!!s.done,p_eligible:eligible,p_score:points,p_won:won});
  return reply(view(saved,now));
 }catch(e){return e instanceof Fail?reply({error:e.message},e.status):reply({error:'INVALID_MOVE'},400);}
});