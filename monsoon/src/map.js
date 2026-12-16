import {portContent,drawPort} from './port-map.js';
import {stations,mods,solids,gate,ladders} from './layout.js';
import {planar,random} from './math.js';
import {field} from './nav.js';
import {teamColors,roundClock,signalStatus} from './hud.js';
import {teams,POINTS,SECURE,SECONDS} from './net/rules.js';
const {PI}=Math;
function mapPanel(g,info){
 const n=g.net,relay=n?.mode==='relay';
 const people=n?'<span style="color:'+teamColors[n.team]+'">● 队友</span>':'<span>● 敌人</span>';
 const target=relay?'<span id="beaconKey">◆ 信标</span>':'<span>◆ 情报</span>';
 return '<div class="plan"><div class="mapFig"><canvas width="1200" height="1200" id="route" aria-label="营地俯视图，绿色箭头代表你的位置"></canvas><div class="legend"><span>▲ 你的位置</span>'+target+'<span style="color:#ffd169">≡ 爬梯</span>'+people+'</div></div><div class="planInfo">'+info+'<button class="primary" data-act="resume">返回行动</button></div></div>'
}
function missionBrief(g){
 return g.phase===2?(g.net?'两份情报已到手，洛昆已被击败。全队到南侧码头集合后登艇撤离。':'情报已到手，洛昆已被击败。回到南侧码头撤离。'):g.phase===1?'两份情报已到手。找到赤鹫军首领洛昆。':'夺取两份情报，先去木屋或仓库都可以。'
}
export function mapContent(g){
 if(g.net?.core)return portContent();
 if(g.net?.mode==='relay'){
  const n=g.net;
  const scores=teams.map((name,i)=>'<div class="siteInfo" style="border-color:'+teamColors[i]+'"><b id="wins'+i+'" style="color:'+teamColors[i]+'">'+n.wins[i]+'</b><div><strong>'+name+'小队</strong><small>'+(n.team===i?'我方':'对方')+'</small></div></div>').join('');
  return mapPanel(g,'<p id="roundInfo"></p><div class="siteRow">'+scores+'</div>'+
   '<h4>信标　<span id="beaconName"></span><small id="beaconDist"></small></h4>'+
   '<div id="beaconState"></div><div style="height:3px;background:#ffffff29;margin:.9em 0 1.35em"><div id="beaconProgress" style="height:100%"></div></div>'+
   '<p>靠近信标按 F 接通，传输满 '+SECURE+' 秒即可获胜。双方同时靠近信标时，传输暂停。对方全员出局也能赢下本回合。</p>'+
   '<p>每回合 '+SECONDS+' 秒，时间到时控制信标的一方获胜，无人控制则打平。每 4 回合交换出发方向，先赢 '+POINTS+' 回合的小队获胜。</p>')
 }
 const count=g.owned.filter(Boolean).length;
 const sites=stations.map((s,i)=>'<div class="siteInfo '+(g.flags[i]?'online':'')+'"><b>'+s.code+'</b><div><strong>'+s.name+'</strong><small>'+(g.flags[i]?'已取得'+s.file:'夺取'+s.file)+'</small></div></div>').join('');
 const loot=mods.map((o,i)=>{
  let done=g.owned[i],select=g.track===i;
  return '<button data-pin="'+i+'" '+(done?'disabled':'')+' class="'+(select?'pin':'')+'"><span style="color:#d7ef79">'+(i+1)+'</span><strong>'+o.name+'</strong><small>'+o.area+'</small><b>'+(done?'已拾取':select?'取消追踪':Math.round(planar(g.p,o))+' 米')+'</b></button>'
 }).join('');
 return mapPanel(g,'<p>'+missionBrief(g)+'</p><div class="siteRow">'+sites+'</div><h4>配件箱　'+count+' / 6<small>点击配件追踪位置</small></h4><div class="lootList">'+loot+'</div>')
}
function syncMapInfo(g,canvas){
 const n=g.net,plan=canvas.closest('.plan');
 if(!plan)return;
 function set(sel,label){
  const el=plan.querySelector(sel);
  if(el&&el.textContent!==String(label))el.textContent=label;
  return el
 }
 if(n.mode==='story'){
  set('.planInfo p',missionBrief(g));
  plan.querySelectorAll('.siteInfo').forEach((el,i)=>{
   if(el.classList.contains('online')===g.flags[i])return;
   el.classList.toggle('online',g.flags[i]);
   el.querySelector('small').textContent=(g.flags[i]?'已取得':'夺取')+stations[i].file
  });
  return
 }
 const s=signalStatus(n),b=n.beacon;
 let time=roundClock(n.left);
 if(n.pause)time='等待重连 '+n.pause+' 秒';
 else if(n.stage==='ready')time=Math.ceil(n.wait)+' 秒后开始';
 else if(n.stage==='break')time=n.winner<0?'本回合平局':teams[n.winner]+'队获胜';
 set('#roundInfo','夺讯对抗　/　第 '+n.round+' 回合　·　'+time);
 set('#wins0',n.wins[0]);set('#wins1',n.wins[1]);
 set('#beaconName',b?.name||'');set('#beaconDist',b?'距你 '+Math.round(planar(g.p,b))+' 米':'');
 set('#beaconState',s.state+(s.remaining?'　'+s.remaining:'')).style.color=s.color;
 plan.querySelector('#beaconKey').style.color=s.color;
 const bar=plan.querySelector('#beaconProgress');
 bar.style.width=(s.progress*100)+'%';bar.style.background=s.color
}
let mapTick;
export function drawMap(g){
 if(g.net?.core)return drawPort(g);
 clearTimeout(mapTick);
 const canvas=document.querySelector('#route');if(!canvas)return;
 const c=canvas.getContext('2d'),r=random(3039),k=13.25;
 const x=v=>475+k*v,y=v=>659+k*v;
 const rect=(a,b,w,h,fill,border)=>{
  c.fillStyle=fill;c.fillRect(a,b,w,h);if(border){c.strokeStyle=border;c.lineWidth=1.86;c.strokeRect(a,b,w,h)}
 };
 const line=(a,b,d,e,col,w=1)=>{
   c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(a,b);c.lineTo(d,e);c.stroke()
 };
 const circle=(x,y,r,fill,stroke,w=2)=>{
   c.beginPath();c.arc(x,y,r,0,2*PI);c.fillStyle=fill;c.fill();if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke()}
 };
 const text=(s,x,y,color,size=27,font='Arial',weight=600)=>{
  c.textBaseline='middle';c.textAlign='center';c.fillStyle=color;c.font=weight+' '+size+'px '+font;c.fillText(s,x,y)
 };
 const lime='#d1f624',relay=g.net?.mode==='relay';
 rect(0,0,1200,1200,'#263322');
 for(let j=0;j<970;j++)circle(r()*1200,r()*1200,8+r()*55,['#293c27','#22301f','#263621','#172b19'][j%4]);
 rect(0,0,x(-21.9),1200,'#15292c');rect(0,y(28.5),1200,365,'#15292c');
 for(let j=0;j<500;j++){
  let h=r()*1200,l=r()*1200;if(h<x(-22.1)-12||l>y(28.8))line(h,l,h+8+r()*31,l,'#52757a53',r()*3)
 }
 rect(x(-22),y(-43.825),64.6*k,72.325*k,'#414336','#a3a38c');
 for(let j=0;j<4470;j++){let u=x(r()*64.53-22),v=y(r()*72.27-43.79);circle(u,v,r()*9,'#171e1427')}
 rect(x(-24.3),y(-43.825),k*2.37,k*72.325,'#6c6756','#b7ae94');
 rect(x(-2.28),y(28.43),4.56*k,k*7.24,'#6b6956','#a69e82');
 for(let i=0;i<12;i++){
  line(i*100,0,i*100,1200,'#e3edcb25',1.54);line(0,i*100,1200,i*100,'#e3edcb25',1.54)
 }
 for(let o of solids){
  if(o.kind==='deck'){rect(x(o.l),y(o.n),o.w*k,o.d*k,'#786449','#d1ae73');continue}
  if(['ladder','rail','leg','post','stanchion'].includes(o.kind))continue;
  if(o.kind==='tree'){circle(x(o.x),y(o.z),k*.58,'#172516','#788652');continue}
  let large=o.kind==='house'||o.kind==='tent';
  rect(x(o.l),y(o.n),o.w*k,o.d*k,large?'#161c16':o.kind==='truck'?'#6d705d':'#2b2d26',large?'#b8bb9c':'#767a69');
  if(large){line(x(o.l),y(o.z),x(o.r),y(o.z),'#505343',2);
    for(let s of [-1,1])for(let t of [-1,1])line(x(o.x+o.w*.34*s),y(o.z),x(o.x+o.w*.5*s),y(o.z+t*o.d*.5),'#484d3e',1.55)}
 }
 for(let a of ladders){
  c.save();c.translate(x(a.x+a.nx*.41),y(a.z+a.nz*.41));c.rotate(a.nx?1.5708:0);
  rect(-11,-14,22,28,'#2b2b20');
  for(let i of [-7,7])line(i,-13,i,13,'#f9bf4c',3);
  for(let i of [-8,0,8])line(-7,i,7,i,'#ffd766',3);c.restore()
 }
 for(let [name,a,b] of [['泵 站',-15.45,-40.32],['北 仓',30.66,-39.8],['锯木场',29.67,21.86],['栈 道',10.84,28.99]]){
   text(name,x(a),y(b),'#d5c59c',24,'sans-serif',500)
 }
 // Cache the terrain while the live map is open. Only draw changing markers and the route again.
 let terrain,route;
 if(g.net){
  terrain=document.createElement('canvas');terrain.width=terrain.height=1200;
  terrain.getContext('2d').drawImage(canvas,0,0)
 }
 function drawLive(){
  const p=g.p,n=g.net;
  const target=relay?n.beacon:g.track>=0?mods[g.track]:g.phase===2?gate:g.phase===1&&!n?g.boss:null;
  if(target){
    route??=field();route.refresh(target.x,target.z);let list=route.path(p.x,p.z);
    c.save();c.beginPath();c.moveTo(x(p.x),y(p.z));list.forEach(o=>c.lineTo(x(o.x),y(o.z)));c.lineTo(x(target.x),y(target.z));
    c.strokeStyle='#e3f193';c.lineWidth=4.5;c.setLineDash([11,8]);c.stroke();c.restore()
  }
  if(!n)for(let e of g.foes)if(!e.dead&&(e.seen>0||e.big)){
    circle(x(e.x),y(e.z),e.big?17:9,'#ff8150','#49200c');
    if(e.big)text('洛昆',x(e.x),y(e.z)-38,'#ffd3af',31,'sans-serif')
  }
  if(!relay)for(let o of mods){
   let f=g.track===o.id,k=g.owned[o.id];
   circle(x(o.x),y(o.z),f?31:22,k?'#64715a':f?lime:'#171c14',f?'#fff':k?'#63755c':'#e1debf',f?4:2);
   text(k?'✓':o.id+1,x(o.x),y(o.z)+1,f?'#1d2c05':k?'#a6c99d':'#f2f1cf',30)
  }
  if(!relay)for(let o of stations){
    const done=g.flags[o.id];
    c.save();c.translate(x(o.x),y(o.z));c.rotate(.785398);rect(-24,-24,48,48,done?'#58614b':'#f0efd9','#22251b');c.restore();
    text(done?'✓':o.code,x(o.x),y(o.z)+1,done?'#d1f624':'#10150e',33)
  }
  const X=x(p.x),Y=y(p.z);
  if(n){
   syncMapInfo(g,canvas);
   const used=[{a:X,b:Y,w:38,h:38}];
   if(relay&&target){
    const a=x(target.x),b=y(target.z),color=teamColors[n.owner]||lime;
    circle(a,b,47,color+'21',color,2.5);
    c.save();c.translate(a,b);c.rotate(.785398);rect(-23,-23,46,46,color,'#0f1511');c.restore();
    circle(a,b,5,'#161e13');
    for(const angle of [0,PI])for(const radius of [12,18]){
     c.beginPath();c.arc(a,b,radius,angle-.69,angle+.69);c.strokeStyle='#161e13';c.lineWidth=3;c.stroke()
    }
    const label=target.name,w=label.length*28+24;
    rect(a-w/2,b-94,w,38,'#10170ff0');text(label,a,b-74,color,27,'sans-serif',680);
    used.push({a,b,w:48,h:48},{a,b:b-75,w:w/2,h:21})
   }
   const mates=g.foes.filter(e=>e.player&&e.friendly&&e.team===n.team&&!e.dead);
   const color=teamColors[n.team];
   for(const e of mates){
    const a=x(e.x),b=y(e.z);
    circle(a,b,13,color,'#0c171a',4);used.push({a,b,w:15,h:15})
   }
   for(const e of mates){
    const a=x(e.x),b=y(e.z);
    c.font='600 24px sans-serif';const half=c.measureText(e.name).width/2+10;
    for(const [u,v] of [[a,b-40],[a,b+40],[a+half+24,b],[a-half-24,b],[a,b-80],[a,b+80]]){
     if(u-half<4||u+half>1196||v<20||v>1180||used.some(o=>Math.abs(o.a-u)<o.w+half&&Math.abs(o.b-v)<o.h+20))continue;
     used.push({a:u,b:v,w:half,h:20});
     line(a,b,u,v,color,1.5);rect(u-half,v-17,2*half,34,'#0a1111e6');text(e.name,u,v+1,color,24,'sans-serif');
     break
    }
   }
  }
  c.save();c.translate(X,Y);c.rotate(-p.yaw);
  let grad=c.createRadialGradient(0,0,8,0,0,213);grad.addColorStop(0,'#dff46f5b');grad.addColorStop(1,'#caea2300');
  c.beginPath();c.moveTo(0,0);c.arc(0,0,211,-PI*.744,-PI*.256);c.lineTo(0,0);c.fillStyle=grad;c.fill();
  c.beginPath();c.moveTo(0,-31);c.lineTo(-19,23);c.lineTo(0,14);c.lineTo(19,23);c.closePath();c.fillStyle=lime;c.fill();c.strokeStyle='#151d07';c.lineWidth=4;c.stroke();c.restore();
  text('湄 岚 河',77,624,'#91b9bb',28,'sans-serif',400);
  text(!relay&&g.phase===2?'撤 离 艇':'码 头',x(4.71),y(34.72),!relay&&g.phase===2?lime:'#bccfc5',26,'sans-serif');
  text('N',1103,86,'#f3f9e2',34);line(1103,114,1103,189,'#f3f9e2',4);line(1089,144,1103,114,'#f3f9e2',5);line(1117,144,1103,114,'#f3f9e2',5);
  text('01   /   湄岚河口',189,43,'#eff5eb',31,'sans-serif');
 }
 drawLive();
 if(terrain){
  function refresh(){
   if(!g.net||!canvas.isConnected||canvas.closest('[hidden]'))return;
   if(!document.hidden){c.drawImage(terrain,0,0);drawLive()}
   mapTick=setTimeout(refresh,200)
  }
  mapTick=setTimeout(refresh,200)
 }
 if(relay){canvas.onclick=null;return}
 canvas.onclick=e=>{
   let rc=canvas.getBoundingClientRect(),X=(e.clientX-rc.left)/rc.width*1200,Y=(e.clientY-rc.top)/rc.height*1200;
   let choice=mods.find(o=>!g.owned[o.id]&&Math.hypot(X-x(o.x),Y-y(o.z))<51);
   if(choice)document.querySelector('[data-pin="'+choice.id+'"]').click()
 }
}
