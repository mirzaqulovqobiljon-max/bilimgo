// Akkaunt, profil va do‘kon API. Maxfiy kalit faqat Edge Function muhitida.
const url = Deno.env.get('SUPABASE_URL') || '';
const readKey = (name: string) => { try { return JSON.parse(Deno.env.get(name) || '{}').default || ''; } catch { return ''; } };
const publicKey = readKey('SUPABASE_PUBLISHABLE_KEYS') || Deno.env.get('SUPABASE_ANON_KEY') || '';
const serverKey = readKey('SUPABASE_SECRET_KEYS') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const allowed = 'https://zakovat-arena.netlify.app';
const cors = {'Access-Control-Allow-Origin':allowed,'Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin','Cache-Control':'no-store'};
class ApiError extends Error { status: number; constructor(code:string,status=400){super(code);this.status=status;} }
function json(data:unknown,status=200){return new Response(JSON.stringify(data),{status,headers:{...cors,'Content-Type':'application/json; charset=utf-8'}});}
async function api(path:string,key:string,method='GET',body?:unknown,token?:string){
  const headers:Record<string,string>={apikey:key,'Content-Type':'application/json'};
  if(token)headers.Authorization='Bearer '+token;
  else if(key.startsWith('eyJ'))headers.Authorization='Bearer '+key;
  const res=await fetch(url+path,{method,headers,...(body===undefined?{}:{body:JSON.stringify(body)})});
  const raw=await res.text();let data;try{data=raw?JSON.parse(raw):null;}catch{data=null;}
  if(!res.ok){const msg=data?.message||data?.msg||'';const safe=['NO_WALLET','ALREADY_OWNED','INVALID_ITEM','INSUFFICIENT','NOT_OWNED','ROOM_UNAVAILABLE','ROOM_FULL','ROOM_LIMIT','INVALID_ROOM','INVALID_GAME','NOT_MEMBER','NOT_READY','TEAMS_REQUIRED','INVALID_NICKNAME','NAME_UNAVAILABLE'];throw new ApiError(safe.includes(msg)?msg:(res.status===401?'SESSION':res.status===429?'LIMIT':'REQUEST'),res.status===401?401:res.status===429?429:400);}
  return data;
}
const rpc=(name:string,args:Record<string,unknown>)=>api('/rest/v1/rpc/'+name,serverKey,'POST',args);
const userPath=(table:string,select:string,field:string,id:string)=>'/rest/v1/'+table+'?select='+encodeURIComponent(select)+'&'+field+'=eq.'+encodeURIComponent(id);
Deno.serve(async req=>{
  if(req.headers.get('origin') && req.headers.get('origin')!==allowed)return json({error:'ORIGIN'},403);
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  if(req.method!=='POST')return json({error:'METHOD'},405);
  if(!url||!publicKey||!serverKey)return json({error:'CONFIG'},503);
  try{
    if(Number(req.headers.get('content-length')||0)>4096)throw new ApiError('BODY');
    const reader=req.body?.getReader();if(!reader)throw new ApiError('BODY');const chunks:Uint8Array[]=[];let size=0;
    for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();throw new ApiError('BODY');}chunks.push(value);}
    const bytes=new Uint8Array(size);let offset=0;for(const part of chunks){bytes.set(part,offset);offset+=part.byteLength;}
    const data=JSON.parse(new TextDecoder().decode(bytes));if(!data||typeof data!=='object'||Array.isArray(data))throw new ApiError('BODY');
    if(data.action==='signup'){
      const code=String(data.code||'').toLowerCase();
      if(!/^[a-f0-9]{16}$/.test(code)||typeof data.password!=='string'||data.password.length<12||data.password.length>64)throw new ApiError('CREDENTIALS');
      if(await rpc('arena_signup_slot',{})!==true)throw new ApiError('SIGNUP_LIMIT',429);
      await api('/auth/v1/admin/users',serverKey,'POST',{email:code+'@arena.example.com',password:data.password,email_confirm:true,app_metadata:{arena_account:true}});
      return json({created:true,code},201);
    }
    const token=req.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/)?.[1];
    if(!token)throw new ApiError('SESSION',401);
    const user=await api('/auth/v1/user',publicKey,'GET',undefined,token);
    if(!user?.id||user.app_metadata?.arena_account!==true)throw new ApiError('SESSION',401);
    const uid=user.id;
    const read=(table:string,fields:string,field='user_id')=>api(userPath(table,fields,field,uid),publicKey,'GET',undefined,token);
    if(data.action==='profile'){
      const [p,w,chars,inv,loadout,equipped,items,catalog,achievements]=await Promise.all([
        read('profiles','nickname','id'),read('wallets','coins,xp,level'),read('player_characters','character_id'),read('player_inventory','item_id'),read('player_loadouts','character_id'),read('equipped_items','character_id,slot,item_id'),
        api('/rest/v1/cosmetic_items?select=id,name,slot,price,min_level,rarity&order=price',publicKey,'GET',undefined,token),
        api('/rest/v1/characters?select=id,name,price,min_level&order=name',publicKey,'GET',undefined,token),read('player_achievements','achievement_id')
      ]);
      return json({profile:p[0],wallet:w[0],characters:chars,inventory:inv,loadout:loadout[0],equipped,items,catalog,achievements});
    }
    const item=(s:unknown)=>{if(typeof s!=='string'||!/^[a-z0-9-]{1,64}$/.test(s))throw new ApiError('INVALID_ITEM');return s;};
    if(data.action==='buy')return json(await rpc('arena_buy',{p_user_id:uid,p_kind:'cosmetic',p_item_id:item(data.item)}));
    if(data.action==='customize'){
      if(typeof data.first!=='string'||typeof data.second!=='string'||data.first.length>20||data.second.length>20)throw new ApiError('INVALID_NICKNAME');
      return json({nickname:await rpc('arena_customize',{p_user_id:uid,p_character_id:item(data.character),p_first:data.first,p_second:data.second})});
    }
    if(data.action==='select')return json(await rpc('arena_select_character',{p_user_id:uid,p_character_id:item(data.character)}));
    if(data.action==='equip')return json(await rpc('arena_equip',{p_user_id:uid,p_character_id:item(data.character),p_item_id:item(data.item)}));
    return json({error:'ACTION'},400);
  }catch(err){if(err instanceof ApiError)return json({error:err.message},err.status);return json({error:'REQUEST'},400);}
});