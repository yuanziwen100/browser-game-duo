import {platoon,backup,escort,Mission} from '../src/game.js';
import {mods,stations,gate,clear,solidAt} from '../src/layout.js';
import {campaign} from './route.js';
import assert from 'node:assert/strict';
for(let level of [1,0,2])for(let first of [0,1]){
 let events=[],g=new Mission(level,e=>events.push(e),first);
 function report(s,g){if(level===1)console.log(s,g.time.toFixed(2),g.score.kills,g.p.hp.toFixed(0),g.p.x.toFixed(2),g.p.z.toFixed(2))}
 for(let step of campaign(g,first,report)){
  if(step.use){
   g.interact();if(step.kind==='loot'){let i=step.id;assert.ok(g.owned[i]);assert.ok(g.install(mods[i].slot,i))}
  }else if(step.swap!==undefined)assert.ok(g.select(step.swap));
  else g.advance(step.dt,step.input)
 }
 assert.deepEqual(g.order,[first,1-first]);assert.equal(g.state,'won');assert.ok(g.owned.every(Boolean));assert.equal(g.phase,2);
 assert.equal(g.foes.length,platoon.length+backup.length+escort.length);assert.equal(events.filter(a=>a.type==='station').length,2);
 console.log('PASS',level,g.order.join('>'),g.time.toFixed(2),g.score,'active',g.remaining,'hits on player',events.filter(a=>a.type==='damage').length)
}
