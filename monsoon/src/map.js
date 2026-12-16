import {stations,mods,solids,gate,ladders} from './layout.js';
import {planar,random} from './math.js';
import {field} from './nav.js';
const {sin,cos,PI}=Math;
export function mapContent(g){
 const count=g.owned.filter(Boolean).length;
 const sites=stations.map((s,i)=>'<div class="siteInfo '+(g.flags[i]?'online':'')+'"><b>'+s.code+'</b><div><strong>'+s.name+'</strong><small>'+(g.flags[i]?'已取得'+s.file:'夺取'+s.file)+'</small></div></div>').join('');
 const loot=mods.map((o,i)=>{
  let done=g.owned[i],select=g.track===i;
  return '<button data-pin="'+i+'" '+(done?'disabled':'')+' class="'+(select?'pin':'')+'"><span style="color:#d7ef79">'+(i+1)+'</span><strong>'+o.name+'</strong><small>'+o.area+'</small><b>'+(done?'已拾取':select?'取消追踪':Math.round(planar(g.p,o))+' 米')+'</b></button>'
 }).join('');
 let brief=g.phase===2?'情报已到手，洛昆已被击败。回到南侧码头撤离。':g.phase===1?'两份情报已到手。找到赤鹫军首领洛昆。':'夺取两份情报，先去木屋或仓库都可以。';
 return '<div class="plan"><div class="mapFig"><canvas width="1200" height="1200" id="route" aria-label="营地俯视图，绿色箭头代表你的位置"></canvas><div class="legend"><span>▲ 你的位置</span><span>◆ 情报</span><span style="color:#ffd169">≡ 爬梯</span><span>● 敌人</span></div></div><div class="planInfo"><p>'+brief+'</p><div class="siteRow">'+sites+'</div><h4>配件箱　'+count+' / 6<small>点击配件追踪位置</small></h4><div class="lootList">'+loot+'</div><button class="primary" data-act="resume">返回行动</button></div></div>'
}
export function drawMap(g){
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
 const lime='#d1f624',p=g.p;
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
 const target=g.track>=0?mods[g.track]:g.phase===2?gate:g.phase===1?g.boss:null;
 if(target){
   let f=field();f.refresh(target.x,target.z);let list=f.path(p.x,p.z);
   c.save();c.beginPath();c.moveTo(x(p.x),y(p.z));list.forEach(o=>c.lineTo(x(o.x),y(o.z)));c.lineTo(x(target.x),y(target.z));
   c.strokeStyle='#e3f193';c.lineWidth=4.5;c.setLineDash([11,8]);c.stroke();c.restore()
 }
 for(let e of g.foes)if(!e.dead&&(e.seen>0||e.big)){
   circle(x(e.x),y(e.z),e.big?17:9,'#ff8150','#49200c');
   if(e.big)text('洛昆',x(e.x),y(e.z)-38,'#ffd3af',31,'sans-serif')
 }
 for(let o of mods){
  let f=g.track===o.id,k=g.owned[o.id];
  circle(x(o.x),y(o.z),f?31:22,k?'#64715a':f?lime:'#171c14',f?'#fff':k?'#63755c':'#e1debf',f?4:2);
  text(k?'✓':o.id+1,x(o.x),y(o.z)+1,f?'#1d2c05':k?'#a6c99d':'#f2f1cf',30)
 }
 for(let o of stations){
   const done=g.flags[o.id];
   c.save();c.translate(x(o.x),y(o.z));c.rotate(.785398);rect(-24,-24,48,48,done?'#58614b':'#f0efd9','#22251b');c.restore();
   text(done?'✓':o.code,x(o.x),y(o.z)+1,done?'#d1f624':'#10150e',33)
 }
 const X=x(p.x),Y=y(p.z);
 c.save();c.translate(X,Y);c.rotate(-p.yaw);
 let grad=c.createRadialGradient(0,0,8,0,0,213);grad.addColorStop(0,'#dff46f5b');grad.addColorStop(1,'#caea2300');
 c.beginPath();c.moveTo(0,0);c.arc(0,0,211,-PI*.744,-PI*.256);c.lineTo(0,0);c.fillStyle=grad;c.fill();
 c.beginPath();c.moveTo(0,-31);c.lineTo(-19,23);c.lineTo(0,14);c.lineTo(19,23);c.closePath();c.fillStyle=lime;c.fill();c.strokeStyle='#151d07';c.lineWidth=4;c.stroke();c.restore();
 text('湄 岚 河',77,624,'#91b9bb',28,'sans-serif',400);
 text(g.phase===2?'撤 离 艇':'码 头',x(4.71),y(34.72),g.phase===2?lime:'#bccfc5',26,'sans-serif');
 text('N',1103,86,'#f3f9e2',34);line(1103,114,1103,189,'#f3f9e2',4);line(1089,144,1103,114,'#f3f9e2',5);line(1117,144,1103,114,'#f3f9e2',5);
 text('01   /   湄岚河口',189,43,'#eff5eb',31,'sans-serif');
 canvas.onclick=e=>{
   let rc=canvas.getBoundingClientRect(),X=(e.clientX-rc.left)/rc.width*1200,Y=(e.clientY-rc.top)/rc.height*1200;
   let choice=mods.find(o=>!g.owned[o.id]&&Math.hypot(X-x(o.x),Y-y(o.z))<51);
   if(choice)document.querySelector('[data-pin="'+choice.id+'"]').click()
 }
}
