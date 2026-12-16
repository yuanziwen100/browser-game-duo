import {fieldView} from './field-view.js';
import {coreView} from './core-view.js';
import {portraitStudio} from './dossier.js';
import {climbView} from './clamber.js';
import {T,V,P,TAU,mesh,group,box,rod,tube,steel,tile,batch,shade,plane,plate,ink,halo,glow,egg,paint,decal,form,ring} from './kit.js';
import {environment} from './environment.js';
import {crew,animate} from './crew.js';
import {departure} from './cinema.js';
import {effects} from './impact.js';
import {monsoon} from './weather.js';
import {mods,stations,gate} from './layout.js';
import {clamp,fade,mix,step,damp,planar,wrap} from './math.js';
const {sin,cos,exp,min,max,sqrt,abs}=Math;
function interactables(scene,m){
 const crystal=coreView(scene,m);
 const pickups=mods.map(({x,z},i)=>{
  const a=group(scene,x,.572,z);
  box(a,m.lime,0,0,.264,.463,.018,.022);
  box(a,m.rubber,0,.019,0,.63,.045,.387,.013);
  const b=group(a,0,.068,.013);b.rotation.y=i%2?.32:-.27;
  if(i<2){
   if(i===0){
    for(let j of [-1,1])ring(b,m.iron,j*.12,.092,0,.1,.029,0,TAU,18,7).rotation.y=P/2;
    rod(b,m.tint,[-.117,.092,0],[.117,.092,0],.096,18)
   }else{
    box(b,m.jeep,0,.076,0,.24,.141,.189,.017);
    box(b,m.black,0,.064,0,.278,.091,.219,.014)
   }
   box(b,m.iron,0,0,0,.33,.056,.16,.016)
  }else if(i<4){
   for(let j=-1;j<=1;j++){
    rod(b,i===2?m.redcloth:m.olive,[j*.107-.051,.078,0],[j*.107+.058,.078,0],.106,16);
    rod(b,m.hessian,[j*.107-.023,.078,0],[j*.107+.023,.078,0],.109,16)
   }
  }else{
   for(let j of [-1,1]){
    box(b,i===4?m.pad:m.khaki,j*.09,.034,0,.164,.113,.271,.014);
    box(b,m.iron,j*.09,.093,0,.037,.016,.252)
   }
  }
  batch(a);return a
 });
 const papers=stations.map(({x,z})=>{
  let a=group(scene,x-.27,.927,z+.177);a.rotation.y=.18;
  box(a,m.yellow,0,.013,0,.38,.033,.349,.012);
  box(a,m.white,.009,.035,.007,.337,.012,.276).rotation.y=.06;
  for(let j=0;j<5;j++)box(a,m.iron,.014,.042,-.084+.023*j,.206+.026*sin(j*23),.002,.008);
  box(a,m.red,.092,.042,.049,.081,.003,.041);
  box(a,m.lime,.264,0,.248,.71,.018,.017);
  batch(a);return a
 });
 const relay=group(scene)
 const haloMat=new T.MeshBasicMaterial({color:0xcaf324})
 const radiusMat=new T.MeshBasicMaterial({color:0xcaf324,transparent:true,opacity:.72,depthWrite:false,side:T.DoubleSide})
 const perimeter=new T.Mesh(new T.RingGeometry(2.58,2.64,80),radiusMat)
 perimeter.position.y=.042;perimeter.rotation.x=-P/2;relay.add(perimeter)
 box(relay,m.iron,0,.091,0,.42,.182,.42,.044)
 box(relay,m.black,0,.542,0,.136,.94,.136,.039)
 box(relay,m.iron,0,.902,0,.337,.291,.25,.034)
 box(relay,haloMat,0,1.117,0,.248,.14,.199,.024)
 box(relay,haloMat,0,.45,0,.146,.04,.146)
 const beaconLight=glow(relay,0xc9f624,0,1.22,0,.95,.95,.65,m.soft)
 let lamp=glow(scene,0xd6ff59,0,.39,34.29,1.87,1.87,.66,m.soft);
 return g=>{
  crystal(g);
  pickups.forEach((a,i)=>a.visible=!g.owned[i]&&!g.net?.core);papers.forEach((a,i)=>a.visible=!g.flags[i]&&!g.net?.beacon&&!g.net?.core);
  relay.visible=!!g.net?.beacon
  if(relay.visible){
   const {beacon,owner}=g.net
   relay.position.set(beacon.x,0,beacon.z)
   const tint=[0x59daf4,0xff9a58][owner]||0xc9f624
   haloMat.color.setHex(tint);radiusMat.color.copy(haloMat.color);beaconLight.material.color.copy(haloMat.color)
   beaconLight.material.opacity=.54+.28*sin(g.time*4)
  }
  lamp.visible=g.phase===2&&g.state==='live'
 }
}
function workshop(r,pp,item,t){
 const studio=new T.Scene(),quad=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const u={pic:{value:t.armory},aspect:{value:1}};
 const bg=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,
 vertexShader:'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:[
  'varying vec2 uv0;uniform float aspect;uniform sampler2D pic;',
  'void main(){vec2 uv=uv0;vec2 p=vec2(uv.x-.422,uv.y-.328+(uv.x-.43)*.02);',
  'vec2 v=uv-.5;v.x*=min(1.,aspect/1.77778);v.y*=min(1.,1.77778/aspect);',
  'vec3 c=texture2D(pic,v+.5).rgb;',
  'float shade=length(p*vec2(2.87,26.));c*=.16+.84*smoothstep(.14,1.08,shade);',
  'c*=.113+.94*smoothstep(.04,.334,uv0.y);',
  'c*=1.-.89*smoothstep(.62,.93,uv0.x)*smoothstep(1.03,1.38,aspect);',
  'gl_FragColor=vec4(c,1.);}'
 ].join('\n')}));
 studio.add(bg);
 return (opt,aspect,t)=>{
  u.aspect.value=aspect;
  item.draw({...opt,aspect,t,bench:true});
  pp.begin();r.render(studio,quad);r.clearDepth();r.render(item.scene,item.lens);pp.finish({t,bench:true})
 }
}
export async function createStage(canvas,settings,progress=async()=>{}){
 const env=await environment(canvas,settings,progress);
 await progress('正在准备光照和天气',.83);
 const field=fieldView(env,settings);
 const {cam,r,scene,item,pp,m,camp,t}=env;
 const climb=climbView(scene,m),actors=crew(scene,m),fx=effects(scene,m),world=interactables(scene,m),rain=monsoon(scene,m),studio=workshop(r,pp,item,t);
 const boatDriver=actors.figure(4,false);boatDriver.o.position.set(.647,.535,.545);boatDriver.o.rotation.y=P/2;
 camp.boat.add(boatDriver.o);
 const pilot={id:29,pilot:true,glance:0,phase:0,crouch:.19};
 let passenger,portraits;
 const operator={id:30,passenger:true,phase:0,crouch:0};
 const listener=new V(),aim=new V();
 let elapsed=0,kick=0,punch=0,handV=0,pulseV=0,flame=0,sx=0,sy=0,roll=0,hurt=0,shake=0,bump=0,quality=settings.quality;
 let attack=0,clock=0,lastMode='',startG=null,benchTime=0;
 function resize(q=settings.quality){quality=q;env.resize(q)}
 function clean(clearActors=true){
  field.clean();item.prop.visible=true;fx.clean();item.reset();kick=punch=handV=pulseV=flame=sx=sy=roll=hurt=shake=bump=attack=0;
  if(clearActors)actors.clear()
 }
 function event(e,g=startG){
   if(!g)return;
   fx.event(e,g,cam);
   field.event(e.type==='detonate'&&e.at?{type:'pulse',at:{...e.at,y:e.at.y+.54},radius:5.65}:e);
   if(e.type==='pulse'&&e.at){
    const dist=cam.position.distanceTo(e.at);
    if(dist<10)shake=max(shake,.92*(1-dist/10))
   }
   if(e.type==='detonate')shake=max(shake,.97);
   if(e.type==='swing'&&!e.foe)roll+=.3;
   if(e.type==='shot'){
     item.glint(g.time,fade(g.p.aim));
     let a=e.amp*(e.first?1.13:.94);
     kick+=.306*a;punch+=.28*a;handV+=28.6*a;pulseV+=43.5*a;flame=.048;
     roll=e.dirRoll*1.13;shake=max(shake,.583*a);attack=1;
   }
   if(e.type==='damage'){hurt=min(.95,hurt+.54);shake=max(shake,1.04);bump=.129}
   if(e.type==='land')shake=max(shake,.229)
 }
 function sway(dx,dy){
  sx=clamp(sx+dx*.0091,-1,1);sy=clamp(sy+dy*.0091,-1,1)
 }
 function draw(g,dt,mode='play',opts={}){
   if(lastMode==='play'&&mode!=='play'){field.clean();item.prop.visible=true}
   startG=g;lastMode=mode;
   elapsed+=dt;
   if(passenger)passenger.o.visible=mode==='ending';
   if(mode==='ending'){
    climb(null);
    const t=opts.time;
    if(!passenger){
     passenger=actors.figure(4,false);camp.boat.add(passenger.o);
     passenger.o.position.set(-1.913,.476,-.456);passenger.o.rotation.y=P/2+.125
    }
    pilot.glance=1-step(.12,1.5,t);
    animate(boatDriver.b,pilot,t);animate(passenger.b,operator,t);
    world(g);departure(t,cam,camp);actors.draw(g.foes,g.time+t,cam);
    rain(t,cam,quality,1.16);env.draw(t,null,{cine:.95});return
   }
   if(mode==='gallery'){
    if(!portraits)portraits=portraitStudio(env,actors);
    portraits(opts,cam.aspect,dt);return
   }
   if(mode==='bench'){benchTime+=dt;studio(opts,cam.aspect,benchTime);return}
   const p=g.p,t=g.time;
   world(g);
   pilot.glance=step(29,33,p.z);
   if(p.z>19)animate(boatDriver.b,pilot,t);
   camp.boat.position.x=0;camp.boat.position.z=36.97;camp.boat.rotation.y=0;
   let motion=settings.motion?1:.38;
   const A=fade(p.aim),view=g.view;
   let rld=p.reload>0?clamp(1-p.reload/g.stat.refill):0;
   const phase=p.step,weight=p.bob*(1-A*.87)*motion*g.stat.steady;
   cam.position.copy(g.eye);
   if(dt>0){
    let it=Math.ceil(dt*156),h=dt/it;
    for(let i=0;i<it;i++){
     handV+=(-kick*1129-handV*39)*h;kick+=handV*h;
     pulseV+=(-punch*1956-pulseV*59)*h;punch+=pulseV*h
    }
   }
   let j=shake*.0038*motion;
   let yaw=view.yaw+sin(91*t)*j*.59;
   let pitch=view.pitch+sin(t*187)*j+.00239*weight*cos(phase*2)-.016*bump;
   let rz=-(settings.motion?.128:.067)*p.lean-.0051*sin(phase)*weight+motion*roll*.0144+sin(97*t)*j*1.17;
   if(p.climb){
    const c=p.climb,u=c.t,w=c.weight;
    const ladder=c.kind==='ladder',swing=ladder?sin(c.grip*P*6):sin(P*(u*2+.19));
    const down=ladder?mix(.081,-.512,step(.305,.706,u)):mix(c.kind==='vault'?-.639:-.519,-.273,step(.339,.724,u));
    pitch=mix(pitch,down,w*(.78+.19*motion));rz+=.034*w*motion*swing;
    yaw+=clamp(wrap(Math.atan2(c.nx,c.nz)-yaw),-.71,.71)*w*.933
   }
   cam.rotation.set(pitch,yaw,rz,'YXZ');
   cam.fov=mix(60+p.run*5.1*motion,g.stat.fov,A)+.57*motion*attack;cam.updateProjectionMatrix();
   climb(p.climb,cam,p);
   actors.draw(g.foes,t,cam);fx.tick(dt);rain(t,cam,quality,1);
   let hand={
    kind:g.kind,gear:g.gear,rise:p.climb?p.climb.weight*1.32:0,a:A,stride:phase,bob:p.bob*motion*g.stat.steady,run:p.run,lean:p.lean,
    roll:roll*motion,fall:clamp(-p.vy/7.7,-1,1)*motion,dip:p.dip*motion,kick:clamp(kick,-.37,1.26)*(.77+.23*motion),
    punch:clamp(punch,-.37,1.29),flame:clamp(flame/.044),sx:sx*motion,sy:sy*motion,reload:rld,swap:sin(P*p.swap/.436),lightAngle:-p.yaw
   };
   hand.field=field.update(g,dt);item.prop.visible=!hand.field;
   env.draw(t,g.stat.scope&&A>.66?null:hand,{t,hurt:Math.min(.84,.127*step(46,4,p.hp)+hurt*.527),focus:A,dash:p.run*.296+attack*.093*motion,flash:flame*.115});
   shake*=exp(-dt*21);hurt*=exp(-dt*5.61);bump*=exp(-dt*17);attack*=exp(-dt*34);
   roll*=exp(-dt*24);sx*=exp(-dt*12);sy*=exp(-dt*13);flame=max(0,flame-dt)
 }
 function project(x,y,z,w=innerWidth,h=innerHeight){
   const p=aim.set(x,y,z).project(cam);
   return {x:(p.x+1)*.5*w,y:(1-p.y)*.5*h,behind:p.z>1||p.z< -1,depth:p.z}
 }
 function thumbnails(canvases){
  const target=new T.WebGLRenderTarget(256,144,{samples:2});
  const cam=new T.OrthographicCamera(-.143,.143,.08,-.08,.01,5);
  const pix=new Uint8Array(256*144*4);
  let holder=group(item.scene);holder.position.set(0,0,-1);holder.rotation.set(.32,1.12,.079,'ZXY');
  item.prop.visible=false;r.setClearColor(0,0);r.setRenderTarget(target);
  let old=item.scene.environmentIntensity;item.scene.environmentIntensity=3.1;
  const fill=new T.PointLight(0xffedc4,1.61,2.6);fill.position.set(-.43,.33,-.12);item.scene.add(fill);
  for(let i=0;i<6;i++){
   const a=(i<2?item.optics[i+1]:item.extras[i-2]).clone(true);holder.add(a);
   a.position.set(0,[.011,.008,.087,.087,.287,.287][i],[0,0,.584,.584,.417,.417][i]);
   holder.scale.setScalar(i<2?1.29:i<4?1.23:1.12);
   r.clear();r.render(item.scene,cam);r.setRenderTarget(null);r.readRenderTargetPixels(target,0,0,256,144,pix);
   const ctx=canvases[i].getContext('2d'),image=ctx.createImageData(256,144);
   for(let y=0;y<144;y++)for(let j=0;j<256;j++){
    let n=(y*256+j)*4,u=((143-y)*256+j)*4;
    for(let k=0;k<3;k++)image.data[u+k]=Math.floor(Math.pow(pix[n+k]/255,.489)*255);
    image.data[u+3]=pix[n+3]
   }
   ctx.putImageData(image,0,0);a.removeFromParent();r.setRenderTarget(target)
  }
  fill.removeFromParent();holder.removeFromParent();item.scene.environmentIntensity=old;r.setRenderTarget(null);
  target.dispose();item.prop.visible=true;r.setClearColor(0,1)
 }
 return {draw,clean,event,resize,sway,project,thumbnails,get quality(){return quality},get canvas(){return canvas},get cam(){return cam},get item(){return item},
   ...(__DEBUG__?{env,actors,fx}:{}),get diagnostics(){return {kick,punch,flame,hurt,sx,sy,roll,attack}}}
}
