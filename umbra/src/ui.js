import {mapContent,drawMap} from './map.js';
import {mods,slots,stations,specs,clamp,random} from './layout.js';
import {levels,clock} from './game.js';
export const $=selector=>document.querySelector(selector),$$=selector=>Array.from(document.querySelectorAll(selector));
export function icon(name,cls=''){return '<svg class="'+cls+'"><use href="#i-'+name+'"/></svg>'}
export const button=(act,title,glyph='',primary=false)=>'<button data-act="'+act+'" class="'+(primary?'primary':'')+'">'+(glyph?icon(glyph):'')+title+(primary?icon('arrow'):'')+'</button>';
export function storeValue(k,value){try{localStorage.setItem('umbra.demo.'+k,JSON.stringify(value))}catch{}}
export function readValue(k,d){try{return JSON.parse(localStorage.getItem('umbra.demo.'+k))??d}catch{return d}}
export function settingsInitial(){
 let a=readValue('options',{});let touch=matchMedia('(pointer:coarse)').matches;
 return {muted:!!a.muted,radio:a.radio!==false,volume:clamp(+a.volume||a.volume===0?+a.volume:.69),sensitivity:clamp(+a.sensitivity||1,.28,2.2),motion:a.motion!==false,
  quality:[0,1,2].includes(a.quality)?a.quality:touch?0:1,level:[0,1,2].includes(a.level)?a.level:1,numbers:a.numbers!==false}
}
export function backdrop(){
 const canvas=$('#flurry'),ctx=canvas.getContext('2d'),rnd=random(3333);
 $('.cover').style.backgroundImage='url('+ART.cover+')';
 const snow=Array.from({length:336},()=>({x:rnd(),y:rnd(),a:rnd()*.44+.06,s:rnd()**2*1.34+.17,p:rnd()*6,k:rnd()<.102}));
 let t=0;
 function resize(){let f=min2(devicePixelRatio,1.58);canvas.width=innerWidth*f;canvas.height=innerHeight*f;ctx.setTransform(f,0,0,f,0,0)}
 function min2(a,b){return Math.min(a,b)}
 function draw(dt){
  t+=dt;let w=innerWidth,h=innerHeight,u=h/720;
  ctx.clearRect(0,0,w,h);
  const f=Math.max(w/1672,h/941),x=w*.5+f*58,y=h*.5-f*268;
  const grad=ctx.createRadialGradient(x,y,0,x,y,183*f);
  grad.addColorStop(0,'rgba(255,121,28,'+(.094+.028*Math.sin(t*2.4))+')');grad.addColorStop(1,'#fc570500');
  ctx.globalCompositeOperation='lighter';ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
  for(let a of snow){
   let speed=a.s*u;
   a.x=(a.x+dt*(42+speed*69)/w)%1;a.y=(a.y+dt*(a.k?-1:1)*(34+speed*41)/h+1)%1;
   let px=a.x*w,py=a.y*h+Math.sin(a.p+t)*4;
   ctx.globalAlpha=a.a*(.73+.24*Math.sin(a.p+t*1.26));
   ctx.lineCap='round';ctx.strokeStyle=a.k?'#fc8644':'#cfdeec';ctx.lineWidth=Math.max(.51,speed*.97);
   ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+speed*4,py+speed*(a.k?-3:2.96));ctx.stroke()
  }
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'
 }
 resize();return {resize,draw}
}
export function workshop(){
 let slot=0,id=0,preview=[-1,-1,-1],menu=true,gear,owned,turn=0,tilt=0,goal=0,pitch=0,zoom=0,drag=null,noticeTime=0,recent=-1,unloaded=false,remember=[0,2,4];
 const mount=$('#cards');
 const cards=mods.map(o=>{
   const b=document.createElement('button');
   b.className='card';b.dataset.card=o.id;b.setAttribute('aria-label',o.full);
   b.style.setProperty('--halo','#'+o.color.toString(16).padStart(6,'0')+'35');
   b.innerHTML='<canvas width="256" height="144"></canvas><b>'+o.name+'</b><span></span>';
   mount.append(b);return b
 });
 function choose(s,i){
   slot=s;id=i??(gear[s]>=0?gear[s]:remember[s]);
   remember[s]=id;unloaded=false;recent=-1;$('#installed').hidden=true;render()
 }
 function open(g,fromMenu,newID){
   menu=fromMenu;gear=menu?preview:g.gear;owned=g.owned;turn=goal=tilt=pitch=zoom=0;drag=null;
   if(newID!==undefined)choose(newID>>1,newID);
   else choose(menu?0:slot)
 }
 function selected(){
   const a=gear.slice();a[slot]=id;return a
 }
 function render(){
   const mod=mods[id],active=gear[slot]===id,locked=!menu&&!owned[id],showReturn=!menu&&recent===id;
   $$('#slots button').forEach((b,i)=>{b.classList.toggle('selected',i===slot);b.setAttribute('aria-pressed',i===slot)});
   cards.forEach((b,i)=>{
    const installed=gear[i>>1]===i;
    b.hidden=(i>>1)!==slot;b.classList.toggle('selected',i===id);b.classList.toggle('locked',!menu&&!owned[i]);
    b.setAttribute('aria-pressed',i===id);b.querySelector('span').innerHTML=installed?icon('check','applied'):!menu&&!owned[i]?icon('lock'):'';
   });
   $('#moduleName').textContent=mod.full;
   $('#effectDesc').textContent=mod.desc;
   const target=specs(selected()),source=specs(gear);
   $('#bars').innerHTML=[['强度','intensity',86],['频率','rate',9.5],['容量','cap',38]].map(([title,key,limit])=>{
    let n=Math.floor(target[key]/limit*100),a=Math.floor(source[key]/limit*100);
    return '<div class="statRow" title="'+title+' '+target[key]+'">'+title+'<div><b style="width:'+n+'%"></b>'+(a!==n?'<em style="left:'+a+'%"></em>':'')+'</div></div>'
   }).join('');
   const b=$('#equip');b.disabled=locked;
   b.innerHTML=(locked?'尚未拾取':showReturn?'继续行动':active?menu?'取消预览':'卸下':menu?'加入预览':'装配')+(!locked&&!menu?'<small>E</small>':'');
   $('#source').textContent=menu||locked?'位置 · '+mod.area:showReturn?'已装配，按 E 返回':active?'已装配':'预览中';
   $('#gearList').innerHTML=slots.map((q,i)=>'<span>'+q+'<b>'+(gear[i]<0?'—':mods[gear[i]].name)+'</b></span>').join('');
   $('#benchStatus').textContent=menu?'自由预览　·　行动中拾取后可装配':'已收集 '+owned.filter(Boolean).length+' / 6　　 TAB  返回行动';
 }
 function equip(g){
  if(!menu&&recent===id)return 'back';
  if(!menu&&!owned[id])return;
  const next=gear[slot]===id?-1:id;
  if(menu)preview[slot]=next;else g.install(slot,next);
  recent=next;unloaded=next<0;render();
  clearTimeout(noticeTime);
  const n=$('#installed');n.hidden=false;
  n.textContent=menu?(next>=0?'已加入预览':'已移出预览'):(next>=0?'已装配 · ':'已卸下 · ')+mods[id].full;
  noticeTime=setTimeout(()=>{n.hidden=true},1580);
  return 'equip'
 }
 function input(key){
  if(key==='Digit1'||key==='Digit2'||key==='Digit3')choose(Number(key.at(-1))-1);
  if(key==='ArrowLeft'||key==='ArrowRight')choose(slot,id^1)
 }
 function update(dt){
  const a=1-Math.exp(-dt*14);
  turn+=(goal-turn)*a;tilt+=(pitch-tilt)*a;
  return {gear:unloaded?gear:selected(),turn,tilt,zoom}
 }
 const zone=$('#spinZone');
 zone.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,k:e.pointerId};zone.setPointerCapture(e.pointerId)};
 zone.onpointermove=e=>{
  if(!drag||drag.k!==e.pointerId)return;
  goal+=(e.clientX-drag.x)/innerWidth*6.5;pitch=clamp(pitch+(e.clientY-drag.y)/innerHeight*4,-1.58,1.58);
  drag.x=e.clientX;drag.y=e.clientY
 };
 zone.onpointerup=zone.onpointercancel=()=>drag=null;
 zone.ondblclick=()=>{goal=pitch=zoom=0};
 zone.onwheel=e=>{e.preventDefault();zoom=clamp(zoom-e.deltaY*.00038,-.18,.091)};
 return {choose,open,equip,input,update,canvases:cards.map(c=>c.querySelector('canvas'))}
}
function optionRow(label,key,values,selected){
 return '<div class="setting"><span>'+label+'</span><div>'+values.map((v,i)=>'<button data-option="'+key+'" data-value="'+i+'" class="'+(i===selected?'selected':'')+'">'+v+'</button>').join('')+'</div></div>'
}
function checkRow(label,key,val){
 return '<div class="setting"><span>'+label+'</span><button data-toggle="'+key+'" aria-pressed="'+val+'">'+(val?'开':'关')+'</button></div>'
}
function slider(label,key,v,minimum=0,maximum=100){
 return '<label class="setting"><span>'+label+'</span><div><input type="range" min="'+minimum+'" max="'+maximum+'" value="'+v+'" data-range="'+key+'"><output>'+v+'%</output></div></label>'
}
export function panel(name,settings,g,fromMenu,coarse){
 let title,html='';
 if(name==='map'){title='站区地图';html=mapContent(g)}else if(name==='settings'){
  title='设置';let a=settings;
  html='<div class="settings">'+optionRow('行动难度','level',levels.map(o=>o.name),a.level)+'<div id="difficultyText">'+levels[a.level].desc+(fromMenu?'':'　·　下一局生效')+'</div>'+
  optionRow('画质','quality',['流畅','均衡','精细'],a.quality)+slider('视角灵敏度','sensitivity',Math.round(a.sensitivity*100),28,220)+slider('音量','volume',Math.round(a.volume*100))+
  checkRow('中文无线电','radio',a.radio)+checkRow('镜头晃动','motion',a.motion)+checkRow('伤害数字','numbers',a.numbers)+'</div>'
 }else if(name==='guide'){
  title='操作指南';
  const bindings=coarse?[
    ['移动','左侧摇杆'],['转动视角','滑动右侧'],['释放脉冲','按住 ◎'],['使用或拾取','互动'],['装配','菱形图标'],['暂停 / 地图','右上角']
  ]:[['移动','W A S D'],['转动视角','鼠标 / 方向键'],['释放脉冲','左键 / F'],['聚焦','按住右键'],['拾取或互动','E'],['装配配件','Tab / B'],['冲刺','Shift'],['跳跃','空格'],['补充能量','R'],['暂停','P / Esc'],['站区地图','Q'],['操作指南','H']];
  html='<p class="panelNote">先清除两座实验室门前的守卫，在站内启动信标。<br>击散巨环中的蚀心，再到环下的青色光柱撤离。</p>'+
    '<div class="guide">'+bindings.map(([a,b])=>'<div><span>'+a+'</span><kbd>'+b+'</kbd></div>').join('')+'</div>'+
    '<p class="guideNote">靠近发光配件就能拾取。装配时行动暂停，每类可选一件。<br>护盾脱离伤害后会恢复。能量用完会自动补充。'+(coarse?'':'<br>如果鼠标无法锁定，按住左键拖动视角，用 F 释放脉冲。')+'</p>'
 }else if(name==='pause'){
  title='行动暂停';
  html='<p class="panelNote">雪线观测站　 /　'+levels[g.level].name+'　 /　'+clock(g.time)+'</p>'+
   '<div class="mission">'+stations.map((s,i)=>'<div class="'+(g.flags[i]?'done':'')+'"><b>'+s.letter+'</b><strong>'+s.perk+'</strong><small>'+(g.flags[i]?'信标已重启':g.guards(i)>0?'剩余守卫　'+g.guards(i):'就绪 · 前往站内启动')+'</small></div>').join('')+'</div>'+
   '<div class="rows">'+button('resume','继续行动','',true)+button('map','站区地图','compass')+button('bench','脉冲装配','diamond')+button('guide','操作指南','compass')+button('settings','设置','gear')+button('exit','返回主菜单')+'</div>'
 }else if(name==='exit'){
   title='结束本次行动？';
   html='<p class="panelNote">返回主菜单会清空本局已拾取的配件和信标进度。</p><div class="rows">'+button('resume','继续行动','',true)+button('menu','结束并返回')+'</div>'
 }else if(name==='won'||name==='lost'){
  const won=name==='won',s=g.score;
  title=won?'撤离成功':'连接中断';
  const stats=[['行动时间',clock(g.time)],['击散棱体',s.kills],['配件',g.owned.filter(Boolean).length+' / 6'],['命中率',Math.round(s.hits*100/Math.max(1,s.casts))+'%'],['重连',s.deaths]];
  let route=g.order.map(i=>stations[i].letter).join(' → '),best=readValue('best.'+g.level,null);
  if(won&&(!best||best>g.time)){best=g.time;storeValue('best.'+g.level,best)}
  html='<p class="panelNote">'+(won?'信标 '+route+' 已重启，观测站恢复联络。<br>'+levels[g.level].name+' 难度　·　最快撤离 '+clock(best):'已保留本局配件、信标和战斗进度。<br>重新连接会恢复生命与护盾。')+'</p>'+
   '<div class="stats">'+stats.map(([k,v])=>'<span>'+k+'<b>'+v+'</b></span>').join('')+'</div>'+
   '<div class="rows">'+button(won?'again':'respawn',won?'再来一局':'重新连接','',true)+(won?button('start','重看开场并出发','play'):button('again','从头开始'))+button('menu','返回主菜单')+'</div>'
 }
 $('#sheetTitle').innerHTML='<i></i>'+title;
 $('#page').innerHTML=html;
 $('#panel .back').hidden=name==='won'||name==='lost';
 $('#panel').scrollTop=0;$('#sheet').classList.toggle('isMap',name==='map');if(name==='map')drawMap(g)
}
