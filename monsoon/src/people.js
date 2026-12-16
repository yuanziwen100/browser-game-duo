// Compact offline stream of Blender mesh sections, keyed by costume and bone.
// Vertices are in bone-local coordinates. Materials and static sections are shared.
import * as T from 'three';
import {step} from './math.js';
import palette from '../blender/materials.json';
export async function loadPeople(){
 const gz=Uint8Array.fromBase64?Uint8Array.fromBase64(ART.people):Uint8Array.from(atob(ART.people),x=>x.charCodeAt(0));
 const stream=new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'));
 const bytes=await new Response(stream).arrayBuffer();
 const data=new DataView(bytes),len=data.getUint32(0,true);
 const info=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,len)));
 const start=len+4,units=info.units;
 const calcColor=(name)=>new T.Color('#'+palette[name][1]).multiplyScalar(palette[name][2]);
 function attributes(key){
  let [offset,n,count]=info.records[key],i=start+offset;
  let pos=new Float32Array(n*3),normal=new Float32Array(n*3),tex=new Float32Array(n*2),color=new Float32Array(n*3);
  let surface=new Uint8Array(n),idx=new Uint16Array(count);
  for(let j=0;j<n;j++,i+=17){
   for(let k=0;k<3;k++){
    pos[j*3+k]=data.getInt16(i+k*2,true)/units;
    normal[j*3+k]=data.getInt8(i+k+6)/127;
    color[j*3+k]=(data.getUint8(i+k+14)/157)**2
   }
   surface[j]=data.getUint8(i+9);
   tex[j*2]=data.getUint16(i+10,true)/65535;tex[j*2+1]=data.getUint16(i+12,true)/65535
  }
  for(let j=0;j<count;j++)idx[j]=data.getUint16(i+j*2,true);
  return {pos,normal,tex,color,idx,surface,n}
 }
 return {attributes,info,calcColor}
}
export function fabricAtlas(m,paint,random){
 let maps=m.maps,people=maps.characters;
 const materials={},names=['plain','fatigue','jungle','webbing','khaki','weave','bandana','camo','jacket','ruck','pants','sleeves','pores'];
 const canvas=paint(2048,2048,(c,w)=>{
  c.fillStyle='#ffffff';c.fillRect(0,0,w,w);
  for(let [i,k] of names.entries())if(maps[k]?.image)c.drawImage(maps[k].image,(i%4)*512,Math.floor(i/4)*512,512,512);
  const grain=c.createImageData(512,512),d=grain.data,r=random(9331);
  for(let i=0;i<512*512;i++){
   let x=i%512,y=i>>9,noise=(r()+r()-1)*.137+.031*Math.sin(.035*x+.36*Math.cos(.57*y))+.017*Math.sin(.084*y-.134*x);
   if(r()<.033)noise-=r()*.134;
   const value=Math.min(255,243+noise*191);
   d[4*i]=value;d[4*i+1]=value*.992;d[4*i+2]=value*.98;d[4*i+3]=255
  }
  c.putImageData(grain,0,1536)
 });
 const fields=people.info.materials.map(k=>{
  const skin=['epidermis','skin','neck','ear','elbow'].includes(k);
  const color=people.calcColor(k);
  if(skin)color.multiplyScalar(1.167);
  return materials[k]={idx:skin?12:Math.max(0,names.indexOf(palette[k][0])),color}
 });
 return {materials,fields,people,canvas}
}
export function addCharacter(s,bones,kind,lite){
 const byName=Object.fromEntries(bones.map(b=>[b.name,b])),driver=kind===4;
 const parts=s.people.info.actors[(driver?1:kind)+(lite?8:0)];
 for(let [bone,part,key] of parts){
  if(driver&&['armband','pack','straps','vest','ShirtFront','pockets','scarf','knee','belt'].includes(part))continue;
  const {pos,normal,tex,color,idx,surface,n}=s.people.attributes(key);
  const a=new T.BufferGeometry();
  let hand=bone.startsWith('grip'),parent=byName[bone]||(hand?byName.arms:null);
  if(!parent)throw Error('Missing bone '+bone);
  const obj=new T.Mesh(a,s.plain);parent.add(obj);
  // Blend the base of the neck back into the collar. The upper lid uses the
  // same falloff as the editable closed-eye shape in the Blender file.
  if(part==='Sculpt'||part==='Eyes'){
   const blend=new Float32Array(n),joint=new Uint16Array(n);
   const lid=bones.indexOf(byName.blink),neck=bones.indexOf(byName.chest),look=bones.indexOf(byName.gaze);
   for(let i=0;i<n;i++){
    const x=Math.abs(pos[3*i])*1000,y=pos[3*i+1]*1000,z=pos[3*i+2]*1000;
    if(y<13){joint[i]=neck;blend[i]=1-step(-39,13,y)}
    else if(part==='Eyes'){
     if(s.people.info.materials[surface[i]]!=='ivory'){joint[i]=look;blend[i]=1}
    }else if(y>115&&y<134&&x<51){
     const h=y-120-.078*(x-32);
     joint[i]=lid;blend[i]=step(-.83,.94,h)*(1-step(4.1,10.6,h))*(1-step(11.9,17.4,Math.abs(x-32)))*step(73,82,z)
    }
   }
   a.setAttribute('blend',new T.BufferAttribute(blend,1));
   a.setAttribute('joint',new T.BufferAttribute(joint,1))
  }
  if(hand){
   const left=bone==='grip1';
   if(byName[bone]){
    const socket=left?new T.Vector3(.039,-.018,-.039):new T.Vector3(-.043,-.019,-.036);
    obj.quaternion.setFromUnitVectors(socket.clone().normalize(),new T.Vector3(0,1,0));
    obj.rotateOnWorldAxis(new T.Vector3(0,1,0),left?.42:-.42);
    obj.position.copy(socket.applyQuaternion(obj.quaternion)).negate()
   }else if(driver)obj.position.set(left?.157:-.157,-.17,.342);
   else if(left)obj.position.set(-.047,-.062,.459);
   else obj.position.set(-.094,-.083,.235)
  }
  for(let i=0;i<n;i++){
    const mat=s.fields[surface[i]],id=mat.idx;
    tex[2*i]=(id%4+.009+.982*tex[2*i])/4;
    tex[2*i+1]=(3-Math.floor(id/4)+.009+.982*tex[2*i+1])/4;
    color[i*3]*=mat.color.r;color[i*3+1]*=mat.color.g;color[i*3+2]*=mat.color.b
  }
  a.setAttribute('position',new T.BufferAttribute(pos,3));a.setAttribute('normal',new T.BufferAttribute(normal,3));
  a.setAttribute('uv',new T.BufferAttribute(tex,2));a.setAttribute('tint',new T.BufferAttribute(color,3));
  a.setIndex(new T.BufferAttribute(idx,1))
 }
}
