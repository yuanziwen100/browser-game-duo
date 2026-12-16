import {Mission} from '../src/game.js';
import {ladders,decks,solidAt,solids} from '../src/layout.js';
import {ledge,leanLimit} from '../src/traversal.js';
import {strict as ok} from 'node:assert';
let g=new Mission(),p=g.p;g.foes=[];
const back=(x,z,nx,nz,d=.9,y=0)=>({x:x+nx*d,z:z+nz*d,y,eye:y+1.633,yaw:Math.atan2(nx,nz),grounded:true});
function place(q){g.resetPlayer();Object.assign(p,q)}
function ride(c){
 const ammo=g.rounds.count;
 ok(c);g.jump();ok.equal(c.kind,p.climb.kind);
 let count=0;
 while(p.climb&&count<280){
   g.advance(1/120,{fire:true,aim:true,lean:1,mx:1,mz:1});count++;
   ok(!solidAt(p.x,p.y,p.z,.319),'blocked '+JSON.stringify({c,x:p.x,y:p.y,z:p.z}));
   ok(!solidAt(g.eye.x,g.eye.y-.11,g.eye.z,.071,.12));
   ok.equal(g.rounds.count,ammo)
 }
 ok.equal(p.climb,null);ok(p.grounded);
 for(let k of ['x','y','z'])ok(Math.abs(p[k]-c.to[k])<.001);
 g.advance(.18);ok(p.grounded);ok.equal(p.y,c.to.y)
}
let results={};
for(let a of ladders){
 for(let off of [0,-.28,.28]){
  let q=back(a.x,a.z,a.nx,a.nz);
  q.x+=a.nz*off;q.z+=a.nx*off;q.yaw+=off;
  place(q);let c=g.climbHint();ok.equal(c?.kind,'ladder',a.deck.name+'/'+a.face+'/'+off);ride(c)
 }
 place(back(a.x,a.z,a.nx,a.nz));p.yaw+=Math.PI;ok.notEqual(g.climbHint()?.kind,'ladder')
}
console.log('ladders',ladders.length,'straight & oblique verified');
for(let b of solids){
 if(!['crate','bags','logs','barrier'].includes(b.kind))continue;
 let eligible=0;
 for(let [i,j] of [[1,0],[-1,0],[0,1],[0,-1]]){
  const a=back(b.x+i*b.w*.5,b.z+j*b.d*.5,i,j);
  if(solidAt(a.x,0,a.z,.319))continue;
  place(a);
  const c=g.climbHint();
  if(!c)continue;
  ride(c);eligible++;
  results[c.kind]=(results[c.kind]||0)+1
 }
 if(!eligible){console.log("no open center",b.kind,b.x,b.z);results.unreachable=(results.unreachable||0)+1}
}
console.log(results);
place({x:10.88,z:25.685});g.jump();
for(let j=0;j<135;j++){g.advance(1/120);ok(!solidAt(p.x,p.y,p.z,.319));ok(p.y<.93)}
ok(p.grounded&&p.y===0);
place({x:0,z:27.2});g.jump();ok(!p.grounded&&!p.climb);
for(let k=0;k<90;k++)g.advance(1/100);
ok(p.grounded);
for(let s of [-1,1]){
 place({x:0,z:27.2});g.advance(.42,{lean:s});ok(g.eye.x*s>.45);g.advance(.53);ok(Math.abs(g.eye.x)<.003)
}
let b=solids.find(b=>b.kind==='house');
place({x:b.r+.341,z:b.z,yaw:0});g.advance(.47,{lean:-1});
ok(g.eye.x>=b.r+.116&&g.eye.x<p.x-.11);
let q=back(3.51,22.45+.655,0,1);place(q);
let c=g.climbHint();ok.equal(c?.kind,'mantle');
ok.equal(ledge(p,[{...c.to}]),null);
console.log('walkway ceiling, blocked ledge, ordinary jump and wall lean passed');
