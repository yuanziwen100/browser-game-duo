import {T,V,P,TAU,group,mesh,box,ring,glow,halo,paint,ink,steel,plane} from './kit.js';
import {random,clamp,mix,v3} from './math.js';
import {haze} from './weather.js';
const {sin,cos,max,min,abs}=Math;
export function effects(scene,m){
 let fragments=[],lines=[],stains=[],clouds=[],lights=[],waves=[],ix=0,rand=random(3766);
 const rng=()=>rand()-.5;
 const base=new T.Object3D(),quat=new T.Quaternion(),axis=new V(0,1,0),forward=new V(0,0,1);
 const sparks=new T.InstancedMesh(new T.OctahedronGeometry(1),ink(0xffffff),560);
 sparks.frustumCulled=false;sparks.count=0;sparks.instanceMatrix.setUsage(T.DynamicDrawUsage);sparks.layers.set(1);scene.add(sparks);
 const v=new V(),a=new V(),b=new V(),color=new T.Color();
 const boltGeo=new T.CylinderGeometry(1,1,1,5);
 const smog=haze();
 const chip=paint(128,128,c=>{
   for(let i=0;i<41;i++){
    let d=rand()*42,az=rand()*TAU;c.fillStyle=i%2?'#211d17b3':'#130d0888';c.beginPath();
    c.ellipse(64+cos(az)*d,64+sin(az)*d,rand()*9,rand()*5,az,0,TAU);c.fill()
   }
   c.fillStyle='#0d0b08';c.beginPath();
   for(let i=0;i<24;i++){let f=13+rand()*11;c.lineTo(64+f*cos(TAU*i/24),64+f*sin(TAU*i/24))}c.fill()
 });
 for(let i=0;i<24;i++){
  let core=mesh(scene,boltGeo,ink(0xffc66a,3.13,{transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  let rim=mesh(scene,boltGeo,ink(0xffb442,1.61,{transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  core.visible=rim.visible=false;core.layers.set(1);rim.layers.set(1);lines.push({core,rim,time:0});
  let f=glow(scene,0xff922a,0,0,0,.62,.62,.4,m.soft);f.visible=false;f.layers.set(1);
  lights.push({o:f,time:0});
  let wave=ring(scene,ink(0xe4e8e2,.98,{transparent:true,depthWrite:false}),0,0,0,1,.016,0,TAU,29,4);
  wave.visible=false;wave.rotation.x=P/2;wave.layers.set(1);waves.push({o:wave,time:0})
 }
 for(let i=0;i<68;i++){
  let o=new T.Sprite(new T.SpriteMaterial({map:smog,transparent:true,depthWrite:false}));scene.add(o);o.layers.set(1);o.visible=false;clouds.push({o,time:0});
  let stain=plane(scene,new T.MeshBasicMaterial({map:chip,transparent:true,opacity:.89,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}),0,0,0,1,1);
  stain.layers.set(1);stain.visible=false;stains.push({o:stain,time:0})
 }
 const spill=new T.PointLight(0xffa044,0,3.8,1.62);scene.add(spill);let life=0;
 function fresh(pool,time){
  let o=pool.reduce((a,b)=>a.time<b.time?a:b);o.time=o.max=time;o.o.visible=true;return o
 }
 function dust(at,c,width,alpha=.47,len=.56,breeze=0){
  let k=fresh(clouds,len),o=k.o;
  o.position.copy(at);o.material.color.set(c);o.material.opacity=alpha;
  o.material.rotation=rand()*TAU;o.scale.setScalar(.192*width);
  Object.assign(k,{w:width,a:alpha,dx:breeze+.27*rng(),dy:.28+rand()*.61,dz:rng()*.22})
 }
 function light(at,col,w,l=.111){
  let k=fresh(lights,l);k.o.position.copy(at);k.w=w;k.o.material.color.set(col).multiplyScalar(3.9)
 }
 function trail(from,to,own){
  const q=lines[ix++%lines.length];q.time=q.max=own?.064:.108;
  a.copy(from);b.copy(to);
  if(a.distanceTo(b)<1.51){q.time=0;return}
  let span=own?.71:.38,tail=own?.23:.03;
  if(own)a.lerp(b,tail);
  v.subVectors(b,a).normalize();quat.setFromUnitVectors(axis,v);
  q.from=a.clone();q.to=b.clone();q.full=a.distanceTo(b);
  q.span=span;q.w=own?.009:.012;
  for(let o of [q.core,q.rim]){o.visible=true;o.quaternion.copy(quat)}
 }
 function chips(at,n,count,col,size,power,bright=0){
  for(let i=0;i<count;i++){
   let L=.149+rand()*.398,r=(.52+rand())*size,vel=(1.36+rand()*4.34)*power;
   let px=rng()*2+1.11*n.x,py=rng()*1.52+n.y+.41,pz=rng()*2+1.11*n.z;
   let len=max(.05,Math.hypot(px,py,pz));
   fragments.push({x:at.x,y:at.y,z:at.z,vx:px*vel/len,vy:py*vel/len,vz:pz*vel/len,life:L,total:L,
     hue:col[i%col.length],size:r,intensity:bright,angle:rand()*7,shape:(bright>1?3.71:1.38)+rand()*1.51})
  }
  if(fragments.length>560)fragments.splice(0,fragments.length-560)
 }
 function impact(e,heavy=true){
  const {normal:k,end:at,surface}=e;if(!k||surface==='air')return;
  let n=new V(k===1?1:k===-1?-1:0,k===2?1:k===-2?-1:0,k===3?1:k===-3?-1:0);
  const f=heavy?1:.65;
  let end=new V().copy(at).addScaledVector(n,.041);
  if(e.surface==='metal'){
   chips(end,n,heavy?14:8,[0xffb040,0xff8335,0xffe48e],.010*f,1.35,4.31);
   light(end,0xffaf41,.89,.134);dust(end,0xa39d8a,.745,.58,.45)
  }else if(e.surface==='wood'){
   chips(end,n,heavy?17:9,[0xb98b51,0x8b6034,0xd7a266,0x664a2d],.018*f,1.22);
   dust(end,0xaf875b,1.2,.716,.387);dust(end,0xc7b9a3,.63,.416,.681)
  }else if(e.surface==='stone'||e.surface==='cloth'){
   chips(end,n,heavy?12:7,[0xb0a590,0x817761,0x574b40],.016*f,.83);
   dust(end,0xc3b69e,1.21,.781,.584)
  }else if(e.surface==='mud'||e.surface==='water'){
   if(e.surface==='mud')chips(end,n,12,[0x362316,0x563420,0x80502d],.019*f,.896);
   chips(end,n,heavy?21:13,[0xd6dad2,0xb3b1a5,0xf0dcb8],.012*f,1.031);
   let q=fresh(waves,.42);q.w=1.16;q.o.position.copy(end);q.o.position.y-=.024;
   dust(end,0xd2c5af,1.12,.564,.318);
   if(e.surface==='water')return
  }
  if(e.block&&['tree','drum','bags'].includes(e.block.kind))return;
  let {o}=fresh(stains,11.3);o.position.copy(at).addScaledVector(n,.013);
  o.quaternion.setFromUnitVectors(forward,n);o.rotateZ(rand()*TAU);o.scale.setScalar((.161+rand()*.067)*f)
 }
 function event(e,g,cam){
  if(e.type==='shot'){
    let eye=g.eye,p=g.p;
    let from=new V(.167*(1-p.aim),-.134+.037*p.aim,-.913).applyQuaternion(cam.quaternion).add(eye);
    life=.057;spill.position.copy(from);light(from,0xffbe59,.238*(1-.61*p.aim),.037);
    dust(from,0xe8dfce,.237,.184,.298,.14);
    if(!e.landed)impact(e);
    if(e.dist>3.5)trail(from,e.end,true)
  }else if(e.type==='hit'){
    const s=e.at,n={x:-sin(g.p.yaw+P),y:.01,z:-cos(g.p.yaw+P)};
    let debris=e.foe.kind===2||e.foe.big;
    chips(s,n,e.dead?16:9,debris?[0xeeae56,0x948359,0xccc3a9]:[0xcdb489,0x8f784f,0x816748],e.dead?.02:.015,.69);
    dust(s,e.dead?0xb8a58a:0xae9679,e.dead?1.051:.613,.741,.382);
    if(e.dead){
     dust(s,0x756d5e,.89,.391,.714);
     light(s,0xffbc6f,.415,.069)
    }
  }else if(e.type==='enemy'){
    let {x,y,z}=e.start,at=v3(x+sin(e.foe.yaw)*.744,y,z+cos(e.foe.yaw)*.744);
    light(at,0xffa947,.46,.102);trail(at,e.end,false);if(!e.hit)impact(e,false)
  }
 }
 function tick(dt){
  let count=0;
  for(const s of fragments){
   s.life-=dt;if(s.life<=0)continue;
   s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;s.vy-=dt*12.75;
   if(s.y<.014){s.y=.014;s.vy=abs(s.vy)*.28;s.vx*=.41;s.vz*=.41}
   let k=s.life/s.total,w=s.size*sqrt(k);
   base.position.set(s.x,s.y,s.z);
   if(s.intensity>0)base.quaternion.setFromUnitVectors(axis,v.set(s.vx,s.vy,s.vz).normalize());
   else base.rotation.set(s.angle+s.life*18,s.angle-s.life*14,s.angle*8);
   base.scale.set(w,w*s.shape,w);base.updateMatrix();sparks.setMatrixAt(count,base.matrix);
   color.set(s.hue).multiplyScalar(.79+k*s.intensity);sparks.setColorAt(count,color);fragments[count++]=s
  }
  sparks.count=count;fragments.length=count;
  if(count){sparks.instanceMatrix.needsUpdate=true;sparks.instanceColor.needsUpdate=true}
  life=max(0,life-dt);spill.intensity=life*62;
  for(let l of lines){
   if(!l.core.visible)continue;
   let k=clamp(l.time/l.max);l.core.visible=l.rim.visible=k>0;
   if(!k)continue;
   let f=1-k;
   let A=max(0,f-.129),B=min(1,A+l.span);
   for(let o of [l.core,l.rim]){
    o.position.lerpVectors(l.from,l.to,(A+B)*.5);
    let w=l.w*(o===l.core?1:3.56);
    o.scale.set(w,l.full*(B-A),w);o.material.opacity=k*(o===l.core?.63:.134)
   }
   l.time-=dt
  }
  for(let k of [...clouds,...stains,...lights,...waves]){
   let o=k.o;if(!o.visible)continue;
   o.visible=k.time>0;
   let f=clamp(k.time/k.max);k.time-=dt;
   if(k.a!==undefined){
    o.material.rotation+=dt*.76;o.position.x+=k.dx*dt;o.position.y+=k.dy*dt;o.position.z+=k.dz*dt;
    o.scale.setScalar(k.w*(.336+1.24*(1-f)));o.material.opacity=k.a*f
   }else if(k.w!==undefined){o.scale.setScalar(k.w*(o.isSprite?.81+f*.19:1.04-f));o.material.opacity=f*(o.isSprite?.87:.31)}
   else o.material.opacity=min(.89,f*5)
  }
 }
 function clean(){
  fragments=[];sparks.count=0;life=0;spill.intensity=0;
  for(let q of lines){q.time=0;q.core.visible=q.rim.visible=false}
  for(let c of [...clouds,...stains,...lights,...waves]){c.o.visible=false;c.time=0}
 }
 return {event,tick,clean}
}
const sqrt=Math.sqrt;
