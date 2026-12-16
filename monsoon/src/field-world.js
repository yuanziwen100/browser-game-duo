import {MAX_PACKS} from './inventory.js';
import {T,V,P,TAU,group,mesh,glow,ink} from './kit.js';
import {clamp,step} from './math.js';
import {flyingRipple,supplyPack} from './field-art.js';
const {sin,cos}=Math;

// Vertex alpha fades the outer edge into the air. One shared mesh carries
// concentric rings, a shallow crest, and little flecks of spray.
function waveShape(){
 const pos=[],rgba=[],idx=[];
 function strip(rows,n,a=0,b=TAU){
  const start=pos.length/3;
  for(let j=0;j<=n;j++){
   const t=a+(b-a)*j/n;
   for(let i=0;i<rows.length;i++){
    const [r,y,alpha]=rows[i],k=start+rows.length*j+i;
    pos.push(cos(t)*r,y,sin(t)*r);
    rgba.push(.062+.35*alpha,1.41,2.21,alpha);
    if(j<n&&i<rows.length-1)idx.push(k,k+1,k+rows.length,k+1,k+rows.length+1,k+rows.length)
   }
  }
 }
 strip([[.66,0,0],[.934,.008,.18],[.983,.022,.79],[1,.031,.99],[1,.18,0]],68);
 strip([[.91,.09,0],[.992,.14,.33],[.989,.15,0]],68);
 strip([[.45,0,0],[.691,.007,.48],[.699,.01,.68],[.745,.01,0]],60);
 for(let i=0;i<27;i++){
  const a=TAU*i/27,r=.67+.265*sin(i*3.61),h=.11+.17*(1+cos(i*4.33));
  strip([[r,.013,.04],[r+.012,h*.62,.57],[r+.017,h*.73,.9],[r+.028,h,0]],1,a,a+.004+.005*(1+cos(i*11)))
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(rgba,4));
 geo.setIndex(idx);return geo
}
const additive={transparent:true,blending:T.AdditiveBlending,depthWrite:false};
// Pack bodies use one instanced draw per finish and item type, even when
// several players have dropped supplies. Avoid uploading unseen instances.
function packDisplay(root,cam,kit,palette){
 const types=[],matrix=new T.Matrix4(),lamp=new T.Matrix4(),view=new T.Frustum();
 const bound=new T.Sphere(new V(),.59);
 function make(pulse){
  const model=supplyPack(palette,kit,pulse),parts=[];
  for(let part of model.children){
   const o=new T.InstancedMesh(part.geometry,part.material,MAX_PACKS);
   o.receiveShadow=!o.material.isMeshBasicMaterial;o.frustumCulled=false;
   o.instanceMatrix.setUsage(T.DynamicDrawUsage);
   parts.push({o,light:part.userData.beacon});root.add(o)
  }
  return {parts,count:0}
 }
 return list=>{
  cam.updateMatrixWorld();
  view.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  lamp.makeRotationFromQuaternion(cam.quaternion);
  for(let type of types)if(type)type.count=0;
  for(let p of list){
   if(!p.active)continue;
   bound.center.set(p.x,p.y+.24,p.z);
   if(!view.intersectsSphere(bound))continue;
   const pulse=p.item===1,type=types[+pulse]??=make(pulse);
   matrix.makeRotationY(.48*sin(4.5*p.x+3.2*p.z)).setPosition(p.x,p.y,p.z);
   lamp.setPosition(p.x,p.y+.533,p.z);
   for(const {o,light} of type.parts)o.setMatrixAt(type.count,light?lamp:matrix);
   type.count++
  }
  for(const type of types)if(type)for(let {o} of type.parts){
   o.count=type.count;o.visible=type.count>0;
   if(o.visible)o.instanceMatrix.needsUpdate=true
  }
 }
}
export function fieldWorld({scene,cam},kit,palette,settings){
 const root=group(scene),bags=packDisplay(root,cam,kit,palette),orbs=[],waves=[],position=new V();
 let orb,shape,serial=0;
 const forward=new V(0,0,1),direction=new V();
 const streakMat=ink(0x43e4ff,1.42,{...additive,vertexColors:true});
 const streakGeo=new T.SphereGeometry(1,10,8),colors=[];
 for(let i=0;i<streakGeo.attributes.position.count;i++){
  const fade=(1-streakGeo.attributes.position.getZ(i))*.5;
  colors.push(1,1,1,fade*fade*.65)
 }
 streakGeo.setAttribute('color',new T.Float32BufferAttribute(colors,4));
 function event(e){
  if(e.type!=='pulse'||!e.at)return;
  root.visible=true;
  const i=serial++%8;
  if(!waves[i]){
   const wave=group(root),ring=mesh(wave,shape??=waveShape(),ink(0xffffff,1,{...additive,side:T.DoubleSide,vertexColors:true}));
   ring.material.forceSinglePass=true;
   const flash=glow(wave,0x38e5ff,0,.15,0,1,1,1,palette.soft);
   waves[i]={wave,ring,flash}
  }
  const w=waves[i];w.wave.visible=true;w.time=0;w.radius=e.radius||1;
  w.wave.position.copy(e.at);w.wave.position.y+=.036
 }
 function update(g,dt,held){
  root.visible=true;
  const active=settings.motion!==false,t=g.time||0;
  bags(g.packs||[]);
  let count=0;
  for(const p of g.orbs||[]){
   if(!orbs[count]){
    const body=(orb??=flyingRipple(palette)).clone();
    root.add(body);
    const trail=mesh(root,streakGeo,streakMat);
    orbs[count]={body,trail,light:body.children.find(o=>o.isSprite),low:body.children.find(o=>o.isGroup)}
   }
   const slot=orbs[count++],{body,trail}=slot;
   const life=clamp(p.life??1);
   // A newly released orb starts at the simulation eye. Blend its first
   // few rendered frames from the palm so it never fills the near plane.
   position.copy(p);
   const near=position.distanceTo(cam.position),handOff=g.p.action===1&&life>.84?1-step(.035,1.39,near):0;
   if(handOff>0){
    // Reuse the same detailed surfaces through the hand-off. Other players'
    // orbs and distant orbs stay on the small shared world model.
    if(held&&!slot.detail){
     const detail=slot.detail=held.clone();
     detail.rotation.x=-P/2;detail.scale.setScalar(1.28);
     detail.children.find(o=>o.isSprite)?.removeFromParent();
     body.add(detail)
    }
    slot.own=p.id;
    position.set(.052,-.046,-.651).applyQuaternion(cam.quaternion).add(cam.position);
    position.lerp(p,1-handOff)
   }
   if(slot.detail){
    slot.detail.visible=slot.own===p.id&&near<3.6;
    slot.low.visible=!slot.detail.visible
   }
   direction.copy(body.position).sub(position);
   const distance=direction.length();
   trail.visible=active&&body.visible&&slot.id===p.id&&distance>.008&&distance<1.95;
   if(trail.visible){
    const extent=Math.min(.39,.96*distance);
    trail.quaternion.setFromUnitVectors(forward,direction.normalize());
    trail.position.copy(position).addScaledVector(direction,extent);
    trail.scale.set(.019,.019,extent)
   }
   slot.id=p.id;body.visible=true;body.position.copy(position);
   body.scale.setScalar(1-.136*handOff);
   body.rotation.set(.61+(active?t*7:0),.33+(active?t*4:0),.27+(active?t*3:0));
   if(handOff>0){
    body.quaternion.slerp(cam.quaternion,handOff);
    body.rotateZ(.27*handOff);body.rotateX(-.596*handOff);
    body.rotateY(-.36*handOff);body.rotateX(P*.5*handOff)
   }
   slot.light.scale.setScalar((.53+.19*(1-life)+(active?.044*sin(29*t):0))*(1-.57*handOff))
  }
  for(let i=count;i<orbs.length;i++)orbs[i].body.visible=orbs[i].trail.visible=false;
  for(const w of waves){
   if(!w.wave.visible)continue;
   const u=clamp((w.time+=dt)/.52),extent=1-(1-u)**3;
   w.wave.visible=u<1;
   w.ring.scale.setScalar(w.radius*(.055+.945*extent));
   w.ring.scale.y*=active?1:.52;
   w.ring.material.opacity=(1-step(.19,1,u))*(active?.83:.57);
   w.flash.material.opacity=(1-step(.01,.44,u))*(active?.82:.27);
   w.flash.scale.setScalar(w.radius*(.59+.52*extent))
  }
 }
 function clean(){
  root.visible=false;
  for(const w of waves)w.wave.visible=false;
  for(const o of orbs){o.body.visible=o.trail.visible=false;o.own=undefined}
  serial=0
 }
 return {event,update,clean}
}
