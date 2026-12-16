import {Mission} from '../src/game.js';import {mods,stations,ground,solidAt,random,specs} from '../src/layout.js';
import assert from 'node:assert/strict';
for(const level of [0,1,2])for(const x of [-1,0,1])for(const y of [-1,2,3])for(const z of [-1,4,5]){
 const g=new Mission(level);g.owned.fill(true);const slots=[x,y,z];slots.forEach((q,i)=>assert(g.install(i,q)));assert.deepEqual(slots,g.gear);
 const max=z===5?36:24;assert.equal(g.stat.cap,max);assert.equal(g.p.charge,max);
 assert.equal(g.stat.count,x===0?3:1);
 assert.equal(g.stat.intensity,x<0?32:x===0?51:78);
 g.advance(.3,{fire:true});assert(g.p.charge<max);assert(g.reload());g.advance(g.stat.refill+.02);assert.equal(g.p.charge,max);
 assert(g.install(2,-1));assert.equal(g.p.charge,24);assert(!g.install(1,4));assert(!g.install(0,3));
}
// Check the post-attack interval independently of the initial warning and orb velocity.
for(const level of [0,1,2]){
 const g=new Mission(level);
 g.rng=()=>.5;
 for(const [type,stage,base,wind] of [
  ['shard',0,3,.77],['wisp',0,3.7,.56],['spire',0,3.3,.77],
  ['eclipse',0,1.45,.86],['eclipse',1,1.2,.86],['eclipse',2,.95,.86]
 ]){
  const e=g.spawn(0,20,3,-1,type);
  Object.assign(e,{active:true,stage,cd:0});
  g.updateFoe(e,.01);
  assert.equal(e.wind,wind);
  for(let i=0;i<100&&e.wind>0;i++)g.updateFoe(e,.01);
  assert.equal(g.orbs.at(-1)?.source,e);
  assert(Math.abs(e.cd-base*g.lvl.delay*.75)<1e-6,type+' recovery at level '+level);
 }
}
// All orb types, including the angled ones in a volley, travel 20% faster.
for(const level of [0,1,2]){
 const g=new Mission(level);
 for(const [type,base,damage] of [['shard',10.4,17],['wisp',13.1,11],['spire',11.9,24],['eclipse',13.5,31]]){
  const e=g.foes.find(foe=>foe.type===type);
  for(const angle of [0,-.21,.21]){
   g.fireOrb(e,g.eye,angle);
   const o=g.orbs.at(-1);
   const speed=Math.hypot(o.vx,o.vy,o.vz);
   assert(Math.abs(speed-base*1.2/Math.sqrt(g.lvl.delay))<1e-6,type+' orb speed at level '+level);
   assert.equal(o.damage,damage);
  }
 }
}
const stage=()=>{
 const g=new Mission(1);g.owned.fill(true);
 g.foes=g.foes.filter(e=>e.big);let a=g.spawn(0,19,1.68,-1,'shard'),b=g.spawn(3,17,1.68,-1,'shard');g.p.pitch=0;return [g,a,b]
};
{
 let [g,a,b]=stage();g.install(1,2);g.cast();assert.equal(a.hp,a.maxHP-32);assert.equal(b.hp,b.maxHP-19);
 g.install(1,3);g.p.cd=0;g.cast();assert(a.slow>1.98);
 g.install(2,4);g.p.shield=6;g.p.charge=4;g.burn(a,a.hp,a);assert.equal(g.p.shield,26);assert.equal(g.p.charge,12);
}
{
 const [g]=stage();Object.assign(g.p,{x:6.5,z:25.3});g.jump();g.advance(.44,{mz:1});g.advance(.67);
 assert.equal(g.p.y,1.47);assert(g.p.grounded);g.advance(.91,{mx:-1});assert.equal(g.p.y,0);assert(g.p.grounded)
}
for(let order of [[0,1],[1,0]]){
 let [g]=stage();g.owned.fill(true);g.install(0,1);g.install(1,3);g.install(2,4);
 for(let i of order){
  const s=stations[i];Object.assign(g.p,{x:s.x,y:3.8,z:-9.7,eye:5.48});
  g.interact();
  assert.equal(g.shieldMax,g.flags[0]?100:60);assert.equal(g.dashMax,g.flags[1]?1.35:2.7);
  g.p.safe=0;g.hurt(400,g.boss);assert.equal(g.state,'lost');g.respawn();
  assert.equal(g.state,'live');assert(g.flags[i]);assert.deepEqual(g.gear,[1,3,4]);assert(!solidAt(g.p.x,g.p.y,g.p.z));
 }
 assert.equal(g.phase,1);assert.equal(g.score.deaths,2)
}
let rng=random(417);
for(let run=0;run<25;run++){
 let g=new Mission(0);
 for(let j=0;j<2200;j++){
   if(j%40===0){g.p.yaw=rng()*6.28;if(rng()<.71)g.jump();if(rng()<.29)g.dash()}
   g.p.safe=9;g.advance(1/45,{mz:1,mx:Math.sin(j*.019)});
   const p=g.p;assert(!solidAt(p.x,p.y,p.z,.399),'Invalid collision at '+[p.x,p.y,p.z]);assert(p.y>=ground(p.x,p.z)-.05);
 }
}
console.log('81 loadout / difficulty cases passed, six effects, per-station recovery, jump, 55000 frames of movement');
