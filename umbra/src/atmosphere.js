import {T,V,P,TAU,group,mesh,box,ring,glow,halo,paint,ink,steel,plane} from './kit.js';
import {random,ground,clamp,stations,mods} from './layout.js';
const {sin,cos,max,min}=Math;
export function weather(scene,m){
 const rand=random(318114);
 const data=[],seeds=[];
 for(let i=0;i<2360;i++){
   data.push((rand()-.5)*84,(rand()-.23)*34,(rand()-.5)*84);
   seeds.push(rand(),rand(),rand())
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(data,3));geo.setAttribute('seed',new T.Float32BufferAttribute(seeds,3));
 const u={tick:{value:0},height:{value:960},dose:{value:1}};
 const snow=new T.Points(geo,new T.ShaderMaterial({uniforms:u,depthWrite:false,transparent:true,
  vertexShader:[
   'attribute vec3 seed;uniform float tick,height,dose;varying float alpha,kind;',
   'void main(){vec3 pos=position;float t=tick*(.42+.69*seed.x);',
   'pos.x=mod(42.+pos.x+5.6*t+.45*sin(t+pos.y*1.7),84.)-42.;',
   'pos.y=mod(5.+pos.y-3.48*t+.37*cos(t*.91+pos.z),34.)-5.;',
   'pos.z+=sin(pos.x*.21+tick)*.42;',
   'vec4 v=modelViewMatrix*vec4(pos,1.);',
   'gl_Position=projectionMatrix*v;',
   'gl_PointSize=clamp(height*(.032+seed.z*.079)/(-v.z),1.,height*.037);',
   'alpha=(.16+.61*seed.y)*smoothstep(.12,2.,-v.z)*(1.-smoothstep(28.,69.,-v.z))*dose;',
   'kind=seed.z;',
   '}'
  ].join('\n'),
  fragmentShader:[
  'varying float alpha,kind;void main(){vec2 xy=gl_PointCoord-vec2(.5);',
  'float d=length(vec2(xy.x*.78+xy.y*.62,(xy.y*.78-xy.x*.62)*(1.12+kind*2.07)));',
  'float op=(1.-smoothstep(.05,.47,d))*alpha;',
  'gl_FragColor=vec4(vec3(.84,.907,1.),op);',
  '#include <tonemapping_fragment>',
  '#include <colorspace_fragment>',
  '}'
  ].join('\n')
 }));
 snow.frustumCulled=false;snow.layers.set(1);scene.add(snow);
 const vapor=paint(512,192,(c,w,h)=>{
  for(let j=0;j<610;j++){
   let x=w*(.07+rand()*.86),y=h*(.26+rand()*.48);
   let strength=(1-Math.abs(2*x/w-1))*(.15+rand()*.5),r=8+rand()*46;
   const a=c.createRadialGradient(x,y,0,x,y,r);
   a.addColorStop(0,'rgba(255,255,255,'+.16*strength+')');a.addColorStop(1,'rgba(255,255,255,0)');
   c.fillStyle=a;c.fillRect(x-r,y-r,2*r,2*r)
  }
 });
 const clouds=[];
 for(let i=0;i<24;i++){
   let back=i<11;
   const o=new T.Sprite(new T.SpriteMaterial({map:vapor,depthWrite:false,color:0xbfcfe2,opacity:back?.178:.098,transparent:true}));
   const x=back?(rand()-.5)*68:(i%2?-1:1)*(23+rand()*11);
   const z=back?-28-rand()*4:(rand()-.5)*51;
   const y=back?rand()*11-1:ground(x,z)+rand()*3;
   o.position.set(x,y,z);o.scale.set(18+rand()*24,3+rand()*8,1);o.layers.set(1);scene.add(o);clouds.push({o,x,y,i})
 }
 return function(t,height,quality){
   u.tick.value=t;u.height.value=height;u.dose.value=quality?1:.79;
   snow.geometry.setDrawRange(0,quality?2360:1280);
   for(let {o,x,y,i} of clouds){
    o.visible=quality||i%2===0;
    o.position.x=x+sin(t*.123+i*3.38)*5.1;
    o.position.y=y+.62*sin(t*.287+i*1.78);
   }
 }
}
export function effects(scene,m){
 let pool=[],lines=[],waves=[],lights=[],shocks=[],ix=0,rand=random(2374);
 const rng=()=>rand()-.5;
 const base=new T.Object3D(),quaternion=new T.Quaternion(),axis=new V(0,1,0);
 const mat=new T.MeshBasicMaterial({color:0xffffff});
 const sparks=new T.InstancedMesh(new T.OctahedronGeometry(1),mat,760);
 sparks.frustumCulled=false;sparks.count=0;sparks.instanceMatrix.setUsage(T.DynamicDrawUsage);
 sparks.layers.set(1);scene.add(sparks);
 const v=new V(),a=new V(),b=new V(),color=new T.Color();
 const boltGeo=new T.CylinderGeometry(1,1,1,6);
 for(let i=0;i<42;i++){
  let core=mesh(scene,boltGeo,ink(0x79ffff,2.83,{transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  let rim=mesh(scene,boltGeo,ink(0x55eaff,1.2,{transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  core.visible=rim.visible=false;core.layers.set(1);rim.layers.set(1);
  lines.push({core,rim,time:0})
 }
 for(let i=0;i<8;i++){
  let r=ring(scene,ink(0xff651b,3,{transparent:true,depthWrite:false,blending:T.AdditiveBlending}),0,0,0,1,.018,0,TAU,54,5);
  r.visible=false;r.layers.set(1);waves.push({r,time:0});
  let s=glow(scene,0xff7223,0,0,0,1,1,.77,m.soft);
  s.visible=false;s.layers.set(1);lights.push({s,time:0});
 }
 // A compact impact glint lives separately from the longer shatter burst.
 for(let i=0;i<16;i++){
   const g=group(scene);
   const point=glow(g,0xfff2b6,0,0,0,1,1,1,m.soft);
   const rim=glow(g,0xff5a15,0,0,0,1,1,1,m.soft);
   const sweep=glow(g,0xffbd78,0,0,0,1,1,1,m.soft);
   const ripple=ring(g,ink(0xffffff,2.35,{transparent:true,depthWrite:false,blending:T.AdditiveBlending}),0,0,0,1,.024,0,TAU,39,4);
   for(let o of [point,rim,sweep,ripple])o.layers.set(1);
   g.visible=false;
   shocks.push({g,point,rim,sweep,ripple,time:0});
 }
 function impact(o,col,r,heavy=false){
   let h=shocks.reduce((a,b)=>a.time<b.time?a:b);
   h.life=h.time=heavy?.29:.153;h.g.position.copy(o);h.g.visible=true;
   h.w=r;h.rim.material.color.set(col);h.sweep.material.color.set(col).lerp(color.set(0xffffed),.37);
   h.sweep.material.rotation=rng()*.62;
   h.point.material.color.set(0xfffaff);
   h.ripple.material.color.set(col).lerp(color.set(0xfffeed),.48).multiplyScalar(2.25);
   h.ripple.rotation.set(rng()*.69,rng()*.86,0);
   h.heavy=heavy;h.ripple.visible=heavy||r>1.05;
   paintHit(h);
 }
 function paintHit(h){
   let k=clamp(h.time/h.life),f=k*k;
   h.g.visible=k>0;
   h.point.scale.setScalar(h.w*(.12+f*.87));
   h.point.material.opacity=2.8*f;
   h.rim.material.opacity=1.31*f;h.rim.scale.setScalar(h.w*(1.52+1.28*(1-k)));
   h.sweep.scale.set(h.w*(1.95+1.57*k),h.w*(.03+.125*f),1);h.sweep.material.opacity=1.9*f;
   h.ripple.scale.setScalar(h.w*(.06+.82*(1-k*k)));h.ripple.material.opacity=.93*k*k;
 }
 function fragments(o,n,strength){
   for(let i=0;i<n;i++){
     const a=rand()*TAU, v=(.38+rand()*.81)*strength, size=(.034+.099*rand())*strength;
     let ttl=.31+rand()*.49;
     pool.push({x:o.x+.27*cos(a),y:o.y+.22*sin(a),z:o.z,vx:v*5.36*cos(a),vy:v*5.8*sin(a)+1.47,vz:rng()*8.11*v,life:ttl,total:ttl,
       r:size,h:.27+rand()*.49,col:i%4===0?0xfc4911:i%3===1?0x735245:0x232632,i:a,plate:true});
   }
 }
 function burst(o,col,n,power=1){
   for(let i=0;i<n;i++){
    let d=(.15+rand()*.61)*(power>3?2.46:1),l=rand()*.92+.24;
    pool.push({x:o.x,y:o.y,z:o.z,vx:rng()*9*power,vy:(rand()-.27)*7*power,vz:rng()*9*power,life:d,total:d,
      r:(.011+rand()*.029)*power,h:l,col,i:rand()*10});
   }
   if(pool.length>760)pool.splice(0,pool.length-760)
 }
 function streak(from,to,c,w=.014,len=.126){
   const l=lines[ix++%lines.length];l.time=len;l.life=len;l.width=w;
   l.core.material.color.set(c).lerp(color.set(0xffffff),.36).multiplyScalar(4.27);l.rim.material.color.set(c).multiplyScalar(1.75);
   a.set(from.x,from.y,from.z);b.set(to.x,to.y,to.z);
   const d=a.distanceTo(b);
   v.subVectors(b,a).normalize();quaternion.setFromUnitVectors(axis,v);
   l.core.material.opacity=1;l.rim.material.opacity=.13;
   for(let o of [l.core,l.rim]){
    let r=o===l.core?w:w*3.96;
    o.position.lerpVectors(a,b,.5);o.quaternion.copy(quaternion);o.scale.set(r,d,r);o.visible=true
   }
 }
 function splash(o,c,r,duration=.52,flat=true){
   const l=lights.reduce((a,b)=>a.time<b.time?a:b);
   l.time=l.life=duration;l.s.position.set(o.x,o.y+.12,o.z);l.w=r;l.s.material.color.set(c);l.s.visible=true;
   const w=waves.reduce((a,b)=>a.time<b.time?a:b);
   w.time=w.life=duration;w.r.position.set(o.x,o.y+.065,o.z);w.w=r;w.r.rotation.set(flat?P/2:rng(),flat?0:rng()*1.75,0);w.r.material.color.set(c).multiplyScalar(2.4);w.r.visible=true;
 }
 function event(e,origin){
  switch(e.type){
   case 'cast':
    for(let path of e.paths){
     streak(origin,path.end,e.color,e.core===1?.041:e.core===0?.013:.019,e.core===1?.134:.091);
     if(path.dist<80){
       burst(path.end,e.color,6,.72);
       if(!path.hit)impact(path.end,e.color,.48+min(.54,path.dist*.014));
     }
    }
    for(let path of e.chain){
      let last=path.from;
      for(let i=1;i<=7;i++){
       let p=new V().copy(path.from).lerp(path.end,i/7);
       if(i!==7)p.add(new V(rng(),rng(),rng()).multiplyScalar(.57));
       streak(last,p,0xb571ff,.034,.249);last=p
      }
    }
    break;
   case 'hit':{
    const k=e.amount>58?1.44:e.amount<20?.79:1;
    impact(e.at,e.foe.slow>0?0x67bcff:0xff8230,k*(e.foe.big?1.53:.98));
    burst(e.at,0xffb237,10,k*1.17);burst(e.at,0xffffe6,5,k*1.47);break;
   }
   case 'splash':burst(e.at,0xff5416,16,.66);break;
   case 'eruption':splash(e.at,0xff3510,6.5,.48);burst(e.at,0xff551a,86,1.96);break;
   case 'burst':case 'destroy':
    impact(e.foe,0xff4817,e.foe.big?7.7:e.foe.spire?3.8:2.47,true);
    fragments(e.foe,e.foe.big?93:20,e.foe.big?3.9:1.29);
    burst(e.foe,0xff5214,e.foe.big?300:62,e.foe.big?4:1.39);
    splash(e.foe,0xff4317,e.foe.big?15:3.45,e.foe.big?1.37:.56,false);break;
   case 'loot':{
    const o=mods[e.id];burst({...o,y:ground(o.x,o.z)+1},o.color,51,.69);break
   }
   case 'station':splash({...stations[e.id],y:4.04},0x5fffee,10,1.37);break;
   case 'intro':splash(e.at,0xff531a,16,1.61,false);burst(e.at,0xff6f20,263,3.86);break;
  }
 }
 function tick(dt){
  for(let s of shocks)if(s.time>0){s.time-=dt;paintHit(s)}
  let n=0;
  if(pool.length>760)pool.splice(0,pool.length-760);
  for(const s of pool){
    s.life-=dt;if(s.life<=0)continue;
    const k=s.life/s.total;
    s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;s.vy-=dt*10;
    base.position.set(s.x,s.y,s.z);
    if(s.plate){
      base.rotation.set(s.i+s.life*8,s.i-s.life*13,s.i*7);
      base.scale.set(s.r*k*1.1,s.r*k*(1+2.8*s.h),s.r*k*.43);
    }else{
      base.quaternion.setFromUnitVectors(axis,v.set(s.vx,s.vy,s.vz).normalize());
      base.scale.set(s.r*k*.67,s.r*k*(2.17+5.1*s.h)*(.6+.5*k),s.r*k*.67);
    }
    base.updateMatrix();sparks.setMatrixAt(n,base.matrix);
    color.set(s.col).multiplyScalar(s.plate?.37+1.82*k:1.11+3.65*k);sparks.setColorAt(n,color);pool[n++]=s
  }
  sparks.count=n;pool.length=n;if(n){sparks.instanceMatrix.needsUpdate=true;sparks.instanceColor.needsUpdate=true}
  for(let s of lines){
   if(s.time<=0)continue;
   s.time-=dt;s.core.visible=s.rim.visible=s.time>0;
   const k=clamp(s.time/s.life);s.core.material.opacity=k;s.rim.material.opacity=.13*k;
   s.core.scale.z=s.core.scale.x=s.width*(.31+.69*k);
  }

  for(let s of lights){
   if(!s.s.visible)continue;s.time-=dt;
   const k=clamp(s.time/s.life);s.s.visible=k>0;s.s.material.opacity=k*1.76;s.s.scale.set(s.w*(2-k),s.w*(1.54-k),1)
  }
  for(let s of waves){
   if(!s.r.visible)continue;s.time-=dt;
   const k=clamp(s.time/s.life);s.r.visible=k>0;s.r.material.opacity=k*.79;s.r.scale.setScalar(s.w*(1.02-k*k))
  }
 }
 return {event,tick,clean(){tick(3)}}
}
