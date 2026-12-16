import {stations,mods,gate,clear,solidAt} from '../src/layout.js';
import {field} from '../src/nav.js';
import {clamp,planar,targetYaw,wrap} from '../src/math.js';
export function* campaign(g,first,report=()=>{},pace=1){
 let p=g.p,dt=1/30,frame=0,target=null,t0=0;
 const travel=field(),near=(o,d)=>planar(p,o)<d;
 function choose(){
  let winner=null,best=80;
  for(let e of g.foes){
   let d=planar(e,p);
   if(e.dead||d>26||!clear(g.eye,{x:e.x,y:1.31-e.crouch*.31,z:e.z}))continue;
   let cost=d+Math.abs(wrap(p.yaw-targetYaw(p,e)))*2.4-(target===e?4:0)-(e.big?5:0);
   if(cost<best){winner=e;best=cost}
  }
  target=winner;return winner
 }
 function advance(to,look=true){
  frame++;let e=choose(),o=e||to;
  let theta=targetYaw(p,o),angle=wrap(theta-p.yaw);
  p.yaw+=clamp(angle,-dt*10.2,dt*10.2);
  let Y=e?1.329-e.crouch*.308:.975;
  let pitch=e?Math.atan2((e.big?Y+.13:Y)-p.eye,planar(p,o)):-.055;
  p.pitch+=clamp(pitch-p.pitch,-dt*4,dt*4)*.879;
  let distance=planar(p,to),dx=(to.x-p.x)/Math.max(distance,.36),dz=(to.z-p.z)/Math.max(distance,.36);
  let speed=pace*(!look?0:e?distance<.45?.56:.84:1);
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  const fire=!!e&&Math.abs(angle)<.087,aim=!!e&&planar(p,e)>10;
  return {mx:(c*dx-s*dz)*speed,mz:(-s*dx-c*dz)*speed,fire,aim,run:!aim&&!e&&distance>2.81}
 }
 function* go(o,kind,id){
  let start=g.time,loop=0;
  while(g.state==='live'&&g.time-start<42){
   const n=g.nearby();
   if(kind==='boss'){if(g.phase===2)break}
   else if(n?.kind===kind&&(id==null||n.id===id))break;
   let obj=kind==='boss'?g.boss:o;
   travel.refresh(obj.x,obj.z);
   let list=travel.path(p.x,p.z);
   let to=list[0]||o;
   for(let h=Math.min(6,list.length-1);h>=0;h--){
    let trial=list[h],d=planar(p,trial);let good=true;
    let steps=Math.ceil(d/.12);
    for(let j=1;j<=steps;j++)if(solidAt(p.x+(trial.x-p.x)*j/steps,p.y,p.z+(trial.z-p.z)*j/steps,.331)){good=false;break}
    if(good){to=trial;break}
   }
   let input=advance(to,kind!=='boss'||!g.boss.dead);
   yield {dt,input};
   if(solidAt(p.x,p.y,p.z,.311))throw Error('embedded '+[p.x,p.z]);
   if(++loop>1020)throw Error('stalled '+JSON.stringify({o:[o.x,o.z],x:p.x,z:p.z,target:to,kind,state:g.state,near:g.nearby(),targetID:target?.id,more:list.slice(0,4)}))
  }
  if(g.state!=='live')throw Error('lost '+JSON.stringify({p,score:g.score,goal:[o.x,o.z],kind}));
  if(kind==='boss'){
   if(g.phase!==2)throw Error('no leader defeat');report('leader',g);return
  }
  const n=g.nearby();
  if(n?.kind!==kind||id!=null&&n.id!==id)throw Error('unreachable '+JSON.stringify({n,kind,id,o,p}));
  yield {use:true,kind,id};report(kind+(id??''),g)
 }
 yield* go(mods[0],'loot',0);
 for(let i of [first,1-first]){
  for(let j of (i===0?[4,3]:[2,5,1]))yield* go(mods[j],'loot',j);
  yield* go(stations[i],'station',i);
  if(g.progress===1)yield {swap:1-g.kind}
 }
 yield* go(g.boss,'boss');
 yield* go(gate,'gate')
}
