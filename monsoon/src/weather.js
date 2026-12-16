import {T,V,P,TAU,group,mesh,box,ring,glow,halo,paint,ink,steel,plane} from './kit.js';
import {random,clamp,mix} from './math.js';
import {solids} from './layout.js';
const {sin,cos,max,min}=Math;
export function haze(){
 return paint(192,192,c=>{
  const r=random(3542);
  for(let j=0;j<332;j++){
   let a=r()*TAU,R=r()**.68*65,x=96+R*cos(a),y=96+R*sin(a),s=6+r()**.6*(74-R*.81);
   const g=c.createRadialGradient(x,y,0,x,y,s);
   g.addColorStop(0,'rgba(255,255,255,'+(.058*r()*(1-R/80))+')');g.addColorStop(1,'rgba(255,255,255,0)');
   c.fillStyle=g;c.fillRect(x-s,y-s,s*2,s*2)
  }
 })
}
export function monsoon(scene,m){
 const r=random(2564),data=[],seeds=[];
 for(let i=0;i<7700;i++){
  let x=(r()-.5)*39,y=22*r(),z=(r()-.5)*39,s=r(),d=r();
  data.push(x,y,z,x,y,z);seeds.push(s,d,0,s,d,1)
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(data,3));g.setAttribute('seed',new T.Float32BufferAttribute(seeds,3));
 const u={tick:{value:0},opacity:{value:1}};
 const rain=new T.LineSegments(g,new T.ShaderMaterial({
  uniforms:u,transparent:true,depthWrite:false,blending:T.NormalBlending,
  vertexShader:[
   'attribute vec3 seed;uniform float tick,opacity;varying float alpha;',
   'void main(){vec3 p=position;float t=tick*(1.+.36*seed.x);',
   'p.x=mod(p.x+2.46*t+19.5-cameraPosition.x,39.)-19.5+cameraPosition.x;',
   'p.z=mod(p.z-.94*t+19.5-cameraPosition.z,39.)-19.5+cameraPosition.z;',
   'p.y=mod(p.y-t*15.6+2.-cameraPosition.y,22.)-2.+cameraPosition.y;',
   'p+=vec3(-.132,1.,.061)*seed.z*(.111+.204*seed.x);',
   'vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;',
   'alpha=opacity*(.014+.085*seed.y*seed.y)*(.165+.835*(1.-seed.z))*smoothstep(1.73,4.42,-v.z)*(1.-smoothstep(9.2,18.6,-v.z))*smoothstep(0.,.26,p.y);',
   '}'
  ].join('\n'),
  fragmentShader:'varying float alpha;void main(){gl_FragColor=vec4(vec3(.236,.314,.316),alpha);}'
 }));
 rain.frustumCulled=false;rain.layers.set(1);scene.add(rain);
 let bit=haze(),clouds=[],fires=[],ash=[];
 for(let j=0;j<25;j++){
   let x=j<10?r()*70-28:j%2===0?45+r()*5:-31-r()*7,z=j<10?-48+r()*7:r()*72-44;
   let a=new T.Sprite(new T.SpriteMaterial({map:bit,depthWrite:false,transparent:true,color:0x64887d,opacity:.036+r()*.068}));
   let y=j<10?3+r()*8:r()*4+1.1;a.position.set(x,y,z);a.scale.set(9+r()*24,1.76+r()*5,1);a.layers.set(1);scene.add(a);clouds.push({a,x,y,z,j})
 }
 // Translucent drifting smoke, drifting embers and pulsing light at the fire drums.
 for(let b of solids.filter(o=>o.kind==='drum'&&o.style)){
  let {x,z}=b;
  const glowA=glow(scene,0xff7b1b,x,1.3,z,2.21,2.67,.62,m.soft);
  glowA.material.color.multiplyScalar(2.3);
  let ember=glow(scene,0xffb930,x,1.065,z,.794,.622,.75,m.soft);ember.material.color.multiplyScalar(3);
  const flames=[],smoke=[];
  for(let i=0;i<3;i++){
   const a=new T.Sprite(new T.SpriteMaterial({map:m.maps.flame||m.soft,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.83}));
   a.material.color.multiplyScalar(1.84);
   a.position.set(x+(i-1)*.142,1.36,z+(i-1)*.068);scene.add(a);flames.push(a)
  }
  for(let j=0;j<13;j++){
   let o=new T.Sprite(new T.SpriteMaterial({map:bit,transparent:true,depthWrite:false,opacity:.38,color:j%3===0?0x282823:0x554942}));
   o.layers.set(1);scene.add(o);smoke.push(o);
  }
  fires.push({x,z,glowA,ember,flames,smoke,seed:r()*TAU});
  for(let i=0;i<21;i++)ash.push({x,z,k:r(),s:r()})
 }
 const dust=new T.InstancedMesh(new T.OctahedronGeometry(1,0),ink(0xff8319,5.53),ash.length);
 dust.frustumCulled=false;dust.layers.set(1);scene.add(dust);let obj=new T.Object3D();
 const fills=[new T.PointLight(0xff7817,2.11,5.1,1.67),new T.PointLight(0xff8625,1.41,4.47,1.59)];
 scene.add(...fills);
 return function(t,cam,quality,amount=1){
  u.tick.value=t;u.opacity.value=amount*(quality===0?1.08:.92);
  rain.geometry.setDrawRange(0,[7400,12400,15400][quality]);
  for(let {a,x,y,z,j} of clouds){
   a.position.x=x+sin(t*.126+j*2.66)*4.89;a.position.y=y+.62*sin(t*.161+j);a.visible=!!quality||j%2===0
  }
  for(let {x,z,glowA,ember,flames,smoke,seed} of fires){
   let p=t+seed;
   glowA.material.opacity=.54+.16*sin(p*17.46)+.096*sin(p*9.71);
   ember.material.opacity=.73+.206*cos(p*26);
   for(let i=0;i<flames.length;i++){
    let a=flames[i],h=.879+.188*cos(p*9.291+i*1.93)+.163*sin(p*16.366);
    a.material.rotation=-.14+.139*sin(p*7.36+i);a.scale.set((i===1?.93:-.61)*(.96+.12*cos(p*15)),h,1);
    a.position.y=.905+h*.5;a.position.x=x+(i-1)*.125+.069*sin(p*5.874+i*.67)
   }
   for(let j=0;j<smoke.length;j++){
    let f=(p*.197+j/smoke.length)%1,w=.825+f*2.88;
    let o=smoke[j];o.position.set(x+f*2.33+.25*sin(4.8*p+j*.76),1.465+f*4.69,z-f*.498);
    o.scale.set(w*1.24,w,1);o.material.opacity=.319*(1-f)*Math.min(1,f*9);o.material.rotation=p*.43+j*.74;
    o.visible=!!quality||j%2>0
   }
  }
  fires.sort((a,b)=>(cam.position.x-a.x)**2+(cam.position.z-a.z)**2-(cam.position.x-b.x)**2-(cam.position.z-b.z)**2);
  fills.forEach((light,j)=>{let b=fires[j];light.position.set(b.x,1.42,b.z);light.intensity=2.17+.59*sin(t*13.64+b.seed)});
  ash.forEach(({x,z,k,s},i)=>{
   let f=(k+t*(.49+.29*s))%1;
   obj.position.set(x+.24*cos(t*3.18+27*s)+.44*f,1.03+f*(.97+s),z+.29*sin(t*2.36+18*k));
   obj.scale.set(.012*(1-f),.046*(1-f),.012*(1-f));obj.rotation.z=sin(i+t*3.72)*.48;obj.updateMatrix();dust.setMatrixAt(i,obj.matrix)
  });dust.instanceMatrix.needsUpdate=true
 }
}
