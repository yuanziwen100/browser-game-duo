// A slot is either empty, a single pulse or a single recovery patch. Static and
// dropped supplies share this format. Only the solo simulation or room owner
// can move an item between the floor, a pocket and an action.
import {clear,worldRay,solidAt,inBounds,supportAt} from './layout.js'
import {clamp,dist,facing,planar,v3} from './math.js'

export const PULSE=1, CLUB=2, PATCH=3, POCKETS=6, MAX_PACKS=80
export const names=['','涟漪手雷','回潮短棍','恢复包']
export const durations=[0,.6,.46,1.2]
export const wearable=id=>id===PULSE||id===PATCH
export const slot=id=>Number.isInteger(id)&&id>=0&&id<POCKETS
export const countIn=(bag,item)=>bag.reduce((n,id)=>n+(id===item),0)
export function supplyPoints(){
 return [
  [1.8,22.55,PULSE],[-1.8,20.5,PATCH],[-1.2,9,PATCH],[3.75,7.25,PULSE],
  [12.2,8,PULSE],[10.7,-3.2,PATCH],[-11.37,-2.21,PULSE],[-6.65,8.05,PATCH],
  [-19.2,-4.13,PATCH],[-17,-29,PULSE],[31,-28.5,PATCH],[28.8,4.9,PULSE],
  [2,-21.68,PULSE],[5.5,-25.64,PATCH],[-.86,-9.75,PULSE],[6,-14,PATCH],
  [10.5,-16.29,PULSE],[-16.4,14.75,PULSE],[23.75,20,PATCH]
 ].map(([x,z,item],id)=>({id,x,y:0,z,item,active:true}))
}
export function startBag(g){
 g.bag=[PULSE,PULSE,PATCH,0,0,0];g.packs=supplyPoints();g.orbs=[]
 g.orbSerial=0
}
export function resetAction(p){
 Object.assign(p,{tool:0,action:0,actionT:0,actionSlot:-1,actionDone:false,waitRelease:false})
}
const message=(g,text)=>{g.emit({type:'message',text});return false}
const allowed=g=>g.state==='live'&&g.p.hp>0&&!g.p.climb&&!g.p.action
function available(g,at,item){
 if(!slot(at)||g.bag[at]!==item||!wearable(item))return false
 return true
}
export function nearbyPack(g){
 let best=null,range=2.05
 for(const o of g.packs){
  if(!o.active||Math.abs(g.p.y-o.y)>1.25)continue
  const d=planar(g.p,o)
  if(d>range||!clear(g.eye,v3(o.x,o.y+.24,o.z),.07))continue
  best={kind:'pack',id:o.id,o,d};range=d
 }
 return best
}
export function takePack(g,o){
 if(!allowed(g)||!o?.active||!wearable(o.item)||nearbyPack(g)?.o!==o)return false
 const i=g.bag.indexOf(0)
 if(i<0)return message(g,'背包已满，先用掉或放下一件物品')
 g.bag[i]=o.item;o.active=false
 g.emit({type:'pickup',id:o.item});return true
}
function putDown(g,index){
 const p=g.p
 if(!p.grounded)return message(g,'落地后才能放下物品')
 const id=g.packs.findIndex(o=>!o.active)
 if(id<0&&g.packs.length>=MAX_PACKS)return message(g,'地上物品太多，请先拾取')
 let point
 for(const yaw of [0,.77,-.77,1.57,-1.57,2.4,-2.4,Math.PI]){
  const a=p.yaw+yaw,x=p.x-Math.sin(a)*1.12,z=p.z-Math.cos(a)*1.12
  if(solidAt(x,p.y,z,.27,.6)||g.packs.some(o=>o.active&&planar(o,{x,z})<.59))continue
  if(!clear(g.eye,v3(x,p.y+.22,z)))continue
  const y=supportAt(x,p.y,z,.12)
  if(Math.abs(y-p.y)>.12)continue
  point={x,y,z};break
 }
 if(!point)return message(g,'附近放不下，请换个位置')
 const key=id<0?g.packs.length:id
 g.packs[key]={...point,id:key,item:g.bag[index],active:true}
 g.bag[index]=0
 if(p.tool===PULSE&&!g.bag.includes(PULSE))p.tool=0
 g.emit({type:'putdown',id:g.packs[key].item});return true
}
// A command includes the expected item. Stale input cannot remove a different
// object when a delayed packet arrives after a pickup or a change of selection.
export function manage(g,cmd,a,b){
 if(!allowed(g))return false
 if(cmd==='move'){
  if(!slot(a)||!slot(b)||a===b||!g.bag[a])return false
  ;[g.bag[a],g.bag[b]]=[g.bag[b],g.bag[a]]
  return true
 }
 if(cmd==='drop')return available(g,a,b)&&putDown(g,a)
 const p=g.p
 if(p.swap||p.settle>0)return false
 if(cmd==='tool'){
  if(a!==0&&a!==PULSE&&a!==CLUB)return false
  if(a===PULSE&&!g.bag.includes(PULSE))return message(g,'涟漪手雷已用完')
  if(a===p.tool)return false
  p.aim=0;p.reload=0;p.combo=0;p.tool=a
  g.emit({type:'swap',kind:g.kind});return true
 }
 if(cmd==='heal'){
  if(!available(g,a,PATCH))return message(g,'背包里没有恢复包')
  if(p.hp>=100)return message(g,'生命值已满')
  p.aim=0;p.reload=0;p.action=PATCH;p.actionT=durations[PATCH];p.actionSlot=a;p.actionDone=false
  return true
 }
 return false
}
export function triggerTool(g){
 const p=g.p
 if(!allowed(g)||p.cd>0||p.settle>0||p.swap||!p.tool||p.waitRelease)return
 const slot=p.tool===PULSE?g.bag.indexOf(PULSE):-1
 if(p.tool===PULSE&&slot===-1){p.tool=0;return}
 p.aim=0;p.run=0;p.action=p.tool;p.actionSlot=slot;p.actionT=durations[p.action];p.actionDone=false
 if(p.tool===PULSE)p.waitRelease=true
 else g.emit({type:'swing'})
 g.touched=true
}
function finish(p){p.action=0;p.actionT=0;p.actionSlot=-1;p.actionDone=false}
export function interrupt(g){
 if(g.p.action===PATCH){finish(g.p);message(g,'恢复中断，物品已保留')}
}
function swing(g){
 const a=g.eye,v=facing(g.p.yaw,0)
 let best,score=-1
 for(const foe of g.foes){
  if(foe.dead||foe.friendly||foe.protected)continue
  const at=v3(foe.x,foe.y+1.12-foe.crouch*.35,foe.z)
  const d=dist(a,at),l=planar(a,at)
  if(d>2.35||l<.001)continue
  const align=((at.x-a.x)*v.x+(at.z-a.z)*v.z)/l
  const weight=align-.17*d
  if(align>.54&&weight>score&&clear(a,at)){best={foe,at};score=weight}
 }
 if(best)g.registerHit(best.foe,best.at,76,false,1,'swing')
}
function pulse(g,o){
 const at=v3(o.x,o.y,o.z),radius=4.2
 g.emit({type:'pulse',at,radius})
 for(const e of g.foes){
  if(e.dead||e.friendly||e.protected)continue
  const center=v3(e.x,e.y+.94-e.crouch*.31,e.z)
  const d=dist(at,center)
  if(d<radius&&clear(at,center,.04)){
   g.registerHit(e,center,Math.round(124-96*(d/radius)**2),false,e.x>=at.x?1:-1,'pulse')
  }
 }
}
function launch(g){
 const p=g.p,a=g.eye,v=facing(p.yaw,clamp(p.pitch,-1.28,1.09))
 const id=g.orbSerial++%1000
 g.orbs.push({...a,id,life:1,origin:a,vector:v})
 g.emit({type:'pulseThrow'})
}
// A projected arc for an energy orb. Sweep the whole segment so that a thin
// roof or wall stops it, even across a large render frame.
export function tickOrbs(g,dt){
 for(let i=g.orbs.length-1;i>=0;i--){
  const o=g.orbs[i],a=o.origin,v=o.vector
  o.life=Math.max(0,o.life-dt/.85)
  const u=1-o.life,s=10.5*u,x=a.x+v.x*s,y=a.y+v.y*s+6.8*u*(1-u)-1.6*u*u,z=a.z+v.z*s
  const d=Math.max(.00001,Math.hypot(x-o.x,y-o.y,z-o.z)),dx=(x-o.x)/d,dy=(y-o.y)/d,dz=(z-o.z)/d
  const wall=worldRay(o.x,o.y,o.z,dx,dy,dz,d+.13)
  const contact=wall<d+.1299||!inBounds(x,z,.06)
  const inc=contact?Math.max(0,wall-.13):d
  o.x+=dx*inc;o.y=Math.max(.108,o.y+dy*inc);o.z+=dz*inc
  if(contact||o.life===0||o.y<=.109){g.orbs.splice(i,1);pulse(g,o)}
 }
}
export function tickAction(g,dt){
 const p=g.p,action=p.action
 if(!action)return
 p.actionT=Math.max(0,p.actionT-dt)
 if(!p.actionDone){
  const elapsed=durations[action]-p.actionT
  if(action===PULSE&&elapsed>=.21){
   p.actionDone=true
   if(available(g,p.actionSlot,PULSE)){g.bag[p.actionSlot]=0;launch(g)}
  }
  if(action===CLUB&&elapsed>=.15){p.actionDone=true;swing(g)}
 }
 if(p.actionT>0)return
 if(action===PATCH&&available(g,p.actionSlot,PATCH)&&p.hp<100){
  g.bag[p.actionSlot]=0;p.hp=Math.min(100,p.hp+55)
  g.emit({type:'heal'})
 }
 if(action===PULSE)p.tool=0
 finish(p)
}
