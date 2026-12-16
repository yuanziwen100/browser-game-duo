import * as T from 'three';
const V=T.Vector3, Y=new V(0,1,0);
const pts=[[0,10,0],[0,10,-170],[28,14,-350],[190,50,-590],[240,72,-815],[80,94,-1020],[30,108,-1210],[260,91,-1410],[620,54,-1320],[870,34,-1440],[1130,30,-1380],[1260,12,-1150],[1110,7,-910],[840,4,-810],[670,26,-635],[730,50,-435],[1040,70,-260],[1190,46,20],[1000,30,260],[690,32,200],[520,56,250],[330,45,470],[80,20,390],[0,12,190]];
const path=new T.CatmullRomCurve3(pts.map(x=>new V(...x)),true);
path.arcLengthDivisions=20000;
export const length=path.getLength();
const N=Math.ceil(length/1.25),delta=length/N;
const mod=(s,n)=>(s%n+n)%n;
const points=Array.from({length:N},(_,i)=>path.getPointAt(i/N));
const tangents=points.map((_,i)=>points[(i+1)%N].clone().sub(points[mod(i-1,N)]).normalize());
const curv=tangents.map((d,i)=>{
  const cross=tangents[(i+23)%N].clone().sub(tangents[mod(i-23,N)]);
  return cross.dot(d.clone().cross(Y).normalize())/(46*delta)
});
export function curve(s){const j=mod(s/delta,N),i=Math.floor(j);return T.MathUtils.lerp(curv[i],curv[(i+1)%N],j-i)}
export function sample(s){
 const u=mod(s/delta,N),i=Math.floor(u),j=(i+1)%N,t=u-i;
 const pos=points[i].clone().lerp(points[j],t),dir=tangents[i].clone().lerp(tangents[j],t).normalize();
 const right=dir.clone().cross(Y).normalize().applyAxisAngle(dir,T.MathUtils.clamp(39*curve(s),-.32,.32));
 return {pos,dir,right,up:right.clone().cross(dir).normalize()};
}
export function basis(at){
 return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(at.right,at.up,at.dir.clone().negate()))
}
export const offset=(f,x,y,z=0)=>f.pos.clone().addScaledVector(f.right,x).addScaledVector(f.up,y).addScaledVector(f.dir,z);
const lanes=[-3.5,5.7,0,-6.4,4.8,6.2,-4,0,6.3,-5,-5.8,3,6,-5.9,0,5.6,-4.6,0,4.5];
export const pads=lanes.map((x,i)=>({x,s:115+i*(length-180)/lanes.length+35*Math.sin(i*2.1)}));
export function makeTrack(scene,sky,tex){
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=8;
 const uniforms={sky:{value:sky},deck:{value:tex},clock:{value:0},sun:{value:new V(-.145,.105,-1).normalize()},len:{value:length}};
 const vert=`
 varying vec3 pos,norm; varying vec2 coord;
 void main(){
   coord=uv;pos=position;norm=normal;
   gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
 }`;
 const common=`
 varying vec3 pos,norm; varying vec2 coord;
 uniform sampler2D deck, sky;
 uniform float len, clock;
 uniform vec3 sun;
 float line(float x,float w){float aa=clamp(fwidth(x),.002,.4);return 1.-smoothstep(w-aa,w+aa,abs(x));}
 float box(float x,float a,float b){return step(a,x)*(1.-step(b,x));}
 vec3 haze(vec3 col) {
  float d=distance(cameraPosition,pos);
  return mix(col,vec3(.6,.44,.36),1.-exp(-.00000306*d*d));
 }
 vec3 env(vec3 r){
   vec2 q=vec2(.5+atan(r.x,-r.z)*.159155,.414+asin(clamp(r.y,-1.,1.))*.31831);
   vec3 c=texture2D(sky,q).rgb;
   return c*1.22;
 }
 `;
 const tail=`
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`;
 const road=new T.ShaderMaterial({uniforms,vertexShader:vert,fragmentShader:common+`
 void main(){
   float x=coord.x,a=abs(x),s=coord.y;
   vec2 st=vec2(x*.095+.5,s*.090);
   vec3 tile=texture2D(deck,st).rgb;
   float detail=texture2D(deck,st*vec2(6.2,4.5)+.3).r;
   float wet=texture2D(deck,st*vec2(1.6,.47)).r;
   float structure=clamp((tile.r-.055)*.78+.34,.05,.88);
   vec3 base=vec3(.076,.090,.115)*structure;
   float rail=clamp(a-9.8,0.,1.);
   float edge=line(a-10.6,.105);
   float dash=line(a-3.8,.061)*box(mod(s,13.),1.,5.);
   float hash=box(a,10.96,11.43)*box(mod(s+.68*a,4.3),.6,1.4);
   float detailLine=box(a,8.9,9.25)*box(mod(s,12.),1.,1.18);
   float fine=line(a-9.6,.05)*.45;
   float stripe=max(edge,max(fine,max(dash,detailLine)));
   base=mix(base,vec3(.76,.81,.79)*structure,stripe);
   base=mix(base,vec3(.95,.22,.012)*structure,hash);
   float check=mod(floor((x+20.)*1.35)+floor(s*1.35),2.);
   if(s<2.22){base=mix(vec3(.015),vec3(.54),check);}
   float trough=abs(a-9.97);
   base*=1.-.8*line(trough,.14)*box(mod(s,8.),.25,7.9);
   base*=1.-.48*line(mod(s+.2,8.)-.2,.028);
   base*=.45+detail*1.35+tile.r*2.65;
   vec3 N=normalize(norm+vec3((detail-.066)*.34,0.,(wet-.068)*.23));
   vec3 view=normalize(cameraPosition-pos);
   vec3 r=reflect(-view,N);
   float facing=1.-clamp(dot(N,view),0.,1.);
   float fresnel=.06+.39*pow(facing,4.);
   float light=max(0.,dot(r,sun));
   vec3 glint=vec3(1.,.38,.085)*(.76*pow(light,42.)+4.*pow(light,500.));
   vec3 col=base+(env(r)*.72+glint)*fresnel*clamp(.35+tile.r*6.+(wet-.065)*5.,.1,1.2);
   col*=mix(1.,.32,clamp((a-10.7)*.80,0.,1.));
   col+=vec3(.005,.22,.31)*exp(-1.38*abs(a-11.55))*(.38+.62*box(mod(s+1.,8.),1.,7.));
   float q=s/len;
   if((q>.4&&q<.48)||(q>.81&&q<.86)){
    col*=vec3(.31,.46,.69);
    col+=vec3(.04,.22,.32)*(.2+.8*pow(max(0.,cos(.54*s)),6.))*smoothstep(4.,11.,a);
   }
   gl_FragColor=vec4(haze(col),1.);
`+tail});
 const wall=new T.ShaderMaterial({uniforms,vertexShader:vert,side:T.DoubleSide,fragmentShader:common+`
 void main(){
 float h=coord.x,s=coord.y;
 float u=mod(s,8.);
 float s0=mod(s+.5*h,8.);
 vec3 base=mix(vec3(.32,.37,.405),vec3(.71,.10,.012),box(s0,.22,1.25)+box(s0,1.5,2.02));
 base*=.58+.42*smoothstep(.2,1.1,h);
 if(u<.16||u>7.91||h<.41||h>1.1)base=vec3(.027,.036,.05);
 base*=.63+texture2D(deck,vec2(s*.16,h*.23)).r*4.;
 if(h>1.18)base=vec3(.17,.185,.18);
 if(h>.13&&h<.30&&u>.35&&u<7.7)base=vec3(.06,2.1,3.);
 if(h>1.065&&h<1.15&&u>.6&&u<3.)base=vec3(4.,.75,.08);
 gl_FragColor=vec4(haze(base),1.);
`+tail});
 const steel=new T.MeshStandardMaterial({color:0x313947,roughness:.52,metalness:.46,side:T.DoubleSide});
 function ribbon(profile,start,end,steps,mat,flag){
   const position=[],normal=[],uv=[],index=[];
   const n=profile.length;
   for(let i=0;i<=steps;i++){
    const s=start+(end-start)*i/steps,F=sample(s);
    for(let j=0;j<n;j++){
     const [x,y,u]=profile[j];
     const pt=offset(F,x,y);
     position.push(pt.x,pt.y,pt.z);normal.push(F.up.x,F.up.y,F.up.z);
     uv.push(u,flag?(s-start)/(end-start):s);
     if(i&&j){const a=i*n+j;index.push(a-n-1,a-n,a,a-n-1,a,a-1)}
    }
   }
   const g=new T.BufferGeometry();
   for(const [key,values,l] of [['position',position,3],['normal',normal,3],['uv',uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(values,l));
   g.setIndex(index);if(mat===steel)g.computeVertexNormals();const mesh=new T.Mesh(g,mat);scene.add(mesh);
 }
 const m=Math.ceil(length/3);
 ribbon([[-12.1,0,-12.1],[0,0,0],[12.1,0,12.1]],0,length,m,road);
 for(const sign of [-1,1]){
  ribbon([[12,0,0],[12.25,.45,.45],[12.42,1.24,1.24],[13.04,1.24,1.24],[13.04,0,0]].map(([x,y,z])=>[x*sign,y,z]),0,length,m,wall);
 }
 ribbon([[-13.05,0,0],[-12.65,-1.32,0],[-10.65,-2.2,0],[10.65,-2.2,0],[12.65,-1.32,0],[13.05,0,0]],0,length,Math.ceil(length/6),steel);
 const feet=Math.ceil(length/85),piers=new T.InstancedMesh(new T.CylinderGeometry(2.8,4,1,8),steel,feet);
 const beams=new T.InstancedMesh(new T.BoxGeometry(),steel,feet);
 for(let i=0;i<feet;i++){
   const f=sample(i*length/feet),h=f.pos.y+42;
   piers.setMatrixAt(i,new T.Matrix4().compose(new V(f.pos.x,h/2-45,f.pos.z),new T.Quaternion(),new V(1,h,1)));
   beams.setMatrixAt(i,new T.Matrix4().compose(offset(f,0,-2.65),basis(f),new V(18,1.9,6)));
 }
 scene.add(piers,beams);
 const padMat=new T.ShaderMaterial({uniforms,vertexShader:vert,side:T.DoubleSide,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,fragmentShader:common+`
 void main(){
   float x=abs(coord.x),y=coord.y;
   float v=fract(y*4.+x*.36);
   float stripe=box(v,.18,.57)*box(x,0.,.83);
   vec3 tint=vec3(.005,.44,.55);
   tint+=vec3(.5,2.45,3.6)*(stripe+line(x-.93,.026));
   tint*=.93+.24*sin(14.*y-7.*clock);
   gl_FragColor=vec4(haze(tint),.94*smoothstep(0.,.036,min(y,1.-y)));
`+tail});
 for(const {s,x} of pads)ribbon([[x-2.8,.038,-1],[x,.038,0],[x+2.8,.038,1]],s,s+16,12,padMat,true);
 return time=>{uniforms.clock.value=time};
}
