const base='https://odwlpldmbpharllbtnvk.supabase.co';
const key="sb_publishable_VOxt3HLKiilJuAUV-bYt7w_NLxUZYkw";
const storage='arena-account-session-v1';
function readSession(){try{return JSON.parse(sessionStorage.getItem(storage)||'null')}catch{return null}}
async function call(path,body,accessToken){
 const r=await fetch(base+path,{method:'POST',headers:{apikey:key,'Content-Type':'application/json',...(accessToken?{Authorization:'Bearer '+accessToken}:{})},body:JSON.stringify(body)});
 let result;try{result=await r.json()}catch{throw Error('REQUEST')}
 if(!r.ok)throw Error(result.error||'REQUEST');
 return result;
}
async function access(){let s=readSession();if(!s?.access_token||!s?.refresh_token)throw Error('SESSION');
 if(s.expires_at<=Math.floor(Date.now()/1000)+30){
  try{const v=await call('/auth/v1/token?grant_type=refresh_token',{refresh_token:s.refresh_token});s={access_token:v.access_token,refresh_token:v.refresh_token,expires_at:v.expires_at||Math.floor(Date.now()/1000)+v.expires_in};sessionStorage.setItem(storage,JSON.stringify(s));}catch{sessionStorage.removeItem(storage);throw Error('SESSION')}
 }
 return s.access_token;
}
export async function gameRequest(path,method='GET',data,token=''){
 const start=path==='/api/arcade'||path==='/api/practice';
 const loggedIn=start?!!readSession()?.access_token:token.startsWith('a:');
 if(!loggedIn){
  const h={...(token?{Authorization:'Bearer '+token}:{}),...(data!==undefined?{'Content-Type':'application/json'}:{})};
  const r=await fetch(path,{method,headers:h,...(data!==undefined?{body:JSON.stringify(data)}:{})});const v=await r.json();if(!r.ok)throw Error(v.error||'REQUEST');return v;
 }
 const action=start?'start':path.split('/').at(-1);
 const body=start?{action,game:path==='/api/practice'?'math':data.game}:{action,session:token.slice(2),...(data!==undefined?{move:data}:{})};
 const v=await call('/functions/v1/arena-game',body,await access());
 if(start)return {...v,token:'a:'+v.token};return v;
}
export function rewardText(s,t){const r=s?.reward;return r?' · '+(r.awarded?t.reward+' +'+r.earned_coins+' '+t.coins+', +'+r.earned_xp+' '+(t.xp||'XP'):t.noReward):'';}
export function errorText(e,t){return ({DAILY_LIMIT:t.dailyLimit,SESSION:t.loginAgain,SESSION_EXPIRED:t.expiredGame,CONFLICT:t.conflict})[e.message]||t.error;}
