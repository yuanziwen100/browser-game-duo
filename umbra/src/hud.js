import {mods,stations,gate,ground,clear,clamp,H} from './layout.js';
import {clock} from './game.js';
const {PI,abs,min,max,sin,cos,hypot,round,ceil,floor}=Math;
const coral='#ff682e',aqua='#59f5f2',white='#f7fafc';
const ui='"PingFang SC","Microsoft YaHei",Arial,sans-serif',mono='"SFMono-Regular",Menlo,monospace';
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z);
export function hud(canvas,settings){
 const c=canvas.getContext('2d');
 let chain=0,streakEnd=0;
 let w,h,mx,my,dpi,u,t=0,impact=0,spread=0,crit=0,notice='',sub='',until=0,override=0,hitAngle=0,hitTime=0,fx=[],flash=0;
 function resize(){
   dpi=Math.min(2,devicePixelRatio);u=max(.69,min(innerWidth/1280,innerHeight/720));
   canvas.width=innerWidth*dpi;canvas.height=innerHeight*dpi;
   w=innerWidth/u;h=innerHeight/u;mx=w*.5;my=h*.5;
   c.setTransform(u*dpi,0,0,u*dpi,0,0);c.textBaseline='middle';
 }
 resize();
 function reset(){chain=streakEnd=t=impact=spread=crit=until=override=hitTime=flash=0;notice=sub='';fx=[]}
 function label(s,x,y,size=16,color=white,weight=500,align='left',font=ui){
   c.font=weight+' '+size+'px '+font;c.fillStyle=color;c.textAlign=align;c.fillText(s,x,y)
 }
 function line(x,y,a,b,color=white,l=1){c.strokeStyle=color;c.lineWidth=l;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()}
 function rect(x,y,b,d,color){c.fillStyle=color;c.fillRect(x,y,b,d)}
 function grad(x,y,w,h,center='#0009'){
   const gr=c.createLinearGradient(x,y,x+w,y);
   gr.addColorStop(0,'#03070b00');gr.addColorStop(.23,center);gr.addColorStop(.77,center);gr.addColorStop(1,'#03070b00');
   rect(x,y,w,h,gr)
 }
 function message(title,body='',seconds=2.68){notice=title;sub=body;until=t+seconds}
 function event(e,g){
  switch(e.type){
   case 'damage':hitTime=t+.87;hitAngle=Math.atan2(e.source.x-g.p.x,g.p.z-e.source.z);break;
   case 'cast':
    spread=e.core===1?.204:.143;
    if(e.landed)impact=.185;
    break;
   case 'hit':
    if(settings.numbers){
     let n=fx.find(n=>n.id===e.foe.id&&t-n.time<.37);
     if(n){n.amount+=e.amount;n.time=t;n.x=e.at.x;n.y=e.at.y;n.z=e.at.z}
     else fx.push({...e.at,amount:e.amount,time:t,id:e.foe.id,dx:(Math.random()-.5)*11});
    }
    break;
   case 'destroy':
    crit=.326;
    chain=t<streakEnd?chain+1:1;
    streakEnd=t+2.35;
    if(e.foe.big)message('蚀心已消散','前往巨环下的青色光柱撤离',5);
    else if(e.foe.sector===0||e.foe.sector===1){
     if(g.guards(e.foe.sector)===0&&!g.flags[e.foe.sector])message(stations[e.foe.sector].letter+' 站守卫已清除','靠近站内信标并互动',2.56)
    }
    break;
   case 'blocked':override=t+6.2;message('信标仍被干扰','清除附近 '+g.guards(e.id)+' 个带标记的守卫',2.5);break;
   case 'sealed':message('蚀心被封锁','需要先重启 A、B 两座信标');break;
   case 'station':message(stations[e.id].letter+' 站已重启  ·  '+stations[e.id].perk,e.progress===2?'蚀心已暴露，击散中央的发光核心':'增援抵达前庭，前往另一座信标',4.17);break;
   case 'surge':message('新一波棱体出现','第 '+e.stage+' 波  /  2',2.18);break;
   case 'field':flash=t+1.55;break;
   case 'message':message(e.text,'',1.77);break;
   case 'resume':message('重新连接','配件与信标进度已保留');break
  }
 }
 function compass(yaw,compact){
  const k=compact?1.93:2.37,deg=(-yaw*180/PI+36000)%360,span=compact?145:208;
  c.save();c.translate(mx,24);line(-span,0,span,0,'#ebf7ff87',.78);
  for(let d=floor(deg/5)*5-90;d<deg+96;d+=5){
    const n=(d+360)%360,x=(d-deg)*k;if(abs(x)>span)continue;
    c.globalAlpha=clamp((span-abs(x))/26,.09,1);
    const major=n%30===0,cardinal=n%90===0;
    line(x,0,x,major?-7:-3,major?white:'#ffffff9f',cardinal?1.6:.97);
    if(major)label(cardinal?'NESW'[n/90]:('00'+n).slice(-3),x,10,cardinal?12:9.5,major?white:'#dce8fa',cardinal?700:400,'center',mono)
  }
  c.globalAlpha=.9;c.fillStyle=white;c.beginPath();c.moveTo(-4,23);c.lineTo(0,18);c.lineTo(4,23);c.fill();c.restore()
 }
 function marker(g,s,obj,txt,title,accent,drop,distOn=true){
  const dir=Math.atan2(obj.x-g.p.x,g.p.z-obj.z)+g.p.yaw;
  let pos=s.project(obj),x=pos.x/u,y=pos.y/u;
  const dist=distance(g.p,obj);
  const isOff=pos.behind||x<35||x>w-35||y<37||y>h-50;
  if(isOff){
    x=(sin(dir)>0?w-34:34);y=clamp(pos.behind?h*.394:y,130,h-122);
    if(txt==='!')y=clamp(y+73,132,h-95);
    if(/^[1-6]$/.test(txt))y=clamp(y+138,132,h-56);
    if(!pos.behind&&pos.x/u>49&&pos.x/u<w-49){x=pos.x/u;y=pos.y/u<37?92:h-79}
    const v=x<mx?-1:1;
    if(x<45||x>w-45){line(x+21*v,y-5,x+26*v,y,accent,1.74);line(x+26*v,y,x+21*v,y+5,accent,1.74)}
  }else y=clamp(y,74,h-116);
  c.save();c.translate(x,y);
  if(!isOff&&drop){line(0,18,0,38,'#fff8',1.1);rect(-1.35,37,2.7,2.7,accent)}
  c.rotate(PI/4);c.strokeStyle=accent;c.fillStyle='#090f1c66';c.lineWidth=1.7;
  c.fillRect(-9.21,-9.21,18.42,18.42);c.strokeRect(-9.21,-9.21,18.42,18.42);c.rotate(-PI/4);
  label(txt,0,.7,13,accent,700,'center');
  if(distOn&&!isOff&&title)label(title+'  '+round(dist)+' m',0,-26,12.5,accent,600,'center');
  else if(isOff)label(round(dist)+' m',0,24,11.5,accent,600,'center');
  c.restore()
 }
 function hint(string,key,sy,accent=white){
  c.font='600 16px '+ui;
  let tw=c.measureText(string).width,kw=key?Math.max(key.length*10+10,25):0;
  let x=mx-(tw+kw+(key?13:0))/2;
  grad(x-57,sy-20,tw+kw+128,40,'#04090fd6');
  if(key){
    c.strokeStyle=accent;c.lineWidth=1.31;c.strokeRect(x,sy-11.77,kw,23.54);
    label(key,x+kw/2,sy+.51,14,accent,600,'center',mono);x+=kw+13;
  }
  label(string,x,sy,16,accent,600);
 }
 function draw(g,s,dt,controls){
  t+=dt;
  impact=max(0,impact-dt);spread=max(0,spread-dt);crit=max(0,crit-dt);
  const p=g.p,phase=g.phase,near=g.nearby(),compact=w<980,mobile=controls.touch,portrait=w<h;
  c.clearRect(0,0,w,h);
  c.save();let shade=c.createLinearGradient(0,0,0,h);shade.addColorStop(0,'#0710208a');shade.addColorStop(.149,'#04101d00');shade.addColorStop(.79,'#05091300');shade.addColorStop(1,'#000610a5');rect(0,0,w,h,shade);
  c.shadowColor='#02070c';c.shadowBlur=4*u*dpi;c.shadowOffsetY=.67*u*dpi;
  rect(22,18,4.41,45,coral);
  label(['重启观测站','击散蚀心','撤离观测站'][phase],39,31,compact?18:22,white,800);
  let desc=phase===0?'信标     '+g.progress+'  /  2':phase===1?'增援波次   '+g.boss.stage+'  /  2':'到达青色光柱';
  label(desc,39,56,13.68,'#e8edf3',500);
  if(!portrait)compass(p.yaw,compact);
  if(!mobile&&w>880){
    label('配件   '+g.owned.filter(Boolean).length+' / 6',w-25,27,13.14,white,600,'right');
    label('Q  地图     TAB  装配     P  暂停',w-25,49,12.16,'#e2e7ee',500,'right')
  }
  if(phase===0){
   for(let v of stations){
    const d=distance(p,v),done=g.flags[v.id];
    if(done||d<3.29)continue;
    const x=v.x,y=d>18?14.22:H+3.93;
    marker(g,s,{x,y,z:d>18?-7.18:v.z},v.letter,d>14?(v.id?'冲刺':'护盾'):'信标',white,d>18,true);
   }
  }else if(phase===1){
   let life=g.boss.hp/g.boss.maxHP;
   rect(mx-158,79,316,5.6,'#000b');const after=clamp((g.boss.trailUntil-g.time)/.26);
   if(after>0)rect(mx-158,79,316*(life+(g.boss.prior/g.boss.maxHP-life)*after),5.6,'#ffe6c6');
   rect(mx-158,79,316*life,5.6,coral);
   for(let i of [.32,.69])rect(mx-158+i*316,78,2,8,'#1d1d20');
   label('蚀   心',mx,66,15.17,white,800,'center');
   const q=s.project(g.boss);
   if(q.behind||q.x<0||q.x>innerWidth||q.y<0||q.y>innerHeight)marker(g,s,g.boss,'◆','',coral,false,false);
  }else if(distance(p,gate)>3.3)marker(g,s,{...gate,y:2.9},'↓','撤离',aqua,false,true);
  if(g.track>=0&&!g.owned[g.track]&&!(near?.kind==='loot'&&near.id===g.track)){
   const o=mods[g.track];marker(g,s,{...o,y:ground(o.x,o.z)+2.47},String(g.track+1),o.full,'#'+o.color.toString(16).padStart(6,'0'),true,true);
  }
  for(const e of g.foes){
   if(e.dead||e.big)continue;
   const guard=(e.sector===0||e.sector===1)&&!g.flags[e.sector]&&(distance(p,stations[e.sector])<12||override>t&&distance(p,stations[e.sector])<20);
   const q=s.project(e,1.6*e.r);
   if(guard&&(q.behind||q.x<0||q.x>innerWidth||q.y<0||q.y>innerHeight)){
     marker(g,s,e,'!','',coral,false,false);continue
   }
   if(q.behind)continue;
   const x=q.x/u,y=q.y/u,dist=distance(p,e);
   if(guard&&(!clear(g.eye,e)||dist>7))label('⌄',x,y-10,21,coral,800,'center');
   if((e.seen>0||guard||e.wind>0)&&dist<36&&clear(g.eye,e)){
     const size=clamp(785/max(5,dist),34,86);
     rect(x-size/2-1,y-4,size+2,6,'#151c26cf');
     const trail=clamp((e.trailUntil-g.time)/.26);
     if(trail>0)rect(x-size/2,y-3,size*(e.hp+((e.prior??e.hp)-e.hp)*trail)/e.maxHP,4,'#fff0d6');
     rect(x-size/2,y-3,size*e.hp/e.maxHP,4,e.slow>0?aqua:coral);
     if(e.wind>0&&y>86)label('◆',x,y-12,12+e.wind*3,'#ffb370',600,'center');
   }
  }
  if(settings.numbers)for(const f of fx){
    const age=t-f.time,q=s.project(f);
    if(q.behind||age>.57)continue;
    c.globalAlpha=clamp(1.54-age*2.71);
    label(String(f.amount),q.x/u+f.dx+62,q.y/u-26-age*67,15+4*clamp(1-age*9),f.amount>=78?"#ffddac":white,750,'center',mono);
  }
  c.globalAlpha=1;fx=fx.filter(f=>t-f.time<.57);
  let focus=g.pickRay(p.yaw,p.pitch).target;
  const offset=7.5-p.aim*3.8+spread*(settings.motion?59:27);
  c.save();c.translate(mx,my);
  const cross=focus?.awake?'#ff9562':'#f6faff';
  c.fillStyle='#08131dcc';c.beginPath();c.arc(0,0,2.44,0,PI*2);c.fill();
  c.fillStyle=cross;c.beginPath();c.arc(0,0,1.73,0,PI*2);c.fill();
  for(let i=0;i<4;i++){
    c.rotate(PI*.5);
    line(0,offset-.92,0,offset+10-p.aim*2,'#0c1621a8',3.68);
    line(0,offset,0,offset+9-p.aim*2,cross,1.93);
    if(impact>0||crit>0){
      const kill=crit>0;
      const k=kill?crit/.326:impact/.185;
      const a=(kill?8.8:6.6)+k*k*(kill?6.3:4.6),b=a+(kill?8.5:6.4);
      const color=kill?'#ff6526':'#ffffff';
      c.save();
      c.globalAlpha=clamp(k*2.7);
      line(a-1,a-1,b+1,b+1,'#1b1012c9',kill?5.8:4.6);
      line(a,a,b,b,color,kill?3.6:2.65);
      if(kill)line(a-1,a-1,a+2,a+2,'#ffefcc',3.12);
      c.restore()
    }
  }
  if(hitTime>t){
    c.save();c.rotate(p.yaw+hitAngle);
    c.strokeStyle='rgba(255,74,35,'+clamp((hitTime-t)*2)+')';c.lineWidth=4;
    c.beginPath();c.arc(0,0,82,-PI*.5-.37,-PI*.5+.37);c.stroke();c.restore()
  }
  c.restore();
  if(!p.reload&&(crit>0||chain>=2&&streakEnd-t>1.04)){
    const many=chain>=2;
    const a=many?clamp((streakEnd-t-1.04)*3.7):clamp(crit*6);
    c.save();c.globalAlpha=a;
    const y=my+53+5*(1-a);
    label(many?'连破  × '+chain:'击破',mx,y,14,many?'#ffd091':'#ffe2c9',750,'center');
    c.restore()
  }
  const top=portrait?118:phase===1?112:84;
  if(until>t){
    c.globalAlpha=clamp((until-t)*3.52);
    grad(mx-254,top-17,508,sub?57:35,'#050b12b5');
    label(notice,mx,top+1,18.2,white,700,'center');
    if(sub)label(sub,mx,top+26,13.8,aqua,550,'center');
    c.globalAlpha=1
  }
  if(g.fields.some(f=>distance(f,p)<f.r)){
    hint('离开橙色区域',mobile?'冲刺':'SHIFT',my+76,'#ff9c65')
  }else if(near){
   const text=near.kind==='loot'?'拾取'+mods[near.id].full:near.kind==='gate'?'完成撤离':g.guards(near.id)?'先清除 '+g.guards(near.id)+' 个守卫':'启动 '+stations[near.id].letter+' 站信标';
   hint(text,mobile?'互动':'E',h-(mobile?73:57));
  }else if(!g.touched&&g.owned[0]&&t<26){
    hint(mobile?'拖动转向 · 按住 ◎ 释放脉冲':'WASD 移动   ·   按住左键释放脉冲','',h-53)
  }
  if(!controls.lock&&!mobile){
    label('拖动视角    F 释放脉冲    点击锁定鼠标',mx,h-20,13.1,'#e4f7ff',600,'center')
  }
  const y=h-(mobile?28:43),sx=mobile?22:28;
  const bar=portrait?113:169;
  const health=p.hp<31?'#ff6c49':white;
  rect(sx,y-2,14,4,health);rect(sx+5,y-7,4,14,health);
  label(String(ceil(p.hp)),sx+21,y+.5,18.76,health,700);
  const left=sx+68;
  rect(left,y-6,bar,7,'#141d29b4');rect(left,y-6,bar*(p.shield/g.shieldMax),7,aqua);
  rect(left,y+5,bar,3,'#131825c9');rect(left,y+5,bar*p.hp/100,3,health);
  if(!mobile){
    label('SHIFT',sx,y-27,11.59,'#e4edf2',600,'left',mono);
    const dashW=g.flags[1]?91:66;
    for(let j=0;j<3;j++)line(sx+46+j*5,y-23,sx+51+j*5,y-31,p.dashCD>0?'#8b9daa':aqua,1.8);
    rect(left,y-29,dashW,3,'#233041df');rect(left,y-29,dashW*(1-p.dashCD/g.dashMax),3,white);
    if(p.dashCD>0)label(p.dashCD.toFixed(1),left+dashW+10,y-27,11.84,white,500,'left',mono);
  }
  let right=w-sx,low=p.charge<5,unit=mobile?.81:1;
  label(String(p.charge).padStart(2,'0'),right-67*unit,y-9,36*unit,low?coral:white,750,'right');
  label('/  '+g.stat.cap,right-3,y-7,22*unit,white,600,'right');
  for(let j=0;j<6;j++){
    rect(right-(6-j)*19*unit,y+15,16*unit,4,'#283139');
    let k=clamp((p.reload>0?1-p.reload/g.stat.refill:p.charge/g.stat.cap)*6-j);
    rect(right-(6-j)*19*unit,y+15,16*unit*k,4,p.reload>0||low?coral:aqua)
  }
  if(p.reload>0){
    let k=clamp(1-p.reload/g.stat.refill);rect(mx-47,my+39,94,3.2,'#090f19');rect(mx-47,my+39,94*k,3.2,aqua);
    label('补能中',mx,my+57,13.4,white,600,'center')
  }else if(low)label('R  补能',right,y-43,13.6,coral,600,'right');
  c.restore()
 }
 return {draw,event,resize,message,reset}
}
