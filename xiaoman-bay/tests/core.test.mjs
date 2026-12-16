import test from 'node:test';
import assert from 'node:assert/strict';
import * as f from '../src/farm.js';
import * as m from '../src/map.js';
test('first day, selection, crop maturation and till cost',()=>{
 const s=f.newFarm();assert.equal(s.field.length,24);assert.equal(f.value(s),0);assert.equal(s.energy,36);
 const plot=18;assert.equal(f.actionFor(s,plot),'hoe');assert(f.work(s,plot,'sickle').err);assert.equal(s.energy,36);
 for(const k of ['hoe','seed','water'])assert.equal(f.work(s,plot,k).act,k);
 assert(f.work(s,plot,'water').err);assert.equal(s.energy,33);assert.equal(s.seeds.radish,9);
 assert.equal(f.forecast(s).ripe,1);f.sleep(s);assert.equal(s.minute,480);assert.equal(s.energy,36);
 assert.equal(f.work(s,plot,'sickle').icon,'radish');assert.equal(s.inv.radish,1);
 assert.equal(f.sell(s,'radish',2),0);assert.equal(f.sell(s,'radish'),15);assert.equal(s.coins,95);
});
test('water carryover, rain, growth, no accidental reaping',()=>{
 for(const crop of f.kinds){
  const s=f.newFarm();s.seed=crop;const p=4;
  f.work(s,p,'seed');f.sleep(s);assert.equal(s.field[p].age,0);assert.equal(s.field[p].wet,false);
  for(let expected=1;expected<=f.CROPS[crop].days;expected++){
   if(!s.field[p].wet)assert.equal(f.work(s,p,'water').act,'water');
   f.sleep(s);assert.equal(s.field[p].age,expected);if(s.day===3)assert(s.field.every(p=>p.wet));
  }
  assert(f.cropReady(s.field[p]));assert.equal(s.stats.raised[crop],1);
  f.sleep(s);assert.equal(s.stats.raised[crop],1);assert.equal(s.inv.honey,crop==='sunflower'?1:0);
  const before=s.energy;assert.equal(f.work(s,p,'sickle').icon,crop);assert.equal(s.inv[crop],1);assert.equal(before,s.energy);
 }
});
test('money, orders, upgrades and exhaustion',()=>{
 const s=f.newFarm();assert(!f.buy(s,'cabbage',10));assert(!f.buy(s,'cabbage',-10));assert(!f.buy(s,'a',1));assert.equal(s.coins,80);
 assert(f.buy(s,'sunflower',1));assert.equal(s.seed,'sunflower');assert.equal(s.seeds.sunflower,3);
 for(const i of [0,1,5,20])f.work(s,i,'sickle');
 assert.equal(s.inv.radish,4);assert.equal(f.sell(s,'radish',1,true),0);
 const t=f.order(s);assert.equal(f.sell(s,t.k,t.n,true),t.total);assert(s.today.delivered);assert.equal(f.sell(s,t.k,t.n,true),0);
 assert.equal(f.sellAll(s),15);assert.equal(s.coins,62+t.total+15);
 assert(f.upgrade(s,'gloves'));assert.equal(f.maxEnergy(s),52);assert(!f.upgrade(s,'gloves'));
 s.coins=265;assert(f.upgrade(s,'sprinkler'));assert.equal(s.coins,0);
 s.energy=0;assert(f.work(s,18,'hoe').tired);assert(f.work(s,6,'sickle').icon);
 assert.equal(f.pet(s),4);assert.equal(f.pet(s),0);assert(f.apple(s));assert(!f.apple(s));assert.equal(f.eat(s,'apple'),8);
 f.sleep(s);assert.equal(s.energy,52);assert(!s.today.delivered);assert(s.field.slice(0,12).every(p=>p.wet));
});
test('daily tide windows and one collection per item',()=>{
 const s=f.newFarm();
 for(let d=1;d<=45;d++){
  const waves=f.tides(s.day);assert(waves[0][1]<waves[1][0]);
  for(const [a,b] of waves){
   s.minute=a;assert(f.tide(s).low);const items=f.beach(s);assert.equal(items.length,3);
   for(const o of items){assert.equal(f.pick(s,o.id),o.k);assert.equal(f.pick(s,o.id),undefined)}
   assert.equal(f.beach(s).length,0);s.minute=b;assert(!f.tide(s).low);assert.equal(f.beach(s).length,0);
  }
  f.sleep(s);
 }
 assert.equal(s.stats.gathered,270);assert(f.value(s)>0);
});
test('all plots, shop, house, cat and tide pools reachable',()=>{
 for(const low of [true,false]){
  const pts=[...m.plots.flatMap(p=>[m.approach(p,{x:50}),m.approach(p,{x:1500})]),...Object.values(m.targets).map(p=>p.to).filter(Boolean)];
  if(low)for(const p of f.beach(f.newFarm()))pts.push({x:p.x-38,y:p.y+12});
  for(const a of pts)for(const b of pts){
   assert(m.legal(a.x,a.y,low));
   const route=m.path(a,b,low);assert(route.length);assert(m.dist(route.at(-1),b)<.03);
  }
  for(const p of m.plots)assert.equal(m.tileAt(p.x,p.y),p.i);
 }
});
test('save round trip and rejection of tampered fields',()=>{
 const s=f.newFarm();f.work(s,0,'sickle');f.sleep(s);
 assert.deepEqual(f.decodeSave(JSON.stringify(s)),s);
 for(const change of [{coins:-120},{field:[]},{version:6},{seeds:{}},{tool:'<b>'},{energy:120},{hero:{x:NaN,y:0,dir:'up'}},{seed:'unknown'}])assert.throws(()=>f.decodeSave({...s,...change}));
});
test('repeated seasons of deterministic smoke play',()=>{
 const s=f.newFarm();let n=7391;const rand=()=>((n=(n*16807)%2147483647)/2147483647);
 for(let day=0;day<180;day++){
  for(let i=0;i<100;i++){
   const tile=Math.floor(rand()*24);const act=f.actionFor(s,tile,'hand');const k=f.kinds[Math.floor(rand()*3)];
   if(rand()<.09)f.buy(s,k,3);else if(rand()<.1)f.sellAll(s);else f.work(s,tile,act,k);
   assert(s.coins>=0&&s.energy>=0);assert(s.seeds[k]>=0);assert(s.minute<=f.END);
  }
  assert.deepEqual(f.decodeSave(JSON.stringify(s)),s);f.sleep(s);
 }
 assert(s.stats.raised.radish>0&&s.stats.raised.cabbage>0&&s.stats.raised.sunflower>0);
});
