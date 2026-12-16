import * as T from 'three';
import {length,sample,offset,basis,curve,makeTrack} from './track.js';
import {createPort} from './port.js';
import {createShip} from './ship.js';
import {createStructures} from './structures.js';
import {createSky} from './sky.js';
import skyURL from './assets/sky.jpg';
import asphaltURL from './assets/asphalt.jpg';

const V=T.Vector3, {min,max,abs,sin,cos}=Math;
function postprocess(renderer){
 const options={type:T.HalfFloatType,depthBuffer:true};
 const rt=new T.WebGLRenderTarget(64,64,options);
 const light=new T.WebGLRenderTarget(16,16,{type:T.HalfFloatType,depthBuffer:false});
 const ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const vars={src:{value:rt.texture},glow:{value:null},px:{value:new T.Vector2()},boost:{value:0},speed:{value:0},impact:{value:0},t:{value:0}};
 const vertexShader='varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}';
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:vars,vertexShader,depthTest:false,depthWrite:false,fragmentShader:`
 uniform sampler2D src;uniform vec2 px;varying vec2 st;
 void main(){
 vec3 col=vec3(0.);
 for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
  vec3 c=texture2D(src,st+vec2(float(x),float(y))*px*1.6).rgb;
  col+=c*smoothstep(.72,2.1,max(c.r,max(c.g,c.b)));
 }
 gl_FragColor=vec4(col/9.,1.);
 }`}));
 const bright=quad.material;
 const finalMat=new T.ShaderMaterial({uniforms:vars,vertexShader,depthTest:false,depthWrite:false,fragmentShader:`
 uniform sampler2D src,glow;uniform vec2 px;varying vec2 st;
 uniform float boost,speed,impact,t;
 void main(){
   vec2 v=st-vec2(.5,.56);
   float r=dot(v,v),w=smoothstep(.04,.38,r);
   vec3 c=texture2D(src,st).rgb;
   float amt=(.008*speed+.046*boost+.023*impact)*w;
   if(amt>.001){
    c+=texture2D(src,st-v*amt*.35).rgb+texture2D(src,st-v*amt*.66).rgb+texture2D(src,st-v*amt).rgb;
    c*=.25;
   }
   vec3 b=vec3(0.);
   for(int i=0;i<12;i++){
    float a=float(i)*2.40;
    vec2 delta=vec2(cos(a),sin(a))*px*(3.+float(i)*1.8);
    b+=texture2D(glow,st+delta).rgb;
   }
   c+=b*.031;
   c*=1.-r*.76;
   c+=vec3(.008,.17,.27)*boost*w+vec3(.82,.064,.007)*impact*w;
   if(speed>.2){
    float a=atan(v.y,v.x);
    float d=fract(sin(floor(a*151.)*34.312)*14578.62);
    c+=vec3(.65,.93,1.)*w*step(.904,d)*pow(fract(d*7.-t*(d*2.+.5)+sqrt(r)*1.55),6.)*(speed*.14+boost*.86);
   }
   gl_FragColor=vec4(c,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }`});
 return {
  resize(w,h,aa){rt.samples=aa?2:0;rt.setSize(w,h);light.setSize(Math.ceil(w/5),Math.ceil(h/5));vars.px.value.set(1/w,1/h)},
  draw(scene,cam,tm,spd,boost,impact){
   renderer.setRenderTarget(rt);renderer.render(scene,cam);
   vars.glow.value=null;quad.material=bright;renderer.setRenderTarget(light);renderer.render(quad,ortho);
   vars.glow.value=light.texture;vars.speed.value=spd;vars.boost.value=boost;vars.t.value=tm;vars.impact.value=impact;
   quad.material=finalMat;renderer.setRenderTarget(null);renderer.render(quad,ortho)
  }
 }
}
function groundLight(){
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{power:{value:0}},
 vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`
 varying vec2 st;uniform float power;
 void main(){
  vec2 q=(st-.5)*vec2(7.,12.);q.y+=1.2;
  float shadow=1.-smoothstep(.17,1.,length(q*vec2(.36,.254)));
  vec2 xy=vec2((abs(q.x)-1.42)*.84,(q.y-3.)*.32);
  float gl=exp(-2.7*dot(xy,xy));
  gl_FragColor=vec4(vec3(.005,.009,.02)+vec3(.025,.84,1.28)*gl,clamp(.84*shadow+(.38+.5*power)*gl,0.,1.));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
 const mesh=new T.Mesh(new T.PlaneGeometry(7,12).rotateX(-Math.PI/2),m);return mesh;
}
export async function stage(canvas,quality){
 const renderer=new T.WebGLRenderer({canvas,alpha:false,powerPreference:'high-performance',antialias:false});
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,1,.17,5200);
 scene.fog=new T.FogExp2(0xcfafa0,.00175);
 const loader=new T.TextureLoader();
 const [sky,deck]=await Promise.all([loader.loadAsync(skyURL),loader.loadAsync(asphaltURL)]);
 sky.colorSpace=deck.colorSpace=T.SRGBColorSpace;sky.mapping=T.EquirectangularReflectionMapping;
 scene.environment=sky;scene.environmentIntensity=.86;scene.environmentRotation.y=1.72;
 const light=new T.DirectionalLight(0xffd097,3.15);light.position.set(-.145,.29,-1);scene.add(light);
 scene.add(new T.HemisphereLight(0xc9deff,0x997568,1.52));
 const rim=new T.DirectionalLight(0x9ac7ff,.83);rim.position.set(.47,.48,.7);scene.add(rim);
 const effect=renderer.extensions.has('EXT_color_buffer_float')?postprocess(renderer):null;
 const renderSky=createSky(scene,renderer,sky),track=makeTrack(scene,sky,deck),port=createPort(scene,length,sample),struct=createStructures(scene,length,sample,curve);
 const racers=Array.from({length:6},(_,idx)=>{
  const group=new T.Group(),ship=createShip(idx),shadow=groundLight();group.add(ship,shadow);scene.add(group);
  return {group,ship,shadow};
 });
 const burstCount=92,positions=new Float32Array(burstCount*6),velocities=[];
 const geom=new T.BufferGeometry(),attr=new T.BufferAttribute(positions,3);geom.setAttribute('position',attr);
 const sparks=new T.LineSegments(geom,new T.LineBasicMaterial({color:new T.Color(6,1.92,.2),transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
 sparks.frustumCulled=false;sparks.visible=false;scene.add(sparks);
 let impact=0,life=0,origin,post=true,smoothBoost=0;
 function hit(car,strength){
  impact=Math.min(1,.28+strength);
  const f=sample(car.s);
  origin=offset(f,car.x+Math.sign(car.x)*1.4,1.1);
  life=.44;velocities.length=0;
  for(let i=0;i<burstCount;i++)velocities.push(f.dir.clone().multiplyScalar(car.v*(.4+Math.random()*.55)).addScaledVector(f.up,Math.random()*10-3).addScaledVector(f.right,Math.random()*12-6));
 }
 function resize(q=quality){
  quality=q;const w=innerWidth,h=innerHeight,d=Math.min(devicePixelRatio,2);
  post=effect&&quality!=='low';
  const factor=Math.min(d,Math.sqrt(({low:900000,high:2800000,normal:1810000}[quality]||1810000)/(w*h)));
  const width=Math.round(w*factor),height=Math.round(h*factor);
  renderer.setSize(width,height,false);cam.aspect=w/h;
  if(post)effect.resize(width,height,quality==='high');
  cam.updateProjectionMatrix();
 }
 resize();
 function draw(race,tm,dt,view,leadIn=0,shake=true){
  const pilot=race.cars[0],spd=Math.min(1,pilot.v/144);
  smoothBoost=T.MathUtils.damp(smoothBoost,pilot.boost,9,dt);
  for(let i=0;i<racers.length;i++){
   const c=race.cars[i],{group,ship,shadow}=racers[i],f=sample(c.s);
   group.position.copy(offset(f,c.x,0));group.quaternion.copy(basis(f));
   ship.position.y=1.18+.052*sin(tm*4.5+i*2.3);
   ship.rotation.set(.013*sin(5*tm+i)+c.boost*.027,-.13*c.steer,-.34*c.steer-.012*sin(tm*4+i),'YXZ');
   ship.userData.animate(tm,min(c.v/144,1),c.boost,c.steer);
   shadow.position.set(0,.098,1.2);shadow.material.uniforms.power.value=c.boost;
   group.visible=i===0||group.position.distanceToSquared(racers[0].group.position)<490000;
   ship.visible=i!==0||view!=='nose'||leadIn>.02;
  }
  life-=dt;impact=max(0,impact-dt*2.35);
  sparks.visible=life>0;
  if(sparks.visible){
   const age=.44-life;
   for(let i=0;i<burstCount;i++)for(let k=0;k<2;k++){
    const v=velocities[i],a=age-k*.014;
    attr.setXYZ(2*i+k,origin.x+a*v.x,origin.y+a*v.y-12*a*a,origin.z+a*v.z);
   }
   attr.needsUpdate=true;sparks.material.opacity=life*2.25;
  }
  const {s,x,steer}=pilot,f=sample(s),intro=leadIn*leadIn*(3-2*leadIn);
  const [distance,height]=view==='nose'?[-2.95,1.8]:view==='far'?[11.9,6.6]:[8.95,4.68];
  const back=sample(s-T.MathUtils.lerp(distance,6.5,intro)-.39*smoothBoost);
  const ahead=sample(s+24+spd*6);
  cam.position.copy(offset(back,x*(view==='nose'?1:.97)+intro*4.8+steer*.35,T.MathUtils.lerp(height,2.48,intro)));
  const target=offset(ahead,x*.84+steer*1.1,view==='nose'?1.16:(view==='far'?-.38:.28));
  target.lerp(offset(f,x,1.18,1),intro);
  if(shake&&impact>0)cam.position.addScaledVector(f.right,impact*Math.sin(180*tm)*.36).addScaledVector(f.up,impact*.22*cos(143*tm));
  cam.up.copy(f.up).lerp(new V(0,1,0),.24).normalize();
  cam.lookAt(target);cam.rotateZ(steer*.026);
  cam.fov=T.MathUtils.lerp(55+spd*8+smoothBoost*7+(view==='nose'?8:0),52,intro)+Math.max(0,(1.2-cam.aspect)*18);
  cam.updateProjectionMatrix();track(tm);port(tm);struct?.(tm);renderSky(tm,cam);
  if(post)effect.draw(scene,cam,tm,spd,smoothBoost,impact);else renderer.render(scene,cam);
 }
 return {draw,resize,hit,reset(){smoothBoost=life=impact=0},renderer};
}
