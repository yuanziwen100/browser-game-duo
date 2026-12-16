import assert from 'node:assert/strict'
import {validState} from '../src/net/replica.js'
import {Server} from '../src/net/server.js'
import {signals,extermination,checkWinLimit,victory,version,alias} from '../src/net/rules.js'
import {solidAt,stations,gate} from '../src/layout.js'
import {planar} from '../src/math.js'

assert.equal(checkWinLimit([4,4]),-1)
assert.equal(checkWinLimit([5,4]),0)
assert.equal(checkWinLimit([4,5],5,2),-1)
assert.equal(checkWinLimit([0,7],0),-1)
assert.equal(extermination([0,1],[0,1]),null)
assert.equal(extermination([1,1],[0,0]).winner,-1)
assert.equal(victory({stage:'active',left:0,owner:1,hold:3},[1,2],[1,2]).winner,1)
for(let s of signals)assert(!solidAt(s.x,0,s.z,.45))
assert.equal(alias('<img/ 雨 🥕a>v'), 'img雨av')
const hello=n=>({t:'hello',name:'D'+n,key:n.toString(16).padStart(24,'0'),kind:0,v:version})
function launch(mode,n=2){
 const packets=new Map,notices=[],dropped=[];let seq=1,largest=0
 const a=new Server({mode,level:0},(id,p)=>{
  if(p.t==='state'){
   assert(validState(p,p.self),'invalid game state '+p.events.map(e=>e.type))
   largest=Math.max(largest,Buffer.byteLength(JSON.stringify(p)))
   assert(largest<=65536)
   for(const cue of p.events)notices.push([id,cue.type])
  }
  packets.set(id,p)
 },link=>dropped.push(link))
 function input(link,axes=[0,0,0,0,0,0],cmd=[]){a.receive(link,{t:'input',period:a.period,seq:++seq,axes,cmd})}
 function run(t){for(let i=0;i<Math.ceil(t*60);i++){
   if(i%180===0)for(let p of a.live)a.receive(p.link,{t:'ping',time:0})
   a.step(1/60)
 }}
 for(let j=0;j<n;j++){a.add(j);a.receive(j,hello(j))}
 assert(a.canBegin)
 a.receive(1,{t:'begin'});assert.equal(a.stage,'lobby')
 a.receive(0,{t:'begin'});assert.equal(a.stage,'ready')
 run(3.2);assert.equal(a.stage,'active')
 return {a,run,input,packets,dropped,notices,get peak(){return largest}}
}
{
 let d=launch('relay',10),{a,run,input,packets,dropped}=d
 assert.deepEqual(a.live.map(x=>x.team),[0,1,0,1,0,1,0,1,0,1])
 assert.equal(new Set(a.live.map(s=>s.game.p.x+','+s.game.p.z)).size,10)
 for(let i=0;i<10;i++)assert.equal(packets.get(i).actors.length,10)
 a.add(44);a.receive(44,hello(44));assert(dropped.includes(44))
 const s=a.live[1],f=s.game.p
 input(1,[3,4,0,0,0,3]);run(.1);assert(f.z<-23&&f.x>0&&f.lean>0)
 const x=f.x;run(1.8);assert(f.x<x+3)
 a.remove(1);run(.2);assert.equal(a.live.length,9);a.add(20);a.receive(20,hello(1))
 assert.equal(a.links.get(20),s);assert.equal(a.live.length,10)
 assert.equal(f.hp,100);assert.equal(f.y,0)
 console.log('PASS 10 seats, rejected extra, input clamping, inactive timeout, resume',d.peak)
}
{
 let d=launch('relay'),{a,run,input,packets,notices}=d
 for(let i=0;i<5;i++){
  const s=a.seats[0],p=s.game.p
  assert.equal(p.z,i===4?-23:26.4,'switch ends after four')
  assert.equal(s.seq,-1)
  a.receive(0,{t:'input',period:a.period-1,seq:9999,axes:[1,1,1,1,0,1]})
  assert.equal(s.seq,-1,'previous round input discarded')
  a.receive(0,{t:'input',period:a.period,seq:1,axes:[0,0,0,0,0,0]})
  assert.equal(s.seq,1,'next round starts with serial 1')
  Object.assign(p,{x:a.beacon.x,z:a.beacon.z})
  input(0,undefined,[['use']]);run(.2);assert.equal(a.owner,0)
  if(!i){
   const f=a.seats[1].game.p
   Object.assign(f,{x:p.x+.1,z:p.z+.5});run(.2);let held=a.hold;assert(a.contested);run(.8);assert.equal(a.hold,held)
   input(1,undefined,[['use']]);run(.1);assert.equal(a.owner,1)
   Object.assign(f,{x:0,z:-23});input(0,undefined,[['use']]);run(.1);assert.equal(a.owner,0)
  }
  run(12.01);assert.equal(a.points[0],i+1);assert.equal(a.stage,'break')
  assert.deepEqual(packets.get(0).wins,packets.get(1).wins)
  run(i===4?4.12:7.21)
 }
 assert.equal(a.stage,'end');assert.equal(a.winner,0)
 a.receive(0,{t:'begin'});assert.equal(a.round,1);assert.deepEqual(a.points,[0,0])
 run(3.2);a.remove(1);run(.5);assert(a.paused)
 a.add(5);a.receive(5,hello(1));run(.4);assert(!a.paused)
 a.remove(5);run(28);assert.equal(a.stage,'lobby')
 console.log('PASS contested relay, 5 rounds, score, side change, rematch and 27s hold')
}
{
 const {a,run,input,notices,packets}=launch('relay')
 Object.assign(a.seats[1].game.p,{x:0,z:22.3,y:0})
 for(let i=0;i<9&&a.stage==='active';i++){
  input(0,[0,0,0,-.09,4,0]);run(.12)
 }
 assert.equal(a.winner,-1)
 assert.equal(a.roundWinner,0);assert.equal(a.stage,'break');assert.equal(a.seats[0].kills,1)
 assert(notices.some(x=>x[0]===1&&x[1]==='damage'));assert.equal(packets.get(1).p.hp,0)
 console.log('PASS cross-client interaction and round elimination')
}
{
 const d=launch('story',4),{a,run,input,packets}=d
 assert(a.seats.every(s=>s.game.foes===a.world.foes))
 assert.equal(a.world.foes.length,33)
 input(0,undefined,[['use']]);run(.1);assert(a.seats[0].game.owned[0])
 for(let s of a.live)s.game.p.safe=1e4
 // Move the guests beside each of the real records, then use the same action as the game.
 for(let j of [1,0]){
  let user=a.seats[1+j],o=stations[j]
  Object.assign(user.game.p,{x:o.x,z:o.z+1.3})
  input(user.link,undefined,[['use']]);run(.12)
  assert(a.live.every(s=>s.game.flags[j]));assert(a.live.every(s=>s.game.foes.length===a.world.foes.length))
 }
 assert.equal(a.world.foes.length,41)
 for(let s of a.live)assert.equal(s.game.boss,a.world.boss)
 const q=a.seats[3].game;q.p.safe=0;q.hurt(500,a.world.foes[0]);assert.equal(q.state,'lost')
 run(5.3);assert.equal(q.state,'live');assert.equal(q.p.hp,100)
 Object.assign(a.world.boss,{hp:0,dead:true,down:a.elapsed})
 Object.assign(q.p,{x:0,z:gate.z-1.35});input(3,undefined,[['use']]);run(.1);assert.equal(a.stage,'active')
 for(let p of a.live)Object.assign(p.game.p,{x:0,z:gate.z-1.35})
 input(1,undefined,[['use']]);run(.1);assert.equal(a.stage,'end');assert.equal(a.winner,0)
 assert.equal(packets.get(0).stage,'end');assert.equal(packets.get(3).stage,'end')
 console.log('PASS 4-player shared story, ordering, progress, recovery, group exit',d.peak)
}
