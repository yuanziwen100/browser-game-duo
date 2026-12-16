// An in-process, one-round room. Simulated seats submit the same movement
// and interaction packets as a guest. Only Server can change the outcome.
import {Server} from './server.js'
import {replica} from './replica.js'
import {version,INTERVAL,bounded} from './rules.js'
import {goalFor,dropCore} from './demolition.js'
import {harborPath} from './drill-path.js'
import {sites,berths,portPoint} from '../harbor-layout.js'
import {clear,models} from '../layout.js'
import {planar,targetYaw,random,clamp,wrap} from '../math.js'

const step=1/60,review=2.5
const names=['你','模拟林舟','模拟小禾','模拟海岚','模拟青石','模拟白鹭']
const copy=data=>typeof structuredClone==='function'?structuredClone(data):JSON.parse(JSON.stringify(data))
const position=s=>s.game.p
const living=s=>position(s).hp>0
const byDistance=(a,b,to)=>planar(position(a),to)-planar(position(b),to)||a.id-b.id
const offset=(p,x,z)=>({x:p.x+x,z:p.z+z})

function navigate(bot,to,players,now){
 const p=position(bot.seat)
 if(!to||planar(p,to)<.51){bot.path=[];return {dx:0,dz:0}}
 const switched=!bot.goal||planar(bot.goal,to)>1.05
 if(switched||now>=bot.check){
  const stalled=!switched&&bot.mark&&planar(p,bot.mark)<.28
  if(switched||stalled||!bot.path.length){
   const avoid=stalled?players.filter(s=>s!==bot.seat&&living(s)&&planar(p,position(s))<2).map(position):[]
   bot.path=harborPath(p,to,avoid)
   if(!bot.path.length&&avoid.length)bot.path=harborPath(p,to)
   bot.goal={x:to.x,z:to.z}
  }
  bot.mark={x:p.x,z:p.z};bot.check=now+.78
 }
 while(bot.path.length>1&&planar(bot.path[0],p)<.43)bot.path.shift()
 const next=bot.path[0]||to,d=planar(next,p)
 const gain=Math.min(bot.speed,d*1.4)/Math.max(d,.01)
 return {dx:(next.x-p.x)*gain,dz:(next.z-p.z)*gain}
}

function objective(bot,room,practice,site,regroup){
 const s=bot.seat,p=position(s),core=room.core,now=room.elapsed
 const attack=core.attack===s.team,carrier=core.carrier===s.id
 const goal=goalFor(core,p,s.team,s.id,s.game.eye)
 if(practice){
  if(!attack)return {}
  if(core.state==='armed')return {to:berths[0][0]}
  return goal?.kind==='plant'&&goal.d<2.8?{hold:true}:{to:sites[site]}
 }
 const human=room.seats[0]
 if(attack&&core.state==='drop'){
  const nearest=room.seats.filter(a=>a.team===s.team&&a.id&&living(a)).sort((a,b)=>byDistance(a,b,core))[0]
  if(nearest===s)return goal?.kind==='recover'?{recover:true}:{to:core}
 }
 if(!attack&&core.state==='armed'){
  // Leave a nearby player the interaction. Help if time runs short or
  // the player steps away, and let the current user finish uninterrupted.
  const helpers=room.seats.filter(a=>a.team===s.team&&a.id&&living(a)).sort((a,b)=>byDistance(a,b,core))
  const playerNear=human.team===s.team&&living(human)&&planar(position(human),core)<4.8
  const designated=core.user>=0?core.user===s.id:helpers[0]===s&&(!playerNear||core.clock<8)
  if(designated)return goal?.kind==='disarm'?{hold:true}:{to:core}
 }
 if(carrier){
  if(goal?.kind==='plant'&&(goal.d<2.65||p.speed<.3))return {hold:true}
  return {to:sites[site]}
 }
 if(regroup>now&&human.team===s.team&&living(human)&&core.state!=='armed')
  return {to:offset(position(human),s.index===1?-1.15:1.15,1.15)}
 let point
 if(core.state==='armed')point=sites[core.site]
 else if(attack){
  const lead=room.seats.find(a=>a.id===core.carrier)
  point=lead&&sites.find(o=>planar(position(lead),o)<27)||sites[site]
 }else{
  // Before activation, defenders only know the public locations. They
  // cannot read the other team's private destination or dropped token.
  if(s.index===0&&now<15)return {to:portPoint(0,-9)}
  point=sites[(s.index+Math.floor(now/23))%2]
 }
 const drift=Math.floor(now/5.6+s.id)%2?1:-1
 return {to:offset(point,(s.index-1)*2.75,attack?2.4+drift*1.6:-2.1+drift*1.2)}
}

