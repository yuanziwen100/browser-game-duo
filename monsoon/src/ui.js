import {pointerIcons} from './cursor.js';
import {mapContent,drawMap} from './map.js';
import {mods,slots,stations,models,specs,clamp,random} from './layout.js';
import {levels,clock} from './game.js';
export const $=selector=>document.querySelector(selector),$$=selector=>Array.from(document.querySelectorAll(selector));
export function icon(name,cls=''){return '<svg class="'+cls+'"><use href="#i-'+name+'"/></svg>'}
export const button=(act,title,glyph='',primary=false)=>'<button data-act="'+act+'" class="'+(primary?'primary':'')+'">'+(glyph?icon(glyph):'')+title+(primary?icon('arrow'):'')+'</button>';
export function storeValue(k,value){try{localStorage.setItem('monsoon.demo.'+k,JSON.stringify(value))}catch{}}
export function readValue(k,d){try{return JSON.parse(localStorage.getItem('monsoon.demo.'+k))??d}catch{return d}}
export function settingsInitial(){
 let a=readValue('options',{});let touch=matchMedia('(pointer:coarse)').matches;
 return {pointer:[0,1,2].includes(a.pointer)?a.pointer:0,reticle:[0,1,2].includes(a.reticle)?a.reticle:0,muted:!!a.muted,radio:a.radio!==false,volume:clamp(+a.volume||a.volume===0?+a.volume:.76),sensitivity:clamp(+a.sensitivity||1,.28,2.2),motion:a.motion!==false,
  quality:[0,1,2].includes(a.quality)?a.quality:touch?0:1,level:[0,1,2].includes(a.level)?a.level:1,numbers:!!a.numbers,music:a.music!==false,kind:Number.isInteger(a.kind)&&models[a.kind]?a.kind:0}
}
export function backdrop(){
 const canvas=$('#flurry'),ctx=canvas.getContext('2d'),rnd=random(3333);
 $('#logotype').src=ART.logo;
 $('.cover').style.backgroundImage='url('+ART.cover+')';
 const drops=Array.from({length:414},()=>({x:rnd(),y:rnd(),a:rnd()*.126+.022,s:rnd()**2*1.51+.18,p:rnd()*6}));
 let t=0;
 function resize(){let f=Math.min(devicePixelRatio,1.71);canvas.width=innerWidth*f;canvas.height=innerHeight*f;ctx.setTransform(f,0,0,f,0,0)}
 function draw(dt){
  t+=dt;let w=innerWidth,h=innerHeight,u=h/720;
  ctx.clearRect(0,0,w,h);
  const f=Math.max(w/1672,h/941),x=w*.5+f*581,y=h*.5-f*445;
  const grad=ctx.createRadialGradient(x,y,0,x,y,299*f);
  grad.addColorStop(0,'rgba(233,150,78,'+(.061+.022*Math.sin(t*1.13))+')');grad.addColorStop(1,'#ff9d3900');
  ctx.globalCompositeOperation='lighter';ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
  for(let a of drops){
   let speed=a.s*u;
   a.x=(a.x+1-dt*(46+speed*69)/w)%1;a.y=(a.y+dt*(392+speed*635)/h)%1;
   let px=a.x*w,py=a.y*h;
   ctx.globalAlpha=a.a*(.71+.29*Math.sin(a.p+t*1.26));ctx.strokeStyle='#dbdfde';ctx.lineWidth=Math.max(.53,speed*.58);
   ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px-speed*1.9,py+speed*18.61);ctx.stroke()
  }
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'
 }
 resize();return {resize,draw}
}
export function workshop(settings){
 let kind=0,activeGame=null,coarse=matchMedia('(pointer:coarse)').matches;
 let slot=0,id=0,preview=[-1,-1,-1],menu=true,gear,owned,turn=0,tilt=0,goal=0,pitch=0,zoom=0,drag=null,noticeTime=0,recent=-1,unloaded=false,remember=[0,2,4];
 const mount=$('#cards');
 const cards=mods.map(o=>{
   const b=document.createElement('button');
   b.className='card';b.dataset.card=o.id;b.setAttribute('aria-label',o.name);

   b.innerHTML='<canvas width="256" height="144"></canvas><b>'+o.name+'</b><span></span>';
   mount.append(b);return b
 });
 function choose(s,i){
   slot=s;id=i??(gear[s]>=0?gear[s]:remember[s]);
   remember[s]=id;unloaded=false;recent=-1;$('#installed').hidden=true;render()
 }
 function open(g,fromMenu,newID){
   if(coarse)document.querySelector('.spinTip').textContent='左右滑动旋转';
   menu=fromMenu;activeGame=g;kind=menu?settings.kind:g.kind;gear=menu?preview:g.gear;owned=g.owned;turn=goal=tilt=pitch=zoom=0;drag=null;
   if(newID!==undefined)choose(newID>>1,newID);
   else choose(menu?0:slot)
 }
 function selected(){
   const a=gear.slice();a[slot]=id;return a
 }
 function render(){
   $$('#armList button').forEach((b,i)=>{b.classList.toggle('selected',i===kind);b.setAttribute('aria-pressed',i===kind)});
   const mod=mods[id],active=gear[slot]===id,locked=!menu&&!owned[id],showReturn=!menu&&recent===id;
   $$('#slots button').forEach((b,i)=>{b.classList.toggle('selected',i===slot);b.setAttribute('aria-pressed',i===slot)});
   cards.forEach((b,i)=>{
    const installed=gear[i>>1]===i;
    b.hidden=(i>>1)!==slot;b.classList.toggle('selected',i===id);b.classList.toggle('locked',!menu&&!owned[i]);
    b.setAttribute('aria-pressed',i===id);b.querySelector('span').innerHTML=installed?icon('check','applied'):!menu&&!owned[i]?icon('lock'):'';
   });
   $('#moduleName').textContent=mod.name;
   $('#effectDesc').textContent=kind===2&&id===0?'岚隼的画面放大由 4 倍升至 6 倍，标记变为翠绿。':mod.text;
   const describe=a=>{const x=specs(a,kind);return {...x,steady:1.38-x.kick*.61*x.steady,quick:1.52/x.refill}};
   const target=describe(unloaded?gear:selected()),source=describe(gear);
   $('#bars').innerHTML=[['稳定','steady',1.36],['换弹','quick',1.89],['容量','cap',48]].map(([title,key,limit])=>{
    let n=Math.floor(target[key]/limit*100),a=Math.floor(source[key]/limit*100);
    return '<div class="statRow" title="'+title+' '+target[key]+'">'+title+'<div><b style="width:'+n+'%"></b>'+(a!==n?'<em style="left:'+a+'%"></em>':'')+'</div></div>'
   }).join('');
   const b=$('#equip');b.disabled=locked;
   b.innerHTML=(locked?'尚未拾取':showReturn?'继续行动':active?menu?'取消预览':'卸下':menu?'加入预览':'装配')+(!locked&&!menu?'<small>F</small>':'');
   $('#source').textContent=menu||locked?'位置 · '+mod.area:showReturn?(coarse?'已装配':'已装配，按 F 返回'):active?'已装配':'预览中';
   $('#gearList').innerHTML=slots.map((q,i)=>'<span>'+q+'<b>'+(gear[i]<0?'—':mods[gear[i]].name)+'</b></span>').join('');
   $('#benchStatus').textContent=menu?(models[kind].scope?'已选 岚隼　·　狙击 / 自带 4 倍视野':'已选 '+models[kind].name+' 出发　·　配件需在行动中拾取'):'已收集 '+owned.filter(Boolean).length+' / 6'+(coarse?'':'　　 TAB  返回行动');
 }
 function equip(g){
  if(!menu&&recent===id)return 'back';
  if(!menu&&!owned[id])return;
  const next=gear[slot]===id?-1:id;
  if(menu)preview[slot]=next;else g.install(slot,next);
  recent=next;unloaded=next<0;render();
  clearTimeout(noticeTime);
  const n=$('#installed');n.hidden=false;
  n.textContent=menu?(next>=0?'已加入预览':'已移出预览'):(next>=0?'已装配 · ':'已卸下 · ')+mods[id].name;
  noticeTime=setTimeout(()=>{n.hidden=true},1580);
  return 'equip'
 }
 function switchKind(i){
  if(!models[i])return;
  if(!menu&&!activeGame.select(i,true)&&activeGame.kind!==i)return;
  kind=i;if(menu){settings.kind=i;storeValue('options',settings)}render()
 }
 function input(key){
  if(/^Digit[123]$/.test(key))switchKind(Number(key.at(-1))-1);
  if(key==='ArrowUp'||key==='ArrowDown')choose((slot+(key==='ArrowUp'?2:1))%3);
  if(key==='ArrowLeft'||key==='ArrowRight')choose(slot,id^1)
 }
 function update(dt){
  const a=1-Math.exp(-dt*14);
  turn+=(goal-turn)*a;tilt+=(pitch-tilt)*a;
  return {gear:unloaded?gear:selected(),kind,spin:turn,tip:.085+tilt,zoom:1+zoom}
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
 return {choose,open,equip,input,update,switchKind,get index(){return id},get kind(){return kind},canvases:cards.map(c=>c.querySelector('canvas'))}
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
 if(name==='map'){title=g.net?.core?'灰渡港战术地图':'行动地图';html=mapContent(g)}else if(name==='settings'){
  title='设置';let a=settings;
  html='<div class="settings">'+optionRow('行动难度','level',levels.map(o=>o.name),a.level)+'<div id="difficultyText">'+levels[a.level].desc+(fromMenu?'':'　·　下一局生效')+'</div>'+
  optionRow('画质','quality',['流畅','均衡','精细'],a.quality)+
  optionRow('鼠标指针'+pointerIcons(a.pointer),'pointer',['标准','加大','系统'],a.pointer)+
  optionRow('准星','reticle',['十字','微点','圆环'],a.reticle)+slider('视角灵敏度','sensitivity',Math.round(a.sensitivity*100),28,220)+slider('音量','volume',Math.round(a.volume*100))+
  checkRow('中文无线电','radio',a.radio)+checkRow('行动配乐','music',a.music)+checkRow('镜头晃动','motion',a.motion)+checkRow('伤害数字','numbers',a.numbers)+'</div>'
 }else if(name==='guide'){
  title='操作指南';
  const bindings=coarse?[
    ['移动','左侧摇杆'],['转动视角','滑动右侧'],['开火','按住 ◎'],['使用或拾取','互动'],['下包或拆包','按住互动'],['随身物品','背包'],['装配','右上角武器图标'],['左右探头','按住左探 / 右探'],['翻越与攀爬','靠近后按跳跃'],['暂停 / 地图','右上角']
  ]:[['移动','W A S D'],['转动视角','鼠标 / 方向键'],['开火','左键 / V'],['瞄准','按住右键'],['拾取或互动','F'],['下包或拆包','按住 F'],['行动背包','I'],['手雷 / 近战 / 恢复','4 / 5 / 6'],['武器库','Tab / B'],['快跑','按住 Shift'],['跳跃 / 攀爬','空格'],['换弹','R'],['切换武器','1 / 2 / 3'],['蹲下或站起','C'],['左右探头','按住 Q / E'],['行动地图','M'],['暂停','P / Esc']];
  const live=fromMenu?null:g?.net;
  const goal=live?.core?'灰渡港 · 进攻方可选择 A 水塔广场或 B 西岸货场。停下后按住互动键 3 秒下包。防守方有 32 秒，靠近爆破包按住互动键 4 秒拆包。':live?.beacon?'靠近信标按 F 接通，守住 12 秒或让对方全员出局。两队同时靠近会中断倒计时。先拿 5 分获胜。':'地方军阀洛昆控制了湄岚河口。夺取赤鹫军的两份转运记录，击败洛昆，回码头撤离。<br>河岸木屋和北侧仓库可按任意顺序前往。'
  if(live&&!coarse)bindings.push(['记分板','按住 N'],['请求集合','G'])
  html='<p class="panelNote">'+goal+'</p>'+
    '<div class="guide">'+bindings.map(([a,b])=>'<div><span>'+a+'</span><kbd>'+b+'</kbd></div>').join('')+'</div>'+
    '<p class="guideNote">'+(live?(g.training?'打开菜单、地图和背包时暂停演练。':'联机时打开菜单、地图和背包，行动仍在继续。'):'靠近配件箱互动即可拾取，装配时行动暂停。地图可以追踪配件。')+'<br>面对低屋檐、沙袋、箱子或黄色梯子，按跳跃键翻越或攀爬。靠近地面物品互动即可拾取。'+(coarse?'':'<br>如果鼠标无法锁定，可拖动转向，左键点按或按住开火，也可用 V 开火。')+'</p>'
 }else if(name==='pause'&&g.net){
  title=g.training?'演练暂停':'联机菜单';
  html='<p class="panelNote">'+(g.training?'演练已暂停':'对局仍在继续')+'　 /　'+(g.net.core?'爆破模式 · 灰渡港':g.net.beacon?'夺讯对抗':'合作战役')+'　 /　'+clock(g.time)+'</p>'+
   '<div class="rows">'+button('resume','继续行动','',true)+button('map',g.net?.core?'战术地图':'行动地图','compass')+button('bag','行动背包','diamond')+button('bench','武器库','item')+button('guide','操作指南','compass')+button('settings','设置','gear')+button('exit',g.training?'退出演练':g.owner?'结束对局':'离开房间')+'</div>'
 }else if(name==='pause'){
  title='行动暂停';
  html='<p class="panelNote">湄岚河口　 /　'+levels[g.level].name+'　 /　'+clock(g.time)+'</p>'+
   '<div class="mission">'+stations.map((s,i)=>'<div class="'+(g.flags[i]?'done':'')+'"><b>'+s.code+'</b><strong>'+s.name+'</strong><small>'+(g.flags[i]?'已取得'+s.file:'夺取'+s.file)+'</small></div>').join('')+'</div>'+
   '<div class="rows">'+button('resume','继续行动','',true)+button('map',g.net?.core?'战术地图':'行动地图','compass')+button('bag','行动背包','diamond')+button('bench','武器库','item')+button('guide','操作指南','compass')+button('settings','设置','gear')+button('exit','返回主菜单')+'</div>'
 }else if(name==='exit'&&g.training){
  title='退出本回合演练？';
  html='<div class="rows">'+button('resume','继续演练','',true)+button('quitDrill','返回爆破模式')+'</div>'
 }else if(name==='exit'&&g.net){
  title=g.owner?'结束当前对局？':'离开房间？';
  html='<p class="panelNote">'+(g.owner?'返回大厅后队友仍在房里。关闭房间会断开所有连接。':'离开后将退出本局，需等下一局才能重新加入。')+'</p><div class="rows">'+button('resume','继续行动','',true)+(g.owner?button('stopMatch','全员返回大厅'):'')+button('quitRoom',g.owner?'关闭房间':'离开房间')+'</div>'
 }else if(name==='exit'){
   title='结束本次行动？';
   html='<p class="panelNote">返回主菜单会清空本局已拾取的配件和情报进度。</p><div class="rows">'+button('resume','继续行动','',true)+button('menu','结束并返回')+'</div>'
 }else if(name==='won'||name==='lost'){
  const won=name==='won',s=g.score;
  title=won?'撤离成功':'行动受挫';
  const stats=[['行动时间',clock(g.time)],['击败敌人',s.kills],['配件',g.owned.filter(Boolean).length+' / 6'],['命中率',Math.round(s.hits*100/Math.max(1,s.casts))+'%'],['阵亡',s.deaths]];
  let route=g.order.map(i=>stations[i].code).join(' → '),best=readValue('best.'+g.level,null);
  if(won&&(!best||best>g.time)){best=g.time;storeValue('best.'+g.level,best)}
  html='<p class="panelNote">'+(won?'情报路线　'+route+'　 ·　洛昆已被击败。<br>'+levels[g.level].name+' 难度　·　最快撤离 '+clock(best):'从检查点继续会恢复生命、补充弹药。<br>保留配件、情报和已击败敌人的进度。')+'</p>'+
   '<div class="stats">'+stats.map(([k,v])=>'<span>'+k+'<b>'+v+'</b></span>').join('')+'</div>'+
   '<div class="rows">'+button(won?'again':'respawn',won?'再来一局':'从检查点继续','',true)+(won?'':button('again','从头开始'))+button('menu','返回主菜单')+'</div>'
 }
 $('#sheetTitle').innerHTML='<i></i>'+title;
 $('#page').innerHTML=html;
 $('#panel .back').hidden=name==='won'||name==='lost';
 $('#panel').scrollTop=0;$('#sheet').classList.toggle('isMap',name==='map');if(name==='map')drawMap(g)
}
