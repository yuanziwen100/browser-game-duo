import {stations,mods,gate,boxes,walls,bays,ground,clamp} from './layout.js';
const {PI,sin,cos}=Math;
const dist=(a,b)=>Math.round(Math.hypot(a.x-b.x,a.z-b.z))+' m';
export function mapContent(g){
 const count=g.owned.filter(Boolean).length;
 const sites=stations.map((s,i)=>'<div class="siteInfo '+(g.flags[i]?'online':'')+'"><b>'+s.letter+'</b><div><strong>'+s.perk+'</strong><small>'+(g.flags[i]?'已上线':g.guards(i)?'守卫 × '+g.guards(i):'待启动')+'</small></div></div>').join('');
 const loot=mods.map((o,i)=>{
  let done=g.owned[i],select=g.track===i;
  return '<button data-pin="'+i+'" '+(done?'disabled':'')+' class="'+(select?'pin':'')+'"><span style="color:#'+o.color.toString(16).padStart(6,'0')+'">'+(i+1)+'</span><strong>'+o.full+'</strong><small>'+o.area+'</small><b>'+(done?'已拾取':select?'取消追踪':dist(g.p,o))+'</b></button>'
 }).join('');
 let brief=g.phase===2?'前往巨环下方，进入光柱并互动。':g.phase===1?'两座信标已上线，击散环中的蚀心。':'清除守卫，在两座实验室内启动信标。';
 return '<div class="plan"><div class="mapFig"><canvas width="1200" height="1200" id="route" aria-label="俯视图，青色箭头代表你的位置"></canvas><div class="legend"><span>▲ 你的位置</span><span>◆ 信标</span><span>● 棱体</span></div></div><div class="planInfo"><p>'+brief+'</p><div class="siteRow">'+sites+'</div><h4>配件　'+count+' / 6<small>选择配件追踪位置</small></h4><div class="lootList">'+loot+'</div><button class="primary" data-act="resume">返回行动</button></div></div>'
}
export function drawMap(g){
 const canvas=document.querySelector('#route');if(!canvas)return;
 const c=canvas.getContext('2d'),k=16;
 const x=v=>600+k*v,y=v=>573+k*v;
 const paint=(a,b,w,h,fill,border)=>{
  c.fillStyle=fill;c.fillRect(a,b,w,h);if(border){c.strokeStyle=border;c.lineWidth=1.29;c.strokeRect(a,b,w,h)}
 };
 const line=(a,b,d,e,col,w=1)=>{
   c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(a,b);c.lineTo(d,e);c.stroke()
 };
 const circle=(x,y,r,fill,stroke)=>{
   c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,2*PI);c.fill();if(stroke){c.lineWidth=3;c.strokeStyle=stroke;c.stroke()}
 };
 const text=(s,a,b,n,col,wt=650)=>{c.textAlign='center';c.textBaseline='middle';c.font=wt+' '+n+'px "PingFang SC",Arial';c.fillStyle=col;c.fillText(s,a,b)};
 c.fillStyle='#0a111c';c.fillRect(0,0,1200,1200);
 for(let i=-32;i<32;i++)for(let j=-30;j<34;j++){
  let l=Math.round(16+ground(i+.5,j+.5)*6.4);
  paint(x(i),y(j),k,k,'rgb('+(l+4)+','+(l+14)+','+(l+26)+')')
 }
 for(let j=-36;j<=36;j+=3){
  line(x(j),25,x(j),1175,'#91aec21f',1.27);line(25,y(j),1175,y(j),'#91aec222',1.27)
 }
 paint(x(-32),y(-30),64*k,64*k,'#0a111c04','#aeccdf8a');
 for(let s of [-1,1]){
  let v=x(22*s);
  for(let j=0;j<6;j++){
   let t=y(7-2.12*j);
   line(v-56,t,v,t-17,'#99afb54f',5);line(v,t-17,v+56,t,'#99afb54f',5);
  }
  let xx=x(22*s)-60;
  paint(xx,y(-20.6),120,216,'#62dfe319','#a9eaee64');
 }
 for(const b of [...bays,...walls,...boxes]){
  let panel=b.kind==='crate';
  paint(x(b.l),y(b.n),b.w*k,b.d*k,panel?'#526170':'#405064',panel?'#afbfce88':'#b7ced9af');
  line(x(b.l)+3,y(b.n)+2,x(b.r)-3,y(b.n)+2,'#d4e4ed8e',4);
 }
 for(let r of [54,68,128])circle(x(0),y(gate.z),r,'#29c6d108','#87c5e061');
 text(g.phase===2?'撤离':'巨环',x(0),y(gate.z)-74,31,'#b5d5e3');
 if(g.phase===2)circle(x(0),y(gate.z),42,'#56eae95c','#6ffefd');
 text('N',600,44,32,'#edf8ff',800);text('W',49,600,22,'#b0c5d4');text('E',1151,600,22,'#b0c5d4');
 for(const s of stations){
  const a=x(s.x),b=y(s.z),col=g.flags[s.id]?'#66f3eb':'#ff6b34';
  c.save();c.translate(a,b);c.rotate(PI/4);paint(-36,-36,72,72,col);c.restore();
  text(s.letter,a,b,47,'#101721',900)
 }
 for(let o of g.foes)if(!o.dead){
   const a=x(o.x),b=y(o.z);
   if(o.big&&!o.awake)continue;
   circle(a,b,o.big?34:10,'#ff7445','#482313');
   if(o.big)circle(a,b,45,'#ff960f0f','#ff7d32');
 }
 for(let o of mods){
  if(g.owned[o.id])continue;
  const a=x(o.x),b=y(o.z),col='#'+o.color.toString(16).padStart(6,'0');
  if(o.id===g.track){
    c.setLineDash([8,9]);line(x(g.p.x),y(g.p.z),a,b,col,3.4);c.setLineDash([]);
    circle(a,b,47,'#0d283a9a',col)
  }
  circle(a,b,30,'#111e2e',col);text(o.id+1,a,b+1,35,col,800)
 }
 const px=x(g.p.x),py=y(g.p.z);
 c.save();c.translate(px,py);c.rotate(-g.p.yaw);
 c.beginPath();c.moveTo(0,0);c.arc(0,0,163,-PI*.765,-PI*.235);
 const grad=c.createRadialGradient(0,0,0,0,0,160);grad.addColorStop(0,'#53f1f0a3');grad.addColorStop(1,'#53f1f000');c.fillStyle=grad;c.fill();
 c.beginPath();c.moveTo(0,-27);c.lineTo(19,19);c.lineTo(0,11);c.lineTo(-19,19);c.closePath();c.strokeStyle='#051d24';c.lineWidth=7;c.stroke();c.fillStyle='#66fff3';c.fill();c.restore();
 canvas.onclick=e=>{
  let r=canvas.getBoundingClientRect(),u=(e.clientX-r.left)/r.width*1200,v=(e.clientY-r.top)/r.height*1200;
  const loot=mods.find(o=>!g.owned[o.id]&&Math.hypot(u-x(o.x),v-y(o.z))<55);
  if(loot)document.querySelector('[data-pin="'+loot.id+'"]').click()
 }
}
