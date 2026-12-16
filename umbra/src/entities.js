import {T,V,P,TAU,group,mesh,box,rod,ring,arc,plane,tube,plate,decal,paint,batch,steel,tile,ink,halo,glow,shade} from './kit.js';
import {H,ground,stations,mods,gate,clamp,random} from './layout.js';
import {gem,attachment} from './prism.js';
const {sin,cos,abs,hypot,min,max}=Math;
function cicada(m,kind){
 let heavy=kind==='spire',small=kind==='wisp',big=kind==='eclipse';
 const body=group(),frame=group(body),shell=group(frame),cage=group(frame);
 const carbon=steel(0x414354,.32,.78,tile(m.maps.metal,1.19),.026);
 const scales=steel(0x8c8180,.38,.71,tile(m.maps.ivory,1.54),.017);
 const embers=ink(0xff3709,3.2),gold=ink(0xff7328,3.2);
 frame.name='frame';shell.name='shell';cage.name='cage';
 const size=big?4.21:heavy?1.06:small?.61:.86;
 frame.scale.setScalar(size);
 // Split slabs enclose a glowing octahedron, with live gaps between them.
 const main=group(shell);
 for(let j=0;j<4;j++){
   let layer=group(main);layer.rotation.y=.5*P*j+P*.25;
   for(let s of [-1,1]){
    let q=group(layer);q.rotation.z=s===1?0:P;
    const wing=group(q,.045,big?-.123:-.069,.084);
    wing.rotation.x=-.405;
    plate(wing,carbon,[[-.442,.044],[.441,.038],[.05,1.044],[-.051,1.04]],.416,.201,.018);
    plate(wing,scales,[[-.356,.102],[-.309,.092],[-.052,.892],[-.111,.751]],.537,.012,.003);
    plate(wing,carbon,[[.056,.038],[.385,.036],[.191,.504],[.064,.679]],.546,.025,.007);
    rod(wing,embers,[-.368,.03,.533],[.24,.03,.533],.013,5);
    rod(wing,m.amber,[.303,.055,.593],[.107,.642,.593],.016,5);
    if(big){
      let r=group(wing);r.rotation.z=.075;
      plate(r,scales,[[-.29,.132],[.047,.12],[.013,.448],[-.155,.421]],.568,.029,.005);
      for(let i=0;i<3;i++)box(r,carbon,-.127,.169+i*.071,.591,.181-i*.03,.019,.009);
      box(wing,embers,.228,.129,.569,.038,.047,.022);
    }
   }
 }
 if(!big){
  for(let s of [-1,1]){
   let part=group(shell);part.scale.x=s;
   const a=group(part,0,0,.21);
   if(!small){
    plate(a,carbon,[[.312,.212],[.725,.216],[1.186,-.484],[.74,-.249]],0,.172,.027);
    plate(a,scales,[[.546,.205],[.683,.188],[1.079,-.375],[.858,-.176]],.114,.044,.009);
    rod(a,embers,[.555,.13,.148],[1.052,-.391,.148],.021);
    plate(a,carbon,[[1.035,-.523],[1.25,-.588],[1.164,-1.066]],0,.126,.009);
    rod(a,embers,[1.118,-.598,.093],[1.164,-.934,.093],.018);
   }else{
    plate(a,carbon,[[.31,-.045],[.79,.281],[1.62,.57],[1.134,-.052],[.661,-.293]],0,.118,.008);
    plate(a,embers,[[.807,.208],[1.432,.457],[1.149,.137]],.077,.024,.002);
   }
   if(heavy){
    plate(a,scales,[[.259,.267],[.456,.652],[1.188,1.29],[.978,.393],[.776,.177]],-.186,.21,.026);
    plate(a,carbon,[[.469,.426],[1.122,1.218],[.857,.387]],-.04,.101,.018);
    box(a,embers,.83,.655,.018,.038,.599,.031).rotation.z=-.66;
   }
  }
  rod(shell,m.bolt,[0,-.986,0],[0,-1.52,0],.139,5,.007);
 }else{
  // Mechanical fragments in two independently moving orbital planes.
  for(let j=0;j<12;j++){
   let a=TAU*j/12;
   arc(cage,j%3?m.bolt:m.grey,0,0,0,1.308,1.379,a+.018,a+.461,.064,.005,8);
   arc(cage,j%4?m.iron:embers,0,0,.016,1.39,1.408,a+.079,a+.476,.039,0,8);
   const t=group(cage);t.rotation.z=a;
   box(t,m.black,1.32,0,.016,.128,.11,.113);
   box(t,embers,1.323,0,.08,.068,.046,.027);
   if(j%3===1)rod(t,m.iron,[1.354,0,0],[1.768,.042,0],.082,5,.002);
  }
 }
 const r2=group(frame);r2.name='orbital';
 if(big||heavy){
    ring(r2,m.iron,0,0,0,1.51,.028,0,TAU,76,6);
    ring(r2,m.bolt,0,0,0,1.589,.012,0,TAU,76,6);
    for(let j=0;j<7;j++){
     const a=TAU*j/7,k=group(r2);k.rotation.z=a;
     box(k,carbon,1.51,0,0,.13,.208,.1);
     box(k,embers,1.534,0,.063,.057,.065,.071);
    }
 }
 const seed=group(frame);seed.name='seed';
 const inner=mesh(seed,new T.OctahedronGeometry(.41),embers);inner.scale.set(1.01,1.49,1.07);
 ring(seed,gold,0,0,0,.421,.021).rotation.x=P*.475;
 let iris=group(frame,0,0,.662);
 mesh(iris,new T.OctahedronGeometry(small?.173:.151),gold).scale.set(1,1.61,1);
 const flare=glow(frame,0xff4a07,0,.017,.88,1.55,1.57,.92,m.soft);flare.name='flare';
 const streak=glow(frame,0xff6424,0,.004,.87,2.068,.119,.84,m.soft);streak.name='streak';
 const slow=ring(frame,ink(0x55ccff,2.51),0,0,0,1.12,.023);slow.name='slow';slow.visible=false;
 batch(shell);if(big)batch(cage);if(heavy||big)batch(r2);
 return body;
}
function createFoe(source){
 const model=source.clone(true),val={model};
 for(let a of ['shell','frame','seed','flare','streak','cage','orbital','slow']){
   const n=model.getObjectByName(a);
   val[a]=n;if(a==='streak'||a==='flare')n.material=n.material.clone()
 }
 val.armor=[];
 val.shell.traverse(o=>{
   if(o.isMesh&&o.material.isMeshStandardMaterial){
     o.material=o.material.clone();o.material.emissive.set(0xff6318);o.material.emissiveIntensity=0;
     val.armor.push(o.material)
   }
 });
 val.scale=val.frame.scale.x;
 return val
}
function beacon(scene,m,s){
 const q=group(scene,s.x,H,s.z),g=group(q);
 shade(g,m,0,.02,0,3.72,3.72);
 rod(g,m.bolt,[0,0,0],[0,.174,0],1.03,8);
 rod(g,m.iron,[0,.138,0],[0,.263,0],.87,8);
 rod(g,m.black,[0,.23,0],[0,1.338,0],.745,8,.55);
 rod(g,m.grey,[0,1.248,0],[0,1.451,0],.705,8,.716);
 rod(g,m.rubber,[0,1.496,0],[0,1.566,0],.641,8);
 for(let i=0;i<4;i++){
  let x=group(g);x.rotation.y=i*P/2;
  box(x,m.white,0,.783,.539,.76,.989,.184,.064).rotation.x=-.119;
  box(x,m.amber,0,.793,.667,.781,.139,.022);
  box(x,m.black,.423,.781,.453,.092,.889,.105).rotation.x=-.11;
 }
 batch(g);
 let q1=group(q,0,2.46,0);
 let on=ink(0xff992f,3);
 const mark=decal(256,256,c=>{c.font='bold 202px Arial,sans-serif';c.textAlign='center';c.fillStyle='white';c.fillText(s.letter,128,201)});
 plane(q1,mark,0,0,0,.912,.912);
 for(let j=0;j<4;j++){
  const side=group(q1);side.rotation.z=P*.5*j+P*.25;
  box(side,on,0,.51,0,.879,.027,.064);
 }
 let light=halo(q,m.soft,0xff8934,0,.025,0,5,5,.31);
 const beaconGlow=glow(q,0xff8138,0,1.78,.03,2.35,2.77,.34,m.soft);
 for(let r of [.591,.839])ring(q,on,0,r===.591?1.482:.207,0,r,.034).rotation.x=P*.5;
 const pillar=mesh(q,new T.CylinderGeometry(.11,.29,15,8),ink(0x4bfcff,2,{transparent:true,opacity:.27,blending:T.AdditiveBlending,depthWrite:false}),0,8.88,0);
 return (t,cam,lit)=>{
  q1.position.y=2.49+sin(t*1.82)*.09;q1.quaternion.copy(cam.quaternion);
  let c=lit?0x49faff:0xff8732;
  on.color.set(c).multiplyScalar(2.41);beaconGlow.material.color.set(c);light.material.color.set(c);pillar.visible=lit
 }
}
function caches(scene,m){
 const ped=group(scene);
 const items=mods.map(o=>{
  const q=group(scene,o.x,ground(o.x,o.z),o.z),b=group(ped,o.x,ground(o.x,o.z),o.z);
  const l=ink(o.color,2.33);
  shade(b,m,0,.024,0,2.78,2.78);
  box(b,m.black,0,.274,0,.954,.544,.952,.064);
  box(b,m.grey,0,.119,0,1.033,.138,1.024,.042);
  box(b,m.grey,0,.48,0,.982,.152,.982,.021);
  box(b,m.bolt,0,.551,0,.833,.064,.838,.04);
  for(let j=0;j<4;j++){
    const d=group(b);d.rotation.y=j*P/2;
    box(d,m.panel,0,.296,.461,.75,.187,.081,.012);
    box(d,m.black,0,.286,.51,.322,.128,.021);
    for(let s of [-1,1])box(d,m.amber,s*.371,.284,.462,.076,.355,.151,.016);
    box(q,l,.504*sin(j*P/2),.422,.504*cos(j*P/2),.55,.022,.022).rotation.y=j*P/2;
    box(d,m.grey,0,.075,.48,.4,.069,.115);
  }
  const kit=group(q,0,1.126,0);
  const piece=attachment(kit,m,o.id);
  if(o.slot===2){piece.position.x=-1.62;kit.scale.setScalar(.474)}
  else kit.scale.setScalar(o.slot===0?1.065:.486);
  if(o.slot===1)piece.rotation.x=.23;
  const shine=glow(q,o.color,0,1.091,0,1.47,1.69,.393,m.soft);
  ring(q,l,0,.596,0,.379,.012,0,TAU,32,5).rotation.x=P*.5;
  const cone=mesh(q,new T.CylinderGeometry(.522,.251,.979,26,1,true),new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{tint:{value:new T.Color(o.color)}},
   vertexShader:'varying vec2 tx;void main(){tx=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 tx;uniform vec3 tint;void main(){gl_FragColor=vec4(tint,pow(1.-tx.y,2.)*.27);}'
  }),0,1.068,0);
  const light=halo(q,m.soft,o.color,0,.027,0,3.54,3.58,.24);
  const fx=group(q);
  for(let j=0;j<8;j++){
    const a=TAU*j/8;
    let bar=mesh(fx,new T.OctahedronGeometry(.0105),l,.351*cos(a),.71+j*.097,.351*sin(a));bar.scale.y=1.57;
  }
  batch(fx);
  return {q,kit,piece,fx,o};
 });
 batch(ped,true);
 return (g,t)=>{
  for(let {q,kit,piece,fx,o} of items){
   q.visible=!g.owned[o.id];
   if(!q.visible)continue;
   kit.position.y=1.162+.083*sin(t*1.83+o.id);
   kit.rotation.y=sin(t*.92+o.id)*.79;
   if(o.slot===0)piece.userData.spin.rotation.y=t*1.6;
   if(o.slot===1)piece.rotation.z=t;
   fx.rotation.y=-t*.81;fx.position.y=.138*sin(t*2.47);
  }
 }
}
function extraction(scene,m){
 let q=group(scene,gate.x,0,gate.z);
 for(let j=0;j<3;j++){
   const r=1.483+j*.349;
   ring(q,m.aqua,0,.13+j*.041,0,r,.019,0,TAU,76,6).rotation.x=P*.5;
 }
 let a=mesh(q,new T.CylinderGeometry(.42,1.65,25,38,1,true),ink(0x45ecff,1,{blending:T.AdditiveBlending,transparent:true,depthWrite:false,opacity:.29}),0,12.5,0);
 glow(q,0x46ffff,0,2.1,0,6.2,9.9,.72,m.soft);
 halo(q,m.soft,0x48efff,0,.04,0,9.5,9.5,.7);
 for(let i=0;i<12;i++){
  let th=TAU*i/12;
  box(q,m.aqua,1.458*sin(th),.54,1.458*cos(th),.04,.66,.04);
 }
 q.visible=false;return q
}
export function makeActors(scene,m){
 let sources={};
 const terminal=stations.map(s=>beacon(scene,m,s)),stash=caches(scene,m),exit=extraction(scene,m);
 const foes=new Map();let prev;
 const pool={};
 for(let k of ['spire','shard','wisp','eclipse']){sources[k]=cicada(m,k);pool[k]=[]}
 for(let i=0;i<4;i++)for(const k of ['wisp','shard'])pool[k].push(createFoe(sources[k]));
 const marks=new Map();
 const hot=ink(0xff5917,4.25);
 const bullet=group();
 mesh(bullet,new T.IcosahedronGeometry(.137,1),ink(0xffcf68,3.21));
 glow(bullet,0xff5216,0,0,0,1.17,1.16,1,m.soft);
 let trail=mesh(bullet,new T.OctahedronGeometry(.12),hot,0,0,-.32);trail.scale.z=4.9;
 const hazard=group();
 ring(hazard,hot,0,.01,0,1,.019).rotation.x=-P*.5;
 let inner=ring(hazard,hot,0,.04,0,1,.009);inner.name='inner';inner.rotation.x=-P*.5;
 let hitArea=mesh(hazard,new T.CircleGeometry(1,56),ink(0xff5212,1,{transparent:true,opacity:.32,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}));hitArea.rotation.x=-P*.5;
 for(let i=0;i<12;i++){
   let q=group(hazard);q.rotation.y=i*P/6;
   box(q,hot,0,.067,.934,.014,.099,.068);
 }
 function sync(g,cam,t,preview){
  const {cinematic=false,ignite=1,flare=0}=preview||{};
  if(g!==prev){
   for(const f of foes.values()){f.model.removeFromParent();pool[f.type].push(f)}
   foes.clear();prev=g;
  }
  for(const e of g.foes){
   let f=foes.get(e.id);
   if(e.dead){if(f){f.model.removeFromParent();pool[e.type].push(f);foes.delete(e.id)}continue}
   if(!f){
    f=pool[e.type].pop()||createFoe(sources[e.type]);f.type=e.type;foes.set(e.id,f);scene.add(f.model)
   }
   const q=f.model;
   q.visible=!cinematic||e.big||ignite>.01;
   if(!q.visible)continue;
   const growth=cinematic&&!e.big?ignite:(!e.born?1:clamp((g.time-e.born)*2.6));
   const hop=cinematic?.252*sin(t*1.37+e.phase)*clamp(18.2-t):0;
   q.position.set(e.x,e.y+hop+(1-growth)*3.71,e.z);
   q.lookAt(cam.position);if(e.big)q.rotation.x*=.27;
   const reaction=clamp(e.lit/.18),pulse=(e.impact||0)*reaction;
   const recoil=pulse*(1-(reaction**6)*.64),jolt=recoil*(e.big?.36:1);
   const size=f.scale*(1+e.wind*.087)*growth;
   const side=(e.lean||0);
   // Visual reaction stays local to the shell. Its collision centre remains fixed.
   f.frame.position.set(-side*jolt*.19,jolt*.071,-jolt*.32);
   f.frame.scale.set(size*(1+jolt*.133),size*(1-.125*jolt),size*(1-.104*jolt));
   f.frame.rotation.x=-jolt*.32;f.frame.rotation.y=-jolt*side*.42;
   for(const mat of f.armor)mat.emissiveIntensity=pulse*reaction**3*.93;
   f.frame.rotation.z=e.big?.043*sin(t):.153*sin(t*1.65+e.phase);if(e.big&&cinematic){f.frame.rotation.z+=flare*.088;f.frame.scale.multiplyScalar(1+flare*.027)}
   f.frame.rotation.z+=jolt*(side*.221+.132*sin(9.21*e.phase));
   f.shell.rotation.y=e.big?t*.159:sin(e.phase)*.241;
   f.seed.rotation.y=-t*1.69;
   f.slow.visible=e.slow>0;f.slow.rotation.x=1.25;
   if(e.big)f.cage.rotation.set(.285*cos(t*.44),.314*sin(t*.37),t*.132);
   if(e.big||e.spire)f.orbital.rotation.set(e.spire?1.26:1.41,.24*sin(t*.54),e.big?.218*sin(t*.44):-t*.38,'ZXY');
   const heat=e.wind>0?1.93-e.wind:e.lit>0?pulse*1.09:e.big?flare:0;
   f.flare.scale.setScalar(1.22+heat*1.02+.096*sin(4*t+e.phase));
   f.flare.material.color.set(e.slow>0?0x338bff:e.lit>0?0xffffe6:0xff4208);
   f.flare.material.opacity=.68+.22*sin(5*t+e.phase)+heat*.8;
   f.streak.scale.x=1.9+2.46*heat;f.streak.material.opacity=.74+1.74*heat;
  }
  terminal.forEach((fn,i)=>fn(t,cam,g.flags[i]));stash(g,t);
  exit.visible=g.phase===2;exit.rotation.y=t*.625;
  for(const [o,el] of marks)if(!g.orbs.includes(o)&&!g.fields.includes(o)){el.removeFromParent();marks.delete(o)}
  for(const o of g.orbs){
   let el=marks.get(o);if(!el){el=bullet.clone();marks.set(o,el);scene.add(el)}
   el.position.set(o.x,o.y,o.z);el.lookAt(o.x+o.vx,o.y+o.vy,o.z+o.vz);
   el.scale.setScalar(o.source.big?1.68:1.07)
  }
  for(const f of g.fields){
   let el=marks.get(f);if(!el){el=hazard.clone();marks.set(f,el);scene.add(el)}
   el.position.set(f.x,f.y,f.z);el.scale.setScalar(f.r);
   el.rotation.set(0,t*.46,0);
   let normal=new V(ground(f.x-.1,f.z)-ground(f.x+.1,f.z),.2,ground(f.x,f.z-.1)-ground(f.x,f.z+.1)).normalize();
   el.quaternion.setFromUnitVectors(new V(0,1,0),normal);el.rotateY(t*.46);
   const r=el.getObjectByName('inner');r.scale.setScalar(f.life/f.total);
  }
 }
 return {sync,foes}
}
