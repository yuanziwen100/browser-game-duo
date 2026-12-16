import {loadPeople} from './people.js';
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export {T};
export const V=T.Vector3,P=Math.PI, TAU=P*2;
export function group(parent,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);parent?.add(g);return g}
export function mesh(p,g,m,x=0,y=0,z=0){
 const obj=new T.Mesh(g,m);obj.position.set(x,y,z);p.add(obj);return obj
}
export function box(p,m,x,y,z,w,h,d,r=0){
 return mesh(p,r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),m,x,y,z)
}
export function tube(p,m,pts,r=.04,n=22,detail=6){
 let v=pts.map(a=>new V(...a));return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(v),n,r,detail,false),m)
}
export function rod(p,m,a,b,r=.04,n=8,r2=r){
 const v=new V(...a),w=new V(...b),center=v.clone().lerp(w,.5),d=w.sub(v);
 let o=mesh(p,new T.CylinderGeometry(r2,r,d.length(),n),m,...center.toArray());
 o.quaternion.setFromUnitVectors(new V(0,1,0),d.normalize());return o
}
export function ring(p,m,x,y,z,R,r=.035,start=0,end=TAU,n=48,detail=8){
 let o=mesh(p,new T.TorusGeometry(R,r,detail,n,end-start),m,x,y,z);o.rotation.z=start;return o
}
export function plate(p,m,path,z,depth=.1,bevel=.01){
 const s=new T.Shape(path.map(a=>new T.Vector2(...a)));s.closePath();
 const g=new T.ExtrudeGeometry(s,{depth,bevelEnabled:bevel>0,bevelSegments:1,bevelSize:bevel,bevelThickness:bevel,curveSegments:1});
 return mesh(p,g,m,0,0,z-depth/2)
}
export function arc(p,m,x,y,z,r0,r1,a,b,depth=.1,bev=.0,detail=22){
 const outline=[];
 for(let i=0;i<=detail;i++){const a1=a+(b-a)*i/detail;outline.push([Math.cos(a1)*r1,Math.sin(a1)*r1])}
 for(let i=detail;i>=0;i--){const a1=a+(b-a)*i/detail;outline.push([Math.cos(a1)*r0,Math.sin(a1)*r0])}
 let o=plate(p,m,outline,z,depth,bev);o.position.set(x,y,z-depth/2);return o
}
export function plane(p,m,x,y,z,w,h,rx=0,ry=0,rz=0){
 const o=mesh(p,new T.PlaneGeometry(w,h),m,x,y,z);o.rotation.set(rx,ry,rz);return o
}
export function paint(w,h,fn){
 const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
export function decal(w,h,fn,options={}){
 const m=new T.MeshBasicMaterial({map:paint(w,h,fn),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,...options});
 return m
}
export const ink=(color,power=1,opts={})=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(power),...opts});
export function steel(color,roughness=.55,metalness=.48,map=null,bump=.0,opts={}){
 const q={color,metalness,roughness,...opts};
 if(map){q.map=map;if(bump){q.bumpMap=map;q.bumpScale=bump}}
 return new T.MeshStandardMaterial(q)
}
export function tile(t,rx=1,ry=rx,mirror=true){
 let map=t.clone();map.wrapS=map.wrapT=mirror?T.MirroredRepeatWrapping:T.RepeatWrapping;map.repeat.set(rx,ry);map.needsUpdate=true;return map
}
export async function loadArt(){
 const loader=new T.TextureLoader(),people=loadPeople();
 const names=['pano','armory','mud','board','tin','rock','alloy','camo','weave','khaki','palm','banana','fern','leaf','oak','rubber','bush','grass'];
 for(let k of ['flame','tuft','hedge','jacket','ruck','pants','sleeves','flare','litter','bandana','fatigue','jungle','webbing','shutters','door','bamboo','shed','case','cargo','canvas','stone'])if(ART[k])names.push(k);
 let maps={};await Promise.all(names.map(async k=>{let t=await loader.loadAsync(ART[k]);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;maps[k]=t}));
 maps.characters=await people;
 maps.env=maps.pano.clone();maps.env.mapping=T.EquirectangularReflectionMapping;maps.env.needsUpdate=true;
 for(let [k,f] of Object.entries({shutters:'board',door:'board',bamboo:'khaki',shed:'tin',case:'tin',cargo:'board',canvas:'khaki',stone:'rock'}))maps[k]??=maps[f];
 return maps
}
export function kit(t){
 const m={
  maps:t,
  rain:steel(0x47523a,.55,.12),rubber:steel(0x171716,.81,.015),black:steel(0x252525,.56,.34),
  grey:steel(0x595b55,.45,.51),iron:steel(0x494840,.35,.57),bolt:steel(0x868578,.31,.6),edge:steel(0xa7a69c,.24,.66),
  wood:steel(0xb5a695,.78,.015,t.board,.039),board:steel(0x928276,.71,.055,t.board,.03),beam:steel(0x3e3228,.76,.04),bark:steel(0x635042,.85,.02,t.rock,.047),
  roof:steel(0x857e72,.49,.43,t.tin,.02,null),rock:steel(0x9d998b,.77,0,t.rock,.1),
  green:steel(0x42483b,.59,.14),khaki:steel(0xa99d84,.8,.03,t.khaki,.011),rust:steel(0xa3462a,.54,.37,t.tin,.012),
  red:steel(0x922719,.7,.06),white:steel(0xc2c2b3,.5,.2),sand:steel(0xd7d3bb,.91,.01,t.khaki,.03),
  hot:ink(0xff7a1d,3.25),lamp:ink(0xffd68a,4.25),warn:ink(0xff2c15,4.9),lime:ink(0xd8ff31,1.53),
  glass:steel(0x1a2928,.22,.46,null,0,{emissive:0x081911,emissiveIntensity:.14}),
  line:ink(0xf7f5d9,1.3),dark:ink(0x060706,1)
 };
 const fade=paint(128,128,(c,w)=>{let g=c.createRadialGradient(64,64,0,64,64,64);
 [[0,1],[.12,.76],[.3,.43],[.6,.12],[1,0]].forEach(([t,a])=>g.addColorStop(t,'rgba(255,255,255,'+a+')'));c.fillStyle=g;c.fillRect(0,0,w,w)});
 m.soft=fade;
 m.shadow=new T.MeshBasicMaterial({map:fade,color:0x030301,transparent:true,opacity:.92,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
 m.blackStripe=decal(384,128,c=>{c.fillStyle='#161d24';for(let i=0;i<4;i++){c.beginPath();c.moveTo(i*90,120);c.lineTo(i*90+57,120);c.lineTo(i*90+111,8);c.lineTo(i*90+54,8);c.fill()}});
 m.chev=decal(256,128,c=>{c.fillStyle='#eeeae4';for(let i=0;i<3;i++){c.beginPath();c.moveTo(i*79,126);c.lineTo(i*79+36,126);c.lineTo(i*79+97,2);c.lineTo(i*79+61,2);c.fill()}});
 return m
}
export function glow(parent,tint,x,y,z,w,h=w,alpha=.5,map){
 const mat=new T.SpriteMaterial({map,color:tint,blending:T.AdditiveBlending,transparent:true,opacity:alpha,depthWrite:false});
 const a=new T.Sprite(mat);a.position.set(x,y,z);a.scale.set(w,h,1);parent.add(a);return a
}
export function halo(parent,map,tint,x,y,z,w,h,alpha=.4){
 const m=new T.MeshBasicMaterial({map,color:tint,transparent:true,opacity:alpha,blending:T.AdditiveBlending,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3});
 return plane(parent,m,x,y,z,w,h,-P/2)
}
export function shade(p,m,x,y,z,w,d){return plane(p,m.shadow,x,y,z,w,d,-P/2)}
// Bake a rigid assembly down to one draw call per surface finish.
export function batch(root,shadow=false){
 root.updateWorldMatrix(true,true);
 let inv=root.matrixWorld.clone().invert(),groups=new Map(),removed=[];
 root.traverse(o=>{
  if(!o.isMesh||Array.isArray(o.material)||o.isSkinnedMesh||o.userData.keep)return;
  const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
  const xform=new T.Matrix4().multiplyMatrices(inv,o.matrixWorld);
  g.applyMatrix4(xform);
  if(xform.determinant()<0)for(const att of Object.values(g.attributes)){
   let n=att.itemSize,v=att.array;
   for(let j=0;j<v.length;j+=3*n)for(let k=j;k<j+n;k++){let t=v[k];v[k]=v[k+n];v[k+n]=t}
  }
  for(const k of Object.keys(g.attributes))if(k!=='position'&&k!=='normal'&&k!=='uv')g.deleteAttribute(k);
  g.clearGroups();
  if(!groups.has(o.material))groups.set(o.material,[]);
  groups.get(o.material).push(g);removed.push(o);
 });
 for(const o of removed){o.removeFromParent();o.geometry.dispose()}
 for(const [m,arr] of groups){
  const g=arr.length===1?arr[0]:mergeGeometries(arr,false);
  const o=mesh(root,g,m);
  if(shadow&&!m.transparent&&!m.isMeshBasicMaterial){o.castShadow=true;o.receiveShadow=true}
  if(arr.length>1)arr.forEach(a=>a.dispose());
 }
 (function clean(o){for(let i=o.children.length-1;i>=0;i--){let c=o.children[i];if(c.isGroup){clean(c);if(!c.children.length)c.removeFromParent()}}})(root);
 return root;
}

export function egg(p,m,x,y,z,w,h,d,n=12,t=8){
 const o=mesh(p,new T.SphereGeometry(1,n,t),m,x,y,z);o.scale.set(w,h,d);return o
}
// Continuous tapered elliptical fabric and padding shapes. Each ring defines an offset and two radii.
export function form(p,m,rows,n=20,round=1,wrinkle=0) {
 const pos=[],uv=[],idx=[],sg=x=>Math.sign(x)*Math.pow(Math.abs(x),round);
 for(let i=0;i<rows.length;i++){
  let [x,y,z,w,d,turn=0]=rows[i];const c=Math.cos(turn),s=Math.sin(turn);
  for(let j=0;j<=n;j++){
   const a=TAU*j/n,r=1+wrinkle*(Math.sin(3*a+i*.87)*.5+Math.sin(5*a+i*.3)*.52);
   let X=w*sg(Math.cos(a))*r,Z=d*sg(Math.sin(a))*r;
   pos.push(x+X*c-Z*s,y+wrinkle*Math.min(w,d)*Math.sin(2*a+.7*i),z+X*s+Z*c);uv.push(j/n,i/(rows.length-1));
   if(j<n&&i<rows.length-1){let k=i*(n+1)+j;idx.push(k,k+n+1,k+1,k+n+1,k+n+2,k+1)}
  }
 }
 for(let j=1;j<n-1;j++){idx.push(0,j,j+1);let k=(rows.length-1)*(n+1);idx.push(k,k+j+1,k+j)}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();return mesh(p,geo,m)
}
export function remapUV(obj,unit=.24){
 obj.traverse(o=>{
  const g=o.geometry;if(!g?.attributes.uv||!o.material.map||o.material.isMeshBasicMaterial||o.userData.keepUV)return;
  const a=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;
  const x=o.position.x,y=o.position.y,z=o.position.z;
  for(let i=0;i<a.count;i+=3){
   let nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i)),nz=Math.abs(n.getZ(i)),axis=nx>ny&&nx>nz?0:ny>nz?1:2;
   for(let j=i;j<i+3&&j<a.count;j++)uv.setXY(j,(axis===0?a.getZ(j)+z:a.getX(j)+x)/unit+.31,(axis===1?a.getZ(j)+z:a.getY(j)+y)/unit+.43);
  }
  uv.needsUpdate=true
 })
 return obj
}
