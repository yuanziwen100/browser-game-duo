import {validCore} from './demolition.js'
import {POCKETS,MAX_PACKS,wearable} from '../inventory.js'
import {models} from '../layout.js'
import {actorFields} from './server.js'
import {signals,validRow,bounded,tuple} from './rules.js'
import {damp,planar,wrap,clamp} from '../math.js'
const fields=new Set('step rung enemy jump land shot hit alert station loot install swap reload ready leader reminder message resume damage climb pickup putdown pulse pulseThrow swing heal armed defused detonate'.split(' '))
const messageOk=v=>typeof v==='string'&&v.length<100
const number=v=>Number.isFinite(v)&&Math.abs(v)<1e7
const point=v=>v&&[v.x,v.y,v.z].every(number)
function validCue(e){
 if(!fields.has(e?.type))return false
 switch(e.type){
  case 'pickup':case 'putdown':return wearable(e.id)
  case 'detonate':return point(e.at)
  case 'pulse':return point(e.at)&&number(e.radius)&&e.radius>0&&e.radius<12
  case 'swing':case 'pulseThrow':return !e.foe||point(e.foe)
  case 'message':return messageOk(e.text)
  case 'loot':return bounded(e.id,0,5)
  case 'station':return bounded(e.id,0,1)
  case 'shot':return point(e.end)&&number(e.amp)&&number(e.dirRoll)&&number(e.dist)&&bounded(e.kind,0,models.length-1)
  case 'hit':return point(e.at)&&point(e.foe)&&number(e.amount)
  case 'enemy':return point(e.foe)&&point(e.start)&&point(e.end)&&number(e.distance)&&number(e.foe.yaw)
  case 'damage':return point(e.foe)
  case 'reload':return number(e.duration)
  case 'rung':return number(e.index)
  default:return true
 }
}
export function validState(m,self){
 if(m.self!==self||!bounded(m.team,0,1)||!bounded(m.frame,1,1e9)||!bounded(m.period,1,1e8)||
    !['active','ready','break'].includes(m.stage)||!['relay','story','bomb'].includes(m.mode)||(m.mode==='bomb'?!validCore(m.core):m.core!=null)||
    !Array.isArray(m.players)||m.players.length>10||!m.players.every(validRow)||!messageOk(m.reason)||
    !Array.isArray(m.actors)||m.actors.length>56||!m.actors.every(a=>tuple(a,actorFields.length)&&bounded(a[4],0,3)&&
      bounded(a.at(-3),0,2)&&bounded(a.at(-2),0,3)&&a.at(-1)>=0&&a.at(-1)<=1.21)||
    !bounded(m.kind,0,models.length-1)||!tuple(m.gear,3)||!m.gear.every((i,k)=>i===-1||bounded(i,2*k,2*k+1))||
    !Array.isArray(m.bag)||m.bag.length!==POCKETS||!m.bag.every(i=>i===0||wearable(i))||
    !Array.isArray(m.packs)||m.packs.length>MAX_PACKS||!m.packs.every(a=>tuple(a,5)&&bounded(a[0],0,MAX_PACKS-1)&&wearable(a[4]))||
    !Array.isArray(m.orbs)||m.orbs.length>30||!m.orbs.every(a=>Array.isArray(a)&&a.length===5&&bounded(a[0],0,100000999)&&tuple(a.slice(1),4)&&a[4]>=0&&a[4]<=1)||
    !Array.isArray(m.owned)||m.owned.length!==6||!m.owned.every(i=>typeof i==='boolean')||
    !Array.isArray(m.order)||m.order.length>2||!m.order.every(i=>i===0||i===1)||
    !Array.isArray(m.flags)||m.flags.length!==2||!m.flags.every(i=>typeof i==='boolean')||
    !Array.isArray(m.ammo)||m.ammo.length!==models.length||!m.ammo.every(i=>number(i?.count)&&number(i.reserve))||
    !tuple(m.wins,2)||!bounded(m.beacon,-1,2)||!bounded(m.owner,-1,1)||!bounded(m.winner,-1,1)||
    ![m.left,m.time,m.combat,m.round,m.wait,m.hold,m.pause,m.revive,m.spawn].every(number)||
    !m.score||!['casts','hits','kills','deaths','critical','streak'].every(k=>number(m.score[k]))||
    !Array.isArray(m.events)||m.events.length>64||!m.events.every(validCue))return false
 if(!m.p||!point(m.p)||!bounded(m.p.tool,0,2)||!bounded(m.p.action,0,3)||!number(m.p.actionT)||m.p.actionT<0||m.p.actionT>1.21||!Object.entries(m.p).every(([k,v])=>k==='climb'||v===null||typeof v==='boolean'||number(v)))return false
 const c=m.p.climb
 if(c&&(!point(c.from)||!point(c.to)||!['ladder','vault','mantle'].includes(c.kind)||![c.weight,c.grip,c.t,c.elapsed,c.duration,c.nx,c.nz,c.top,c.x,c.z].every(number)))return false
 return !m.order.length||m.order.length!==2||m.actors.some(row=>row[4]===3)
}
const lerpKeys=['x','y','z','vx','vz','phase','walk','ready','crouch','lean','elevation','climbing']
function actor(a,existing,team,rows){
 const row=Object.fromEntries(actorFields.map((key,i)=>[key,a[i]]))
 row.big=row.kind===3;row.dead=!!(row.flags&1);row.active=!!(row.flags&2)
 row.player=!!(row.flags&4);row.friendly=row.player&&row.team===team
 if(row.player)row.name=rows.find(slot=>slot[0]===row.id-1000)?.[1]||'队员'
 if(existing&&existing.kind===row.kind&&planar(existing,row)<1.34){
  const interp={yaw:existing.yaw}
  for(const k of lerpKeys)interp[k]=existing[k]
  Object.assign(existing,row,interp);existing.target=row;return existing
 }
 return row
}
export function replica(g,send,respond,rtt,clock=()=>performance.now()){
 let serial=0,next=0,frame=0,last=0,spawn=-1
 let previous=0
 const commands=[],actors=new Map(),delta={x:0,z:0}
 function event(name,...args){
  if(!g.net||g.net.stage!=='active'||g.net.pause||g.p.hp<=0||commands.length>4)return false
  commands.push([name,...args]);return true
 }
 g.manage=(name,a,b)=>['tool','drop','move','heal','pass'].includes(name)&&event(name,a,b)
 g.interact=()=>event('use')
 g.reload=()=>event('reload')
 g.jump=()=>event('jump')
 g.duck=()=>event('low')
 g.select=(id,instant=false)=>{
  if(id===g.kind)return g.p.tool?event('tool',0):false
  if(!event('swap',id))return false
  if(instant){g.kind=id;g.sync()}
  return true
 }
 g.install=(slot,id)=>{
  if(!event('equip',slot,id))return false
  g.gear[slot]=id;g.sync();return true
 }
 function receive(m){
  if(m.frame<=frame)return
  const first=!frame||spawn!==m.spawn
  frame=m.frame;last=clock();spawn=m.spawn
  g.net={...m,beacon:signals[m.beacon],ping:rtt(),now:last}
  g.time=m.time;g.combat=m.combat;g.flags=m.flags;g.order=m.order;g.kind=m.kind
  Object.assign(g.owned,m.owned);Object.assign(g.gear,m.gear);g.ammo=m.ammo
  if(g.track>=0&&g.owned[g.track])g.track=-1
  g.bag=m.bag
  g.packs=m.packs.map(([id,x,y,z,item])=>({id,x,y,z,item,active:true}))
  const before=new Map(g.orbs.map(o=>[o.id,o]))
  g.orbs=m.orbs.map(([id,x,y,z,life])=>{
   const prev=before.get(id)
   return prev?{...prev,target:{x,y,z,life}}:{id,x,y,z,life}
  })
  g.score=m.score
  const p=g.p,src=m.p,old={...p}
  const snap=first||!!src.climb||!!p.climb||src.hp<=0||planar(src,p)>1.7
  for(const k of Object.keys(p))if(Object.hasOwn(src,k)&&!['yaw','pitch'].includes(k))p[k]=src[k]
  if(first){p.yaw=src.yaw;p.pitch=src.pitch}
  if(!snap){
   p.x=old.x;p.z=old.z
   const delay=clamp((rtt()*.5+10)/1000,.005,.111)
   delta.x=src.x+src.vx*delay-old.x;delta.z=src.z+src.vz*delay-old.z
   if(src.grounded&&old.grounded&&Math.abs(old.y-src.y)<.05){
    p.lean=old.lean;p.eye=old.eye;p.step=old.step;p.pace=old.pace
   }
  }else delta.x=delta.z=0
  g.sync()
  const keep=new Set(),values=[]
  for(let row of m.actors){
   if(row[0]===1000+m.self)continue
   const v=actor(row,actors.get(row[0]),m.team,m.players)
   keep.add(v.id);actors.set(v.id,v);values.push(v)
  }
  for(let id of actors.keys())if(!keep.has(id))actors.delete(id)
  g.foes=values;g.boss=values.find(e=>e.big)||null
  for(let e of m.events)respond(e)
 }
 function advance(dt,inputs){
  if(!g.net)return
  const n=g.net,p=g.p
  const moving=inputs||{},play=n.stage==='active'&&!n.pause&&p.hp>0
  const bits=(moving.run?1:0)+(moving.aim?2:0)+(moving.fire?4:0)+(moving.touch?8:0)+(moving.use?16:0)
  const axes=[moving.mx||0,moving.mz||0,wrap(p.yaw),p.pitch,bits,moving.lean||0]
  const now=clock()
  if(now>=next||commands.length||bits!==previous){
   next=now+28;previous=bits;send({t:'input',period:n.period,seq:++serial,axes,cmd:commands.splice(0)})
  }
  n.ping=rtt();n.delay=Math.max(0,(now-last)/1000)
  if(n.stage==='active'&&!n.pause)g.time=n.time+Math.min(n.delay,.15)
  if(play&&!p.climb&&n.delay<.28){
   const k=1-Math.exp(-24*dt)
   p.x+=delta.x*k;p.z+=delta.z*k;delta.x*=1-k;delta.z*=1-k
   // Only predict local motion. All interactions and score changes come from the owner.
   const steps=Math.ceil(dt*90)
   for(let i=0;i<steps;i++)g.move(dt/steps,moving)
  }
  for(const o of g.orbs)if(o.target){
   for(const k of ['x','y','z','life'])o[k]=damp(o[k],o.target[k],38,dt)
  }
  if(play&&p.action)p.actionT=Math.max(0,p.actionT-dt)
  for(let o of actors.values()){
   const a=o.target;if(!a)continue
   o.yaw+=wrap(a.yaw-o.yaw)*(1-Math.exp(-28*dt))
   for(const k of lerpKeys)o[k]=Math.abs(o[k]-a[k])>3?a[k]:damp(o[k],a[k],27,dt)
  }
 }
 return {receive,advance,command:event}
}