function command(bot,room,practice,site,regroup,rnd,level){
 const s=bot.seat,p=position(s),now=room.elapsed
 const send=(axes,cmd=[])=>room.receive(s.link,{t:'input',period:room.period,seq:++bot.seq,axes,cmd})
 const idle=[0,0,p.yaw,p.pitch,0,0]
 if(!living(s)||now<bot.start)return send(idle)
 const job=objective(bot,room,practice,site,regroup)
 if(job.hold)return send([0,0,p.yaw,p.pitch,16,0])
 if(job.recover)return send(idle,[['use']])
 const {dx,dz}=navigate(bot,job.to,room.seats,now)
 let look=dx||dz?Math.atan2(-dx,-dz):p.yaw,pitch=-.025,action=0
 if(!practice){
  // Only react to visible avatars. A slow turn and an imperfect, intermittent
  // button press give beginners time to move. All hits use normal game rules.
  let other=null,distance=19
  for(const a of room.seats){
   if(s.team===a.team||!living(a))continue
   const q=position(a),d=planar(p,q)
   if(d>=distance||!clear(s.game.eye,a.game.eye))continue
   other=a;distance=d
  }
  if(other){
   const q=position(other)
   if(bot.focus!==other.id){
    bot.focus=other.id;bot.next=now+.6+rnd()*.5+(other.id===0?.7:0)
   }
   look=targetYaw(p,q)
   pitch=Math.atan2(q.y+1.1-p.eye,distance)
   if(now>=bot.next&&Math.abs(wrap(look-p.yaw))<.14){
    const difficulty=[1.35,1,.8][level]
    const scatter=(other.id===0?.93:.67)*difficulty
    look+=Math.atan2((rnd()*2-1)*scatter,distance)
    action=4;bot.next=now+(.69+rnd()*.53)*difficulty
   }
  }else bot.focus=-1
 }
 const yaw=wrap(p.yaw+clamp(wrap(look-p.yaw),-.39,.39))
 const c=Math.cos(yaw),sn=Math.sin(yaw)
 send([c*dx-sn*dz,-sn*dx-c*dz,yaw,pitch,action,0])
}

export function training({side=0,scenario='practice',settings={},respond=()=>{},begin,finish=()=>{},seed=Math.random()*2**32}){
 const practice=scenario==='practice'
 if(![0,1].includes(side)||!practice&&scenario!=='match')throw Error('无效的演练场景')
 const rnd=random(seed),site=rnd()<.5?0:1,bots=[]
 let game,client,balance=0,regroup=0,result=null,until=Infinity,active=true
 let room=new Server({mode:'bomb',level:settings.level},(id,message)=>{
  if(id!==0||message.t!=='state'||!active)return
  // A local message needs the same value semantics as a Worker message.
  const m=copy(message)
  if(!client){
   game=begin(m,true)
   game.training={side,scenario};game.mode='bomb'
   client=replica(game,packet=>room.receive(0,packet),respond,()=>0,()=>room.clock*1000)
   // The offline menus freeze advance(). Apply an edit to the host's Mission
   // once, without running a tick, then refresh the same view the HUD uses.
   game.manage=(name,a,b)=>edit(s=>name==='pass'?dropCore(room,s,true):s.game.manage(name,a,b))
   game.install=(slot,id)=>bounded(slot,0,2)&&bounded(id,-1,5)&&edit(s=>s.game.install(slot,id),true)
   game.select=(id,instant=false)=>bounded(id,0,models.length-1)&&edit(s=>s.game.select(id,instant),instant)
  }
  if(m.stage==='break'){
   m.wait=Math.max(0,m.wait-(INTERVAL-review))
   if(!result){
    until=room.clock+review
    result={winner:m.winner,reason:m.reason,side,scenario,score:m.score,players:m.players,site:m.core.site,time:m.time}
   }
  }
  client.receive(m)
 })
 for(let id=0;id<(practice?2:6);id++){
  room.add(id)
  room.receive(id,{t:'hello',v:version,key:id.toString(16).padStart(24,'0'),name:names[id],kind:id?id%2:settings.kind})
 }
 if(side===1)for(const s of room.live)room.receive(s.link,{t:'side'})
 room.receive(0,{t:'begin'})
 for(const seat of room.live.slice(1))bots.push({
  seat,seq:0,path:[],check:0,focus:-1,start:.25+seat.index*.64+rnd()*.45,speed:.77+rnd()*.17
 })
 function edit(change,workshop=false){
  if(!active||room.paused||room.stage!=='active'&&!(workshop&&room.stage==='ready'))return false
  const seat=room.links.get(0)
  if(!living(seat))return false
  const changed=change(seat)
  if(changed||seat.events.length)room.publish()
  return changed
 }
 function stop(){
  active=false;bots.length=0;room=null;client=null;game=null
 }
 function advance(dt,inputs={}){
  if(!active||!Number.isFinite(dt)||dt<=0)return
  const tick=room.tick
  balance+=dt
  while(active&&balance+1e-10>=step){
   balance-=step
   client.advance(step,inputs)
   if(room.stage==='active'&&room.tick%5===0)
    for(const bot of bots)command(bot,room,practice,site,regroup,rnd,room.level)
   room.step(step)
   if(active&&room.clock+1e-8>=until){
    stop();finish(result)
   }
  }
  // Server normally publishes every third tick. Keep the local view current
  // even between those ticks so a paused edit cannot reveal deferred motion.
  if(active&&tick!==room.tick&&room.tick%3!==0)room.publish()
 }
 function gather(){
  if(!active||!client.command('ping'))return false
  regroup=room.elapsed+5
  return true
 }
 return {advance,gather,stop,get game(){return game}}
}
