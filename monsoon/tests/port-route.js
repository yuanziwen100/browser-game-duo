// Drive the regular controls via the real map. No teleportation, direct
// inventory edits or scene changes are used to win a round.
import {harborPath} from '../src/net/drill-path.js'
import {sites} from '../src/harbor-layout.js'
import {planar,targetYaw} from '../src/math.js'
let target=null,active=true,last=null,route=[],changed=0
const api=window.portTest={
 stop(){active=false;window.lab.control.mx=window.lab.control.mz=0},
 go(key){target=key;route=[];last=null;api.atGoal=false},
 atGoal:false
}
function walk(){
 if(!active)return
 requestAnimationFrame(walk)
 const {g,control,state}=window.lab,n=g?.net,p=g?.p
 control.mz=control.mx=0
 if(!n?.core||!p||target===null||state.mode!=='play'||n.stage!=='active'||n.pause)return
 const obj=target==='core'?n.core:sites[target]
 if(target==='core'&&n.core.state!=='armed')return
 const distance=planar(p,obj),near=g.nearby()
 api.point=[p.x,p.z,distance,near?.kind,n.core.state,n.core.progress,n.left]
 if(near?.kind===(target==='core'?'disarm':'plant')&&distance<(target==='core'?1.58:2.35)){
  if(!api.atGoal)p.yaw=targetYaw(p,obj)
  api.atGoal=true;return
 }
 api.atGoal=false
 if(!last||g.time>changed+.68){
  if(!last||!route.length||planar(p,last)<.32){
   route=harborPath(p,obj)
  }
  changed=g.time;last={x:p.x,z:p.z}
 }
 while(route.length>1&&planar(route[0],p)<.48)route.shift()
 const to=route[0]||obj
 p.yaw=targetYaw(p,to)
 control.mz=Math.min(.99,planar(p,to)*1.72)
}
walk()
