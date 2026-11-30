import {randomUUID,randomInt} from 'node:crypto';
export const ids=['difference','blocks','numbers','ropes','race','build','targets'];
export const shapes=[[[0,0]],[[0,0],[0,1]],[[0,0],[1,0]],[[0,0],[0,1],[1,0]],[[0,0],[0,1],[0,2]],[[0,0],[1,0],[2,0]],[[0,0],[0,1],[1,0],[1,1]]];
export const plan=[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15];
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=randomInt(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;};
const adjacent=(a,b,n)=>Math.abs(Math.floor(a/n)-Math.floor(b/n))+Math.abs(a%n-b%n)===1;
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const fail=()=>{throw new Error('MOVE');};
const finish=(s,win=true)=>{s.done=true;s.win=win;};
const fit=(b,shape,r,c)=>shape.every(([y,x])=>r+y<8&&c+x<8&&!b[(r+y)*8+c+x]);
const piece=()=>randomInt(shapes.length);
export function createArcade(id,now=Date.now()){
 if(!ids.includes(id))fail();const s={token:randomUUID(),id,createdAt:now,score:0,done:false,win:false,moves:0};
 if(id==='difference'){const a=Array.from({length:16},()=>randomInt(8));const changes=shuffle([...Array(16).keys()]).slice(0,5);const b=a.map((v,i)=>changes.includes(i)?(v+1+randomInt(7))%8:v);Object.assign(s,{a,b,changes,found:[],mistakes:0});}
 if(id==='blocks')Object.assign(s,{board:Array(64).fill(0),pieces:[piece(),piece(),piece()],lines:0});
 if(id==='numbers'){const board=[1,2,3,4,5,6,7,8,0];let z=8;for(let i=0;i<40;i++){const options=board.map((_,j)=>j).filter(j=>adjacent(z,j,3));const j=options[randomInt(options.length)];[board[z],board[j]]=[board[j],board[z]];z=j;}if(board.every((v,i)=>v===(i+1)%9)){[board[7],board[8]]=[board[8],board[7]];}s.board=board;}
 if(id==='ropes'){s.ends=shuffle([0,1,2,3,4]);if(s.ends.every((v,i)=>v===i))[s.ends[0],s.ends[1]]=[s.ends[1],s.ends[0]];}
 if(id==='race')Object.assign(s,{lane:1,step:0,health:3,track:Array.from({length:24},()=>randomInt(3)),nextAt:now+900});
 if(id==='build')Object.assign(s,{board:Array(16).fill(0),budget:200,stage:1});
 if(id==='targets')Object.assign(s,{targets:Array.from({length:24},()=>randomInt(12)),start:now,hit:[],mistakes:0});
 return s;
}
export function advance(s,now){
 if(s.done)return;
 if(s.id==='race')while(!s.done&&now>=s.nextAt){if(s.track[s.step]===s.lane)s.health--;else s.score+=10;s.step++;s.nextAt+=900;if(!s.health)finish(s,false);else if(s.step===s.track.length)finish(s);}
 if(s.id==='targets'&&now>=s.start+24*1400)finish(s,s.hit.length>=12);
}
export function snapshotArcade(s,now=Date.now()){
 advance(s,now);const {token,createdAt,changes,targets,track,start,nextAt,...data}=s;
 if(s.id==='race'){data.obstacle=s.done?null:track[s.step];data.upcoming=track.slice(s.step,s.step+5);data.remaining=Math.max(0,nextAt-now);}
 if(s.id==='targets'){data.round=Math.min(24,Math.floor((now-start)/1400));data.target=s.done?null:targets[data.round];data.remaining=Math.max(0,start+24*1400-now);}
 return data;
}
export function moveArcade(s,a,now=Date.now()){
 advance(s,now);if(s.done)return snapshotArcade(s,now);if(!a||typeof a!=='object')fail();if(a.type==='tick')return snapshotArcade(s,now);
 switch(s.id){
 case 'difference':{if(!integer(a.index,0,15))fail();if(s.found.includes(a.index))break;s.moves++;if(s.changes.includes(a.index)){s.found.push(a.index);s.score+=100;if(s.found.length===5)finish(s);}else{s.mistakes++;s.score=Math.max(0,s.score-10);}break;}
 case 'blocks':{if(!integer(a.piece,0,2)||!integer(a.row,0,7)||!integer(a.col,0,7))fail();const p=s.pieces[a.piece];if(p===null||!fit(s.board,shapes[p],a.row,a.col))fail();for(const [y,x] of shapes[p])s.board[(a.row+y)*8+a.col+x]=p+1;s.score+=shapes[p].length*5;s.moves++;s.pieces[a.piece]=null;const rows=[],cols=[];for(let i=0;i<8;i++){if(s.board.slice(i*8,i*8+8).every(Boolean))rows.push(i);if(Array.from({length:8},(_,j)=>s.board[j*8+i]).every(Boolean))cols.push(i);}for(let i=0;i<64;i++)if(rows.includes(Math.floor(i/8))||cols.includes(i%8))s.board[i]=0;s.lines+=rows.length+cols.length;s.score+=(rows.length+cols.length)*100;if(s.pieces.every(p=>p===null))s.pieces=[piece(),piece(),piece()];if(s.lines>=5)finish(s);else if(!s.pieces.some(p=>p!==null&&s.board.some((_,i)=>fit(s.board,shapes[p],Math.floor(i/8),i%8))))finish(s,false);break;}
 case 'numbers':{const z=s.board.indexOf(0);if(!integer(a.index,0,8)||!adjacent(z,a.index,3))fail();[s.board[z],s.board[a.index]]=[s.board[a.index],s.board[z]];s.moves++;if(s.board.every((v,i)=>v===(i+1)%9)){s.score=Math.max(100,500-s.moves*5);finish(s);}break;}
 case 'ropes':{if(!integer(a.from,0,4)||!integer(a.to,0,4)||a.from===a.to)fail();[s.ends[a.from],s.ends[a.to]]=[s.ends[a.to],s.ends[a.from]];s.moves++;if(s.ends.every((v,i)=>v===i)){s.score=Math.max(100,500-s.moves*20);finish(s);}break;}
 case 'race':{if(!integer(a.lane,0,2))fail();s.lane=a.lane;s.moves++;break;}
 case 'build':{if(!integer(a.index,0,15)||!integer(a.part,1,4))fail();const i=a.index,old=s.board[i];const perimeter=i<4||i>=12||i%4===0||i%4===3;const cost=[0,2,4,6,3][a.part];if(s.budget<cost)fail();if(a.part===1&&old===0||a.part===2&&old===1&&perimeter||a.part===3&&old===2&&i===13||a.part===4&&old===2&&[1,2,4,7].includes(i)){s.board[i]=a.part;s.budget-=cost;s.moves++;s.score+=10;}else fail();if(s.board.every(Boolean)&&s.board.every((v,j)=>j>=4&&j<12&&j%4!==0&&j%4!==3?v===1:j===13?v===3:[1,2,4,7].includes(j)?v===4:v===2)){s.score+=200;finish(s);}break;}
 case 'targets':{if(!integer(a.index,0,11)||!integer(a.round,0,23))fail();const r=Math.floor((now-s.start)/1400);if(a.round!==r||s.hit.includes(r)||s.lastShot===r)break;s.lastShot=r;s.moves++;if(s.targets[r]===a.index){s.hit.push(r);s.score+=25;}else{s.mistakes++;}break;}
 default:fail();}
 return snapshotArcade(s,now);
}
