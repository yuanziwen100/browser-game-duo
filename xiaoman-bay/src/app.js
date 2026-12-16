import * as F from './farm.js';
import * as M from './map.js';
import {loadArt,scene} from './scene.js';
import {makeMusic} from './music.js';
import {createPanels} from './panels.js';
const $=id=>document.getElementById(id),canvas=$('world'),music=makeMusic(),speed=514;
const keys=new Set();
const v={moving:false,stride:0,action:null,queue:[],focus:null,pet:0};
let drawing,panels,s=F.newFarm(),way=[],walking=null,hover=null,preview='',now=0,prev=performance.now(),fadeEnd=0,hidden=false;
let snapshot=null;
let drag=null,validStorage=true,manual=false,lastUsed=0,lastUI='',lastSave=0,lastFrame=0,lastGoal=0;
const tools=['hoe','water','seed','sickle','hand','bag'];
const hotNames=['锄头','水壶','种子袋','镰刀','巧手','背包'];
const img=k=>'<img alt="" src="'+ART[k]+'">';
const toast=(str,d=2.2)=>{
 if(!str)return;
 const line=document.createElement('div');line.textContent=str;
 const box=$('notices');
 if(box.lastElementChild?.textContent===str)return;
 box.append(line);
 while(box.childElementCount>2)box.firstChild.remove();
 setTimeout(()=>line.remove(),d*1000);
};
function current(){return F.currentGoal(s)?.[0]||'花会'}
function idle(){lastUsed=performance.now();prev=performance.now()}
function pref(){
 const enabled=s.prefs.audio;
 $('speaker').setAttribute('aria-pressed',String(enabled));
 $('speaker').setAttribute('aria-label',enabled?'关闭声音':'开启声音');
 music.prefs(s.prefs);
}
function save(render=true){
 try{
  const existing=localStorage.getItem(F.SAVE_ID);
  // Do not let closing a stale tab roll back the most recent save.
  if(existing===snapshot&&JSON.stringify(s)!==existing){
    s.changed=Date.now();const updated=JSON.stringify(s);
    localStorage.setItem(F.SAVE_ID,updated);snapshot=updated;validStorage=true;
  }
 }catch{validStorage=false}
 lastSave=now;
 if(render)hud(true);
}
function restore(){
 let warn='';
 try{
  const data=localStorage.getItem(F.SAVE_ID);snapshot=data;
  if(data){
   try{s=F.decodeSave(data)}catch{
    // Keep a recovery copy for an unexpected schema error.
    localStorage.setItem(F.SAVE_ID+'.recovery.'+Date.now(),data);warn='原存档格式有误，已留存副本';
   }
  }
  localStorage.setItem(F.SAVE_ID+'.canSave','1');localStorage.removeItem(F.SAVE_ID+'.canSave');
 }catch{validStorage=false;warn='本浏览器不允许自动存档，离开前请在设置中导出'}
 if(warn)toast(warn,6);snap();
}
function snap(){
 const low=F.tide(s).low;
 if(!M.legal(s.hero.x,s.hero.y,low)){const pos=M.nearest(s.hero.x,s.hero.y,low);Object.assign(s.hero,pos)}
}
function replace(state){
 cancel();s=state;snap();drawing.clear();lastUI='';hover=null;lastGoal=current();pref();save();idle();toast('春 '+s.day+' 日 · 欢迎回到小满湾');
}
function setText(id,t){const a=$(id);if(a.textContent!==String(t))a.textContent=t}
function iconFor(tool){return tool==='seed'?F.CROPS[s.seed].seed:tool}
function defaultHint(){
 if(s.energy===0)return '回蓝门小屋休息，或吃点东西';
 if(s.minute>=F.END)return '夜深了，回蓝门小屋睡觉吧';
 if(s.tool==='seed')return s.seeds[s.seed]?'播种'+F.CROPS[s.seed].name+' · 再点种子袋换种':'种子用完了 · 再点种子袋换种';
 return F.TOOLTIP[s.tool];
}
function context(){
 const p=hover;
 if(preview)return preview;
 if(v.queue.length>0)return '按顺序行动 · 还剩 '+v.queue.length+' 项';
 if(p?.type==='plot')return F.inspect(s,p.i);
 if(p?.type==='loot')return '拾取'+F.ITEMS[p.k].name;
 if(p?.type==='apple'&&s.today.apple)return '苹果明早再长出来';
 if(p?.type==='cat')return '摸摸麦糕'+(!s.today.pet?' · 恢复体力':'');
 if(p?.type==='beach'||p?.type==='sea'){
  const h=F.tide(s);return h.low?'退潮中 · '+F.timeStr(h.until)+' 涨潮':h.next?'下次退潮 '+F.timeStr(h.next):'明早再来赶海';
 }
 if(p?.name)return p.name;
 if(!p&&(manual||s.started)&&v.focus?.type==='plot'&&!v.action&&!walking&&s.prefs.smart)return F.inspect(s,v.focus.i);
 return defaultHint();
}
function hud(force=false){
 const fingerprint=[s.day,Math.floor(s.minute),s.energy,s.coins,s.tool,s.seed,s.seeds[s.seed],s.prefs.audio].join('|');
 if(force||lastUI!==fingerprint){
  lastUI=fingerprint;
  const time=F.timeStr(Math.floor(s.minute/5)*5),rain=F.isRain(s.day);
  const icon=rain?'rainy':s.minute>=1140?'moon':'sun';
  if($('weather').dataset.img!==icon){$('weather').src=ART[icon];$('weather').dataset.img=icon}
  setText('date','春　'+s.day+'日');$('date').style.fontSize=s.day>=100?'1.4cqw':'';
  setText('clock',time);setText('cash',s.coins);
  $('cash').style.fontSize=s.coins>=100000?'.72em':'';
  $('energy').style.width=(100*s.energy/F.maxEnergy(s))+'%';
  $('energy').classList.toggle('low',s.energy<7);
  $('status').setAttribute('aria-label','春 '+s.day+' 日 '+time+'，'+(rain?'雨天':'晴天')+'，'+s.coins+' 金，体力 '+s.energy+' / '+F.maxEnergy(s)+'。查看天气和潮汐');
  for(const tool of tools){
   const btn=$('t-'+tool),ico=iconFor(tool);
   if(btn.dataset.icon!==ico){btn.querySelector('img').src=ART[ico];btn.dataset.icon=ico}
   btn.classList.toggle('current',s.tool===tool);
   btn.setAttribute('aria-pressed',String(s.tool===tool));
  }
  setText('stock',s.seeds[s.seed]);$('stock').classList.toggle('empty',!s.seeds[s.seed]);
  const goal=F.currentGoal(s);
  setText('goalName',goal?.[0]||'灯塔花会');setText('goalDesc',goal?.[1]||'点灯塔看烟花');
  setText('goalProgress',goal?'('+Math.min(goal[2],goal[3])+'/'+goal[3]+')':'✓');
  $('goalCheck').classList.toggle('done',!goal);
  $('quest').setAttribute('aria-label','农场手记 · '+(goal?goal[0]+' '+goal[1]:'灯塔花会'));
 }
 const message=context();setText('hint',message);$('hint').classList.toggle('long',message.length>12);
}
function makeHud(){
 for(const key of ['base','wood','active','slot','gear','audio','paper','status','hint','heart'])document.documentElement.style.setProperty('--'+key,'url("'+ART[key]+'")');
 for(const el of document.querySelectorAll('[data-img]'))el.src=ART[el.dataset.img];
 const bind=(el,tip,call)=>{
  el.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hover=null;preview=typeof tip==='function'?tip():tip}});
  el.addEventListener('pointerleave',()=>preview='');
  el.addEventListener('click',()=>{if(fadeEnd>0)return;preview='';idle();call()});
 };
 tools.forEach((tool,i)=>{
  const el=document.createElement('button');
  el.id='t-'+tool;el.setAttribute('aria-label',hotNames[i]+'，按键 '+(i+1));
  el.innerHTML=img(iconFor(tool))+'<span class="key">'+(i+1)+'</span>'+(tool==='seed'?'<b class="count" id="stock"></b>':'');
  $('belt').append(el);
  bind(el,()=>tool==='seed'?F.CROPS[s.seed].name+'种子 · 再点换种':hotNames[i]+'  ['+(i+1)+']',()=>choose(tool));
 });
 bind($('status'),()=> '体力 '+s.energy+' / '+F.maxEnergy(s)+' · 查看潮汐',()=>show('clock'));
 bind($('pack'),'背包 · B',()=>show('bag'));
 bind($('options'),'设置和帮助 · Esc',()=>show('journal','prefs'));
 bind($('speaker'),()=>s.prefs.audio?'关闭声音 · M':'开启声音 · M',soundSwitch);
 bind($('quest'),'查看手记 · H 看玩法',()=>show('journal','goals'));
}
function soundSwitch(){s.prefs.audio=!s.prefs.audio;pref();music.unlock();music.play('click');save();toast(s.prefs.audio?'声音已开启':'已静音',1.2)}
function show(page,tab){music.play(page==='stall'?'shop':page==='house'?'house':'click');panels.open(page,tab)}
function select(tool,k){
 if(!F.TOOLS.includes(tool))return;
 if(k)s.seed=k;s.tool=tool;music.play('click');save();
 if(k)toast('选中'+F.CROPS[k].name+'种子 · 还剩 '+s.seeds[k]+' 颗',1.4)
}
function choose(tool){
 if(tool==='bag')show('bag');
 else if(tool==='seed'&&(s.tool==='seed'||s.seeds[s.seed]<1))show('seeds');
 else select(tool);
}
function guide(k){
 if(k==='seed')show('seeds');
 else if(k==='beach')show('clock');
 else if(k==='house'||k==='shop'||k==='sell'){
  const type=k==='house'?'house':'shop';enqueue({type,...M.targets[type],sub:k==='sell'?'sell':undefined});
 }else if(F.TOOLS.includes(k)){
  select(k);let p=s.field.findIndex(p=>F.nextAction(p)===k);
  if(p>=0){hover={type:'plot',...M.plots[p]};v.focus=hover;toast(F.inspect(s,p))}
  else toast(k==='water'?'先种好菜苗，雨天不用浇水':'田里暂时没有适合这件工具的活');
 }
}
function cancel(){
 way=[];walking=null;v.action=null;v.moving=false;v.queue.length=0;drag=null;keys.clear();preview='';hover=null;manual=false;
}
function clockStep(minutes,natural=false){
 const before=F.tide(s),prevM=s.minute;
 F.advance(s,minutes);
 const after=F.tide(s);
 if(before.index!==after.index){
  snap();
  if(walking){
   const goal=way.at(-1);
   if(walking.type==='loot'&&!after.low){walking=null;way=[]}
   else if(goal)way=M.path(s.hero,goal,after.low);
  }
  toast(after.low?'海水退了，去沙滩赶海吧':'潮水涨起来了',2.1);
 }
 if(natural&&prevM<F.END&&s.minute===F.END)toast('天晚了。点左边的蓝门睡一觉吧',4);
}
function wait(to){
 if(to<=s.minute||to>F.END)return;
 clockStep(to-s.minute);save();music.play('dawn');toast('现在是 '+F.timeStr(s.minute));
}
function sleep(){
 cancel();const report=F.sleep(s);music.play('night');drawing.clear();
 $('titleDay').textContent='春　'+s.day+' 日';
 $('titleSub').textContent=(F.isRain(s.day)?'小雨 · 田地都浇透了':'晴天 · 海风正好')+(report.ripe?'　新成熟 '+report.ripe+' 棵':'')+(report.honey?'　花蜜 +1':'');
 $('fade').hidden=false;fadeEnd=now+1.5;save();
}
function fire(){
 if(F.currentGoal(s))return;
 if(s.minute<1170)clockStep(1170-s.minute);
 s.celebrated=true;save();drawing.celebrate(now);music.play('boom');toast('小满湾 · 灯塔花会',3);
}
function openWin(){
 if(fadeEnd||panels.active()||v.action||walking||v.queue.length||s.celebrated||F.currentGoal(s))return;
 s.celebrated=true;save();music.play('goal');show('win');
}
function enqueue(o,force=false){
 if(!o||panels.active()||fadeEnd)return;
 idle();manual=false;keys.clear();
 if(o.type==='lighthouse'){if(!F.currentGoal(s))fire();else show('journal');return}
 if(o.type==='sea'||o.type==='beach'){show('clock');return}
 if(o.type==='plot'){
  if(v.queue.length>24)return;
  if(walking?.type==='walk'){way=[];walking=null}
  const act=o.act||F.actionFor(s,o.i,force?'hand':s.tool);
  if(act==='rest'){toast(F.inspect(s,o.i),1.2);return}
  o={...o,act,seed:s.seed};
  if(o.act!==F.nextAction(s.field[o.i])){toast(F.inspect(s,o.i),1.8);return}
  if(o.act==='seed'&&!s.seeds[s.seed]){show('seeds');return}
  if(!s.energy&&act!=='sickle'){toast('体力用完了，吃苹果或回屋休息吧');return}
  if([walking,v.action,...v.queue].some(q=>q?.type==='plot'&&q.i===o.i&&!q.applied))return;
  if(s.tool!=='hand'&&s.prefs.smart&&!force){s.tool=act;hud(true)}
 }else{
  if(o.type==='walk'){v.queue=[];walking=null;way=[]}
  else if(o.type==='shop'||o.type==='house'){
   if(walking?.type==='walk'){walking=null;way=[]}
   if(walking?.type===o.type||v.queue.some(j=>j.type===o.type))return;
  }
  else if(walking?.type==='walk'){walking=null;way=[]}
  if(o.type==='loot'&&[walking,v.action,...v.queue].some(q=>q?.type==='loot'&&q.id===o.id))return;
 }
 v.queue.push(o);nextJob();
}
function nextJob(){
 if(v.action||walking||!v.queue.length||panels.active()||fadeEnd)return;
 const o=v.queue.shift(),low=F.tide(s).low;
 if(o.type==='loot'&&!low)return;
 if(o.type==='plot'&&F.nextAction(s.field[o.i])!==o.act)return;
 const dest=o.type==='plot'?M.approach(o,s.hero):o.to;
 if(!dest)return;
 const points=M.path(s.hero,dest,low);
 if(!points.length){toast('前面过不去，换个位置试试');return}
 way=points;walking=o;
}
function arrive(o){
 v.moving=false;
 if(!o)return;
 if(o.type==='walk'){save();return}
 if(o.type==='house'||o.type==='shop'){
  s.hero.dir='up';save();show(o.type==='house'?'house':'stall',o.sub);return;
 }
 s.hero.dir=o.x<s.hero.x?'left':'right';
 v.action={...o,age:0,duration:o.act==='hoe'?.47:o.act==='water'?.5:.39,applied:false};
}
function execute(a){
 const before=F.tide(s).index;
 if(a.type==='plot'){
  const result=F.work(s,a.i,a.act,a.seed);
  if(result.err){
   toast(result.err);music.play('error');
   if(result.empty||result.tired)v.queue=[];return;
  }
  drawing.fx(a.act,a.x,a.y,result.icon,result.label);music.play(a.act);
 }else if(a.type==='loot'){
  const k=F.pick(s,a.id);
  if(k){drawing.fx('pick',a.x,a.y,k,F.ITEMS[k].name+' +1');music.play('pick')}
  else toast('海水涨起来了，下一次退潮再来');
 }else if(a.type==='cat'){
  const plus=F.pet(s);v.pet=1.43;music.play('pet');drawing.fx('pet',311,614);
  toast(plus?'麦糕蹭蹭你 · 体力 +'+plus:'麦糕舒服地打起了呼噜',1.62);
 }else if(a.type==='apple'){
  if(F.apple(s)){drawing.fx('apple',183,692,'apple','苹果 +1');music.play('apple');toast('苹果放进了背包，吃掉能恢复 8 点体力')}
  else toast('今天摘过了，明早再来吧');
 }
 if(before!==F.tide(s).index){snap();toast(F.tide(s).low?'退潮了，去海边看看吧':'海水涨起来了')}
 save();
}
function moveTick(dt){
 const p=s.hero;
 if(v.action){
  const a=v.action;a.age+=dt;
  if(a.age>=a.duration*.45&&!a.applied){a.applied=true;execute(a)}
  if(a.age>=a.duration)v.action=null;
  return;
 }
 const dx=+(keys.has('KeyD')||keys.has('ArrowRight'))-+(keys.has('KeyA')||keys.has('ArrowLeft'));
 const dy=+(keys.has('KeyS')||keys.has('ArrowDown'))-+(keys.has('KeyW')||keys.has('ArrowUp'));
 v.moving=false;
 if(dx||dy){
  const f=dt*347/Math.hypot(dx,dy),low=F.tide(s).low;
  p.dir=dx?dx>0?'right':'left':dy>0?'down':'up';
  if(M.legal(p.x+dx*f,p.y,low))p.x+=dx*f;
  if(M.legal(p.x,p.y+dy*f,low))p.y+=dy*f;
  v.moving=true;v.stride+=dt*2.85;manual=true;return;
 }
 nextJob();
 if(walking){
  let step=dt*speed;
  while(way.length&&step>0){
   const dst=way[0],d=M.dist(p,dst),dx=dst.x-p.x,dy=dst.y-p.y;
   if(d>1)p.dir=Math.abs(dx)>Math.abs(dy)*.8?dx>0?'right':'left':dy>0?'down':'up';
   if(d<=step){p.x=dst.x;p.y=dst.y;step-=d;way.shift()}
   else{p.x+=step*dx/d;p.y+=step*dy/d;step=0}
  }
  v.moving=true;v.stride+=dt*3.02;
  if(!way.length){const job=walking;walking=null;arrive(job)}
 }
}
function readPointer(e){
 const rect=canvas.getBoundingClientRect();
 return M.targetAt(s,(e.clientX-rect.left)*M.WIDTH/rect.width,(e.clientY-rect.top)*M.HEIGHT/rect.height);
}
function controls(){
 canvas.oncontextmenu=e=>e.preventDefault();
 canvas.onpointerdown=e=>{
  if(panels.active()||fadeEnd||e.button>2||e.button===1)return;
  e.preventDefault();canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
  const o=readPointer(e);hover=o;
  if(!o)return;
  if(o.type==='plot'){
   const act=F.actionFor(s,o.i,e.button===2?'hand':s.tool);
   drag={act,seen:new Set([o.i]),pointer:e.pointerId};
  }
  enqueue(o,e.button===2);
 };
 canvas.onpointermove=e=>{
  if(panels.active()||fadeEnd)return;
  const o=readPointer(e);hover=o;
  canvas.className=!o?'':o.type==='walk'?'walk':'action';
  if(drag&&e.pointerId===drag.pointer&&o?.type==='plot'&&!drag.seen.has(o.i)){
   drag.seen.add(o.i);if(F.nextAction(s.field[o.i])===drag.act)enqueue({...o,act:drag.act},true);
  }
 };
 canvas.onpointerleave=()=>{if(!drag)hover=null};
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{drag=null;if(e.pointerType==='touch')hover=null};
 const directions=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD'];
 addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey||fadeEnd||e.isComposing)return;
  const k=e.code;
  if(k==='Escape'){
   e.preventDefault();
   if(panels.active())panels.close();
   else if(walking||v.action||v.queue.length){cancel();toast('已停止当前安排',1.1)}
   else show('journal','prefs');
   return;
  }
  if(panels.active()){
   if(k==='KeyB'&&panels.current()==='bag')panels.close();
   return;
  }
  if(e.repeat)return;idle();
  if(directions.includes(k)){
   e.preventDefault();hover=null;preview='';if(walking||v.queue.length){walking=null;way=[];v.queue=[]}keys.add(k);manual=true;
  }else if(k==='Space'||k==='KeyE'){
   if(k==='Space'&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return;
   e.preventDefault();hover=null;manual=true;const act=M.nearTarget(s);
   if(act)enqueue(act);else toast('再靠近一点，或直接点击目标',1.25);
  }else if(/^Digit[1-6]$/.test(k))choose(tools[Number(k.at(-1))-1]);
  else if(k==='KeyB')show('bag');
  else if(k==='KeyH')show('journal','help');
  else if(k==='KeyM')soundSwitch();
 });
 addEventListener('keyup',e=>{if(keys.has(e.code)){keys.delete(e.code);if(!keys.size)save(false)}});
 addEventListener('blur',()=>{keys.clear();drag=null;save(false)});
 document.addEventListener('visibilitychange',()=>{hidden=document.hidden;music.visibility(hidden);if(hidden){keys.clear();save(false)}else idle()});
 addEventListener('storage',e=>{
  if(e.key!==F.SAVE_ID)return;
  if(e.newValue===null){snapshot=null;return}
  try{
   const latest=F.decodeSave(e.newValue);snapshot=e.newValue;
   if(panels.active())panels.close();cancel();s=latest;snap();pref();drawing.clear();
   lastGoal=current();idle();hud(true);
   if(!document.hidden)toast('已同步另一个窗口的农场进度',1.7);
  }catch{}
 });
 addEventListener('pagehide',()=>save(false));
}
function updateFocus(){
 let f;
 if(v.action)f=v.action;else if(walking)f=walking;
 else if(hover)f=hover;
 else f=M.nearTarget(s);
 v.focus=f;
 const label=$('hoverName');
 if(hover&&hover.name&&hover.type!=='sea'&&!v.action&&!walking&&!panels.active()){
  label.hidden=false;setText('hoverName',hover.name);
  label.style.left=F.clamp(hover.x/M.WIDTH*100,10.5,89.5)+'%';label.style.top=F.clamp((hover.y-65)*100/M.HEIGHT,12,88)+'%';
 }else label.hidden=true;
}
function loop(t){
 requestAnimationFrame(loop);
 if(hidden)return;
 const dt=F.clamp((t-prev)/1000,0,.084);prev=t;
 if(panels.active()){music.tick(s,F.isRain(s.day));return}
 now+=dt;
 if(fadeEnd){
  if(now>=fadeEnd){fadeEnd=0;$('fade').hidden=true;music.play('dawn');idle()}
 }else{
  moveTick(dt);
  if(s.started&&!s.prefs.slow&&t-lastUsed<45000&&s.minute<F.END)clockStep(dt*3,true);
  if((v.moving||s.started&&!s.prefs.slow&&t-lastUsed<45000)&&now-lastSave>4)save(false);
  if(v.pet>0)v.pet-=dt;
  if(lastGoal!==current()){
   lastGoal=current();music.play('goal');
   if(lastGoal!=='花会')toast('下一件小事 · '+lastGoal,2.1);
  }
  openWin();
 }
 music.tick(s,F.isRain(s.day));
 updateFocus();hud();
 if(t-lastFrame>=1000/(v.moving||v.action?64:35)-1){drawing.draw(s,v,now,Math.min(.1,(t-lastFrame)/1000));lastFrame=t}
}
async function init(){
 restore();lastGoal=current();
 const a=await loadArt(ART);
 drawing=scene(canvas,a);
 panels=createPanels({state:()=>s,stored:()=>validStorage,play:music.play,cancel,save,idle,prefs:pref,replace,guide,select,sleep,wait,fire});
 makeHud();pref();controls();
 const unlock=()=>{music.unlock();idle()};
 document.addEventListener('pointerdown',unlock,{capture:true});
 document.addEventListener('keydown',unlock,{capture:true});
 updateFocus();hud(true);drawing.draw(s,v,0,.016);$('loading').hidden=true;
 idle();requestAnimationFrame(loop);
}
init().catch(e=>{console.error(e);$('loading').querySelector('span').textContent='未能载入画面，请用新版 Chrome 或 Safari 打开。'});
