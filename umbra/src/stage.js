import {T,V,P,group,mesh,plane,kit,loadArt,glow} from './kit.js';
import {projector,attachment} from './prism.js';
import {installation} from './world.js';
import {terrace} from './floor.js';
import {makeActors} from './entities.js';
import {weather,effects} from './atmosphere.js';
import {post} from './post.js';
import {mods,specs,clamp} from './layout.js';
import {cinematic} from './cinema.js';
const {sin,cos,min,max,exp,abs}=Math;
export async function createStage(canvas,settings){
 const r=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',alpha:false});
 r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.03;
 r.autoClear=false;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.shadowMap.autoUpdate=false;
 const textures=await loadArt(),m=kit(textures),gun=projector(m),finish=post(r);
 const cam=new T.PerspectiveCamera(60,16/9,.065,370),sc=new T.Scene();
 cam.layers.enable(1);
 sc.fog=new T.FogExp2(0x8695ae,.0114);sc.environment=textures.env;sc.environmentIntensity=.79;
 sc.add(new T.HemisphereLight(0xbcd1fc,0x666e7e,1.79));
 let sun=new T.DirectionalLight(0xffcb98,2.35);sun.position.set(17,38,-62);sc.add(sun);
 let rim=new T.DirectionalLight(0xbfdcff,.695);rim.position.set(-31,14,31);sc.add(rim);
 sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-48,right:48,top:44,bottom:-42,near:1,far:160});sun.shadow.camera.updateProjectionMatrix();
 sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.072;sun.shadow.bias=-.00024;
 installation(sc,m);
 const floor=terrace(sc,m),actors=makeActors(sc,m),fx=effects(sc,m),snow=weather(sc,m);
 let w,h,quality,aspect,md,clock=0,kick=0,hurt=0,boost=0,fold=0,swayX=0,swayY=0,tilt=0,last=-1,pulses=0;
 let shots=false,flash=0,shadowDone=false;
 let pulseAge=1, impulse=0, twist=0, impactAge=1, shock=0, index=0;
 const pending=[];
 function envelope(p,peak,tail){
   const x=p/peak;
   return x<1?1-(1-x)**3:(1+(x-1)*tail)*exp(-(x-1)*tail)
 }
 const proj=new V(),origin=new V();
 const benchBG=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,0,1);
 let benchVars={pic:{value:textures.bench},aspect:{value:1},tone:{value:new T.Color(0x63ecff)}};
 const background=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:benchVars,depthTest:false,depthWrite:false,vertexShader:'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:[
  'varying vec2 uv0;uniform float aspect;uniform sampler2D pic;uniform vec3 tone;',
  'void main(){vec2 uv=uv0;vec2 p=vec2(uv.x-.442,uv.y-.415-(uv.x-.44)*.108);',
  'vec2 v=uv-.5;v.x*=min(1.,aspect/1.77778);v.y*=min(1.,1.77778/aspect);',
  'vec3 c=texture2D(pic,v+.5).rgb;',
  'if(aspect>1.05){',
  ' float s=length(p*vec2(2.62,18.));c*=.39+.61*smoothstep(.14,1.18,s);',
  ' float q=p.x+.005*sin(uv.y*381.);',
  ' float glow=exp(-abs(q)*18.-abs(p.y)*23.)+.38*exp(-abs(q+.196)*34.-abs(p.y-.012)*30.);',
  ' c+=tone*glow*.237;',
  '}',
  'c*=mix(.089,1.,smoothstep(.12,.35,uv0.y));',
  'c*=1.-.79*smoothstep(.742,.97,uv0.x)*smoothstep(1.03,1.38,aspect);',
  'gl_FragColor=vec4(c,1.);',
  '}'
 ].join('\n')}));
 benchBG.add(background);
 const iconGroup=group(gun.scene),icons=mods.map(o=>attachment(iconGroup,m,o.id));
 iconGroup.visible=false;
 function thumbnails(nodes){
   const target=new T.WebGLRenderTarget(256,144,{samples:0});
   const a=new T.OrthographicCamera(-1.52,1.52,.855,-.855,.1,16);a.position.z=4;
   const fill=new T.PointLight(0xd2edff,1.59,4);fill.position.set(0,.44,1.13);gun.scene.add(fill);
   const pix=new Uint8Array(256*144*4);
   gun.body.visible=false;iconGroup.visible=true;r.setClearColor(0,0);r.setRenderTarget(target);
   for(let i=0;i<6;i++){
    icons.forEach((k,j)=>k.visible=j===i);
    const x=icons[i];x.rotation.set(.185,-.31,.054);
    x.position.x=i>=4?-1.55:0;
    x.scale.setScalar(i<2?1.93:i<4?1.017:.949);
    r.setRenderTarget(target);r.clear();r.render(gun.scene,a);r.setRenderTarget(null);r.readRenderTargetPixels(target,0,0,256,144,pix);
    const ctx=nodes[i].getContext('2d'),image=ctx.createImageData(256,144);
    for(let y=0;y<144;y++)for(let j=0;j<256;j++){
     let n=(y*256+j)*4,u=((143-y)*256+j)*4;
     for(let k=0;k<3;k++)image.data[u+k]=Math.floor(Math.pow(pix[n+k]/255,.53)*255);
     image.data[u+3]=pix[n+3]
    }
    ctx.putImageData(image,0,0);
   }
   fill.removeFromParent();target.dispose();gun.body.visible=true;iconGroup.visible=false;r.setRenderTarget(null);r.setClearColor(0,1);
 }
 function resize(q=settings.quality){
   quality=q;aspect=innerWidth/innerHeight;
   const factor=min(devicePixelRatio||1,Math.sqrt([740000,1613000,2460000][q]/(innerWidth*innerHeight)));
   w=max(1,Math.round(innerWidth*factor));h=max(1,Math.round(innerHeight*factor));
   cam.aspect=aspect;cam.updateProjectionMatrix();gun.resize(aspect);
   r.setSize(w,h,false);finish.resize(w,h,q);
   benchVars.aspect.value=aspect;
 }
 resize();
 function clean(){fx.clean();pending.length=0;pulseAge=impactAge=1;impulse=twist=shock=index=0;kick=hurt=boost=fold=swayX=swayY=tilt=flash=0;shots=false}
 const noon=new V();
 const sunVector=new V(sin(.176)*cos(.449),sin(.449),-cos(.176)*cos(.449));
 function setCamFov(deg){if(Math.abs(deg-cam.fov)>.00001){cam.fov=deg;cam.updateProjectionMatrix()}}
 function draw(g,dt,mode='play',info={}){
  let p=g.p,bench=mode==='bench',movie=mode==='movie',seq=movie?cinematic(info.time):null;
  if(movie)clock=info.time;else clock+=dt;
  const t=movie?info.time:clock;
  if(bench){
    const a=gun.cam,portrait=aspect<1.12,fit=portrait?.912:.587;
    a.position.z=Math.max(3.84,4.4/(2*Math.tan(P*a.fov/360)*fit*aspect));
    const center=portrait?.5:aspect>2.1?.417:.427,y=portrait?.268:.401;
    a.setViewOffset(w,h,(.5-center)*w,(.5-y)*h,w,h);
    const gear=info.gear||g.gear;
    const stat=specs(gear);
    benchVars.tone.value.set(stat.color);
    gun.update({time:clock,dt,mode:'bench',p,stat,loadout:gear,turn:info.turn||0,tilt:info.tilt||0,view:1+(info.zoom||0)});
    finish.begin();r.render(benchBG,flat);r.clearDepth();r.render(gun.scene,gun.cam);
    finish.finish({t,bench:true});md=mode;return
  }
  const dynamic=settings.motion!==false;
  const dur=impulse>1.05?1.28:1;
  const timer=pulseAge/dur;
  const fire=timer<.135?exp(-timer*29):0;
  const rise=envelope(timer,.021,.98),settle=envelope(timer,.105,6.2);
  const shape=(rise-.174*settle)*impulse;
  kick=shape*(1-.39*p.aim)*(dynamic?1:.44);
  const impact=shock*exp(-impactAge*24);
  if(md==='bench'){gun.cam.clearViewOffset();gun.cam.position.set(0,0,0)}
  if(movie){
    setCamFov(seq.fov+(aspect<1.3?10:0));
    cam.position.set(...seq.pos);cam.lookAt(...seq.look);cam.rotateZ(seq.roll);
    if(settings.motion&&t>11.53&&t<12.37){cam.rotateZ(sin(t*57)*.018*exp(-5*(t-11.53)));cam.rotateX(cos(t*39)*.014*exp(-5*(t-11.53)))}
    if(info.time>11.53&&!shots){shots=true;fx.event({type:'intro',at:g.boss})}
  }else{
    const reduced=settings.motion===false;
    const move=reduced?0:1;
    setCamFov(60+(aspect<1.3?10:0)-p.aim*18+(boost*6.5+shape*.82+impact*1.03)*move);
    const shake=(fire*.00166+impact*.0037+hurt*.0032)*move;
    cam.position.set(p.x,p.eye-(reduced?.032*sin(p.step*2)*p.bob:0)-fold*.042*move,p.z);
    tilt+=(clamp((p.vx*cos(p.yaw)-p.vz*sin(p.yaw))*.00275,-.015,.015)-tilt)*(1-exp(-9*dt));
    cam.rotation.set(p.pitch+shake*sin(t*105)+move*kick*.0065,p.yaw+shake*cos(t*83)+move*twist*kick*.0018,(tilt+.003*p.bob*sin(p.step)+kick*twist*.004)*move,'YXZ');
  }
  cam.updateMatrixWorld();noon.copy(sunVector).multiplyScalar(130).add(cam.position).project(cam);
  let center=noon.z<1?{x:.5+.5*noon.x,y:.5+.5*noon.y}:null;
  actors.sync(g,cam,t,seq);snow(t,h,quality);
  const held=!movie||seq.entry<1;
  if(held){
    gun.update({time:t,dt,mode:'fp',loadout:g.gear,p,stat:g.stat,entry:seq?.entry||0,recoil:kick,spark:fire*(dynamic?1:.53),
      roll:kick*twist,bob:dynamic?1:0,motionX:swayX,motionY:swayY});
  }
  // Resolve the pulse only after both cameras and the animated emitter have moved.
  if(pending.length){
    gun.cam.updateMatrixWorld();
    gun.nose.getWorldPosition(origin);origin.project(gun.cam);
    origin.z=.44;origin.unproject(cam).sub(cam.position).normalize().multiplyScalar(1.55).add(cam.position);
  }
  fx.tick(min(.061,dt));
  for(const e of pending)fx.event(e,origin);
  pending.length=0;
  if(!shadowDone){r.shadowMap.needsUpdate=true;shadowDone=true}
  floor.reflect(r,cam,quality>0);
  finish.begin();r.render(sc,cam);
  if(held){r.clearDepth();r.render(gun.scene,gun.cam)}
  finish.finish({t,hurt,dash:boost,flash:seq?.flash||flash,cine:seq?.letterbox||0,focus:p.aim,sun:center});
  pulseAge+=dt;impactAge+=dt;hurt*=exp(-dt*4.7);boost*=exp(-dt*11);fold*=exp(-dt*11);flash*=exp(-dt*4.9);swayX*=exp(-dt*9);swayY*=exp(-dt*9);
  md=mode;return seq
 }
 function project(o,extraY=0){
   proj.set(o.x,o.y+extraY,o.z).project(cam);
   return {x:(.5+.5*proj.x)*innerWidth,y:(.5-.5*proj.y)*innerHeight,behind:proj.z>1||proj.z<-1}
 }
 function event(e){
   if(e.type==='cast'){
    pulseAge=.0105;
    impulse=e.core===1?1.23:e.core===0?.94:.81;
    twist=sin(++index*2.239)*.8+.19;
    pending.push(e);return;
   }else if(e.type==='destroy'){
     if(e.foe.big)flash=.57;
     shock=e.foe.big?1.35:.68;impactAge=0;
   }else if(e.type==='hit'&&impactAge>.072){
     shock=.19;impactAge=0;
   }else if(e.type==='damage')hurt=.87;
   else if(e.type==='dash')boost=1;
   else if(e.type==='land')fold=1;
   if(['hit','destroy','burst','eruption','splash','loot','station'].includes(e.type))pending.push(e);
 }
 function sway(dx,dy){
  if(settings.motion===false)return;
  swayX=clamp(swayX+dx*.000156,-.052,.052);
  swayY=clamp(swayY+dy*.000119,-.038,.038)
 }
 return {draw,cam,gun,sc,clean,project,event,resize,actors,sway,thumbnails,get quality(){return quality},stats:()=>({triangles:r.info.render.triangles,memory:r.info.memory,resolution:[w,h]})}
}
