// Arms are rendered in world space so the fingertips can actually stay on the
// same rung while the camera rises. Local +Z points back toward the climber.
import {T,group,V} from './kit.js';
import {mix,step} from './math.js';
import palette from '../blender/materials.json';
const {PI,sin,min,max,ceil,floor}=Math;
const forward=new V(0,0,1),elbow=new V(),wrist=new V(),line=new V();
function readPart(owner,key,m,cache){
 const db=m.maps.characters;
 const {pos,normal,tex,color,idx,surface}=db.attributes(key);
 // Keep smooth shading on curved pieces and isolate the seams of each fabric.
 const facesByMat=new Map();
 for(let i=0;i<idx.length;i+=3){
  let id=surface[idx[i]];
  if(!facesByMat.has(id))facesByMat.set(id,[]);
  facesByMat.get(id).push(idx[i],idx[i+1],idx[i+2])
 }
 for(let [id,indices] of facesByMat){
  let k=db.info.materials[id],textile=palette[k][0];
  if(!cache[k]){
   cache[k]=new T.MeshStandardMaterial({color:db.calcColor(k).multiplyScalar(textile?1.45:1.08),roughness:k==='iron'?.41:.684,metalness:k==='iron'?.488:.021,
   vertexColors:true,emissive:db.calcColor(k),emissiveIntensity:textile?.205:.133,emissiveMap:m.maps[textile]||null,map:m.maps[textile]||null,bumpMap:m.maps[textile]||null,bumpScale:.0013})
  }
  const g=new T.BufferGeometry();
  for(let [name,v,d] of [['position',pos,3],['normal',normal,3],['uv',tex,2],['color',color,3]])g.setAttribute(name,new T.BufferAttribute(v,d));
  g.setIndex(indices);
  const o=new T.Mesh(g,cache[k]);o.receiveShadow=true;owner.add(o)
 }
}
export function climbView(scene,m){
 const db=m.maps.characters;
 const root=group(scene),cache={},hands=[];
 for(const side of [-1,1]){
   const pivot=group(root),pad=group(pivot),hook=group(pivot),sleeve=group(root);
   for(const mode of [0,1]){
    for(const [joint,part,k] of db.info.actors[16+mode]||[]){
     if(joint==='hand'+side)readPart(mode?hook:pad,k,m,cache);
     else if(joint==='arm'+side&&mode===0)readPart(sleeve,k,m,cache)
    }
   }
   hands.push({pivot,pad,hook,sleeve,side})
 }
 root.visible=false;
 return (c,cam,p)=>{
  root.visible=!!(c&&c.weight>.02);
  if(!root.visible)return;
  const {x,z,nx,nz,t,top,material,depth}=c,ladder=c.kind==='ladder',vault=c.kind==='vault';
  root.position.set(x,0,z);root.rotation.y=Math.atan2(nx,nz);
  const localZ=(cam.position.x-x)*nx+(cam.position.z-z)*nz;
  const localX=(cam.position.x-x)*nz-(cam.position.z-z)*nx;
  const stepH=top/ceil(top/.295);
  for(let {pivot,pad,hook,sleeve,side} of hands){
    const delay=side>0?.041:0;
    let pull=step(.015+delay,ladder?.146+delay:.206+delay,t);
    let tuck=step(ladder?.68+delay:vault?.282+delay:.39+delay,ladder?.844+delay:vault?.5+delay:.606+delay,t);
    const reach=pull*(1-tuck);
    pivot.visible=sleeve.visible=reach>.012;if(!pivot.visible)continue;
    let px=side*(ladder?.19:.18),py=top,pz=-.071,tilt=0;
    if(material==='barrier'){pz=-depth*.5+.05;py=.989}
    else if(material==='bags'){pz=-min(.339,depth*.368);py+=.012}
    else if(material==='logs'){pz=-min(.615,depth*.435);py+=.012}
    if(ladder){
     const raise=min(top-.064,cam.position.y+.189);
     // Alternating odd/even contacts. Each hand stays planted as the other hand moves.
     let parity=side>0?0:1;
     let u=(raise/stepH+.35-parity)*.5;
     let a=floor(u)*2+parity,next=min(a+2,ceil(top/.295)),b=step(.523,.976,u-floor(u));
     a=min(a,ceil(top/.295));
     let arch=sin(PI*b)*(a===next?0:1);
     py=(mix(a,next,b)-.35)*stepH+.029+.023*arch;
     pz=.156+.127*arch;px+=side*.016*arch;tilt=-.23*arch;
    }
    // Retract towards the near shoulder, never through the face.
    let blend=1-reach;
    const arc=sin(PI*reach);
    const h=ladder?.142:.227;
    pivot.position.set(mix(px,localX+side*.26,blend),mix(py,cam.position.y-.62,blend)+h*arc,mix(pz,localZ-.081,blend)+(ladder?.112:.052)*arc);
    pivot.rotation.set(tilt-.315*blend,-side*((ladder?0:.123)+blend*.15),side*.066*blend,'YXZ');
    hook.visible=ladder;pad.visible=!ladder;
    wrist.set(0,.044,.105).applyQuaternion(pivot.quaternion).add(pivot.position);
    elbow.set(localX+side*.283,cam.position.y-(ladder?.308:.248)-.157*blend,localZ+.176);
    line.copy(elbow).sub(wrist);let reachL=line.length();
    sleeve.position.copy(wrist);
    sleeve.quaternion.setFromUnitVectors(forward,line.normalize());sleeve.rotateZ(side*.11);
    sleeve.scale.z=max(.41,reachL/.445);
    // The arms leave the image before crossing the lens.
    if(localZ-pz<.085||cam.position.y-py>1.094)pivot.visible=sleeve.visible=false
  }
 }
}
