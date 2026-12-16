// Game-only objective. The chamber has one token, two painted zones, a
// progress bar per interaction and a fictional pulse at the end of the round.
import {sites,berths} from '../harbor-layout.js'
import {planar,clamp} from '../math.js'
import {solidAt,clear,supportAt} from '../layout.js'
import {bounded} from './rules.js'
export const ROUND_TIME=105,ARM_TIME=3,DISARM_TIME=4,CORE_TIME=32
const living=s=>s.link!==null&&s.game?.p.hp>0
const off=b=>{b.user=-1;b.progress=0}
export const isArmed=b=>b?.state==='armed'
export const role=(b,team)=>team===b.attack?'进攻方':'防守方'
export function newCore(room){
 const attack=Math.floor((room.round-1)/4)%2
 const seats=room.live.filter(s=>s.team===attack)
 const seat=seats[(room.round-1)%seats.length]
 return {attack,carrier:seat.id,state:'carry',x:0,y:0,z:0,site:-1,progress:0,user:-1,clock:CORE_TIME}
}
export function validCore(b){
 return !!b&&bounded(b.attack,0,1)&&bounded(b.carrier,-1,100000)&&bounded(b.user,-1,100000)&&
  bounded(b.site,-1,1)&&['carry','drop','armed','defused','detonated'].includes(b.state)&&
  [b.x,b.y,b.z,b.progress,b.clock].every(Number.isFinite)&&Math.abs(b.x)<200&&Math.abs(b.z)<60&&Math.abs(b.y)<12&&
  b.clock>=0&&b.clock<=CORE_TIME&&b.progress>=0&&b.progress<=1&&
  ((b.state==='carry'||b.state==='drop')?b.site===-1:b.site>=0)&&
  (b.state==='carry'||b.carrier===-1)&&(b.state==='carry'||b.x>84)
}
export function visibleCore(room,s){
 const b=room.core
 const out={...b,clock:Math.ceil(b.clock*1000)/1000,progress:Math.round(b.progress*1000)/1000}
 if(b.state==='carry'||b.state==='drop'){
  if(s.team!==b.attack)Object.assign(out,{carrier:-1,user:-1,progress:0,x:0,y:0,z:0,state:'carry'})
 }else if(s.team===b.attack)off(out)
 return out
}
export function goalFor(b,p,team,id,eye){
 if(!b||!p.grounded||p.hp<=0||p.climb||p.action)return null
 if(b.attack===team&&b.state==='carry'&&b.carrier===id&&Math.abs(p.y)<.08){
  const site=sites.findIndex(o=>planar(p,o)<=o.radius)
  if(site>=0)return {kind:'plant',o:sites[site],id:site,d:planar(p,sites[site])}
 }
 if(b.state==='drop'&&team===b.attack||isArmed(b)&&team!==b.attack){
  const distance=planar(p,b)
  if(distance<2.12&&Math.abs(p.y-b.y)<1.18&&clear(eye,{x:b.x,y:b.y+.28,z:b.z},.095))
   return {kind:b.state==='drop'?'recover':'disarm',o:b,id:b.site,d:distance}
 }
 return null
}
export function dropCore(room,s,voluntary=false){
 const b=room.core
 if(!b||b.state!=='carry'||b.carrier!==s.id)return false
 const p=s.game.p
 if(voluntary&&(!living(s)||!p.grounded||p.climb||b.user!==-1))return false
 let at
 for(const r of voluntary?[1.35,1,.45,0]:[0,.42,.8,1.3,1.85,2.5]){
  for(let n=0;n<(r?12:1);n++){
   const dir=p.yaw+n*Math.PI/6,x=p.x-Math.sin(dir)*r,z=p.z-Math.cos(dir)*r
   const y=supportAt(x,p.y,z,.09)
   if(solidAt(x,y,z,.24,.65)||y>2.05||Math.abs(y-p.y)>3.2)continue
   if(!clear(s.game.eye,{x,y:y+.24,z},.06))continue
   at={x,y,z};break
  }
  if(at)break
 }
 if(!at&&voluntary)return false
 Object.assign(b,at||berths[0][0],{carrier:-1,state:'drop'});off(b)
 for(const seat of room.live)if(seat.team===b.attack)room.push(seat,{type:'message',text:'爆破包已掉落，请队友接手'})
 return true
}
export function recoverCore(room,s){
 const b=room.core,p=s.game.p
 if(goalFor(b,p,s.team,s.id,s.game.eye)?.kind!=='recover')return false
 Object.assign(b,{carrier:s.id,state:'carry',x:0,y:0,z:0})
 for(const seat of room.live)if(seat.team===b.attack)room.push(seat,{type:'message',text:s.name+' 已拾取爆破包'})
 return true
}
export function resolveCore(room,dt){
 const b=room.core,armed=isArmed(b),byId=id=>room.seats.find(s=>s.id===id)
 const attacker=b.attack,defender=1-attacker
 let present=[0,0]
 for(const s of room.live)if(living(s))present[s.team]++
 if(!present[defender])return {winner:attacker,reason:'防守方全员出局'}
 if(!armed&&!present[attacker])return {winner:defender,reason:'进攻方全员出局'}
 if(armed)b.clock=Math.max(0,b.clock-dt)
 else room.left=Math.max(0,room.left-dt)
 if(armed&&b.clock<=1e-8){
  b.state='detonated';off(b);room.all({type:'detonate',at:{x:b.x,y:b.y,z:b.z}})
  return {winner:attacker,reason:sites[b.site].code+' 点爆破完成'}
 }
 if(!armed&&room.left<=1e-8)return {winner:defender,reason:'回合结束，进攻方未下包'}
 const attempt=s=>{
  if(!living(s)||!s.input.use||room.clock-s.active>.43||s.input.fire)return
  const g=s.game,p=g.p
  if(p.reload||p.swap||p.speed>.55)return
  const goal=goalFor(b,p,s.team,s.id,g.eye)
  if(goal?.kind==='plant'||goal?.kind==='disarm')return goal
 }
 const working=byId(b.user)
 let s=working&&attempt(working)?working:null
 if(!s){
  off(b)
  s=room.live.find(attempt)
 }
 if(!s)return
 b.user=s.id
 b.progress=clamp(b.progress+dt/(armed?DISARM_TIME:ARM_TIME))
 if(b.progress<1-1e-8)return
 s.captures++
 off(b)
 if(armed){
  b.state='defused';room.all({type:'defused'})
  return {winner:defender,reason:sites[b.site].code+' 点拆包成功'}
 }
 const p=s.game.p
 Object.assign(b,{carrier:-1,state:'armed',site:attempt(s).id,x:p.x,y:p.y,z:p.z,clock:CORE_TIME})
 room.all({type:'armed'})
 room.broadcast(sites[b.site].code+' 点已下包')
}
