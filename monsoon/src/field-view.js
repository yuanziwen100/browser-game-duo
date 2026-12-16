// First-person animations are driven by the simulation's remaining action time.
// Replicated effects and pickups share the world camera, never the hand lens.
import {T,V,group,mesh,ink} from './kit.js';
import {clamp,mix,step} from './math.js';
import {durations} from './inventory.js';
import {fieldPalette,ripple,undertow,recovery} from './field-art.js';
import {fieldArms} from './field-arms.js';
import {fieldWorld} from './field-world.js';
export {remoteTool} from './field-art.js';
const {min,max,sin,cos}=Math;

// Time, palm centre, wrist rotation. Rotation order ZXY keeps the tip attached
// to a circular swing even at the point where it crosses the centre of view.
const toss=[
 [0,.181,-.111,-.448,-.572,.021,.133],
 [.086,.218,-.076,-.399,-.4,.123,-.03],
 [.15,.194,-.023,-.46,-.47,-.21,.09],
 [.21,.047,-.041,-.633,-.596,-.36,.27],
 [.263,-.019,-.119,-.681,-.306,-.19,.324],
 [.354,.019,-.243,-.634,-.617,-.03,.32],
 [.492,.169,-.353,-.421,-.64,-.22,.07],
 [.60,.191,-.396,-.414,-.552,-.11,.144]
];
const sweep=[
 [0,.221,-.144,-.433,-.704,.26,.301],
 [.065,.288,-.106,-.389,-.46,.27,-.302],
 [.109,.247,-.093,-.466,-.664,.29,.016],
 [.15,.108,-.091,-.577,-.886,.32,1.045],
 [.195,-.053,-.135,-.602,-.773,.272,1.79],
 [.229,-.079,-.155,-.56,-.606,.22,1.83],
 [.295,.022,-.189,-.487,-.872,.19,1.31],
 [.38,.196,-.159,-.446,-.698,.24,.42],
 [.423,.224,-.14,-.426,-.683,.28,.272],
 [.46,.221,-.144,-.433,-.704,.26,.301]
];
const mend=[
 [0,.189,-.328,-.452,-.55,-.42,.16],
 [.247,.105,-.097,-.431,-.336,-.39,.023],
 [.4,.079,-.106,-.405,-.48,-.173,-.133],
 [.84,.065,-.092,-.391,-.324,-.153,-.062],
 [.96,.084,-.112,-.389,-.479,-.196,-.118],
 [1.2,.193,-.312,-.437,-.715,-.4,.223]
];
function sample(keys,t,pose,weight){
 let i=1;
 while(i<keys.length-1&&keys[i][0]<t)i++;
 const b=keys[i-1],c=keys[i],a=keys[i-2]||b,d=keys[i+1]||c;
 const span=c[0]-b[0],u=clamp((t-b[0])/span),u2=u*u,u3=u2*u;
 const l=(u3-2*u2+u)*span/(c[0]-a[0]),r=(u3-u2)*span/(d[0]-b[0]);
 for(let j=1;j<=6;j++){
  let value=mix(b[j],c[j],3*u2-2*u3)+l*(c[j]-a[j])+r*(d[j]-b[j]);
  if(weight<1&&keys===sweep)value=mix(keys[0][j],value,.76);
  pose[j]=value
 }
}
// A short ribbon follows the actual animated tip. Sampling the pose at fixed
// intervals (not the last rendered frames) keeps its shape on slow displays.
function wake(root){
 const n=16,geo=new T.BufferGeometry(),vertices=new T.BufferAttribute(new Float32Array((n+1)*4*3),3);
 vertices.setUsage(T.DynamicDrawUsage);geo.setAttribute('position',vertices);
 const rgba=[],idx=[],keys=[.135,.274,.321,.334];
 for(let i=0;i<=n;i++)for(let j=0;j<4;j++){
  rgba.push(.04,1.47,1.95,[0,.15,.73,0][j]*(1-i/n)**1.22);
  let k=i*4+j;if(i<n&&j<3)idx.push(k,k+1,k+4,k+1,k+5,k+4)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(rgba,4));geo.setIndex(idx);
 const mat=ink(0xffffff,1,{vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
 mat.forceSinglePass=true;
 const strip=mesh(root,geo,mat);strip.frustumCulled=false;
 const pose=[],axis=new V(),rotation=new T.Euler(0,0,0,'ZXY');
 return (elapsed,breadth,weight,shiftX,shiftY,shiftZ)=>{
  strip.visible=elapsed>.099&&elapsed<.266;
  if(!strip.visible)return;
  mat.opacity=weight*step(.098,.14,elapsed)*(1-step(.199,.266,elapsed));
  for(let i=0;i<=n;i++){
   sample(sweep,elapsed-.069*i/n,pose,weight);
   axis.set(0,1,0).applyEuler(rotation.set(pose[4],pose[5],pose[6]));
   for(let j=0;j<keys.length;j++){
    let s=keys[j];
    vertices.setXYZ(i*4+j,pose[1]*breadth+shiftX+axis.x*s,pose[2]+shiftY+axis.y*s,pose[3]+shiftZ+axis.z*s)
   }
  }
  vertices.needsUpdate=true
 }
}

export function fieldView(env,settings){
 const {item,m}=env,palette=fieldPalette(m),world=fieldWorld(env,m,palette,settings);
 const root=group(item.scene),grip=group(root),pose=[];
 root.name='field-hands';root.visible=false;
 let arms,orb,baton,kit,drawWake,previous=-1,raise=0;
 function clean(){
  root.visible=false;previous=-1;raise=0;world.clean()
 }
 function update(g,dt){
  world.update(g,dt,orb?.disk);
  const p=g.p,action=p.action||0,kind=action||p.tool;
  if(p.climb||kind!==1&&kind!==2&&kind!==3){
   root.visible=false;previous=0;return false
  }
  if(!root.visible)item.reset?.();
  root.visible=true;
  // Build each rigid assembly once, on first demand. No new lights or texture
  // uploads are needed when switching tools or resetting a round.
  arms??=fieldArms(root,grip,palette);
  if(kind===1)orb??=ripple(grip,palette);
  if(kind===2){baton??=undertow(grip,palette);drawWake??=wake(root)}
  if(kind===3)kit??=recovery(grip,palette);
  const t=g.time||0,w=settings.motion===false?.33:1;
  const elapsed=action?max(0,durations[action]-(p.actionT||0)):0;
  const aspect=item.lens.aspect,breadth=min(1,aspect/1.52);
  const fov=54+step(1.07,.42,aspect)*15;
  if(item.lens.fov!==fov){item.lens.fov=fov;item.lens.updateProjectionMatrix()}
  if(previous!==kind)raise=previous<0||action?0:1;
  previous=kind;raise=action?0:max(0,raise-dt*6.6);
  const dip=step(0,1,raise)*w;
  const phase=p.step||0,bob=(p.bob||0)*w,run=(p.run||0)*w;
  const motion=action?.19:1;
  const x=(.00155*w*sin(t*1.53)+.007*sin(phase)*bob+.019*run*sin(phase+.21)-.006*(p.lean||0))*motion;
  const y=(.00228*w*sin(t*1.91)-.004*cos(phase*2+.17)*bob-.029*run-.009*run*cos(phase*2)-.019*(p.dip||0)*w+.009*clamp((p.vy||0)/7,-1,1)*w)*motion-.166*dip;
  const z=-.023*run*motion;
  sample(kind===1?toss:kind===2?sweep:mend,elapsed,pose,w);
  grip.position.set(pose[1]*breadth+x,pose[2]+y,pose[3]+z);
  const narrow=kind===2?step(1.21,.58,aspect)*(1-step(.018,.096,elapsed)+step(.283,.434,elapsed)):0;
  const roll=-.331*narrow+(.024*bob*sin(phase)+.136*run+.047*run*sin(phase+.6))*motion;
  grip.rotation.set(pose[4]-.09*run*motion-.28*dip,pose[5]+.016*bob*sin(phase)*motion,pose[6]+roll+.08*dip,'ZXY');
  const open=action===1?step(.186,.25,elapsed)*(1-step(.397,.514,elapsed)):0;
  arms(kind===2,open,breadth);
  if(orb){
   orb.disk.visible=kind===1&&elapsed<.21-1e-6;
   orb.flux.rotation.z=-.41*t*w-3.1*step(0,.21,elapsed);
   orb.light.material.opacity=.237+.048*sin(t*3)*w+.35*step(.022,.21,elapsed)
  }
  if(baton){
   baton.stick.visible=kind===2;
   baton.light.material.opacity=.218+.047*sin(t*3)*w+.452*step(.096,.15,elapsed)*(1-step(.17,.24,elapsed));
   drawWake(action===2?elapsed:0,breadth,w,x,y,z)
  }
  if(kit){
   kit.pouch.visible=kind===3;
   const charge=step(.197,.933,elapsed);
   kit.charge.scale.x=max(.01,charge);kit.charge.position.x=.0305*(charge-1)
  }
  return true
 }
 return {update,event:world.event,clean}
}
