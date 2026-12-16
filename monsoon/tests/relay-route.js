// Installed in the first test window only. Follow the real floor and use the
// same movement axes, view controls and interaction as a player.
import {field} from '../src/nav.js'
import {planar,targetYaw} from '../src/math.js'
import {solidAt} from '../src/layout.js'
const navigation=field()
let stop=false
const history=[]
window.routeStatus={history,stop(){stop=true}}
function walk(){
 const {g,control,state}=window.lab
 if(stop){control.mx=control.mz=0;return}
 requestAnimationFrame(walk)
 const net=g?.net,target=net?.beacon
 control.mx=control.mz=0
 if(!net||!target||state.mode!=='play'||net.stage!=='active'||net.pause||net.owner===net.team)return
 const p=g.p
 if(history.length<net.round)history.push({round:net.round,area:target.name,spawn:[p.x,p.z]})
 const record=history.at(-1)
 if(g.nearby()?.kind==='relay'&&planar(p,target)<1.87){
  p.yaw=targetYaw(p,target)
  if(!record.reached||net.time-record.reached>.58){g.interact();record.reached=net.time}
  return
 }
 navigation.refresh(target.x,target.z)
 const path=navigation.path(p.x,p.z)
 let to=path[0]||target
 for(let i=Math.min(path.length-1,6);i>=0;i--){
  const v=path[i],n=Math.ceil(planar(v,p)/.115)
  let open=true
  for(let j=1;j<=n;j++)if(solidAt(p.x+(v.x-p.x)*j/n,p.y,p.z+(v.z-p.z)*j/n,.332)){open=false;break}
  if(open){to=v;break}
 }
 p.yaw=targetYaw(p,to);control.mz=Math.min(1,planar(p,to)/.62)
}
walk()
