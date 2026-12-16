import {T,V,kit,loadArt} from './kit.js';
import {post} from './post.js';
import {sky,sunVector,terrain} from './floor.js';
import {forest} from './forest.js';
import {held} from './prop.js';
import {village} from './village.js';
import {harborView} from './harbor-view.js';
import {ORIGIN,inHarbor} from './harbor-layout.js';
export async function environment(canvas,settings,progress=async()=>{}){
 const r=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',alpha:false,preserveDrawingBuffer:!!settings.lab});
 r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.03;
 r.autoClear=false;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.shadowMap.autoUpdate=false;
 const t=await loadArt();
 await progress('正在准备人物和装备',.42);
 const m=kit(t),item=held(m),pp=post(r),scene=new T.Scene();
 const cam=new T.PerspectiveCamera(60,16/9,.061,335);
 cam.layers.enable(1);
 scene.fog=new T.FogExp2(0x78918a,.0095);scene.environment=t.env;scene.environmentIntensity=.69;
 scene.add(new T.HemisphereLight(0xcfdfe2,0x886f4f,1.49));
 let sun=new T.DirectionalLight(0xffdfaa,2.88);sun.target.position.set(9,0,-7.6);sun.position.copy(sunVector).multiplyScalar(91).add(sun.target.position);scene.add(sun,sun.target);
 let rim=new T.DirectionalLight(0xc1d7f2,.55);rim.position.set(-31,14,31);scene.add(rim);
 sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-49,right:49,top:32.5,bottom:-26.8,near:1,far:185});sun.shadow.camera.updateProjectionMatrix();
 sun.shadow.mapSize.set(3584,2304);sun.shadow.normalBias=.028;sun.shadow.bias=-.000137;
 sky(scene,m);
 const first=scene.children.length;
 await progress('正在铺设河岸',.56);
 const floor=terrain(scene,m),jungle=forest(scene,m);
 await progress('正在构建村落',.7);
 const camp=village(scene,m),villageItems=scene.children.slice(first),port=new T.Group();
 let harbor=null,onPort=false;
 port.visible=false;scene.add(port);
 let width,height,quality,aspect,shadow=false;
 function resize(q=settings.quality){
   quality=q;aspect=innerWidth/innerHeight;
   const factor=Math.min(devicePixelRatio||1,Math.sqrt([764000,1680000,2580000][q]/(innerWidth*innerHeight)));
   width=Math.max(1,Math.round(innerWidth*factor));height=Math.max(1,Math.round(innerHeight*factor));
   cam.aspect=aspect;cam.updateProjectionMatrix();item.resize(aspect);
   r.setSize(width,height,false);pp.resize(width,height,q)
 }
 resize();
 const point=new V();
 function draw(t,hand=null,view={}){
  const next=inHarbor(cam.position.x);
  if(next!==onPort){
   onPort=next;shadow=false;
   port.visible=onPort;
   for(const o of villageItems)o.visible=!onPort;
   if(onPort)harbor??=harborView(port,m);
   sun.target.position.set(onPort?ORIGIN:9,0,onPort?0:-7.6);
   sun.position.copy(sunVector).multiplyScalar(91).add(sun.target.position);
  }
  if(onPort)harbor.update(t);else{jungle(t);camp.update?.(t)}
  cam.updateMatrixWorld();
  const light=point.copy(sunVector).applyQuaternion(cam.quaternion.clone().invert()).z<0;
  const s=light?point.copy(sunVector).multiplyScalar(89).add(cam.position).project(cam):null;
  r.shadowMap.needsUpdate=!shadow;shadow=true;
  r.info.autoReset=false;r.info.reset();
  if(onPort)harbor.reflect?.(r,cam,quality,t);else floor.reflect(r,cam,quality,t,camp.boat);
  pp.begin();r.render(scene,cam);
  if(hand){
   if(!hand.field)item.draw({...hand,t});
   r.clearDepth();r.render(item.scene,item.lens)
  }
  pp.finish({t,sun:s?{x:s.x*.5+.5,y:s.y*.5+.5}:null,...view})
 }
 return {r,t,m,scene,item,pp,cam,draw,resize,camp}
}
