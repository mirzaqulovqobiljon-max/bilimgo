import test from 'node:test';
import assert from 'node:assert/strict';
import {gameRequest,rewardText,errorText} from '../public/game-api.js';
test('Akkauntli va mehmon o‘yinlarini ajratish',async()=>{
 const oldFetch=globalThis.fetch, oldStorage=Object.getOwnPropertyDescriptor(globalThis,'sessionStorage');
 const memory=new Map(),requests=[];
 Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)}});
 globalThis.fetch=async(url,options)=>{requests.push({url,options});return {ok:true,json:async()=>({token:'demo-id',state:{done:false}})}};
 try{
  const guest=await gameRequest('/api/arcade','POST',{game:'difference'});
  assert.equal(guest.token,'demo-id');assert.equal(requests.at(-1).url,'/api/arcade');
  memory.set('arena-account-session-v1',JSON.stringify({access_token:'test-token',refresh_token:'test-refresh',expires_at:Math.floor(Date.now()/1000)+3600}));
  const player=await gameRequest('/api/practice','POST');
  assert.equal(player.token,'a:demo-id');
  assert.deepEqual(JSON.parse(requests.at(-1).options.body),{action:'start',game:'math'});
  assert.equal(requests.at(-1).options.headers.Authorization,'Bearer test-token');
  await gameRequest('/api/practice/answer','POST',{questionId:'q',option:12},player.token);
  assert.deepEqual(JSON.parse(requests.at(-1).options.body),{action:'answer',session:'demo-id',move:{questionId:'q',option:12}});
  assert.equal(rewardText({reward:{awarded:true,earned_coins:30,earned_xp:50}},{reward:'Mukofot',coins:'tanga'}),' · Mukofot +30 tanga, +50 XP');
  assert.equal(errorText(Error('DAILY_LIMIT'),{dailyLimit:'limit',error:'error'}),'limit');
 }finally{globalThis.fetch=oldFetch;if(oldStorage)Object.defineProperty(globalThis,'sessionStorage',oldStorage);else delete globalThis.sessionStorage;}
});
