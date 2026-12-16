import {Mission,levels} from './game.js';
import {clamp} from './layout.js';
import {createStage} from './stage.js';
import {duration,subtitles} from './cinema.js';
import {soundscape} from './audio.js';
import {hud} from './hud.js';
import {$,$$,panel,workshop,settingsInitial,storeValue,backdrop} from './ui.js';
const settings=settingsInitial(),cover=backdrop(),editor=workshop(),overlay=hud($('#hud'),settings),audio=soundscape(settings);
const app=$('#app'),touch=$('#touch'),pad=$('#stick'),keys=new Set();
let mode='menu',page='',fromMenu=true,benchMenu=false,benchFromPause=false,stage,ready=false,fail='',pending=null,g;
let movieTime=0,lastTime=performance.now(),lastCover=0,ani=0,oldNotice=0,expected=0,lockTry=0,showTip=false,lag=0,autoLevel=0;
const coarse=matchMedia('(pointer:coarse)').matches;
const control={touch:coarse,mx:0,mz:0,fire:false,aim:false,tap:false,buffer:0,stick:null,drag:null,get lock(){return document.pointerLockElement===app}};
const savedLevel=()=>settings.level;
function notify(s,ms=2200){
 clearTimeout(oldNotice);$('#notice').textContent=s;$('#notice').hidden=false;oldNotice=setTimeout(()=>$('#notice').hidden=true,ms)
}
function persist(){
 storeValue('options',settings);audio.update();
 $('#soundGlyph').setAttribute('href',settings.muted||settings.volume===0?'#i-mute':'#i-audio');
 $('.utilities [data-act="mute"]').setAttribute('aria-label',settings.muted?'开启声音':'静音')
}
function lock(){
 if(mode!=='play'||control.touch||control.lock||!app.requestPointerLock)return;
 const id=++lockTry;
 try{let q=app.requestPointerLock();if(q?.catch)q.catch(()=>{if(id===lockTry)showTip=true})}catch{showTip=true}
}
function release(){
 lockTry++;
 if(control.lock){expected=performance.now()+450;document.exitPointerLock?.()}
}
function resetInput(){
 keys.clear();Object.assign(control,{fire:false,aim:false,tap:false,buffer:0,mx:0,mz:0,stick:null,drag:null});
 $('#stick i').style.transform=''
}
function setMode(next){
 if(next!=='play')release();
 resetInput();mode=next;document.body.dataset.mode=mode;
 if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
 $('#menu').hidden=!(mode==='menu'||mode==='panel'&&fromMenu);
 $('#utilities').hidden=mode!=='menu';
 $('#game').hidden=mode!=='play';
 $('#movie').hidden=mode!=='movie';
 $('#panel').hidden=mode!=='panel';
 $('#bench').hidden=mode!=='bench';
 touch.hidden=!control.touch;
 $('#notice').hidden=true;lastTime=performance.now();
}
function showPanel(which,menuOrigin=false){
 page=which;fromMenu=menuOrigin;setMode('panel');
 panel(which,settings,g,fromMenu,control.touch);
 audio.stopCall()
}
function withStage(action){
 if(ready){action();return}
 if(fail){notify(fail,7000);return}
 pending=action;$('#loading').hidden=false
}
function worldInit(){
 g=new Mission(savedLevel(),respond);overlay.reset();stage?.clean();lag=0;showTip=false;
}
function start(intro=true){
 audio.enable();
 withStage(()=>{
  worldInit();fromMenu=false;
  if(intro){
   movieTime=0;setMode('movie');$('#blackout').style.opacity=1;$('#location').style.opacity=0;$('#movieLine').textContent='';
  }else play()
 })
}
function play(){
 stage.clean();fromMenu=false;setMode('play');lock();
}
function finishIntro(){
 if(mode!=='movie')return;
 audio.silence();play()
}
function openBench(id){
 let origin=mode;
 withStage(()=>{
  benchMenu=origin==='menu';benchFromPause=origin==='panel';
  editor.open(g,benchMenu,id);setMode('bench');audio.cue('open')
 })
}
function back(){
 audio.cue('close');
 if(mode==='movie'){finishIntro();return}
 if(mode==='bench'){
  if(benchMenu)setMode('menu');
  else if(benchFromPause)showPanel('pause');else play();
 }else if(mode==='panel'){
  if(fromMenu)setMode('menu');
  else if(page==='won'||page==='lost')return;
  else if(page==='pause'||page==='map')play();else showPanel('pause')
 }else if(mode==='play')showPanel('pause')
}
async function fullscreen(){
 try{
   if(document.fullscreenElement)await document.exitFullscreen();
   else if(app.requestFullscreen)await app.requestFullscreen();
   else if(app.webkitRequestFullscreen)app.webkitRequestFullscreen();
   else notify('当前浏览器没有开放全屏模式')
 }catch{notify('当前窗口无法切换全屏')}
}
function act(name){
 if(!name)return;
 audio.enable();
 if(!['start','mute','equip','bench','skip','back'].includes(name))audio.cue('ui');
 switch(name){
  case 'start':start(true);break;
  case 'again':start(false);break;
  case 'skip':finishIntro();break;
  case 'pause':if(mode==='play')showPanel('pause');break;
  case 'back':back();break;
  case 'resume':play();break;
  case 'exit':showPanel('exit');break;
  case 'menu':audio.silence();fromMenu=true;setMode('menu');break;
  case 'map':showPanel('map');break;
  case 'settings':case 'guide':showPanel(name,mode==='menu'||mode==='panel'&&fromMenu);break;
  case 'bench':openBench();break;
  case 'equip':if(mode==='bench'){let result=editor.equip(g);if(result==='back')back();else if(result&&benchMenu)audio.cue('install')}break;
  case 'respawn':g.respawn();play();break;
  case 'mute':
   settings.muted=!settings.muted;if(!settings.muted&&settings.volume===0)settings.volume=.69;persist();
   if(mode!=='menu')notify(settings.muted?'已静音':'声音已开启',1100);break;
  case 'full':fullscreen();break
 }
}
function respond(e){
 if(!stage)return;
 stage.event(e);overlay.event(e,g);
 let pan=e.foe?clamp(Math.sin(Math.atan2(e.foe.x-g.p.x,g.p.z-e.foe.z)+g.p.yaw),-.9,.9):0;
 switch(e.type){
  case 'loot':openBench(e.id);audio.cue('loot');break;
  case 'cast':audio.cue('cast',e.core);if(e.landed)audio.cue('impact');break;
  case 'destroy':audio.cue(e.foe.big?'boss':'destroy',0,pan);break;
  case 'station':audio.cue('station',g.progress===2?2:e.id);break;
  case 'lost':showPanel('lost');audio.cue('lost');break;
  case 'win':showPanel('won');audio.cue('win');break;
  case 'orb':case 'charge':if(Math.hypot(g.p.x-e.foe.x,g.p.z-e.foe.z)<26)audio.cue(e.type,0,pan);break;
  default:audio.cue(e.type,0,pan)
 }
}
function yaw(dx,dy){
 if(mode!=='play')return;
 const mult=settings.sensitivity*.00221*(1-.32*g.p.aim);
 g.p.yaw-=dx*mult;g.p.pitch=clamp(g.p.pitch-dy*mult,-1.39,1.39);stage.sway(dx,dy)
}
function axes(){
 let mx=control.mx+(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0);
 let mz=control.mz+(keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0);
 return [clamp(mx,-1,1),clamp(mz,-1,1)]
}
function keydown(e){
 const k=e.code;
 if(e.metaKey||e.ctrlKey||e.altKey)return;
 if(k==='Tab'&&mode!=='play'&&mode!=='bench')return;
 if(e.target.tagName==='INPUT'&&!['Escape','KeyP','KeyM'].includes(k))return;
 if(['Space','Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter','Escape'].includes(k))e.preventDefault();
 if(e.repeat)return;
 if(k==='KeyM'){act('mute');return}
 if(k==='Escape'){
  if(pending){pending=null;$('#loading').hidden=true;return}
  if(mode!=='menu')back();return
 }
 if(pending)return;
 if(k==='Enter'&&e.target.closest?.('button')){e.target.closest('button').click();return}
 if(mode==='movie'){if(['Space','Enter','KeyE'].includes(k))finishIntro();return}
 if(mode==='menu'){
   if(k==='Enter'||k==='Space')act('start');else if(k==='KeyB')act('bench');else if(k==='KeyH')act('guide');return
 }
 if(mode==='panel'){
   if(k==='KeyQ'&&page==='map')play();
   else if(k==='KeyQ'&&page==='pause')showPanel('map');
   else if((k==='Enter'||k==='KeyP')&&page==='pause')act('resume');
   else if(k==='Enter'&&page==='lost')act('respawn');
   else if(k==='Enter'&&page==='won')act('again');
   else if(k==='KeyH'&&page==='guide')back();
   else if(k==='KeyB'&&page==='pause')openBench();return
 }
 if(mode==='bench'){
    if(k==='KeyB'||k==='Tab'||k==='KeyP')back();
    else if(k==='KeyE'||k==='Enter'||k==='Space')act('equip');
    else editor.input(k);return
 }
 if(mode!=='play')return;
 keys.add(k);
 if(k==='KeyP')showPanel('pause');
 else if(k==='KeyH')showPanel('guide');
 else if(k==='KeyQ')showPanel('map');
 else if(k==='Tab'||k==='KeyB')openBench();
 else if(k==='KeyE')g.interact();
 else if(k==='KeyR')g.reload();
 else if(k==='Space')g.jump();
 else if(k==='ShiftLeft'||k==='ShiftRight')g.dash(...axes());
 else if(k==='KeyF')control.tap=true;
}
window.addEventListener('keydown',keydown);window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('contextmenu',e=>e.preventDefault());
window.addEventListener('blur',()=>{resetInput();if(mode==='play')showPanel('pause')});
document.addEventListener('visibilitychange',()=>{if(document.hidden){resetInput();audio.silence();if(mode==='play')showPanel('pause')}lastTime=performance.now()});
document.addEventListener('pointerlockerror',()=>{showTip=true});
document.addEventListener('pointerlockchange',()=>{
 if(control.lock){
  expected=0;showTip=false;control.drag=null;
  if(mode!=='play')release()
 }else if(mode==='play'&&performance.now()>expected)showPanel('pause');
});
app.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled||pending)return;
 if(b.dataset.act){act(b.dataset.act);return}
 if(b.dataset.pin!==undefined){const i=+b.dataset.pin;g.track=g.track===i?-1:i;audio.cue('ui');panel('map',settings,g,false,control.touch);return}
 if(b.dataset.slot!==undefined){editor.choose(+b.dataset.slot);audio.cue('ui')}
 if(b.dataset.card!==undefined){let id=+b.dataset.card;editor.choose(id>>1,id);audio.cue('ui')}
 if(b.dataset.toggle||b.dataset.option){
   const k=b.dataset.toggle||b.dataset.option;
   settings[k]=b.dataset.toggle?!settings[k]:+b.dataset.value;
   if(k==='quality'){stage?.resize();if(stage&&!fromMenu)stage.draw(g,.016);lag=0}
   persist();audio.cue('ui');panel(page,settings,g,fromMenu,control.touch)
 }
});
app.addEventListener('pointerover',e=>{if(e.target.closest('button')&&e.pointerType==='mouse')audio.cue('hover')});
app.addEventListener('input',e=>{
 let k=e.target.dataset.range;if(!k)return;
 settings[k]=+e.target.value/100;e.target.nextElementSibling.textContent=e.target.value+'%';
 if(k==='volume')settings.muted=false;persist()
});
app.addEventListener('pointerdown',e=>{
 if(mode!=='play')return;
 audio.enable();
 const b=e.target.closest('button');
 if(e.pointerType==='touch'||e.pointerType==='pen'){
  if(!control.touch){control.touch=true;touch.hidden=false;release()}
  if(b?.dataset.pad){
    let k=b.dataset.pad;b.setPointerCapture(e.pointerId);
    if(k==='dash')g.dash(...axes());
    if(k==='jump')g.jump();
    if(k==='use')g.interact();
    if(k==='fire')control.fire=control.tap=true;
    if(k==='aim')control.aim=true;
    return
  }
  if(b)return;
  if(e.target===pad){pad.setPointerCapture(e.pointerId);control.stick=e.pointerId;movePad(e);return}
  if(!control.drag){control.drag={id:e.pointerId,x:e.clientX,y:e.clientY,touch:true};e.target.setPointerCapture(e.pointerId)}
 }else if(!b){
  if(control.touch){touch.hidden=true;control.touch=false}
  if(!control.lock){
    control.drag={id:e.pointerId,x:e.clientX,y:e.clientY};lock();
  }else if(e.button===0)control.fire=control.tap=true;
  if(e.button===2)control.aim=true
 }
});
function movePad(e){
 const a=pad.getBoundingClientRect();
 control.mx=clamp((e.clientX-a.left-a.width*.5)/(a.width*.364),-1,1);control.mz=clamp((a.top+a.height*.5-e.clientY)/(a.height*.364),-1,1);
 const scale=a.width*.28/Math.max(1,Math.hypot(control.mx,control.mz));
 $('#stick i').style.transform='translate('+control.mx*scale+'px,'+(-control.mz*scale)+'px)'
}
window.addEventListener('mousemove',e=>{
 if(mode==='play'&&control.lock&&Math.abs(e.movementX)<900&&Math.abs(e.movementY)<900)yaw(e.movementX,e.movementY)
});
window.addEventListener('pointermove',e=>{
 if(mode!=='play'||control.lock)return;
 if(control.stick===e.pointerId){movePad(e);return}
 const a=control.drag;
 if(a?.id===e.pointerId){
   const f=a.touch?2.25:1.6;
   yaw((e.clientX-a.x)*f,(e.clientY-a.y)*f);a.x=e.clientX;a.y=e.clientY
 }
});
function pointerup(e){
 if(e.pointerId===control.stick){control.stick=null;control.mx=control.mz=0;$('#stick i').style.transform=''}
 if(e.pointerId===control.drag?.id)control.drag=null;
 const b=e.target.closest?.('button');
 if(e.pointerType==='mouse'){
  if(e.button===0)control.fire=false;if(e.button===2)control.aim=false
 }else{
  if(b?.dataset.pad==='fire')control.fire=false;
  if(b?.dataset.pad==='aim')control.aim=false
 }
}
window.addEventListener('pointerup',pointerup);window.addEventListener('pointercancel',pointerup);
window.addEventListener('resize',()=>{
 cover.resize();overlay.resize();stage?.resize(stage.quality);
 if(stage&&mode==='panel'&&!fromMenu)stage.draw(g,0)
});
function advance(dt){
 if(keys.has('ArrowLeft'))g.p.yaw+=dt*2.18;
 if(keys.has('ArrowRight'))g.p.yaw-=dt*2.18;
 if(keys.has('ArrowUp'))g.p.pitch=clamp(g.p.pitch+dt*1.4,-1.39,1.39);
 if(keys.has('ArrowDown'))g.p.pitch=clamp(g.p.pitch-dt*1.4,-1.39,1.39);
 const [mx,mz]=axes();
 // A short tap near the end of the cooldown survives until the next eligible frame.
 if(control.tap&&g.p.dash<=0&&g.p.reload<=0&&g.p.charge>0)control.buffer=.083;
 const before=g.score.casts;
 const inputs={mx,mz,fire:control.fire||control.tap||control.buffer>0&&g.p.cd<=control.buffer||keys.has('KeyF'),aim:control.aim};
 control.tap=false;g.advance(dt,inputs);
 control.buffer=g.score.casts!==before||g.p.reload>0||g.p.dash>0?0:Math.max(0,control.buffer-dt);
}
function frame(now){
 requestAnimationFrame(frame);
 let raw=Math.max(0,(now-lastTime)/1000),dt=Math.min(.0833,raw);lastTime=now;
 if(document.hidden)return;
 if(mode==='menu'||mode==='panel'&&fromMenu){
  if(now-lastCover>=31){cover.draw(Math.min(.065,(now-lastCover)/1000));lastCover=now}
 }else if(mode==='bench'){
   stage.draw(g,dt,'bench',editor.update(dt))
 }else if(mode==='play'){
   advance(dt);
   if(mode==='play'){
    stage.draw(g,dt);overlay.draw(g,stage,dt,control);
    if(settings.quality===1&&stage.quality===1&&g.time>1.1){
     lag=clamp(lag+(raw>.041?.1:-.068),0,5.5);
     if(lag>=5.29){stage.resize(0);notify('已切换至流畅画质，可在设置中调整',2650)}
    }
   }
 }else if(mode==='movie'){
   movieTime+=Math.min(.25,raw);
   const seq=stage.draw(g,dt,'movie',{time:movieTime});
   $('#movie').style.setProperty('--letter',seq.letterbox);
   $('#blackout').style.opacity=seq.dark;
   $('#location').style.opacity=clamp(Math.min((movieTime-4.65)*2.5,(8.34-movieTime)*2.79));
   $('#movieLine').textContent=subtitles(movieTime);
   $('#skip').style.opacity=seq.letterbox;
   if(movieTime>=duration)finishIntro()
 }
 audio.tick(mode,g,movieTime)
}
persist();cover.draw(.016);setMode('menu');requestAnimationFrame(frame);
async function init(){
 try{
  stage=await createStage($('#world'),settings);
  worldInit();stage.thumbnails(editor.canvases);
  stage.draw(g,.016,'play');
  ready=true;
  $('#loading').hidden=true;
  const q=pending;pending=null;if(q)q();
  if(__DEBUG__)window.lab={get g(){return g},get state(){return {mode,page,movieTime,ready}},stage,editor,settings,control,audio,overlay,act,go:play,frame:advance};
 }catch(e){
  console.error(e);pending=null;$('#loading').hidden=true;
  fail='无法启动三维画面，请在支持 WebGL 2 的浏览器中打开并启用图形加速。';
  notify(fail,9900)
 }
}
$('#world').addEventListener('webglcontextlost',e=>{e.preventDefault();if(mode==='play')showPanel('pause');notify('图形连接中断，请重新打开试玩版。',15000)});
requestAnimationFrame(()=>setTimeout(init,35));
