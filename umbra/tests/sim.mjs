import assert from 'node:assert/strict';
import {Mission} from '../src/game.js';import {mods,stations,gate,clear,solidAt,ground} from '../src/layout.js';
for(const first of [0,1]){
 let log=[],g=new Mission(1,e=>log.push(e)),p=g.p;
 const forward=(x,z,speed=1)=>{
  let d=Math.hypot(x-p.x,z-p.z),u=(x-p.x)/d*speed,v=(z-p.z)/d*speed;
  return {mx:Math.cos(p.yaw)*u-Math.sin(p.yaw)*v,mz:-Math.sin(p.yaw)*u-Math.cos(p.yaw)*v}
 };
 const face=e=>{p.yaw=Math.atan2(p.x-e.x,p.z-e.z);p.pitch=Math.atan2(e.y-p.eye,Math.hypot(p.x-e.x,p.z-e.z))};
 const shoot=(i=-1)=>{
  const e=g.foes.find(e=>!e.dead&&e.awake&&e.sector===i&&clear(g.eye,e));if(!e)return false;
  face(e);return true
 };
 const go=(x,z,combat=true)=>{
  for(let i=0;i<460&&Math.hypot(x-p.x,z-p.z)>.42;i++){
   const fire=combat&&(shoot()||shoot(first)||shoot(1-first)||shoot(3)||shoot(2));
   g.advance(1/40,{...forward(x,z),fire});
   if(g.state==='lost')throw Error('Lost on walk to '+[x,z]);
   assert(!solidAt(p.x,p.y,p.z,.38));
  }
  g.advance(.18);
  if(Math.hypot(p.x-x,p.z-z)>1)throw Error('Stuck '+JSON.stringify({at:[p.x,p.z],to:[x,z]}));
 };
 const take=id=>{assert.equal(g.nearby()?.id,id);g.interact();assert.ok(g.owned[id]);g.install(id>>1,id)};
 const clean=i=>{
  for(let j=0;j<500&&g.guards(i);j++){
    if(!shoot(i))break;
    g.advance(1/30,{fire:true});
  }
 };
 take(0);assert.equal(g.stat.count,3);
 for(let i of [first,1-first]){
  let s=i===0?-1:1;
  if(i===first){go(s*1,10.4);go(s*10.8,10.8)}
  else {go(s*11.2,10.9)}
  take(2+i);
  go(s*21,10.7);go(s*22,-3);clean(i);assert.equal(g.guards(i),0);
  go(s*22,-9.5);assert.equal(g.nearby()?.kind,'station');g.interact();assert(g.flags[i]);
  go(s*23.6,-14.6);take(4+i);go(s*23.6,-6);
  go(s*22,10.6);go(0,10.6);
  if(i===first){go(0,-5.65);take(1);go(0,10.6)}
 }
 assert.deepEqual(g.order,[first,1-first]);assert(g.owned.every(Boolean));assert.equal(g.phase,1);
 clean(3);clean(-1);
 for(let i=0;i<1300&&g.phase===1;i++){
   const fire=shoot(3)||shoot(2);
   let x=6*Math.sin(i*.029),z=8+Math.cos(i*.029)*1.1;
   g.advance(1/40,{...forward(x,z),fire});
   if(g.state!=='live')throw Error('lost on boss');
 }
 assert.equal(g.phase,2);
 go(0,1);go(1.75,-3);go(1.75,-16);go(0,-21.05);
 assert.equal(g.nearby()?.kind,'gate');g.interact();assert.equal(g.state,'won');
 console.log('PLAYTHROUGH',g.order,g.time.toFixed(1),g.score,'health',p.hp,'shield',Math.floor(p.shield),log.filter(e=>e.type==='station').length);
}
const g=new Mission(2);g.interact();g.install(0,0);g.advance(3);g.p.x=-22;g.p.z=-9;g.advance(.25);
g.interact();assert.equal(g.progress,0);assert(!g.install(1,2));
g.advance(120);assert.equal(g.state,'lost');g.respawn();assert.equal(g.p.hp,100);assert.deepEqual(g.gear,[0,-1,-1]);
assert.equal(g.state,'live');g.dash(1,0);g.advance(.21);assert(g.p.x>4.7);
assert(!clear({x:-6,y:1.2,z:24},{x:-6,y:1.2,z:16}));assert(clear({x:-6,y:3,z:24},{x:-6,y:3,z:16}));
console.log('DEFEAT / RESUME / LOCK / COVER / DASH passed');
