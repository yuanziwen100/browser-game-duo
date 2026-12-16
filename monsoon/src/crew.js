import {fabricAtlas,addCharacter} from './people.js';
import {T,V,P,TAU,mesh,group,box,rod,tube,steel,tile,batch,shade,plane,plate,ink,halo,glow,egg,paint,decal,form,ring} from './kit.js';
import {clamp,random,mix,step,damp,fade} from './math.js';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
const {sin,cos,abs,min,max,hypot,atan2,acos,asin,sqrt}=Math;
function outfits(m){
 const {materials,fields,people,canvas:atlas}=fabricAtlas(m,paint,random);
 let surface=new T.MeshStandardMaterial({map:atlas,vertexColors:true,metalness:.005,roughness:.654,side:T.FrontSide});
 // Residual indirect diffuse and subtle wet rim on moving figures in shade.
 surface.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 garmentUV;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\ngarmentUV=uv;');
  shader.fragmentShader='varying vec2 garmentUV;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   float grazing=pow(1.0-max(dot(normal,normalize(vViewPosition)),0.0),3.0);
   vec3 n=normalize(normal);
   vec3 direct=normalize(vec3(-.544,.814,.462));
   float cheek=dot(n,direct);
   float fill=clamp(.43+.69*cheek,.0,1.);
   float edge=pow(max(0.,dot(n,normalize(vec3(.658,.516,-.514)))),3.);
   outgoingLight=outgoingLight*(.46+.44*fill)+diffuseColor.rgb*(vec3(.052,.058,.065)+vec3(.426,.398,.352)*fill);
   outgoingLight+=vec3(.016,.022,.027)*grazing+edge*vec3(.071,.099,.129);
   if(garmentUV.x<.25 && garmentUV.y<.25){
    float luma=smoothstep(.022,.194,diffuseColor.r);
    float wet=pow(max(0.,dot(normalize(direct+normalize(vViewPosition)),n)),32.);
    outgoingLight*=.76+.26*fill;
    outgoingLight+=luma*(vec3(.072,.06,.048)*wet+.25*diffuseColor.rgb*max(0.,cheek));
   }
   #include <opaque_fragment>`)
 };
 return {...materials,fields,people,surface,plain:{idx:0,color:new T.Color(0xffffff)}}
}
// Build a skeleton once per costume and animation detail. Transform the disconnected
// meshes into one skinned surface; seams hide inside cuffs, padding and fabric folds.
function bake(root,bones,mat){
 let xyz=[],norm=[],tex=[],col=[],skin=[],wt=[],indices=[],trash=[];
 root.updateMatrixWorld(true);
 bones.forEach((bone,j)=>{
  const parts=bone.children.filter(c=>!c.isBone);
  for(let part of parts){
   part.traverse(o=>{
    if(!o.isMesh)return;
    let g=o.geometry;g.applyMatrix4(o.matrixWorld);
    let mat=o.material,id=mat.idx,C=mat.color,n=xyz.length/3;
    let a=g.attributes.position,b=g.attributes.normal,uv=g.attributes.uv,tint=g.attributes.tint;
    let offsetX=(id%4)/4,offsetY=1-(Math.floor(id/4)+1)/4;
    for(let i=0;i<a.count;i++){
     xyz.push(a.getX(i),a.getY(i),a.getZ(i));norm.push(b.getX(i),b.getY(i),b.getZ(i));
     let U=clamp(uv.getX(i),.007,.993),W=clamp(uv.getY(i),.007,.993);
     if(mat.crop){let [x,y,w,h]=mat.crop;U=x+w*U;W=y+h*W}
     tex.push(tint?uv.getX(i):offsetX+U/4,tint?uv.getY(i):offsetY+W/4);
     let occl=(.83+.17*clamp(a.getY(i)*1.2))*(g.attributes.ao?.getX(i)??1);
     if(tint)col.push(tint.getX(i)*occl,tint.getY(i)*occl,tint.getZ(i)*occl);else col.push(C.r*occl,C.g*occl,C.b*occl);const w=g.attributes.blend?.getX(i)||0;
     skin.push(j,w?g.attributes.joint.getX(i):0,0,0);wt.push(1-w,w,0,0)
    }
    if(g.index)for(let i of g.index.array)indices.push(n+i);else for(let i=0;i<a.count;i++)indices.push(n+i);
    g.dispose()
   });
   trash.push(part)
  }
 });
 for(let o of trash)o.removeFromParent();
 let g=new T.BufferGeometry();
 for(let [key,val,k] of [['position',xyz,3],['normal',norm,3],['uv',tex,2],['color',col,3],['skinWeight',wt,4]])g.setAttribute(key,new T.Float32BufferAttribute(val,k));
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(skin,4));g.setIndex(indices);
 let skinMesh=new T.SkinnedMesh(g,mat);
 let skel=new T.Skeleton(bones);
 skinMesh.add(root);skinMesh.bind(skel);skinMesh.castShadow=false;skinMesh.receiveShadow=true;
 skinMesh.boundingSphere=new T.Sphere(new V(0,.86,0),2.32);
 return skinMesh
}
import {remoteTool} from './field-view.js';
function model(s,kind,lite=false,standing=false){
 const chief=kind===3,dense=kind===2,hat=kind===1||kind===4,driver=kind===4;
 const bones=[];
 function joint(parent,name,x=0,y=0,z=0){
  let b=new T.Bone();b.name=name;parent?.add(b);b.position.set(x,y,z);bones.push(b);return b
 }
 const root=joint(null,'basis'),hips=joint(root,'pelvis',0,.923,0),chest=joint(hips,'chest',0,.061,0);
 const head=joint(chest,'head',0,.519,.052),arms=joint(chest,'arms',0,.404,.034);
 for(let sign of [-1,1]){
  const thigh=joint(hips,'thigh'+sign,.099*sign,-.014,0),shin=joint(thigh,'shin'+sign,0,-.426,0);
  joint(shin,'foot'+sign,0,-.406,0);
  const upper=joint(chest,'upper'+sign,.197*sign,.378,.022);
   if(standing){
    let lower=joint(upper,'lower'+sign,0,-.302,0);
    joint(lower,'grip'+sign,0,-.289,0)
   }else joint(chest,'lower'+sign,.197*sign,.076,.022);
 }
 joint(head,'blink');joint(head,'gaze');
 addCharacter(s,bones,kind,lite);
 if(driver||standing)return bake(root,bones,s.surface);
 // Fictional low-poly field prop for distant characters.
 const prop=group(joint(arms,'carried'),-.094,-.003,.036);prop.rotation.y=.044;
 box(prop,s.dark,0,-.011,.257,.066,.086,.401);
 box(prop,s.iron,0,.037,.261,.048,.027,.315);
 box(prop,s.dark,0,.067,.236,.05,.051,.069);
 box(prop,s.dark,0,-.044,.033,.071,.108,.153);
 box(prop,s.dark,0,-.113,.365,.063,.165,.098).rotation.x=.16;
 box(prop,kind===0?s.suede:s.iron,0,-.004,.472,.072,.062,.233);
 rod(prop,s.dark,[0,0,.51],[0,0,.779],.015,9);
 rod(prop,s.iron,[0,0,.709],[0,0,.783],.026,9);
 box(prop,s.dark,0,.029,.573,.024,.078,.041);
 if(!lite){
  box(prop,s.iron,0,-.073,.255,.049,.105,.061);
  for(let j=0;j<7;j++)box(prop,s.dark,0,.006,.39+.024*j,.077,.063,.008);
  if(chief)box(prop,s.gold,0,.015,.372,.078,.067,.036)
 }
 return bake(root,bones,s.surface)
}
function assemble(data){
 const a={};data.skeleton.bones.forEach(b=>a[b.name]=b);return a
}
const vec=new V(),line=new V(),side=new V(),tmp=new V(),down=new V(0,-1,0),qu=new T.Quaternion();
export function animate(b,e,t){
 const walk=e.walk||0,crouch=e.crouch||0,combat=e.ready||0,cycle=e.phase+t*.003;
 const fall=e.dead?clamp((t-e.down)/.88):0;
 let roll=step(.115,.88,fall),kneel=step(.0,.55,fall)*(1-step(.52,.95,fall));
 const slip=e.dir||1,cr=crouch*(1-roll)+kneel*.76,hit=clamp((e.stun||0)/.235),lift=walk*(1-roll);
 let recoil=clamp((e.flash||0)/.12);
 const bob=-.021*lift*cos(cycle*2+.06);
 const H=.887-.318*cr-.024*combat-bob-.029*lift+.004*sin(t*2.3+e.id)-hit*.042;
 const seed=e.id||0;
 const interval=3.61+.58*cos(seed*7.1);
 const timer=((t+interval+.374+seed*7.754)%interval+interval)%interval;
 const blink=step(0,.073,timer)*(1-step(.091,.206,timer));
 let lid=e.blink??max(blink,.61*hit,step(.0,.21,fall));
 b.blink.position.set(0,-.00765*lid,.00069*lid);
 const focus=t*1.54+seed;
 const shift=.48*sin(focus)+.52*Math.tanh(5*sin(focus*2.617+1.35));
 b.gaze.position.set(shift*(.000786-.000423*combat),.000395*cos(focus*1.22)-.00061*combat,-.000082*abs(shift));
 b.pelvis.position.set(.017*lift*sin(cycle)+slip*.23*roll,mix(H,.152+.016*sin(fall*13.62)*(1-fall),roll),-roll*.22);
 b.pelvis.rotation.set(-.052-.16*cr-1.03*roll,.182+lift*.176*sin(cycle+.38)+roll*.62*slip,-.038*sin(cycle)*lift+slip*.96*roll,'ZXY');
 b.chest.rotation.set(.14+.026*combat+.284*cr+.102*lift-.286*hit-.093*recoil-.39*roll,-.192-.157*lift*sin(cycle)+slip*.181*hit-.29*roll,slip*(.142*hit-.2*roll));
 b.head.rotation.set(-.056-.165*cr-.117*lift+.06*sin(cycle)*lift-.34*hit+.16*roll,.052+sin(t*1.23+seed)*(.293-.271*combat)-.381*roll,.03+slip*hit*.16);
 if(e.pilot){
  b.pelvis.rotation.set(0,.031,0);
  b.chest.rotation.set(.089,-.031,.009*sin(t*1.71));
  b.head.rotation.set(.092+.04*sin(t*1.76),.081+.147*sin(t*1.2)+1.07*e.glance,.062*e.glance);
  b.arms.rotation.set(-.089,0,.054*sin(t*1.71))
 }else if(e.passenger){
  b.pelvis.position.set(0,.485,0);b.pelvis.rotation.set(.06,-.107,0);
  b.chest.rotation.set(.173+.027*cos(t*1.72),.131,.01);
  b.arms.rotation.set(.695,.024,.021);
  b.head.rotation.set(-.089+.063*sin(t*1.06),.447+.36*sin(t*.966),.082)
 }else b.arms.rotation.set(.443*(1-combat)-.044-.134*cr+.061*lift*sin(cycle+.51)-recoil*.127-.49*hit+roll*1.34+clamp(e.elevation||0,-.35,.41)*combat,
  .406*(1-combat)+.18*hit+.43*roll*slip,-.138*(1-combat)-.045+.31*roll*slip);
 for(let sign of [-1,1]){
  let thigh=b['thigh'+sign],shin=b['shin'+sign],foot=b['foot'+sign];
  let f=cycle+(sign===1?0:P);
  const speed=hypot(e.vx||0,e.vz||0);
  const pace=min(1.23,.89+.094*speed);
  const stride=clamp(sin(f)*1.13,-1,1)*.268*lift*pace*(1-.32*cr);
  const front=speed>.06?(e.vx*sin(e.yaw)+e.vz*cos(e.yaw))/speed:1;
  const cross=speed>.06?(e.vx*cos(e.yaw)-e.vz*sin(e.yaw))/speed:0;
  // Solve the arm in chest space. Wrist targets move with the prop, shoulders stay on the body.
  const upper=b['upper'+sign],lower=b['lower'+sign];
  const hand=(e.pilot||e.passenger?vec.set(.157*sign,-.17,.342):sign===1?vec.set(-.047,-.062,.459):vec.set(-.094,-.083,.235)).applyQuaternion(b.arms.quaternion).add(b.arms.position);
  if(!e.pilot&&!e.passenger){
   side.set(sign===1?.039:-.043,sign===1?-.018:-.019,sign===1?-.039:-.036).applyQuaternion(b.arms.quaternion);
   hand.add(side)
  }
  const axis=line.copy(hand).sub(upper.position),len=axis.length();axis.normalize();
  const L=min(.584,max(.055,len)),A=.302,B=.289;
  const reach=(A*A+L*L-B*B)/(2*L),offset=sqrt(max(.00001,A*A-reach*reach));
  const hint=side.set(sign*(sign===1?.51:.983),-1,sign===1?-.26:.276);
  hint.addScaledVector(axis,-hint.dot(axis)).normalize();
  const elbow=lower.position.copy(upper.position).addScaledVector(axis,reach).addScaledVector(hint,offset);
  upper.quaternion.setFromUnitVectors(down,tmp.copy(elbow).sub(upper.position).normalize());
  tmp.copy(hand).sub(elbow);lower.scale.y=tmp.length()/B;
  lower.quaternion.setFromUnitVectors(down,tmp.normalize());
  if(e.passenger){
   thigh.rotation.set(-1.64,.044*sign,.043*sign);
   shin.rotation.x=1.03+.094*sign;foot.rotation.x=.553;
   continue
  }
  // Plant the stance foot on the same plane as the collision capsule.
  let z=(.094+.084*combat)*sign*(1-.83*lift)+stride*front+.081*cr*sign;
  const target=vec.set((.155+.04*cr+.021*combat)*sign+stride*cross*.658,.078+.118*lift*max(0,cos(f)),z);
  target.sub(b.pelvis.position).applyQuaternion(qu.copy(b.pelvis.quaternion).invert()).sub(thigh.position);
  const R=clamp(target.length(),.155,.831);
  const knee=P-acos(clamp((.426**2+.406**2-R*R)/(2*.426*.406),-.999999,.999999));
  const hip=-atan2(target.z,hypot(target.x,target.y))-acos(clamp((.426**2+R*R-.406**2)/(2*.426*R),-.99999,.99999));
  thigh.rotation.set(mix(hip,-.465-.48*sign*slip,roll),0,mix(atan2(target.x,-target.y),.45*sign,roll),'ZXY');
  shin.rotation.x=mix(knee,.75+.391*sign,roll);
  foot.quaternion.copy(b.pelvis.quaternion).multiply(thigh.quaternion).multiply(shin.quaternion).invert();
  foot.rotateY(.149*sign);foot.rotateX(.136*lift*max(0,cos(f)));
  if(roll)foot.quaternion.slerp(qu.setFromAxisAngle(side.set(1,0,0),.328),roll);
 }
}
export function crew(scene,m){
 const textures=outfits(m),templates=new Map(),figures=new Map();
 const teamMaterials=['vec3(.36,.83,1.17)','vec3(1.31,.59,.321)'].map(color=>{
  const mat=textures.surface.clone()
  mat.onBeforeCompile=shader=>{
   textures.surface.onBeforeCompile(shader)
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', 'if(garmentUV.x>=.25 || garmentUV.y>=.25){outgoingLight *= '+color+';}\n#include <opaque_fragment>')
  }
  mat.customProgramCacheKey=()=>color
  return mat
 })
 function study(kind){
  const o=model(textures,kind,false,true);
  return {o,b:assemble(o),surface:o.material}
 }
 function figure(kind,lite){
  let id=kind+(lite?8:0);
  if(!templates.has(id))templates.set(id,model(textures,kind,lite));
  let o=clone(templates.get(id));o.boundingSphere=new T.Sphere(new V(0,.86,0),2.32);o.receiveShadow=true;
  return {o,b:assemble(o)}
 }
 function actor(e){
  let root=group(scene),sh=shade(root,m,0,.032,0,1.31,.94),cast=shade(root,m,-.33,.024,.53,.834,2.28);
  cast.rotation.z=.516;let f=glow(root,0xff9424,0,0,0,.72,.72,.81,m.soft);f.material.color.multiplyScalar(3.6);
  let hit=glow(root,0xffba74,0,0,0,.69,.69,.52,m.soft);
  let data={root,sh,cast,f,hit,id:e.id,kind:e.kind};figures.set(e.id,data);return data
 }
 function draw(enemies,t,cam){
  for(let v of figures.values())v.root.visible=false;
  for(let e of enemies){
   let d=Math.hypot(e.x-cam.position.x,e.z-cam.position.z);
   if(d>52||e.dead&&t-e.down>9.75)continue;
   let v=figures.get(e.id);
   if(v?.kind!==e.kind){if(v)dispose(v);v=actor(e)}
   let {root,f,hit,sh,cast}=v;
   const detail=d>(cam.fov<42?14:8.33)?'low':'high';
   if(!v[detail]){v[detail]=figure(e.kind,detail==='low');root.add(v[detail].o)}
   if(v.low)v.low.o.visible=detail==='low';if(v.high)v.high.o.visible=detail==='high';
   const {o,b}=v[detail];
   let delta=e.dead?t-e.down:0,fall=step(.1,.72,delta);
   root.visible=true;root.position.set(e.x,(e.y||0)-step(8.68,9.75,delta)*.52,e.z);o.rotation.y=e.yaw;
   o.scale.setScalar(e.kind===3?1.096:e.kind===2?1.045:1);
   sh.scale.set(1+fall*.61,1+fall*.57,1);cast.visible=delta<.81;
   animate(b,e,t);
   if(e.player){
    o.material=teamMaterials[e.team]
    const kind=e.action||e.tool||0
    if(b.carried)b.carried.scale.setScalar(kind?.0001:1)
    if(kind&&!b.tools?.[kind]){
     const obj=remoteTool(m,kind)
     obj.position.set(-.094,-.083,.235);b.arms.add(obj)
     b.tools??=[];b.tools[kind]=obj
    }
    if(b.tools)b.tools.forEach((obj,i)=>{
     obj.visible=i===kind&&!(e.action===1&&e.actionT<.39)
     if(!obj.visible)return
     const s=e.action===2?Math.sin(Math.PI*(1-e.actionT/.46)):0
     obj.rotation.set(.34+s*.63,.075,-.13+s*1.74)
     if(e.action===1)b.arms.rotation.x-=.82*Math.sin(Math.PI*(1-e.actionT/.6))
     if(e.action===2)b.arms.rotation.y+=s*.72
    })
    if(!e.dead){
     b.chest.rotation.z+=e.lean*.47
     b.head.rotation.z-=e.lean*.17
     b.pelvis.position.x-=e.lean*.078
     if(e.climbing>0){
      b.arms.rotation.x-=.87*e.climbing
      b.chest.rotation.x+=.18*e.climbing
     }
    }
   }
   f.visible=e.flash>0&&!e.dead;hit.visible=e.stun>.10;
   if(f.visible){
    f.material.opacity=clamp(e.flash/.091);b.arms.updateWorldMatrix(true,false);
    f.position.set(-.061,0,.834).applyMatrix4(b.arms.matrixWorld).sub(root.position)
   }
   if(hit.visible){
    hit.position.set(-.13*sin(e.yaw),1.24-(e.crouch||0)*.29,-.13*cos(e.yaw));hit.material.opacity=clamp((e.stun-.1)*3.23)
   }
  }
 }
 function dispose(v){
  v.root.removeFromParent();v.low?.o.skeleton.dispose();v.high?.o.skeleton.dispose();
  for(let i of [v.sh,v.cast])i.geometry.dispose();
  for(let i of [v.f,v.hit])i.material.dispose();
  figures.delete(v.id)
 }
 function clear(){for(let v of figures.values())dispose(v)}
 return {draw,clear,figure,figures,study}
}
