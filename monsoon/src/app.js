import {backpack} from './bag.js';
import {updatePanel} from './update-ui.js';
import {tactics} from './tactics.js';
import {pointers} from './cursor.js';
import {training} from './net/drill.js';
import {multiplayer} from './net/lobby.js';
import {galleryInput} from './dossier.js';
import {Mission,levels} from './game.js';
import {clamp} from './layout.js';
import {createStage} from './stage.js';
import {soundscape} from './audio.js';
import {hud} from './hud.js';
import {$,$$,panel,workshop,settingsInitial,storeValue,backdrop} from './ui.js';
const settings=settingsInitial(),cover=backdrop(),editor=workshop(settings),overlay=hud($('#hud'),settings),audio=soundscape(settings);
const gallery=galleryInput($('#gallery'),()=>audio.cue('ui'),settings.motion&&!matchMedia('(prefers-reduced-motion: reduce)').matches);
const lowButton=$('.touchLow'),app=$('#app'),touch=$('#touch'),pad=$('#stick'),keys=new Set();
let mode='menu',page='',fromMenu=true,benchMenu=false,benchFromPause=false,stage,ready=false,fail='',pending=null,g;
let departureTime=0,lastTime=performance.now(),lastCover=0,tapUntil=0,lastTouch=-1e5,oldNotice=0,expected=0,lockTry=0,showTip=false,lag=0;
const coarse=matchMedia('(pointer:coarse)').matches;
const control={touch:coarse,mx:0,mz:0,fire:false,aim:false,tap:false,stick:null,drag:null,get lock(){return document.pointerLockElement===app}};
const savedLevel=()=>settings.level;
let drill=null,thumbs=false,bagPaused=false,pingAt=0;
const updater=updatePanel(()=>setMode('updates'),back,notify);
const packs=backpack($('#bag'),()=>g,closeBag,notify,audio);
const briefing=tactics($('#tactics'),settings,startDrill);
function stopDrill(){drill?.stop();drill=null}
function startDrill(side,scenario){
 audio.enable();
 withStage(()=>{
  audio.silence();stopDrill();
  drill=training({side,scenario,settings,respond,begin(){
   worldInit();play();return g
  },finish(result){
   drill=null;audio.silence();fromMenu=true;
   setMode('tactics');briefing.show(result);
   audio.cue(result.winner===result.side?'install':'close')
  }})
 })
}
function openBag(){
 if(mode!=='play'&&!(mode==='panel'&&page==='pause'))return;
 bagPaused=mode==='panel';setMode('bag');packs.open();audio.cue('bagOpen')
}
function closeBag(){audio.cue('bagClose');play()}
function hotTool(id){
 if(id===3)g.manage('heal',g.bag.indexOf(3));
 else g.manage('tool',g.p.tool===id?0:id)
}
function corePing(){
 const b=g.net?.core;
 if(!b||b.state!=='armed'||g.net.stage!=='active'||g.net.pause||g.time<pingAt)return;
 const distance=Math.hypot(b.x-g.p.x,b.z-g.p.z);
 const side=Math.sin(Math.atan2(b.x-g.p.x,g.p.z-b.z)+g.p.yaw);
 pingAt=g.time+(b.clock<=4?.29:b.clock<11?.55:1.02);
 audio.cue('beep',{distance},side*.84)
}
const multi=multiplayer({
 settings,respond,
 enter(){
  audio.silence();fromMenu=true;setMode('room');$('#room').scrollTop=0
 },
 begin(snapshot,first){
  audio.silence();worldInit();
  if(first||mode!=='play')play();
  if(!control.touch&&!control.lock)showTip=true;
  g.owner=multi.owner;
  return g
 },
 leave(){audio.silence();worldInit();fromMenu=true;setMode('menu')}
});
$('.netBackdrop').style.backgroundImage='url('+ART.cover+')';
function notify(s,ms=2200){
 clearTimeout(oldNotice);$('#notice').textContent=s;$('#notice').hidden=false;oldNotice=setTimeout(()=>$('#notice').hidden=true,ms)
}
function persist(){
 storeValue('options',settings);audio.update();pointers(settings.pointer);
 $('#soundGlyph').setAttribute('href',settings.muted||settings.volume===0?'#i-mute':'#i-audio');
 $('.utilities [data-act="mute"]').setAttribute('aria-label',settings.muted?'开启声音':'静音')
}
function lock(){
 if(mode!=='play'||control.touch||control.lock)return;
 if(!app.requestPointerLock){showTip=true;return}
 const id=++lockTry;
 try{let q=app.requestPointerLock();if(q?.catch)q.catch(()=>{if(id===lockTry)showTip=true})}catch{showTip=true}
}
function release(){
 lockTry++;
 if(control.lock){expected=performance.now()+450;document.exitPointerLock?.()}
}
function resetInput(){
 tapUntil=0;keys.clear();Object.assign(control,{fire:false,aim:false,tap:false,mx:0,mz:0,stick:null,drag:null});
 $('#stick i').style.transform=''
}
function setMode(next){
 if(next!=='play')release();
 resetInput();mode=next;document.body.dataset.mode=mode;
 if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
 $('#menu').hidden=!(mode==='menu'||mode==='panel'&&fromMenu);
 $('#utilities').hidden=mode!=='menu';
 $('#game').hidden=mode!=='play';
 $('#panel').hidden=mode!=='panel';
 $('#bench').hidden=mode!=='bench';
 $('#gallery').hidden=mode!=='gallery';gallery.clear();
 $('#room').hidden=mode!=='room';
 for(let id of ['bag','tactics','updates'])$('#'+id).hidden=mode!==id;
 touch.hidden=!control.touch;
 $('#notice').hidden=true;lastTime=performance.now();
}
function showPanel(which,menuOrigin=false){
 page=which;fromMenu=menuOrigin;setMode('panel');
 if(which==='won'){
  departureTime=settings.motion&&!matchMedia('(prefers-reduced-motion: reduce)').matches?0:6.7;
  stage.clean(false);stage.draw(g,0,'ending',{time:departureTime})
 }
 $('#panel').classList.toggle('evacuated',which==='won');
 panel(which,settings,g,fromMenu,control.touch);
 audio.stopCall()
}
function withStage(action){
 if(ready){action();return}
 if(fail){notify(fail,7000);return}
 pending=action;$('#loading').hidden=false
}
function worldInit(){
 pingAt=0;g=new Mission(savedLevel(),respond,settings.kind);overlay.reset();stage?.clean();lag=0;showTip=false;
}
function start(){
 audio.enable();
 withStage(()=>{
  audio.silence();stopDrill();worldInit();play()
 })
}
function play(){
 fromMenu=false;setMode('play');lock();
}
function openBench(id){
 let origin=mode;
 withStage(()=>{
  benchMenu=origin==='menu';benchFromPause=origin==='panel';
  if(!thumbs){stage.thumbnails(editor.canvases);thumbs=true}
  editor.open(g,benchMenu,id);setMode('bench');audio.cue('open')
 })
}
function back(){
 if(mode==='bag'){
  if(bagPaused){audio.cue('bagClose');showPanel('pause')}else closeBag();
  return
 }
 audio.cue('close');
 if(mode==='updates'||mode==='tactics'){fromMenu=true;setMode('menu');return}
 if(mode==='room'){multi.back();return}
 if(mode==='gallery'){fromMenu=true;setMode('menu')}
 else if(mode==='bench'){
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
 if(!['start','mute','equip','bench','back'].includes(name))audio.cue('ui');
 switch(name){
  case 'update':updater();break;
  case 'bag':openBag();break;
  case 'tactics':fromMenu=true;setMode('tactics');briefing.show();break;
  case 'bombOnline':withStage(()=>multi.enter('bomb'));break;
  case 'quitDrill':stopDrill();audio.silence();worldInit();fromMenu=true;setMode('tactics');briefing.show();break;
  case 'online':withStage(()=>multi.enter());break;
  case 'quitRoom':multi.close();break;
  case 'stopMatch':multi.stop();break;
  case 'start':case 'again':start();break;
  case 'pause':if(mode==='play')showPanel('pause');break;
  case 'back':back();break;
  case 'resume':play();break;
  case 'exit':showPanel('exit');break;
  case 'menu':stopDrill();audio.silence();fromMenu=true;setMode('menu');break;
  case 'map':showPanel('map');break;
  case 'settings':case 'guide':showPanel(name,mode==='menu'||mode==='panel'&&fromMenu);break;
  case 'bench':openBench();break;
  case 'gallery':withStage(()=>{if(!settings.motion)gallery.state.moving=false;gallery.key('');setMode('gallery')});break;
  case 'equip':if(mode==='bench'){let result=editor.equip(g);if(result==='back')back();else if(result&&benchMenu)audio.cue('install')}break;
  case 'respawn':g.respawn();stage.clean(false);play();break;
  case 'mute':
   settings.muted=!settings.muted;if(!settings.muted&&settings.volume===0)settings.volume=.69;persist();
   if(mode!=='menu')notify(settings.muted?'已静音':'声音已开启',1100);break;
  case 'full':fullscreen();break
 }
}
function respond(e){
 if(!stage)return;
 stage.event(e,g);overlay.event(e,g);
 let pan=e.foe?clamp(Math.sin(Math.atan2(e.foe.x-g.p.x,g.p.z-e.foe.z)+g.p.yaw),-.93,.93):0;
 switch(e.type){
  case 'loot':openBench(e.id);audio.cue('loot');break;
  case 'shot':audio.cue('shot',{kind:e.kind,first:e.first,distance:e.dist,surface:e.surface,last:e.low},pan);break;
  case 'hit':audio.cue('hit',{dead:e.dead,critical:e.critical},pan);break;
  case 'damage':audio.cue('damage',g.p.hp,pan);break;
  case 'rung':audio.cue('rung',e.index);break;
  case 'step':case 'land':audio.cue(e.type,e);break;
  case 'enemy':audio.cue('enemy',{hit:e.hit,distance:e.distance},pan);break;
  case 'reload':audio.cue('reload',e.duration);break;
  case 'station':audio.cue('station',g.progress===2?2:e.id);break;
  case 'lost':showPanel('lost');audio.cue('lost');break;
  case 'win':showPanel('won');audio.cue('win');break;
  case 'message':if(mode==='bag')notify(e.text);break;
  case 'pulse':case 'swing':case 'pulseThrow':case 'detonate':{
   const o=e.at||e.foe;
   const distance=o?Math.hypot(o.x-g.p.x,o.z-g.p.z):e.distance||0;
   const side=o?Math.sin(Math.atan2(o.x-g.p.x,g.p.z-o.z)+g.p.yaw)*.87:pan;
   audio.cue(e.type,{distance},side);break
  }
  case 'armed':pingAt=g.time+.67;audio.cue('armed');break;
  default:audio.cue(e.type,0,pan)
 }
}
function yaw(dx,dy){
 if(mode!=='play')return;
 const mult=settings.sensitivity*.00221*(g.stat.scope?1/(1+(g.stat.zoom-1)*g.p.aim):1-.32*g.p.aim);
 g.p.yaw-=dx*mult;g.p.pitch=clamp(g.p.pitch-dy*mult,-1.39,1.39);stage.sway(dx,dy)
}
function axes(){
 let mx=control.mx+(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0);
 let mz=control.mz+(keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0);
 return [clamp(mx,-1,1),clamp(mz,-1,1)]
}
function keydown(e){
 const k=e.code;
 if(mode==='room'){
  if(k==='Escape'){e.preventDefault();multi.back()}
  return
 }
 if(e.metaKey||e.ctrlKey||e.altKey)return;
 if(k==='Tab'&&mode!=='play'&&mode!=='bench')return;
 if(e.target.tagName==='INPUT'&&!['Escape','KeyP','KeyU'].includes(k))return;
 if(['Space','Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter','Escape'].includes(k))e.preventDefault();
 if(e.repeat)return;
 if(k==='KeyU'){act('mute');return}
 if(k==='Escape'){
  if(pending){pending=null;$('#loading').hidden=true;return}
  if(mode!=='menu')back();return
 }
 if(pending)return;
 if(k==='Enter'&&e.target.closest?.('button')){e.target.closest('button').click();return}
 if(mode==='menu'){
   if(k==='Enter'||k==='Space')act('start');else if(k==='KeyB')act('bench');else if(k==='KeyH')act('guide');else if(k==='KeyI')act('gallery');else if(k==='KeyL')act('online');else if(k==='KeyT')act('tactics');return
 }
 if(mode==='bag'){if(k==='KeyI')back();else packs.key(k);return}
 if(mode==='tactics'){if(k==='KeyT')back();return}
 if(mode==='gallery'){if(k==='KeyI')back();else gallery.key(k);return}
 if(mode==='panel'){
   if(k==='KeyM'&&page==='map')play();
   else if(k==='KeyM'&&page==='pause')showPanel('map');
   else if((k==='Enter'||k==='KeyP')&&page==='pause')act('resume');
   else if(k==='Enter'&&page==='lost')act('respawn');
   else if(k==='Enter'&&page==='won')act('again');
   else if(k==='KeyH'&&page==='guide')back();
   else if(k==='KeyI'&&page==='pause')openBag();
   else if(k==='KeyB'&&page==='pause')openBench();return
 }
 if(mode==='bench'){
    if(k==='KeyB'||k==='Tab'||k==='KeyP')back();
    else if(k==='KeyF'||k==='Enter'||k==='Space')act('equip');
    else editor.input(k);return
 }
 if(mode!=='play')return;
 keys.add(k);
 if(k==='KeyP')showPanel('pause');
 else if(k==='KeyH')showPanel('guide');
 else if(k==='KeyM')showPanel('map');
 else if(k==='Tab'||k==='KeyB')openBench();
 else if(k==='KeyI')openBag();
 else if(k==='KeyF')g.interact();
 else if(/^Digit[456]$/.test(k))hotTool(Number(k.at(-1))-3);
 else if(k==='KeyR')g.reload();
 else if(k==='Space')g.jump();
 else if(/^Digit[123]$/.test(k))g.select(Number(k.at(-1))-1);
 else if(k==='KeyC'&&!g.p.climb){if(g.net)g.duck();else g.p.low=!g.p.low}
 else if(k==='KeyG'&&g.net)(drill||multi).gather();
 else if(k==='KeyV')control.tap=true;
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
 if(b.dataset.kind!==undefined){editor.switchKind(+b.dataset.kind);audio.cue('swap');return}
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
  lastTouch=performance.now();
  if(!control.touch){control.touch=true;touch.hidden=false;release()}
  if(b?.dataset.pad){
    let k=b.dataset.pad;b.setPointerCapture(e.pointerId);
    if(k==='left'||k==='right')keys.add(k==='left'?'KeyQ':'KeyE');
    if(k==='dash')keys.add('ShiftLeft');
    if(k==='low'&&!g.p.climb){if(g.net)g.duck();else g.p.low=!g.p.low;b.textContent=g.p.low?'站起':'蹲下'}
    if(k==='swap')g.cycle();
    if(k==='reload')g.reload();
    if(k==='jump')g.jump();
    if(k==='use'){keys.add('KeyF');g.interact()}
    if((k==='fire'||k==='aim')&&!control.drag)control.drag={id:e.pointerId,x:e.clientX,y:e.clientY,touch:true};
    if(k==='fire')control.fire=control.tap=true;
    if(k==='aim')control.aim=true;
    return
  }
  if(b)return;
  if(e.target===pad){pad.setPointerCapture(e.pointerId);control.stick=e.pointerId;movePad(e);return}
  if(!control.drag){control.drag={id:e.pointerId,x:e.clientX,y:e.clientY,touch:true};e.target.setPointerCapture(e.pointerId)}
 }else if(!b&&!control.lock){
  control.drag={id:e.pointerId,x:e.clientX,y:e.clientY,click:e.button===0&&showTip,stamp:performance.now(),dist:0};
  if(!app.requestPointerLock)e.target.setPointerCapture?.(e.pointerId)
 }
});
// A mouse pointer starts only on the first button and ends on the last.
// Listen for individual buttons so aim and fire can overlap in either order.
app.addEventListener('mousedown',e=>{
 if(mode!=='play'||e.target.closest('button')||e.sourceCapabilities?.firesTouchEvents||performance.now()-lastTouch<460)return;
 if(control.touch){touch.hidden=true;control.touch=false}
 if(e.button===0&&(control.lock||!showTip||control.aim))control.fire=control.tap=true;
 if(e.button===2)control.aim=true;
 if(!control.lock)lock()
});
window.addEventListener('mouseup',e=>{
 if(e.button===0)control.fire=false;
 if(e.button===2)control.aim=false
});
function movePad(e){
 const a=pad.getBoundingClientRect();
 control.mx=clamp((e.clientX-a.left-a.width*.5)/(a.width*.364),-1,1);control.mz=clamp((a.top+a.height*.5-e.clientY)/(a.height*.364),-1,1);
 const scale=a.width*.28/Math.max(1,Math.hypot(control.mx,control.mz));
 $('#stick i').style.transform='translate('+control.mx*scale+'px,'+(-control.mz*scale)+'px)'
}
window.addEventListener('wheel',e=>{if(mode==='play'&&Math.abs(e.deltaY)>1){e.preventDefault();g.cycle(Math.sign(e.deltaY))}},{passive:false});
window.addEventListener('mousemove',e=>{
 if(mode==='play'&&control.lock&&Math.abs(e.movementX)<900&&Math.abs(e.movementY)<900)yaw(e.movementX,e.movementY)
});
window.addEventListener('pointermove',e=>{
 if(mode!=='play'||control.lock)return;
 if(control.stick===e.pointerId){movePad(e);return}
 const a=control.drag;
 if(a?.id===e.pointerId){
   if(a.click){
    a.dist+=Math.hypot(e.clientX-a.x,e.clientY-a.y);if(a.dist>4)a.click=false
   }
   const f=a.touch?2.25:1.6;
   yaw((e.clientX-a.x)*f,(e.clientY-a.y)*f);a.x=e.clientX;a.y=e.clientY
 }
});
function pointerup(e){
 if(e.pointerId===control.stick){control.stick=null;control.mx=control.mz=0;$('#stick i').style.transform=''}
 if(e.pointerId===control.drag?.id){
  if(control.drag.click&&mode==='play'&&e.type==='pointerup'&&showTip&&!control.lock)control.tap=true;
  control.drag=null
 }
 const b=e.target.closest?.('button');
 if(e.pointerType==='mouse'){
  control.fire=control.aim=false
 }else{
  if(b?.dataset.pad==='left')keys.delete('KeyQ');
  if(b?.dataset.pad==='right')keys.delete('KeyE');
  if(b?.dataset.pad==='dash')keys.delete('ShiftLeft');
  if(b?.dataset.pad==='use')keys.delete('KeyF');
  if(b?.dataset.pad==='fire')control.fire=false;
  if(b?.dataset.pad==='aim')control.aim=false
 }
}
window.addEventListener('pointerup',pointerup);window.addEventListener('pointercancel',pointerup);
window.addEventListener('resize',()=>{
 cover.resize();overlay.resize();stage?.resize(stage.quality);
 if(stage&&mode==='panel'&&!fromMenu){
  if(page==='won')stage.draw(g,0,'ending',{time:departureTime});else stage.draw(g,0)
 }
});
function advance(dt){
 const turn=dt/(1+(g.stat.zoom-1)*g.p.aim);
 if(keys.has('ArrowLeft'))g.p.yaw+=turn*2.18;
 if(keys.has('ArrowRight'))g.p.yaw-=turn*2.18;
 if(keys.has('ArrowUp'))g.p.pitch=clamp(g.p.pitch+turn*1.4,-1.39,1.39);
 if(keys.has('ArrowDown'))g.p.pitch=clamp(g.p.pitch-turn*1.4,-1.39,1.39);
 const [mx,mz]=axes();
 const drag=control.drag;
 if(drag?.click&&!control.lock&&showTip&&performance.now()-drag.stamp>138){
  control.tap=control.fire=true;drag.click=false
 }
 if(control.tap)tapUntil=g.time+.074;
 const prev=g.score.casts;
 const inputs={mx,mz,use:keys.has('KeyF'),fire:control.fire||tapUntil>g.time||keys.has('KeyV'),aim:control.aim,run:keys.has('ShiftLeft')||keys.has('ShiftRight'),lean:(keys.has('KeyE')?1:0)-(keys.has('KeyQ')?1:0),touch:control.touch};
 control.tap=false;control.board=keys.has('KeyN');
 if(drill)drill.advance(dt,inputs);else if(multi.playing)multi.update(dt,inputs);else g.advance(dt,inputs);
 if(g.score.casts!==prev||g.p.swap||g.p.reload||g.p.action)tapUntil=0;
 corePing()
}
function frame(now){
 requestAnimationFrame(frame);
 let raw=Math.max(0,(now-lastTime)/1000),dt=Math.min(.0833,raw);lastTime=now;
 if(document.hidden)return;
 if(multi.playing&&mode!=='play')multi.update(dt,{});
 if(mode==='bag')packs.render();
 if(mode==='menu'||mode==='panel'&&fromMenu){
  if(now-lastCover>=31){cover.draw(Math.min(.065,(now-lastCover)/1000));lastCover=now}
 }else if(mode==='gallery'){
   stage.draw(g,dt,'gallery',gallery.state)
 }else if(mode==='bench'){
   stage.draw(g,dt,'bench',editor.update(dt))
 }else if(mode==='play'){
   advance(dt);
   if(control.touch){
    const jump=$('.touchJump'),title=g.p.climb?'攀爬中':g.climbHint?.()?.short||'跳跃';if(jump.textContent!==title)jump.textContent=title;
    const state=g.p.low?'站起':'蹲下';if(lowButton.textContent!==state)lowButton.textContent=state
   }
   if(mode==='play'){
    stage.draw(g,dt);control.showTip=showTip;overlay.draw(g,stage,dt,control);
    if(settings.quality===1&&stage.quality===1&&g.time>1.1){
     lag=clamp(lag+(raw>.041?.1:-.068),0,5.5);
     if(lag>=5.29){stage.resize(0);notify('已切换至流畅画质，可在设置中调整',2650)}
    }
   }
 }else if(mode==='panel'&&page==='won'){
   if(departureTime<8.7&&settings.motion&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    departureTime+=Math.min(.2,raw);
    stage.draw(g,dt,'ending',{time:departureTime})
   }
 }
 audio.tick(mode,g)
}
persist();cover.draw(.016);setMode('menu');$('#boot').hidden=true;requestAnimationFrame(frame);
async function loading(label,value){
 $('#loadText').textContent=label;$('#buildProgress').value=value;
 if(pending&&!document.hidden)await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
 else if(globalThis.scheduler?.yield)await scheduler.yield();
 else await new Promise(resolve=>setTimeout(resolve,0))
}
async function init(){
 try{
  await loading('正在载入场景和人物',.18);
  stage=await createStage($('#world'),settings,loading);
  worldInit();
  await loading('正在准备第一帧',.93);
  stage.draw(g,.016,'play');
  ready=true;window.monsoonUpdates?.ready();
  $('#loading').hidden=true;
  const q=pending;pending=null;if(q)q();
  if(__DEBUG__)window.lab={get g(){return g},get state(){return {mode,page,ready}},stage,editor,settings,control,audio,overlay,multi,act,go:play,frame:advance};
 }catch(e){
  console.error(e);pending=null;$('#loading').hidden=true;
  window.monsoonUpdates?.failed?.();
  fail='无法启动三维画面，请在支持 WebGL 2 的浏览器中打开并启用图形加速。';
  notify(fail,9900)
 }
}
$('#world').addEventListener('webglcontextlost',e=>{e.preventDefault();if(mode==='play')showPanel('pause');notify('图形连接中断，请重新打开试玩版。',15000)});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
