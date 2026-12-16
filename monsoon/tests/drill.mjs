import assert from 'node:assert/strict'
import {training} from '../src/net/drill.js'
import {harborPath} from '../src/net/drill-path.js'
import {validState} from '../src/net/replica.js'
import {Mission} from '../src/game.js'
import {sites,berths} from '../src/harbor-layout.js'
import {planar,targetYaw} from '../src/math.js'
import {solidAt} from '../src/layout.js'

function session(side,scenario,seed,fps=60){
 const events=[],results=[],first=[]
 const settings={kind:2,level:1}
 let g
 const respond=e=>events.push(e)
 const drill=training({side,scenario,settings,seed,respond,
  begin(m,fresh){
   first.push(m)
   assert(fresh&&validState(m,0)&&m.stage==='ready')
   assert.equal(m.mode,'bomb');assert.equal(m.team,side)
   assert.equal(m.players[0][1],'你')
   return g=new Mission(settings.level,respond,settings.kind)
  },
  finish(r){results.push(r)}
 })
 assert.deepEqual(g.training,{side,scenario})
 assert.equal(drill.game,g);assert.equal(g.kind,settings.kind)
 assert.equal(g.net.core.carrier,side===0?0:-1);assert.equal(g.net.core.attack,0)
 assert(planar(g.p,berths[side][0])<.001)
 const seconds=(time,input={})=>{for(let i=0;i<Math.round(time*fps);i++)drill.advance(1/fps,input)}
 const until=(fn,limit)=>{
  for(let i=0;i<limit*fps&&!fn()&&!results.length;i++)drill.advance(1/fps,{})
  assert(fn(),'timeout in '+scenario+' at '+g.net.time+' s')
 }
 seconds(3.25)
 assert.equal(g.net.stage,'active')
 const walk=to=>{
  const route=harborPath(g.p,to)
  assert(route.length>0)
  for(let i=0;i<25*fps&&planar(g.p,to)>1.17;i++){
   while(route.length>1&&planar(g.p,route[0])<.43)route.shift()
   const p=g.p,target=route[0]
   g.p.yaw=targetYaw(p,target)
   drill.advance(1/fps,{mz:Math.min(.91,planar(p,target)*1.34)})
   assert(!solidAt(g.p.x,g.p.y,g.p.z,.28))
  }
  seconds(.38);assert(planar(g.p,to)<1.7)
 }
 const end=()=>{
  until(()=>g.net.stage==='break',141)
  assert.equal(results.length,0)
  assert(g.net.wait>2&&g.net.wait<=2.5)
  seconds(2);assert.equal(results.length,0)
  seconds(.7);assert.equal(results.length,1)
  const [r]=results
  assert.equal(r.scenario,scenario);assert.equal(r.side,side)
  assert.equal(r.winner,g.net.winner);assert.equal(r.reason,g.net.reason)
  assert.equal(r.players.length,scenario==='practice'?2:6)
  assert.equal(first.length,1);assert.equal(g.net.round,1)
  drill.advance(15);drill.stop();assert.equal(results.length,1)
  return r
 }
 return {g,drill,results,events,seconds,until,walk,end}
}

// Drive the local player with controls only, including an interrupted hold.
for(const target of [0,1]){
 const {g,walk,seconds,events,end}=session(0,'practice',125,24)
 assert(g.manage('pass'));seconds(.2)
 assert.equal(g.net.core.state,'drop')
 assert(g.interact());seconds(.2)
 assert.equal(g.net.core.carrier,0)
 walk(sites[target]);assert.equal(g.nearby()?.kind,'plant')
 seconds(1.25,{use:true});assert(g.net.core.progress>.25&&g.net.core.progress<.55)
 seconds(.2);assert.equal(g.net.core.progress,0)
 seconds(3.3,{use:true});assert.equal(g.net.core.site,target)
 assert.equal(g.net.core.state,'armed')
 const r=end()
 assert.equal(r.winner,0);assert.equal(r.players[0][6],1)
 assert.deepEqual(events.filter(e=>['armed','detonate','enemy'].includes(e.type)).map(e=>e.type),['armed','detonate'])
}

