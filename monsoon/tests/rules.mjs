import assert from 'node:assert/strict';
import {platoon,backup,escort,Mission,levels} from '../src/game.js';
import {models,mods,specs,solids,stations,gate,SPAWN,inBounds,solidAt,supportAt,clear,worldRay} from '../src/layout.js';
const next=(g,n,input={},rate=60)=>{for(let i=0;i<Math.round(n*rate);i++)g.advance(1/rate,input)};
const events=[],init=(mode=1,kind=0)=>{events.length=0;return new Mission(mode,e=>events.push(e),kind)};
for(const target of [0,1,2]){
 for(const code of [0,1]){
  let g=init(target,code);const p=g.p;
  assert.equal(g.foes.length,platoon.length);assert.equal(g.remaining,platoon.length);assert.equal(g.nearby().id,0);assert.ok(g.foes.every(e=>!solidAt(e.x,0,e.z,.285)));
  const cap=g.rounds.count,total=cap+g.rounds.reserve;
  next(g,1.9);assert.equal(p.hp,100);assert(!g.touched);assert.equal(g.pickRay(p.yaw,p.pitch).target.id,2);
  next(g,.21,{aim:true});assert.equal(p.aim,1);
  next(g,1/60,{aim:true,fire:true});
  assert(g.touched);assert(g.foes[2].hp<g.foes[2].maxHP);assert(g.foes[2].stun>0);assert.equal(g.score.hits,1);
  assert(p.lift>0);assert.equal(g.rounds.count,cap-1);assert.equal(g.score.casts,1);
  next(g,.05,{fire:true});assert.equal(g.score.casts,1);
  next(g,.48);assert(Math.abs(p.lift)<.0005);assert.equal(p.aim,0);
  assert(g.reload());assert(!g.reload());next(g,.21,{fire:true});assert.equal(g.score.casts,1);
  next(g,g.stat.refill);assert.equal(g.rounds.count,cap);assert.equal(g.rounds.count+g.rounds.reserve,total-1);
  assert(events.some(e=>e.type==='ready'));assert(events.some(e=>e.type==='hit'));
  assert(g.select(1-code));assert(!g.select(1-code));next(g,.43,{fire:true});
  assert.equal(g.kind,1-code);assert.equal(g.score.casts,1);
  next(g,.27);assert.equal(g.p.swap,0);assert.equal(g.p.charge,g.rounds.count);
 }
}
console.log('PASS initial play, input timing, hand return, contact, switching and refill, 6 starting cases');
{
 const g=init(),p=g.p;
 p.pitch=1;next(g,.016,{fire:true});assert.equal(g.score.casts,1);assert.equal(g.score.hits,0);
 assert.equal(events.find(e=>e.type==='shot').surface,'air');
 const loc=g.eye;
 for(let [s,xd,yd,zd] of [['mud',0,-1,0],['water',0,-.12,.993],['wood',0,-.405,.914]]){
  const r={};worldRay(loc.x,loc.y,loc.z,xd,yd,zd,72,'',r);assert.equal(r.surface,s)
 }
 for(let b of solids){
  let pre={};let d=worldRay(b.x,b.top+.016,b.z,0,-1,0,1,'',pre);assert(d<.017);assert(solidAt(b.x,b.y,b.z,.04));
  if(b.kind==='post'||b.kind==='house')assert(!clear({x:b.x-1,y:1.05,z:b.z},{x:b.x+1,y:1.05,z:b.z}))
 }
 console.log('PASS clean miss, water, pier, mud and all',solids.length,'solid objects');
}
{
 let g=init(),p=g.p;
 g.foes=[];p.low=true;next(g,.46,{lean:-1});assert(p.crouch>.97&&p.lean<-.95);assert(p.eye<1);
 assert(g.eye.x<p.x-.3);next(g,.63,{run:true,mz:1});assert(p.run>.98&&p.z<SPAWN.z-3);
 g.jump();next(g,.25);assert(p.y>.7);next(g,.68);assert(p.grounded&&p.y===0);assert(events.find(e=>e.type==='land'));
 next(g,7,{mz:1,run:true});assert(!solidAt(p.x,p.y,p.z,.318));assert(inBounds(p.x,p.z,.318));
 console.log('PASS crouch, lean, jump, run, ground contact and wall stop')
}
{
 const g=init();assert(!g.install(0,1));assert(!g.install(1,0));
 g.interact();assert(g.owned[0]);assert(g.install(0,0));assert.equal(g.nearby(),null);
 assert(!g.install(1,0));assert(g.install(0,-1));g.owned.fill(true);
 const base=g.ammo.map(o=>o.count+o.reserve);
 for(let n=0;n<34;n++){
  const k=(n>>1)%2;assert(g.install(n%3,(n%3)*2+k));
  if(n%4===1)assert(g.install(n%3,-1));
  assert.deepEqual(g.ammo.map(o=>o.count+o.reserve),base);
  for(let i=0;i<2;i++)assert(g.ammo[i].count<=specs(g.gear,i).cap)
 }
 for(let [i,v] of [[0,0],[1,2],[2,4]])g.install(i,v);
 const bossGear=g.gear.slice();
 Object.assign(g.p,{x:-17.8,z:-7.21,y:0});g.interact();
 assert.equal(g.foes.length,platoon.length+backup.length);assert.equal(g.phase,0);assert.equal(g.progress,1);
 g.p.safe=0;g.hurt(139,g.foes[0]);assert.equal(g.state,'lost');
 const now=g.time;next(g,1,{fire:true});assert.equal(g.time,now);
 g.respawn();assert.equal(g.state,'live');assert.equal(g.p.hp,100);assert.equal(g.score.deaths,1);
 assert.deepEqual(g.gear,bossGear);assert.deepEqual(g.order,[0]);assert.equal(g.p.x,-17.8);
 Object.assign(g.p,{x:stations[1].x,z:stations[1].z+1.32});g.interact();assert.equal(g.foes.length,platoon.length+backup.length+escort.length);assert(g.boss.big);assert.equal(g.phase,1);
 Object.assign(g.p,gate);g.interact();assert.equal(g.state,'live');
 console.log('PASS inventory consistency, checkpoint and locked extraction')
}
for(let fps of [24,30,60,90,120,144]){
 const g=init();g.foes=[];next(g,1,{fire:true},fps);
 assert.equal(g.score.casts,10);assert.equal(g.rounds.count,20);assert(g.p.lift<.05)
}
console.log('PASS held inputs at 24, 30, 60, 90, 120 and 144 frames per second')
