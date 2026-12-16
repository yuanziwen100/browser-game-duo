import * as T from 'three';
import {setup} from './render.js';

const q=new URLSearchParams(location.search);
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const number=(k,def)=>q.has(k)&&Number.isFinite(+q.get(k))?+q.get(k):def;
const {min,max,sin,cos,PI,hypot,round}=Math, clamp=(v,a,b)=>min(b,max(a,v));
const canvas=$('#world');
const views=[
  [[-449,-1757,78],[-333,-990,119],58],
  [[-944,-21,82],[-1170,370,116],59],
  [[858,1032,96],[991,1445,130],59],
  [[1568,-2078,1587],[-143,235,80],58],
  [[-376,-1319,76],[-289,-624,160],60]
];
const api=window.__MONSOON_VIEWER__={ready:false,stats:MAP_DATA.stats,views};
function parseVector(s){
  const values=s?.split(',').map(Number);
  return values?.length===3&&values.every(Number.isFinite)?values:null;
}
function toWorld(p){return new T.Vector3(p[0],p[2],-p[1]);}
function toMap(p){return [p.x,-p.z,p.y].map(n=>Math.round(n*100)/100);}

function compass() {
  const ctx=$('#compass').getContext('2d');
  let old;
  return (rotation,force=false)=>{
    const angle=-rotation*180/PI;
    if(!force && old!==undefined && Math.abs(angle-old)<.1)return;
    old=angle;
    ctx.clearRect(0,0,780,108);
    ctx.save();ctx.translate(390,0);
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.shadowColor='#111b19';ctx.shadowBlur=7;
    for(let step=Math.floor((angle-52)/5)*5;step<=angle+52;step+=5){
      const x=(step-angle)*7.5, bearing=((step%360)+360)%360;
      const main=bearing%45===0, middle=bearing%15===0;
      ctx.fillStyle=main?'#fbfdf6':middle?'#f8f8f6c4':'#eaf0e9a5';
      ctx.fillRect(round(x)-1,73,main?3:2,main?-21:middle?-14:-8);
      ctx.font=main?'700 25px system-ui':'500 18px ui-monospace,monospace';
      if(main)ctx.fillText(['北','东北','东','东南','南','西南','西','西北'][bearing/45],x,30);
      else if(middle)ctx.fillText(bearing,x,33);
    }
    ctx.restore();
  };
}