// Both possible sites must be reachable by the practice partner without
// teleporting or making any attack. The player performs the second interaction.
for(const [seed,destination] of [[1,0],[1024,1]]){
 const {g,drill,walk,seconds,events,end}=session(1,'practice',seed,144)
 let last={...g.foes[0]}
 for(let i=0;i<300&&g.net.core.state==='carry';i++){
  assert.equal(g.net.core.carrier,-1)
  assert.equal(g.net.core.progress,0)
  drill.advance(.1)
  assert(planar(last,g.foes[0])<.72)
  last={...g.foes[0]}
 }
 assert.equal(g.net.core.state,'armed');assert.equal(g.net.core.site,destination)
 walk(g.net.core)
 assert.equal(g.nearby()?.kind,'disarm')
 seconds(2,{use:true});assert(g.net.core.progress>.4&&g.net.core.progress<.62)
 seconds(2.2,{use:true})
 const r=end()
 assert.equal(r.winner,1);assert.equal(r.site,destination)
 assert.equal(r.players[0][6],1);assert.equal(r.players[1][6],1)
 assert.deepEqual(events.filter(e=>['armed','defused','enemy'].includes(e.type)).map(e=>e.type),['armed','defused'])
}

// All five bots are real simulated seats. They move and interact even if the
// human does nothing after handing the objective to a teammate.
for(const side of [0,1]){
 const {g,drill,seconds,events,end}=session(side,'match',1,60)
 assert.equal(g.foes.length,5)
 assert(g.foes.every(a=>a.player&&a.name.startsWith('模拟')))
 assert.equal(g.foes.filter(a=>a.friendly).length,2)
 const starts=g.foes.map(a=>({...a}))
 if(!side)assert(g.manage('pass'))
 seconds(6)
 assert(g.foes.every((a,i)=>planar(a,starts[i])>2))
 if(!side)assert(events.some(e=>e.text?.includes('已拾取爆破包')))
 assert(drill.gather());seconds(.2)
 assert(events.some(e=>e.text?.includes('请求集合')))
 const result=end()
 assert([0,1].includes(result.winner)&&result.reason)
 assert(events.some(e=>e.type==='enemy'))
 assert(result.players.some(row=>row[4]||row[6]))
 assert(result.players.every(row=>row[3]===1))
}

// Open the bag between the room's regular updates. No clock tick, queued
// command or local preview is needed for each edit to appear in the snapshot.
{
 const {g,drill,seconds,events}=session(0,'match',41)
 seconds(2+1/60)
 const before=()=>structuredClone([g.time,g.net.time,g.net.left,g.net.actors,g.net.players,
  g.foes.map(a=>[a.x,a.z,a.yaw,a.hp]),g.p.x,g.p.z,g.p.hp])
 const frozen=before(),packs=g.packs.length,gear=g.gear
 assert(g.manage('move',2,5))
 assert.deepEqual(g.bag,[1,1,0,0,0,3])
 assert(!g.manage('drop',5,1));assert.equal(g.bag[5],3)
 assert(g.manage('drop',5,3));assert.equal(g.packs.length,packs+1)
 assert.deepEqual(g.net.bag,[1,1,0,0,0,0])
 assert.equal(g.packs.at(-1).item,3)
 assert(g.manage('pass'));assert.equal(g.net.core.state,'drop')
 assert(!g.manage('pass'));assert.equal(g.nearby()?.kind,'recover')
 assert(g.install(0,0));assert.equal(gear[0],0)
 assert(g.install(0,-1));assert.equal(gear[0],-1)
 assert(g.install(1,2));assert(!g.install(1,4));assert(!g.install(1,'3'))
 assert(g.select(1,true));assert(g.select(0,true));assert(!g.select(10,true))
 assert.equal(g.net.kind,0);assert.equal(g.kind,0);assert.equal(g.p.swap,0)
 assert.deepEqual(g.net.gear,[-1,2,-1])
 assert.deepEqual(before(),frozen)
 seconds(.85)
 assert.equal(g.kind,0);assert.equal(g.p.swap,0)
 assert.equal(g.gear,gear);assert.deepEqual(gear,[-1,2,-1])
 assert.equal(g.bag[5],0);assert.equal(g.packs.length,packs+1)
 assert.equal(events.filter(e=>e.type==='putdown').length,1)
 assert.equal(events.filter(e=>e.type==='install').length,5)
 assert(g.select(1));assert(g.p.swap>0)
 seconds(.6);assert.equal(g.kind,1)
 drill.stop()
 assert(!g.manage('move',0,3)&&!g.install(1,-1)&&!g.select(2,true))
}
{
 const {g,drill,results}=session(0,'practice',4)
 const {time,frame}=g.net
 drill.advance(0);drill.advance(-1);assert.equal(g.net.time,time)
 drill.stop();drill.stop();drill.advance(162,{use:true})
 assert.equal(g.net.frame,frame);assert.equal(results.length,0)
 assert(!drill.game&&!drill.gather())
}
console.log('PASS offline Greywater, both sites and sides, handoff, interrupted hold, 3v3, paused inventory and workshop, one round and early exit')
