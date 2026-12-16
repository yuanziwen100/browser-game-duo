import assert from 'node:assert/strict'
import {Server} from '../src/net/server.js'
import {version} from '../src/net/rules.js'
import {validState} from '../src/net/replica.js'
import {sites,berths,streets} from '../src/harbor-layout.js'
import {solidAt} from '../src/layout.js'
import {harborPath} from '../src/net/drill-path.js'
import {visibleCore,ROUND_TIME,DISARM_TIME,ARM_TIME,CORE_TIME} from '../src/net/demolition.js'
const hello=id=>({t:'hello',v:version,name:'P'+id,key:id.toString(16).padStart(24,'0'),kind:0})
function room(count=2){
 const last=[],events=[];let seq=0
 const r=new Server({mode:'bomb'},(id,m)=>{
  if(m.t!=='state')return
  if(m.frame%20===1||m.events.length){
   assert(validState(m,m.self),'invalid room packet '+m.events.map(e=>e.type))
   assert(JSON.stringify(m).length<60000)
  }
  events.push(...m.events.map(e=>[id,e.type]));last[id]=m
 })
 for(let i=0;i<count;i++){r.add(i);r.receive(i,hello(i))}
 function action(id,buttons=0,cmd=[],mx=0){
  r.receive(id,{t:'input',seq:++seq,period:r.period,axes:[mx,0,0,0,buttons,0],cmd})
 }
 function run(seconds,held=-1){
  for(let i=0;i<Math.round(seconds*60);i++){
   if(i%12===0&&held!==-1)action(held,16)
   if(i%240===0)for(let s of r.live)r.receive(s.link,{t:'ping',time:0})
   r.step(1/60)
  }
 }
 const at=(id,o,offset=0)=>Object.assign(r.links.get(id).game.p,{x:o.x+offset,z:o.z,y:0,speed:0,vx:0,vz:0})
 r.receive(0,{t:'begin'});assert.equal(r.stage,'ready')
 assert.equal(r.left,ROUND_TIME);run(3.14);assert.equal(r.stage,'active')
 return {r,at,run,action,last,events}
}
const all=[...sites,...berths.flat(),...streets]
for(const p of all){
 assert(!solidAt(p.x,0,p.z,.28),'blocked '+JSON.stringify(p))
 for(let other of sites)if(other!==p)assert(harborPath(p,other).length)
}
for(const site of sites){
 const {r,at,run,action,last,events}=room(10)
 assert.equal(r.core.carrier,0);assert.equal(last[1].core.carrier,-1)
 at(0,site);run(.72,0)
 assert(r.core.progress>0&&r.core.progress<.4);assert.equal(last[1].core.progress,0)
 action(0);run(.15);assert.equal(r.core.progress,0)
 action(0,16);run(.9);assert.equal(r.core.progress,0,'lost input timeout')
 run(.3,0);action(0,16,[],1);run(.22);assert.equal(r.core.progress,0)
 at(0,site);run(ARM_TIME-.15,0);assert.equal(r.core.state,'carry')
 run(.2,0);assert.equal(r.core.state,'armed');assert.equal(sites[r.core.site],site)
 assert(r.core.clock<=CORE_TIME&&r.core.clock>CORE_TIME-.2)
 at(1,r.core,.85);run(.9,1);assert.equal(last[0].core.progress,0)
 assert(last[1].core.progress>.1)
 action(1);run(.12);assert.equal(r.core.progress,0)
 for(const seat of r.live.filter(o=>!o.team)){seat.game.state='lost';seat.game.p.hp=0}
 run(.18);assert.equal(r.stage,'active','attacker elimination after planting does not stop the timer')
 run(DISARM_TIME+.12,1);assert.equal(r.stage,'break')
 assert.equal(r.core.state,'defused');assert.equal(r.roundWinner,1)
 assert.equal(events.filter(([id,t])=>t==='defused').length,10)
 assert.equal(r.seats[1].captures,1)
 assert(!validState({...last[0],core:{...r.core,site:20}},0))
}
{
 const {r,run,at,events}=room()
 at(0,sites[1]);r.left=3.1;run(3.04,0);assert.equal(r.core.state,'armed')
 run(CORE_TIME-.25);assert.equal(r.stage,'active')
 run(.34);assert.equal(r.stage,'break');assert.equal(r.roundWinner,0)
 assert.equal(r.core.state,'detonated');assert.equal(events.filter(o=>o[1]==='detonate').length,2)
}
{
 const {r,at,run,action}=room(4)
 action(1,0,[['pass']]);run(.1);assert.equal(r.core.carrier,0)
 action(0,0,[['pass']]);run(.1);assert.equal(r.core.state,'drop')
 at(1,r.core);action(1,0,[['use']]);run(.1);assert.equal(r.core.state,'drop')
 assert.equal(visibleCore(r,r.seats[1]).state,'carry')
 at(2,r.core);action(2,0,[['use']]);run(.1);assert.equal(r.core.carrier,2)
 r.remove(2);run(.16);assert.equal(r.core.state,'drop')
 at(0,r.core);action(0,0,[['use']]);run(.1);assert.equal(r.core.carrier,0)
 r.remove(1);r.remove(3);const old=r.left;run(1);assert.equal(r.left,old)
 r.add(5);r.receive(5,hello(1));run(.5);assert(r.left<old)
}
{
 const {r,run,action,at}=room()
 for(let n=1;n<=5;n++){
  assert.equal(r.round,n);assert.equal(r.core.attack,n===5?1:0)
  if(n===5){assert.equal(r.core.carrier,1);assert.equal(r.seats[1].game.p.z,29)}
  if(n<5){r.left=.04;run(.16);assert.equal(r.roundWinner,1)}
  else {r.seats[0].game.p.hp=0;r.seats[0].game.state='lost';run(.14);assert.equal(r.roundWinner,1)}
  run(7.2)
 }
 assert.equal(r.stage,'end');assert.deepEqual(r.points,[0,5])
 r.receive(0,{t:'begin'});run(3.3);assert.equal(r.round,1);assert.equal(r.core.attack,0)
 const p=r.packs[0]
 at(0,p);at(1,p,.8)
 action(0,0,[['use']]);action(1,0,[['use']]);run(.25)
 assert.equal(r.seats.reduce((n,s)=>n+s.game.bag.filter(Boolean).length,0),7)
 assert(!p.active)
}
console.log('PASS both sites, ten players, private progress, interrupted inputs, recovery, late plant, post-plant elimination, timeout, reconnect, side swap, rematch and pickup race')