function connectAudio(){
  const button=$('#sound');
  if (!MAP_DATA.audio)return;
  const sound=new Audio();sound.preload='none';sound.src=MAP_DATA.audio;
  sound.loop=true;sound.volume=.4;
  button.hidden=false;
  function update(){
    button.setAttribute('aria-pressed',String(!sound.paused));
    button.title=sound.paused?'开启环境音':'关闭环境音';
    button.setAttribute('aria-label',button.title);
  }
  button.onclick=async()=>{
    try { if(sound.paused)await sound.play();else sound.pause(); }
    catch{button.hidden=true;}
    update();
  };
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&!sound.paused){sound.pause();update();}
  });
}
function connectPresentation(){
  const expand=$('#expand');
  expand.hidden=!document.fullscreenEnabled;
  expand.onclick=async()=>{
    try {
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch{}
  };
  document.addEventListener('fullscreenchange',()=>{
    expand.setAttribute('aria-pressed',String(Boolean(document.fullscreenElement)));
    expand.setAttribute('aria-label',document.fullscreenElement?'退出全屏':'全屏');
  });
  const hide=(clean,strict=false)=>{
    $('#hud').hidden=clean;
    $('#reveal').hidden=!clean||strict;
    $('#screen').hidden=clean;
  };
  $('#collapse').onclick=()=>hide(true);
  $('#reveal').onclick=()=>hide(false);
  canvas.ondblclick=()=>hide(!$('#hud').hidden);
  api.clean=hide;
  if(number('clean',MAP_DATA.clean?1:0))hide(true,true);
}

async function main(){
  const {camera,resize,draw,renderer}=await setup(canvas,MAP_DATA,q);
  const bearing=compass();
  let active=0,defaultFov=58,phase=number('time',1),dirty=true;
  let last=performance.now(),lastDraw=last,drag=null,joystick=null;
  const clicked=new Set(),lifted=new Set();
  const stick=$('#stick'),knob=$('#stick span'),pad={x:0,y:0};
  const fly=new T.Vector3(),right=new T.Vector3();
  const animate=!q.has('time')&&q.get('raw')!=='1'&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
  const smallMap=MAP_DATA.stats.models===1;
  function frame(){
    draw(phase);
    bearing(camera.rotation.y);
    dirty=false;lastDraw=last;
  }
  function choose(n){
    active=n;
    for(const b of $$('[data-view]'))b.setAttribute('aria-pressed',String(+b.dataset.view===n));
  }
  function aspect(){
    const portrait=max(0,1-innerWidth/innerHeight);
    camera.fov=clamp(number('fov',defaultFov+portrait*55),32,106);
    camera.updateProjectionMatrix();
  }
  function cameraAt(pos,look,fov=58,index=-1){
    if(!Array.isArray(pos)||!Array.isArray(look)||pos.length!==3||
      look.length!==3||![...pos,...look,fov].every(Number.isFinite))return;
    choose(index);
    camera.position.copy(toWorld(pos));
    camera.lookAt(toWorld(look));camera.rotation.z=0;
    defaultFov=fov;aspect();frame();
  }
  function view(n){
    if(!Number.isInteger(n)||!views[n])return;
    if(smallMap){
      const p=MAP_DATA.environment.spawn;
      cameraAt(p,[p[0]+cos(n*PI/2)*128,p[1]+sin(n*PI/2)*128,p[2]],65,n);
    }else cameraAt(...views[n],n);
  }
  function state(){
    const forward=camera.getWorldDirection(new T.Vector3());
    return {pos:toMap(camera.position),look:toMap(forward.multiplyScalar(480).add(camera.position)),
      fov:camera.fov,view:active,heading:(360-camera.rotation.y*180/PI%360)%360,
      triangles:renderer.info.render.triangles,calls:renderer.info.render.calls};
  }
  Object.assign(api,{view,cameraAt,state,frame});
  for(const b of $$('[data-view]'))b.onclick=()=>view(+b.dataset.view);
  connectAudio();connectPresentation();
  function clearMoves(){
    clicked.clear();lifted.clear();pad.x=pad.y=0;joystick=drag=null;
    stick.classList.remove('active');
    knob.style.transform='';
    for(const b of $$('[data-axis]'))b.classList.remove('active');
  }
  addEventListener('blur',clearMoves);
  document.addEventListener('visibilitychange',clearMoves);
  canvas.addEventListener('webglcontextlost',()=>{
    clearMoves();api.ready=false;
    $('#loading').hidden=false;
    $('#progress').textContent='正在恢复三维画面';
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    frame();api.ready=true;$('#loading').hidden=true;
  });
  addEventListener('resize',()=>{resize();aspect();frame();});
  addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    const code=e.code;
    if(code.startsWith('Arrow'))e.preventDefault();
    if(e.repeat)return;
    if(/^Digit[1-5]$/.test(code))view(+code.slice(-1)-1);
    if(code==='KeyH')api.clean(!$('#hud').hidden);
    if(code==='KeyF'&&!$('#expand').hidden)$('#expand').click();
    if(code==='KeyR')view(max(0,active));
    clicked.add(code);
  });
  addEventListener('keyup',e=>clicked.delete(e.code));
  canvas.onpointerdown=e=>{
    if(e.button!==0||drag)return;
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  };
  canvas.onpointermove=e=>{
    if(e.pointerId!==drag?.id)return;
    const sensitivity=1.62/min(950,max(380,innerHeight));
    camera.rotation.y-=(e.clientX-drag.x)*sensitivity;
    camera.rotation.x=clamp(camera.rotation.x-(e.clientY-drag.y)*sensitivity,-1.551,1.551);
    drag.x=e.clientX;drag.y=e.clientY;
    dirty=true;
  };
  canvas.onlostpointercapture=()=>{drag=null;};
  canvas.onwheel=e=>{
    e.preventDefault();
    camera.translateZ(clamp(e.deltaY*(e.deltaMode?16:.7),-135,135));dirty=true;
  };
  stick.onpointerdown=e=>{
    if(joystick!=null)return;
    stick.setPointerCapture(e.pointerId);joystick=e.pointerId;
    stick.classList.add('active');stick.onpointermove(e);
  };
  stick.onpointermove=e=>{
    if(joystick!==e.pointerId)return;
    const b=stick.getBoundingClientRect(),r=b.width*.34;
    const x=e.clientX-b.left-b.width*.5,y=e.clientY-b.top-b.height*.5;
    const d=max(r,hypot(x,y));
    pad.x=x/d;pad.y=y/d;
    knob.style.transform='translate('+pad.x*r+'px,'+pad.y*r+'px)';
  };
  stick.onlostpointercapture=()=>{
    joystick=null;pad.x=pad.y=0;knob.style.transform='';stick.classList.remove('active');
  };
  for(const b of $$('[data-axis]')){
    b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);b.classList.add('active');lifted.add(+b.dataset.axis);};
    b.onlostpointercapture=()=>{b.classList.remove('active');lifted.delete(+b.dataset.axis);};
  }
  const key=s=>Number(clicked.has(s));
  function update(now){
    const dt=clamp((now-last)/1000,0,.06);last=now;
    if(animate)phase+=dt;
    const dx=pad.x+key('KeyD')-key('KeyA'),dz=-pad.y+key('KeyW')-key('KeyS');
    const dy=key('KeyE')-key('KeyQ')+Number(lifted.has(1))-Number(lifted.has(-1));
    const ry=key('ArrowLeft')-key('ArrowRight'),rx=key('ArrowUp')-key('ArrowDown');
    if(ry||rx){
      camera.rotation.y+=ry*1.48*dt;
      camera.rotation.x=clamp(camera.rotation.x+rx*dt*1.16,-1.551,1.551);
      dirty=true;
    }
    if(dx||dy||dz){
      const a=camera.rotation.y;
      camera.getWorldDirection(fly).multiplyScalar(dz);
      right.set(cos(a),0,-sin(a)).multiplyScalar(dx);
      fly.add(right);fly.y+=dy;
      const speed=(key('ShiftLeft')||key('ShiftRight'))?760:258;
      camera.position.addScaledVector(fly,dt*speed/max(1,fly.length()));dirty=true;
    }
    if(dirty){
      camera.position.clampScalar(-4750,4750);camera.position.y=clamp(camera.position.y,-32,3810);
    }
    // Keep navigation responsive while limiting stationary rainfall to 30 Hz.
    if(api.ready && !document.hidden && (dirty || (animate && now-lastDraw>=32)))frame();
    requestAnimationFrame(update);
  }
  const pos=parseVector(q.get('pos')),look=parseVector(q.get('look'));
  if(pos&&look)cameraAt(pos,look);else view(clamp(Math.floor(number('view',0)),0,views.length-1));
  $('#loading').hidden=true;api.ready=true;
  requestAnimationFrame(update);
}

main().catch(e=>{
  console.error(e);
  $('#loading').classList.add('failed');
  $('#progress').textContent='地图加载失败，请使用已开启硬件加速的新版浏览器';
  api.error=String(e);
});
