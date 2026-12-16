import {clear,surfaceAt} from './layout.js'
import {clamp} from './math.js'

// Derive contacts from the actors the player already receives. Avoid a second
// stream of network events, and do not turn jitter or a respawn into footsteps.
export function contacts(emit){
 const history=new Map()
 let game=null,last=0
 return (g)=>{
  if(!g?.foes||!g.p)return
  const now=g.time,dt=now-last
  if(g!==game||dt<0||dt>.28||g.net&&(g.net.stage!=='active'||g.net.pause||g.net.delay>.36)){
   history.clear();last=now;game=g
   if(g.net&&g.net.stage!=='active')return
  }
  if(!Number.isFinite(dt)||dt===0)return
  last=now
  const p=g.p
  let used=0
  for(const e of g.foes){
   const dx=e.x-p.x,dz=e.z-p.z,d2=dx*dx+dz*dz
   if(e.dead||e.climbing>.04||d2>324||d2<.08){history.delete(e.id);continue}
   let o=history.get(e.id)
   if(!o){
    o={x:e.x,z:e.z,y:e.y||0,phase:e.phase||0,pace:((.517*e.id)%1+.38)%1,time:now,heard:-1}
    history.set(e.id,o);continue
   }
   const travel=Math.hypot(e.x-o.x,e.z-o.z),deltaY=Math.abs((e.y||0)-o.y)
   const current=e.phase||0,advance=current-o.phase
   const gap=now-o.time
   o.x=e.x;o.z=e.z;o.y=e.y||0;o.phase=current;o.time=now
   if(gap<=0||gap>.27||travel>Math.min(1.6,gap*10+.18)||deltaY>.07){o.pace=.22;continue}
   if(travel<.002||e.walk<.11)continue
   if(e.player){
    if(advance<=0||advance>Math.PI*1.15)continue
    o.pace+=advance/Math.PI
   }else o.pace+=travel/.95
   if(o.pace<1)continue
   o.pace%=1
   if(now-o.heard<.19||used>=3)continue
   const d=Math.sqrt(d2),quiet=e.crouch>.53,range=quiet?7.8:e.player?18:12
   if(d>=range)continue
   const azimuth=Math.atan2(dx,-dz)+p.yaw,direct=clear(g.eye,{x:e.x,y:(e.y||0)+.68,z:e.z})
   const level=Math.pow(1-d/range,1.44)*(direct?1:.31)*(.85+.15*Math.cos(azimuth))*(quiet?.42:1)
   if(level<.034)continue
   const speed=travel/gap
   emit({pan:.86*Math.sin(azimuth),level,run:clamp((speed-4)/2.5),ground:surfaceAt(e),quiet,direct})
   o.heard=now;used++
  }
  if(history.size>68)history.clear()
 }
}
