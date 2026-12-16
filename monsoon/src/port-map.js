import {ORIGIN,blocks,sites,streets,sector} from './harbor-layout.js'
import {role} from './net/demolition.js'

export const before=b=>b.state==='carry'||b.state==='drop'
export function assignment(n,mobile=false){
 const b=n.core,ours=b.attack===n.team,site=sites[b.site]?.code||''
 if(b.progress>0&&b.user===n.self)return (b.state==='armed'?'正在拆包':'正在下包')+'　·　保持按住'+(mobile?'互动键':' F')
 if(b.state==='drop')return '爆破包掉落　·　靠近菱形标记拾取'
 if(b.state==='armed')return site+' 点已下包　·　'+(ours?'守住爆破包':mobile?'按住互动拆包':'按住 F 拆包')
 if(b.state==='defused')return '拆包成功'
 if(b.state==='detonated')return site+' 点爆破完成'
 if(!ours)return '守住 A、B 两点　·　阻止下包'
 return b.carrier===n.self?'你携带爆破包　·　前往 A 或 B':(n.players.find(row=>row[0]===b.carrier)?.[1]||'队友')+' 携包　·　掩护队友'
}
const plates=new Map(),mid=500,scale=12.8
const X=x=>mid+(x-ORIGIN)*scale,Z=z=>mid+z*scale
function circle(c,x,y,r,color,fill=true,w=2){
 c.beginPath();c.arc(x,y,r,0,Math.PI*2)
 if(fill){c.fillStyle=color;c.fill()}else{c.lineWidth=w;c.strokeStyle=color;c.stroke()}
}
function title(c,v,x,y,size,col,halo=6){
 c.textAlign='center';c.textBaseline='middle'
 c.font='740 '+size+'px "PingFang SC","Microsoft YaHei",Arial,sans-serif'
 c.strokeStyle='#081615db';c.lineWidth=halo;c.lineJoin='round'
 if(halo)c.strokeText(v,x,y)
 c.fillStyle=col;c.fillText(v,x,y)
}
function plate(mini){
 if(plates.has(mini))return plates.get(mini)
 const image=document.createElement('canvas');image.width=image.height=1000
 const c=image.getContext('2d'),g=c.createLinearGradient(0,0,1000,980)
 g.addColorStop(0,'#25413c');g.addColorStop(.5,'#192f30');g.addColorStop(1,'#263c39')
 c.fillStyle=g;c.fillRect(0,0,1000,1000)
 for(let i=0;i<20;i++){
  c.fillStyle=i%5?'#b6e2c513':'#b6e2c523'
  c.fillRect(i*50,0,1,1000);c.fillRect(0,i*50,1000,1)
 }
 c.fillStyle='#52808084';c.fillRect(X(ORIGIN-11.5),Z(-25.25),23*scale,2.5*scale)
 for(let b of blocks){
  const l=X(b.l),t=Z(b.n),w=scale*b.w,h=b.d*scale
  if(b.kind==='lintel'){
   if(!mini){c.save();c.strokeStyle='#90b2a999';c.setLineDash([7,6]);c.lineWidth=1.7;c.strokeRect(l,t,w,h);c.restore()}
   continue
  }
  const building=b.kind==='house'||b.kind==='wall'
  c.fillStyle='#020a0a63';c.fillRect(l+2,t+5,w,h)
  c.fillStyle=building?'#09171b':mini?'#86917f':'#7e8f7d'
  c.fillRect(l,t,w,h)
  c.lineWidth=mini?4:1.85;c.strokeStyle=building?'#789992':'#bcc4ac';c.strokeRect(l,t,w,h)
  if(!mini&&building&&w>45&&h>45){
   c.strokeStyle='#6e9d931e';c.strokeRect(l+7,t+7,w-14,h-14)
   c.save();c.beginPath();c.rect(l,t,w,h);c.clip();c.beginPath()
   for(let y=t-w;y<t+h;y+=13){c.moveTo(l,y);c.lineTo(l+w,y+w)}
   c.lineWidth=1.4;c.stroke();c.restore()
  }
 }
 if(!mini){
  // Label offsets keep the two start arrows and gate openings legible.
  for(let i=0;i<streets.length;i++){
   const o=streets[i],dy=[-55,47,-34,14,36,37,10,10,-1][i]
   title(c,o.name,X(o.x),Z(o.z)+dy,i<2?22:24,i<2?'#d0ddcb':'#dfece3')
  }
  for(let i=0;i<5;i++){
   title(c,'ABCDE'[i],130+185*i,22,18,'#bbd0c3',0)
   title(c,String(i+1),16,140+i*180,18,'#bbd0c3',0)
  }
  title(c,'N ↑',941,977,21,'#dbecca',0)
 }
 for(const o of sites){
  const x=X(o.x),y=Z(o.z),r=mini?71:o.radius*scale
  circle(c,x,y,r,o.color+(mini?'61':'27'));circle(c,x,y,r,o.color,false,mini?8:3.3)
  if(!mini)circle(c,x,y,r-7,o.color+'86',false,1.3)
  title(c,o.code,x,y+1,mini?90:50,o.color,mini?15:7)
 }
 plates.set(mini,image);return image
}
export function plotPort(c,game,x,y,size,mini=false){
 c.save();c.translate(x,y);c.scale(size/1000,size/1000)
 c.shadowBlur=0;c.shadowOffsetY=0;c.globalAlpha=mini?.91:1
 c.drawImage(plate(mini),0,0)
 c.strokeStyle='#b7d6c972';c.lineWidth=mini?8:2;c.strokeRect(0,0,1000,1000)
 if(!game){c.restore();return}
 const {p,net:n}=game,b=n.core
 const dot=(q,r,col)=>{
  circle(c,X(q.x),Z(q.z),r+4,'#081512')
  circle(c,X(q.x),Z(q.z),r,col)
 }
 for(const e of game.foes)if(e.player&&e.friendly&&!e.dead)dot(e,mini?21:11,'#9cd6ff')
 if(b.state==='drop'||b.state==='armed'){
  const bx=X(b.x),by=Z(b.z),d=mini?45:23
  c.save();c.translate(bx,by);c.rotate(Math.PI/4)
  c.fillStyle='#ff9351';c.fillRect(-.61*d,-.61*d,1.22*d,1.22*d)
  c.lineWidth=mini?9:4;c.strokeStyle='#fff1cb';c.strokeRect(-d,-d,d*2,d*2);c.restore()
 }
 if(p.hp>0){
  c.save();c.translate(X(p.x),Z(p.z));c.rotate(-p.yaw)
  const r=mini?42:23
  c.beginPath();c.moveTo(0,0);c.arc(0,0,r*3.48,-Math.PI*.68,-Math.PI*.32);c.closePath()
  c.fillStyle='#cdff4b38';c.fill()
  c.beginPath();c.moveTo(0,-r);c.lineTo(.72*r,.93*r);c.lineTo(0,.58*r);c.lineTo(-.72*r,.93*r);c.closePath()
  c.fillStyle='#dcff55';c.lineWidth=r*.18;c.strokeStyle='#071311';c.stroke();c.fill();c.restore()
 }
 c.restore()
}
export function portContent(){
 return '<div class="plan"><div class="mapFig"><canvas id="route" width="1200" height="1200" aria-label="灰渡港俯视图，上北下南"></canvas><div class="legend"><span>▲ 你的位置</span><span style="color:#9cd6ff">● 队友</span><span style="color:#ffb367">◆ 爆破包</span></div></div>'+
 '<div class="planInfo"><p id="portRound"></p><div class="siteRow">'+sites.map(s=>'<div class="siteInfo" style="border-color:'+s.color+'"><b style="color:'+s.color+'">'+s.code+'</b><div><strong>'+s.name+'</strong><small id="to'+s.code+'"></small></div></div>').join('')+
 '</div><h4 id="instruction"></h4><p>进攻方从南岸出发，选择一个目标区。携包者在圈内停下，按住 F 或互动 3 秒下包。背包内可放下爆破包，让队友接手。</p><p>防守方从北岸出发。下包后 32 秒内，靠近爆破包并按住 F 或互动 4 秒拆包。松开或移动会中断进度。</p><p id="portNow"></p><button class="primary" data-act="resume">返回行动</button></div></div>'
}
export function drawPort(g){
 const canvas=document.getElementById('route'),ctx=canvas.getContext('2d')
 function refresh(){
  if(!canvas.isConnected||document.querySelector('#panel').hidden||!g.net?.core)return
  const n=g.net,b=n.core
  plotPort(ctx,g,0,0,canvas.width)
  const set=(id,t)=>{document.getElementById(id).textContent=t}
  set('portRound','灰渡港  /  '+role(b,n.team)+'  /  第 '+n.round+' 回合')
  set('instruction',assignment(n))
  set('portNow','当前位置　'+sector(g.p)+'　·　'+(g.training?'演练已暂停':'对局进行中'))
  for(let s of sites)set('to'+s.code,Math.round(Math.hypot(g.p.x-s.x,g.p.z-s.z))+' 米')
  if(!g.training)setTimeout(refresh,135)
 }
 refresh()
}
