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
 const loader=new T.TextureLoader();
 const names=['ivory','metal','stone','deck','pano','bench'];
 let maps={};await Promise.all(names.map(async k=>{let t=await loader.loadAsync(ART[k]);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;maps[k]=t}));
 maps.env=maps.pano.clone();maps.env.mapping=T.EquirectangularReflectionMapping;maps.env.needsUpdate=true;
 return maps
}
export function kit(t){
 const m={
  grey:steel(0x777e83,.46,.68,t.metal,.018),panel:steel(0x969da1,.57,.46,t.ivory,.024),
  black:steel(0x222a32,.58,.55,t.metal,.015),rubber:steel(0x10151d,.75,.12),
  iron:steel(0x5e636b,.38,.76),edge:steel(0xc1c5ca,.31,.83),bolt:steel(0x383d44,.45,.77),
  white:steel(0xf3f4f2,.54,.3,t.ivory,.02),ceramic:steel(0xd8dddf,.39,.46,t.ivory,.012),
  amber:steel(0xff5a1d,.46,.33,t.ivory,.014),rust:steel(0xbe4018,.56,.27,t.ivory,.012),
  snow:steel(0xe2ebf5,.91,.05,t.ivory,.012),rock:steel(0xb9c7d4,.83,.05,t.stone,.09),
  aqua:ink(0x53ffff,2.95),hot:ink(0xff6725,3.8),lamp:ink(0xffe6c7,3),red:ink(0xff2911,3.1),
  glass:steel(0x193c45,.19,.62,null,0,{emissive:0x0a3441,emissiveIntensity:.46}),
  line:ink(0xe9f5ff,1.45),dark:ink(0x080b11,1),maps:t
 };
 const fade=paint(128,128,(c,w)=>{let g=c.createRadialGradient(64,64,0,64,64,64);
 [[0,1],[.12,.76],[.3,.43],[.6,.12],[1,0]].forEach(([t,a])=>g.addColorStop(t,'rgba(255,255,255,'+a+')'));c.fillStyle=g;c.fillRect(0,0,w,w)});
 m.soft=fade;
 m.shadow=new T.MeshBasicMaterial({map:fade,color:0x020407,transparent:true,opacity:.92,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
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
