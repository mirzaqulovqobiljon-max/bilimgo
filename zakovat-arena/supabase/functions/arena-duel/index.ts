// Matematik duel. Barcha qarorlar SQL tranzaksiyasida, foydalanuvchi JWT bilan aniqlanadi.
const url=Deno.env.get('SUPABASE_URL')||'';
const key=(n:string)=>{try{return JSON.parse(Deno.env.get(n)||'{}').default||''}catch{return ''}};
const pub=key('SUPABASE_PUBLISHABLE_KEYS')||Deno.env.get('SUPABASE_ANON_KEY')||'';
const secret=key('SUPABASE_SECRET_KEYS')||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const origin='https://zakovat-arena.netlify.app';
const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store','Vary':'Origin'};
const reply=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
const uuid=(s:unknown)=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
async function body(req:Request){
 const rd=req.body?.getReader();if(!rd)throw Error('BODY');let n=0;const parts:Uint8Array[]=[];
 for(;;){const {done,value}=await rd.read();if(done)break;n+=value.byteLength;if(n>2048){await rd.cancel();throw Error('BODY')}parts.push(value)}
 const bytes=new Uint8Array(n);let i=0;for(const p of parts){bytes.set(p,i);i+=p.byteLength}
 return JSON.parse(new TextDecoder().decode(bytes));
}
Deno.serve(async req=>{
 if(req.headers.get('origin')&&req.headers.get('origin')!==origin)return reply({error:'ORIGIN'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply({error:'METHOD'},405);
 if(!url||!pub||!secret)return reply({error:'CONFIG'},503);
 try{
 const token=req.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/)?.[1];if(!token)return reply({error:'SESSION'},401);
 const auth=await fetch(url+'/auth/v1/user',{headers:{apikey:pub,Authorization:'Bearer '+token}});
 if(!auth.ok)return reply({error:'SESSION'},401);
 const user=await auth.json();if(!uuid(user.id)||user.app_metadata?.arena_account!==true)return reply({error:'SESSION'},401);
 const d=await body(req);if(!d||typeof d!=='object'||Array.isArray(d))return reply({error:'BODY'},400);
 const a=d.action; if(!['create','join','state','ready','start','answer','leave','leaderboard'].includes(a))return reply({error:'INVALID_ACTION'},400);
 const args:Record<string,unknown>={p_user_id:user.id,p_action:a};
 if(a==='join'){if(typeof d.code!=='string'||!/^[A-Fa-f0-9]{10}$/.test(d.code.trim()))return reply({error:'INVALID_CODE'},400);args.p_code=d.code.trim().toUpperCase()}
 if(['state','ready','start','answer','leave'].includes(a)){if(!uuid(d.room))return reply({error:'ROOM_UNAVAILABLE'},400);args.p_room_id=d.room}
 if(a==='ready'){if(typeof d.ready!=='boolean')return reply({error:'BODY'},400);args.p_ready=d.ready}
 if(a==='answer'){if(!Number.isInteger(d.round)||d.round<1||d.round>5||!Number.isInteger(d.choice)||d.choice<0||d.choice>1000)return reply({error:'INVALID_OPTION'},400);args.p_round=d.round;args.p_choice=d.choice}
 const h:Record<string,string>={apikey:secret,'Content-Type':'application/json'};if(secret.startsWith('eyJ'))h.Authorization='Bearer '+secret;
 const r=await fetch(url+'/rest/v1/rpc/arena_duel',{method:'POST',headers:h,body:JSON.stringify(args)});
 const v=await r.json();if(!r.ok){const safe=['ROOM_UNAVAILABLE','ROOM_FULL','ROOM_LIMIT','DAILY_LIMIT','NOT_READY','MATCH_ACTIVE','INVALID_OPTION','MATCH_UNAVAILABLE'];const msg=safe.includes(v?.message)?v.message:'REQUEST';return reply({error:msg},msg==='DAILY_LIMIT'?429:400)}
 return reply(v);
 }catch{return reply({error:'REQUEST'},400)}
});