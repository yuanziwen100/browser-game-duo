import {clamp,wrap,fade,step,planar,targetYaw,fmtTime} from './math.js';
import {stations,mods,gate} from './layout.js';
import {names,countIn} from './inventory.js';
import {sites,sector} from './harbor-layout.js';
import {role} from './net/demolition.js';
import {plotPort,assignment,before} from './port-map.js';
import {teams,POINTS,SECURE} from './net/rules.js';
const {sin,cos,max,min,PI,abs,round,floor}=Math;
const font='"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif',lime='#d5fa36',red='#ff5a33',white='#f9f9f4';
export const teamColors=['#70dbff','#ffad69'];
export const roundClock=seconds=>fmtTime(max(0,Math.ceil(seconds)));
export function signalStatus(n){
 const owned=n.owner>=0,color=owned?teamColors[n.owner]:lime;
 const hold=clamp(n.hold,0,SECURE);
 const remaining=owned&&n.stage!=='break'?(Math.ceil(hold*10)/10).toFixed(1)+' 秒':'';
 let state=owned?teams[n.owner]+'正在传输':'信标待接通';
 if(n.stage==='break')state=owned?teams[n.owner]+(hold<=0?'传输完成':'控制信标'):'信标无人控制';
 else if(n.contested)state=owned?teams[n.owner]+'控制  ·  争夺中，传输暂停':'双方争夺中  ·  信标未接通';
 else if(n.pause&&owned)state=teams[n.owner]+'控制  ·  传输暂停';
 return {color,state,remaining,progress:owned?1-hold/SECURE:0}
}
export function hud(canvas,settings){
 const c=canvas.getContext('2d');
 let period=null;
 let W,H,U,C,D,unit=1,hit=0,critical=false,kill=false,score=0,victim='',chain=0,blink=0,damage=[],numbers=[],notice='',noteUntil=0,focus='',focusUntil=0,mag=0;
 function resize(){
  W=innerWidth;H=innerHeight;C=W*.5;D=H*.5;unit=min(devicePixelRatio||1,2);
  canvas.width=W*unit;canvas.height=H*unit;
  U=max(.71,min(W/1280,H/720));c.setTransform(unit,0,0,unit,0,0);c.textBaseline='middle'
 }
 resize();
 const start=()=>{c.beginPath()};
 const stroke=(a,w=1)=>{c.lineWidth=U*w;c.strokeStyle=a;c.stroke()};
 const fill=a=>{c.fillStyle=a;c.fill()};
 function line(a,b,x,y,col,w=1){start();c.moveTo(a,b);c.lineTo(x,y);stroke(col,w)}
 function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
 function text(s,x,y,size,col=white,weight=600,align='left',ui=font){
  c.fillStyle=col;c.textAlign=align;c.font=weight+' '+(size*U)+'px '+ui;c.fillText(s,x,y)
 }
 function shade(k=3){c.shadowColor='rgba(0,0,0,.929)';c.shadowBlur=k*U;c.shadowOffsetY=1.02*U}
 function plain(){c.shadowBlur=c.shadowOffsetY=0}
 function card(x,y,w,h,amount=1){
  let g=c.createLinearGradient(x-w*.5,y,x+w*.5,y);g.addColorStop(0,'#05070300');g.addColorStop(.271,'rgba(6,9,5,'+.67*amount+')');g.addColorStop(.729,'rgba(6,9,5,'+.67*amount+')');g.addColorStop(1,'#05070300');
  rect(x-w*.5,y-h*.5,w,h,g)
 }
 function badge(s,x,y,label,alpha=1){
  c.save();c.globalAlpha=alpha;
  let a=label?13:12,h=23*U,w=(max(18,s.length*9.6)+7)*U;
  rect(x-w*.5,y-h*.5,w,h,'#edeee6');plain();text(s,x,y+.68*U,a,'#11130e',730,'center','Arial,sans-serif');c.restore()
 }
 function event(e,g){
  switch(e.type){
   case 'hit':
    hit=.185;critical=e.critical;kill=e.dead;
    if(e.dead){
     score=.923;chain=e.chain;
     victim=g.net&&g.net.mode!=='story'?g.net.players.find(row=>row[0]+1000===e.foe.id)?.[1]||'对手':
      e.foe.big?'洛昆':e.foe.kind===2?'重装护卫':'赤鹫军'
    }
    if(settings.numbers)numbers.push({at:e.at,v:e.amount,life:.53,critical:e.critical});break;
   case 'shot':blink=.088;mag=.13;break;
   case 'damage':
    damage.push({a:targetYaw(g.p,e.foe),life:.813});if(damage.length>5)damage.shift();break;
   case 'pickup':case 'putdown':
    notice=(e.type==='pickup'?'已拾取　':'已放下　')+names[e.id];noteUntil=g.time+1.44;break;
   case 'heal':notice='恢复完成';noteUntil=g.time+1.35;break;
   case 'message':notice=e.text;noteUntil=g.time+2.1;break;
   case 'station':
    notice='取得'+stations[e.id].file+'　·　'+stations[e.id].reward;noteUntil=g.time+3.46;
    focus=g.progress===2?'找到赤鹫军首领洛昆':'敌方增援抵达';focusUntil=g.time+2.72;break;
   case 'leader':focus='洛昆已被击败';focusUntil=g.time+2.56;notice='返回码头撤离';noteUntil=g.time+3.17;break;
   case 'resume':notice='已从检查点继续';noteUntil=g.time+1.96;damage=[];numbers=[];hit=score=0;break
  }
 }
 function reset(){
  hit=score=blink=chain=mag=noteUntil=focusUntil=0;damage=[];numbers=[];period=null
 }
 function compass(p){
  const center=(-p.yaw*180/PI+360)%360,Y=34*U;
  let gap=min(3.27*U,W*.00247);
  for(let i=floor(center/5)*5-85;i<=center+85;i+=5){
   let n=(i+720)%360,d=i-center,x=C+d*gap;
   c.globalAlpha=.916*(1-step(59,84,abs(d)));
   if(n%15===0){
    let label=['北','东北','东','东南','南','西南','西','西北'][n/45];
    text(label||n,x,Y,label?13.5:11.5,white,label?700:560,'center',label?font:'Arial')
   }else line(x,Y+1*U,x,Y-3*U,'#ffffffab',.976)
  }
  c.globalAlpha=1;start();c.moveTo(C-5*U,Y-20*U);c.lineTo(C+5*U,Y-20*U);c.lineTo(C,Y-13*U);fill(lime)
 }
 function icon(x,y,w,kind){
  c.save();c.translate(x,y);c.scale(-w/100,w/100);
  const paint=(X,Y,W,H)=>rect(X,Y,W,H,white);
  if(kind===2){
   paint(-5,-4,28,9);paint(20,-7,51,11);paint(69,-4,35,4);paint(98,-6,10,8);
   paint(22,-17,37,6);paint(53,-19,12,10);paint(30,-11,17,4);
   paint(46,3,10,8);paint(26,3,7,11);c.restore();return
  }
  start();for(let [a,b] of [[0,-4],[16,-4],[24,-7],[45,-7],[51,-10],[53,-6],[78,-6],[78,-11],[82,-6],[85,-6],[85,1],[59,1],[55,6],[48,6],[38,4],[32,3],[27,2],[10,6],[0,9]])c.lineTo(a,b);fill(white);
  paint(81,-4,17,3);paint(94,-5,5,5);paint(33,-14,10,8);paint(29,-9,17,3);
  c.save();c.translate(31,1);c.rotate(.284);paint(-2,0,7,14);c.restore();
  c.translate(52,4);c.rotate(kind?-.232:-.128);paint(-6,0,12,kind?13:17);c.restore()
 }
 function prompt(s,key,y=D+156*U,tone=white){
  let w=(s.length*15.5+(key?46:0))*U;
  card(C,y,w+149*U,38*U);
  if(key)badge(key,C-w*.5+12*U,y,true);
  text(s,C+(key?17*U:0),y+.3*U,15.5,tone,625,'center')
 }
 function matchHeader(n,X,Y,mobile,compact,training){
  const relay=n.mode!=='story',mine=teamColors[n.team],ping=max(0,round(n.ping||0));
  const latency=ping>180?'#ff9466':ping>90?'#ffd283':mine;
  c.save();shade();
  const status=training?(training.scenario==='practice'?'目标演练':'3 对 3 演练'):relay?'延迟  '+ping+' ms':teams[n.team]+'小队  ·  '+n.players.filter(a=>a[3]).length+' 人  ·  '+ping+' ms';
  if(!mobile)text(status,W-X,Y,13.5,white,620,'right');
  let bars=W-X-c.measureText(status).width-24*U;
  if(!training&&!mobile)for(let i=0;i<3;i++){
   const h=(5+i*4)*U;
   rect(bars+i*5*U,Y+6*U-h,3.2*U,h,i===0||i===1&&ping<=180||i===2&&ping<=90?latency:'#dde8df66')
  }
  if(!mobile)text('M  地图    ·    按住 N 查看战绩',W-X,Y+23*U,12.5,'#e4e9de',540,'right');
  if(!relay){c.restore();return}
  const y=compact?Y+61*U:35*U;
  c.translate(C,y);plain();
  // Keep both teams on fixed sides of the clock when spawn directions change.
  rect(-45*U,-18*U,90*U,36*U,'#090f11de');
  for(const team of [0,1]){
   const color=teamColors[team],side=team?1:-1;
   c.save();c.scale(side,1);
   start();c.moveTo(45*U,-18*U);c.lineTo(149*U,-18*U);c.lineTo(140*U,18*U);c.lineTo(45*U,18*U);c.closePath();
   fill(team?'#382419e6':'#102b35e6');
   line(46*U,-17*U,148*U,-17*U,color,1.9);
   if(team===n.team){
    start();c.moveTo(128*U,-4*U);c.lineTo(135*U,0);c.lineTo(128*U,4*U);fill(color)
   }
   c.restore();
   text(teams[team],105*side*U,1*U,14,color,680,'center');
   text(n.wins[team],66*side*U,1*U,24,white,740,'center','Arial')
  }
  const timer=n.core?.site>=0?n.core.clock:n.left;
  text(roundClock(timer),0,.8*U,21.5,timer<=10||n.core?.state==='armed'?'#ff9779':white,700,'center','Arial');
  if(n.core){
   const b=n.core,col=b.state==='armed'?'#ffbe74':b.attack===n.team?'#ffe3a3':'#95ebff';
   card(0,37*U,366*U,28*U,.94);
   shade(2);text(assignment(n,mobile),0,37*U,13.7,col,650,'center');
   c.restore();return
  }
  const s=signalStatus(n),y2=37*U;
  const label=n.owner<0&&!n.contested&&n.stage==='active'?
   (mobile?'接通信标':'靠近信标按 F 接通')+'  ·  传输 '+SECURE+' 秒':s.state+(s.remaining?'   '+s.remaining:'');
  card(0,y2,(n.contested?474:356)*U,28*U,.94);
  shade(2);text(label,0,y2,13.5,s.color,650,'center');plain();
  if(n.owner>=0){
   rect(-105*U,51*U,210*U,3*U,'#101619ac');
   rect(-105*U,51*U,210*U*s.progress,3*U,s.color)
  }
  c.restore()
 }
 function teammates(g,stage,A,top){
  const labels=[];
  for(const e of g.foes){
   if(!e.player||!e.friendly||e.team!==g.net.team||e.dead)continue;
   const d=planar(g.p,e);
   if(d<.75)continue;
   const q=stage.project(e.x,e.y+2.16-.48*(e.crouch||0),e.z,W,H),x=q.x,y=q.y;
   if(q.behind||x<15*U||x>W-15*U||y<top||y>H-82*U)continue;
   const center=Math.hypot(x-C,y-D)/U;
   if(center<24||A>.4&&center<68)continue;
   const col=teamColors[e.team];
   c.save();shade(3);c.globalAlpha=(1-.45*A)*(d>42?.74:1);
   start();c.moveTo(x-5.2*U,y-5*U);c.lineTo(x+5.2*U,y-5*U);c.lineTo(x,y+1*U);fill(col);
   if(d<38&&A<.65&&center>44){
    const label=e.name+(d>14?'  '+round(d)+' 米':'');
    c.font='630 '+(12.5*U)+'px '+font;
    const w=c.measureText(label).width+12*U;
    if(abs(x-C)<w/2+23*U&&abs(y-D-16*U)<27*U){c.restore();continue}
    if(x>w/2+5&&x<W-w/2-5&&!labels.some(a=>abs(a.x-x)<(w+a.w)/2&&abs(a.y-y)<22*U)){
     labels.push({x,y,w});plain();rect(x-w/2,y-26*U,w,18*U,'#070e13a6');
     text(label,x,y-16*U,12.5,col,630,'center')
    }
   }
   c.restore()
  }
 }
 function matchNotice(g,mobile){
  const n=g.net,relay=n.mode!=='story',roundName='第 '+n.round+' 回合';
  const side=teams[n.team]+'小队',wait=max(1,Math.ceil(n.wait));
  let tag=side,title,hint,col=teamColors[n.team],size=29;
  if(n.delay>1.5){
   title='等待房主响应';hint='连接恢复后继续行动'
  }else if(n.pause>0){
   title='对局暂停';hint='等待玩家重连  ·  '+n.pause+' 秒后返回大厅'
  }else if(n.stage==='ready'){
   tag=(relay?roundName+'   /   ':'合作战役   /   ')+side;
   if(relay&&n.round>1&&(n.round-1)%4===0)tag+='   ·   已交换出发方向';
   title=String(wait);size=44;
   hint=n.core?role(n.core,n.team)+'   ·   '+(n.team===n.core.attack?'在 A 或 B 点按住互动键下包':'阻止下包或按住互动键拆包'):relay?(mobile?'靠近信标互动接通':'靠近信标按 F 接通')+'   ·   传输 '+SECURE+' 秒即可获胜':'与小队一起夺取两份情报'
  }else if(n.stage==='break'){
   const final=!!g.training||n.wins.some(v=>v>=POINTS)||n.round>=18;
   col=teamColors[n.winner]||white;
   tag=roundName+'   /   '+(n.winner<0?'双方战平':teams[n.winner]+'队胜利');
   title=n.winner<0?'本回合平局':n.winner===n.team?'本回合获胜':'本回合失利';
   hint=n.reason+'   ·   '+wait+' 秒后'+(final?'查看结算':n.round%4===0?'交换出发方向':'进入下一回合')
  }else if(g.p.hp<=0){
   title=relay?'本回合已出局':'等待复活';
   hint=g.training?'等待演练结束':relay?'下回合重新加入'+(mobile?'':'   ·   按住 N 查看战绩'):max(1,n.revive)+' 秒后重返行动'
  }else return;
  c.save();plain();
  const scale=min(1,W/(403*U),H/(366*U));
  c.translate(C,D);c.scale(scale,scale);
  card(0,0,670*U,139*U,1.29);
  rect(-23*U,-69*U,46*U,2*U,col);
  shade(3);text(tag,0,-41*U,14,col,680,'center');
  text(title,0,-2*U,size,white,760,'center');
  text(hint,0,39*U,14.6,'#f2f4ed',550,'center');c.restore()
 }
 function scoreboard(n){
  const relay=n.mode!=='story',groups=relay?[0,1]:[n.team],width=674;
  const height=106+groups.length*34+n.players.length*32,scale=min(U,(W-24)/width,(H-32)/height);
  c.save();plain();rect(0,0,W,H,'#03080781');
  c.translate(C-width*scale/2,D-height*scale/2);c.scale(scale/U,scale/U);
  const t=(s,x,y,size,col=white,w=580,align='center')=>text(s,x*U,y*U,size,col,w,align);
  rect(0,0,width*U,height*U,'#0b110feb');
  rect(0,0,width*U,2*U,teamColors[n.team]);
  t(relay?(n.core?'爆破模式':'夺讯对抗')+'   /   第 '+n.round+' 回合':'合作战役   /   湄岚河口',21,28,19,white,700,'left');
  t(relay?roundClock(n.core?.site>=0?n.core.clock:n.left)+'   ·   先赢 '+POINTS+' 回合':'行动时间   '+roundClock(floor(n.time)),652,28,14,'#dae4db',550,'right');
  const cols=relay?[292,382,457,533,616]:[318,425,513,616];
  const headings=relay?['状态','击败','出局',n.core?'目标':'接通','延迟']:['状态','击败','阵亡','延迟'];
  t('队员',22,63,13,'#bdcabf',520,'left');
  headings.forEach((s,i)=>t(s,cols[i],63,13,'#bdcabf',520));
  let y=79;
  for(const team of groups){
   const color=teamColors[team];
   const members=n.players.filter(a=>a[2]===team).sort((a,b)=>b[4]-a[4]||b[6]-a[6]||a[5]-b[5]);
   rect(0,y*U,width*U,31*U,color+'20');
   rect(0,y*U,3*U,31*U,color);
   t(teams[team]+'小队'+(team===n.team?'   /   我方':''),22,y+16,14,color,700,'left');
   if(relay)t(n.wins[team]+' 胜',652,y+16,15,color,700,'right');
   y+=34;
   for(const [id,name,,online,kills,deaths,captures,ping,alive] of members){
    const self=n.self===id,col=self?color:online?white:'#a6aca6';
    if(self)rect(0,y*U,width*U,31*U,color+'11');
    t(name,22,y+16,14.5,col,630,'left');
    if(self||id===0)t(self?id===0?'你 · 房主':'你':'房主',222,y+16,11.8,col,550,'right');
    const values=[!online?'掉线':alive?'在场':relay?'出局':'复活中',kills,deaths];
    if(relay)values.push(captures);
    values.push(online?round(self?n.ping||0:ping)+' ms':'—');
    values.forEach((v,i)=>t(v,cols[i],y+16,13.6,i===0&&(!online||!alive)?'#c3c3b9':col));
    y+=32
   }
  }
  c.restore()
 }
 // Animated, resolution-independent overlay. The scene itself is rendered at the new FOV.
 function scope(g,A){
  if(A<.48)return;
  const k=step(.48,.69,A),r=min(W,H)*(.438+.036*step(.69,1,A)),color=['#ffc267','#c0ff83','#ffb042'][g.gear[0]+1];
  c.save();plain();c.globalAlpha=k;
  const glass=c.createRadialGradient(C,D,r*.57,C,D,r*1.04);
  for(const [pos,col] of [[0,'#16312b00'],[.66,'#10180922'],[.86,'#06151191'],[.92,'#07100ee9'],[.96,'#20271e'],[1,'#040605']])glass.addColorStop(pos,col);
  rect(0,0,W,H,glass);
  start();c.arc(C,D,r*.979,0,2*PI);stroke('#9baca356',1.4);
  start();c.arc(C,D,r*.997,PI,1.58*PI);stroke('#e3edc85a',1.1);
  for(let i=0;i<4;i++){
   const a=i*PI/2,X=cos(a),Y=sin(a);
   const bar=(lo,hi,w,ink)=>line(C+X*lo,D+Y*lo,C+X*hi,D+Y*hi,ink,w);
   bar(r*.51,r*.94,3.9,'#10120ff5');bar(6*U,r*.62,1.1,'#0b0e0b');
   bar(r*.51,r*.58,1.25,color);bar(6*U,13*U,1.45,color);
   for(let j=1;j<=7;j++){
    const m=j*r*.061,x=C+X*m,y=D+Y*m,d=(j%2?2:4)*U;
    line(x-Y*d,y+X*d,x+Y*d,y-X*d,'#090e0a',1.1)
   }
  }
  start();c.arc(C,D,max(2.2,2.65*U),0,2*PI);fill(color);stroke('#241803',1.05);
  shade();text('L3    /    '+g.stat.zoom+'×',C+r*.28,D+r*.645,12.6,color,660,'center','monospace');
  c.restore()
 }
 function draw(g,stage,dt,ctrl){
  const p=g.p,A=fade(p.aim),mobile=ctrl.touch;
  const n=g.net,b=n?.core,relay=n?.mode==='relay',versus=relay||!!b,compact=W<686*U;
  const blocked=n&&(n.stage!=='active'||n.pause>0||n.delay>1.5||p.hp<=0);
  if(period!==null&&period!==n?.period)reset();
  period=n?.period??null;
  c.clearRect(0,0,W,H);c.save();shade();
  const X=max(W*.019,20*U),Y=H*.047+5*U;
  const close=blocked?null:g.nearby(),near=relay&&close?.kind!=='relay'&&close?.kind!=='pack'?null:close;
  const markerTop=versus?(compact?Y+145*U:122*U):n&&g.phase===1?132*U:74*U;
  if(g.stat.scope)scope(g,A);
  c.globalAlpha=1-.21*A;
  rect(X,Y-10*U,5*U,21*U,versus?teamColors[n.team]:lime);
  let task=b?sector(p):relay?n.beacon?.name||'争夺信标':['夺取情报','击败洛昆','返回码头'][g.phase];
  text(task,X+17*U,Y,21,white,780);
  const detail=b?role(b,n.team)+'  ·  '+(g.training?'灰渡港':'第 '+n.round+' 回合'):relay?teams[n.team]+'小队  ·  第 '+n.round+' 回合':['情报  '+g.progress+' / 2','赤鹫军首领','登艇撤离'][g.phase];
  text(detail,X+17*U,Y+24.5*U,13.8,versus?teamColors[n.team]:'#f0f1e9',570);
  if(!versus&&W>H*1.26&&(!n||W>844*U))compass(p);
  c.globalAlpha=1;
  if(n)matchHeader(n,X,Y,mobile,compact,g.training);
  if(b&&!compact&&A<.38&&!mobile&&H>410*U)plotPort(c,g,X,Y+46*U,min(135*U,.18*H),true);
  function marker(o,h,letter,color,tracked=false){
   const d=planar(p,o),screen=stage.project(o.x,h,o.z,W,H);
   let x=screen.x,y=screen.y;
   if(d<2.41&&!tracked)return;
   const behind=screen.behind||x<35*U||x>W-35*U||y<67*U||y>H*.78;
   let az=wrap(p.yaw-targetYaw(p,o)),s=az>0?1:-1;
   c.save();c.globalAlpha=(tracked?.97:.89)*(1-.57*A);
   if(behind){
    x=s===1?W-34*U:34*U;y=D+(tracked?0:letter==='A'?-50:41)*U;
    if(abs(az)<.64&&!screen.behind){x=clamp(screen.x,64*U,W-64*U);y=n?markerTop:71*U}
    else{
     start();c.moveTo(x+s*13*U,y-5*U);c.lineTo(x+s*20*U,y);c.lineTo(x+s*13*U,y+5*U);fill(color)
    }
   }else{
    y=clamp(y,markerTop,H*.68);
    if((!tracked||versus)&&Math.hypot(C-x,D-y)<76*U)y=min(y,D-78*U);
   }
   if(g.stat.scope&&A>.58&&!behind&&Math.hypot(x-C,y-D)<min(W,H)*.42){c.restore();return}
   if(A>.58&&abs(x-C)<.12*W&&abs(y-D)<.24*H){c.restore();return}
   if(W<H&&y<H*.154)y=H*.163;
   let k=(tracked?15:14)*U;
   start();c.moveTo(x-k,y);c.lineTo(x,y-k);c.lineTo(x+k,y);c.lineTo(x,y+k);c.closePath();
   fill('#16190f96');stroke(color,1.42);
   if(relay){
    start();c.arc(x,y,2.05*U,0,2*PI);fill(color);
    for(let a of [0,PI])for(let r of [5,8]){start();c.arc(x,y,r*U,a-.75,a+.75);stroke(color,1.35)}
   }else text(letter,x,y+.69*U,13.4,color,720,'center',letter.length>1?font:'Arial,sans-serif');
   text(round(d)+' 米',x,y+25*U,11.5,white,610,'center');
   c.restore()
  }
  if(n&&!blocked)teammates(g,stage,A,markerTop);
  if(b){
   if(!blocked&&before(b)){
    for(const site of sites)if(near?.kind!=='plant'||sites[near.id]!==site)marker(site,3.3,site.code,site.color)
    if(b.state==='drop'&&near?.kind!=='recover')marker(b,b.y+.9,'◆','#ffbe74',true)
   }else if(!blocked&&b.state==='armed'&&near?.kind!=='disarm')marker(b,b.y+1.03,sites[b.site].code,'#ffb674',true)
  }else if(relay){
   if(n.beacon&&!near&&!blocked)marker(n.beacon,3.64,'',teamColors[n.owner]||lime,true)
  }else{
   stations.forEach((o,i)=>{if(!g.flags[i])marker(o,9.41,o.code,lime)});
   if(g.phase===1&&!n)marker(g.boss,2.52,'◆','#ff8759',true);
   if(g.phase===2)marker(gate,3.47,'船',lime,true);
   if(g.track>=0)marker(mods[g.track],1.91,String(g.track+1),'#ffe89d',true);
   for(let o of mods){
    if(g.owned[o.id]||g.track===o.id||near?.kind==='loot'&&near.id===o.id)continue;
    let d=planar(p,o);if(d>=8.36||A>.41)continue;
    let q=stage.project(o.x,1.33,o.z,W,H);
    if(!q.behind&&q.x>24&&q.x<W-24&&q.y>66&&q.y<H*.86){
     c.globalAlpha=clamp((8.36-d)*.371);text('⌄',q.x,q.y+sin(4*g.time)*2*U,22,lime,800,'center');c.globalAlpha=1
    }
   }
   if(g.phase===1&&g.boss?.active){
    const w=181*U;
    card(C,86*U,w+168*U,49*U,.76);text('洛 昆',C,78*U,14,white,730,'center');
    rect(C-w/2,93*U,w,4*U,'#030702b3');rect(C-w/2,93*U,w*g.boss.hp/g.boss.maxHP,4*U,'#f1733b')
   }
  }
  const low=p.hp<30,hue=low?'#ff694d':white;
  let hz=H-36*U;
  if(!mobile)hz=H-max(34*U,.049*H);
  let hpX=X+2*U;
  const length=min(161*U,W*.201);
  rect(hpX,hz-2.18*U,15*U,4.36*U,hue);rect(hpX+5.32*U,hz-7.52*U,4.36*U,15.04*U,hue);
  rect(hpX+22*U,hz-2.9*U,length,5.8*U,'#b4b6a753');
  rect(hpX+22*U,hz-2.9*U,length*p.hp/100,5.8*U,hue);
  text(Math.ceil(p.hp),hpX+length+31*U,hz+1*U,15,hue,720,'left','Arial,sans-serif');
  if(p.low||abs(p.lean)>.3)text((p.low?'蹲下　':'')+(abs(p.lean)>.3?p.lean<0?'向左探身':'向右探身':''),hpX,hz-24*U,13,'#dfebbe');
  let ammoX=W-X-57*U;
  const held=p.action||p.tool;
  let warn=!held&&p.charge<=(g.stat.scope?1:7);
  if(!mobile&&!compact&&(!g.stat.scope||A<.7))text('I  背包    4  手雷 ×'+countIn(g.bag,1)+'    5  近战    6  恢复 ×'+countIn(g.bag,3),W-X,hz-57*U,12.7,'#e8eedf',600,'right');
  if(held){
   text(names[held]+(held===1?'  × '+countIn(g.bag,1):''),W-X,hz-4*U,20,held===3?'#cfff7d':'#98f1ed',720,'right');
   if(!mobile)text(held===3?'恢复中':'1 – 3  切回主装备',W-X,hz-32*U,12.4,white,560,'right');
  }else{
  icon(ammoX-68*U,hz-5*U,83*U,g.kind);
  text(String(p.charge).padStart(2,'0'),ammoX-13*U,hz-3.97*U,31+mag*14,warn?'#ff994a':white,740,'right','Arial,sans-serif');
  text('/ '+p.reserve,ammoX-5*U,hz-1.84*U,19,'#eff0e9',540,'left','Arial,sans-serif');
  if(g.stat.scope||p.swap>0||p.reload>0||g.time<1.76)text(g.stat.code+'   '+g.stat.name,W-X,hz-35*U,12.6,white,600,'right');
  }
  // The animated reticle stays tied to the centre of the camera.
  plain();
  if(!blocked&&!p.climb&&A<.994&&p.run<.7&&p.reload<=0&&!p.swap){
   c.globalAlpha=clamp(1-A*1.32)*(1-p.run);
   const spread=5.3+5.6*p.bob+7.4*p.heat+blink*25;
   const tint=held===3?'#d0ff88':held?'#93f5ff':'#e7ff87',dot=settings.reticle===1;
   if(!dot)for(let i=0;i<4;i++){
    const a=PI*i*.5,dx=cos(a)*U,dy=sin(a)*U,L=spread+6.94;
    for(const [col,w] of [['#061310d9',3.5],[held?tint:'#fffff2',1.52]]){
     if(settings.reticle===2||held){
      start();c.arc(C,D,(spread+3.7)*U,a-.58,a+.58);stroke(col,w)
     }else line(C+dx*spread,D+dy*spread,C+dx*L,D+dy*L,col,w)
    }
   }
   start();c.arc(C,D,max(1.6,(dot?2.42:1.64)*U),0,2*PI);fill(tint);stroke('#061006',1.03);
  }
  c.globalAlpha=1;
  if(hit>0){
   let f=hit/.185,ink=kill?'#ff4f32':critical?'#ffe07e':'#fff';
   c.globalAlpha=clamp(2.58*f);
   for(let i=0;i<4;i++){
    let a=PI*(i*.5+.25),dx=cos(a)*U,dy=sin(a)*U,k=5.54+4*(1-f),L=k+(kill?14.51:10.12);
    line(C+k*dx,D+k*dy,C+L*dx,D+L*dy,'#231509bf',4.1);
    line(C+k*dx,D+k*dy,C+L*dx,D+L*dy,ink,kill?2.97:2.38)
   }
  }
  if(score>0){
   c.globalAlpha=clamp(score*3.9);let s='击败  '+victim;
   const offset=relay?max(72,14+7.5*s.length):72;
   card(C,D+68*U,(89+offset*2)*U,29*U,.76);
   shade();text(s,C,D+69*U,14,white,560,'center');
   if(chain>1)text(chain+' 连击',C+offset*U,D+69*U,13.21,lime,720,'center')
  }
  for(let n of numbers){
   const q=stage.project(n.at.x,n.at.y,n.at.z,W,H);
   if(!q.behind){shade();c.globalAlpha=clamp(n.life*4);text(n.v,q.x+34*U,q.y-(.59-n.life)*83*U,18,n.critical?'#ffd172':white,700,'center','Arial')}
   n.life-=dt
  }
  numbers=numbers.filter(o=>o.life>0);plain();
  for(let o of damage){
   c.globalAlpha=clamp(o.life*2.4);
   const a=wrap(p.yaw-o.a)-PI/2,r=116*U;
   start();c.arc(C,D,r,a-.286,a+.286);stroke('#f6482661',8.1);
   start();c.arc(C,D,r,a-.286,a+.286);stroke('#ff5633',3.2);
   o.life-=dt
  }
  damage=damage.filter(o=>o.life>0);c.globalAlpha=1;
  if(!blocked){
   if(p.reload>0){
    let f=clamp(1-p.reload/g.stat.refill);
    start();c.arc(C,D,21*U,-PI/2,PI*1.5);stroke('#151a12bf',3.43);
    start();c.arc(C,D,21*U,-PI/2,2*PI*f-PI/2);stroke(lime,2.76);
    shade();text('换弹',C,D+43*U,14,white,520,'center')
   }else if(!p.climb&&warn&&A<.31&&!p.swap&&!mobile)prompt('换弹','R',D+101*U,'#ffdb94');
   if(p.action===3){
    start();c.arc(C,D,21*U,-PI/2,2*PI*clamp(1-p.actionT/1.2)-PI/2);stroke(lime,2.76);
    shade();text('恢复中',C,D+43*U,14,white,520,'center')
   }
   if(near?.kind==='pack'){
    prompt(g.bag.includes(0)?'拾取  '+names[near.o.item]:'背包已满',mobile?null:g.bag.includes(0)?'F':'I',H*.761,'#bfffe4')
   }else if(near?.kind==='recover'){
    prompt('拾取爆破包',mobile?null:'F',H*.761,'#ffe0a2')
   }else if(near?.kind==='plant'||near?.kind==='disarm'){
    const own=b.user===n.self,working=b.progress>0&&own,plant=near.kind==='plant';
    const label=plant?'下包':'拆包',col=plant?'#ffd172':'#79ebff';
    prompt(working?label+'中　'+round(b.progress*100)+'%':(mobile?'按住互动':'按住 F ')+label+(plant?'  3 秒':'  4 秒'),null,H*.746,col);
    if(working){
     rect(C-100*U,H*.746+23*U,200*U,5*U,'#07120bda');rect(C-100*U,H*.746+23*U,200*U*b.progress,5*U,col)
    }
   }else if(near?.kind==='relay'){
    if(n.owner!==n.team)prompt(n.owner<0?'接通信标':'夺回信标',mobile?null:'F',H*.761,teamColors[n.team])
   }else if(near&&A<.28&&p.run<.45&&g.combat<2.1&&!p.reload){
    let what=near.kind==='loot'?'拾取  '+near.o.name:near.kind==='station'?'取得  '+near.o.file:'登艇撤离';
    prompt(what,mobile?null:'F',H*.761,white)
   }else if(near&&near.kind!=='loot'&&A<.2)prompt(near.kind==='gate'?'登艇撤离':'取得情报',mobile?null:'F',H*.774);
   const climb=(!mobile&&A<.38&&!p.reload)?g.climbHint():null;
   if(climb){
    const y=near?H*.692:H*.755;
    const label=climb.label,f=label.length*16*U;
    card(C,y,f+186*U,38*U);
    rect(C-f*.5-31*U,y-11*U,42*U,22*U,'#f4e4bb');
    text('空格',C-f*.5-10*U,y+1,12.7,'#18201c',750,'center');
    text(label,C+18*U,y+1,15.5,'#ffe7ad',640,'center')
   }
   if(g.time<focusUntil){shade();card(C,H*.258,421*U,54*U);text(focus,C,H*.259,23,lime,730,'center')}
   if(g.time<noteUntil)prompt(notice,null,H*.845);
  }
  if(!ctrl.lock&&!mobile){
   let message=ctrl.showTip?'点击接管视角　·　也可拖动转向，点按或按 V 开火':'点击画面控制视角    ·    H 操作指南';
   card(C,H-31*U,454*U,30*U,.9);shade(3);text(message,C,H-31*U,13.28,white,560,'center')
  }else if(!n&&!mobile&&!g.touched&&g.time>3){
   shade();card(C,H-31*U,311*U,28*U,.81);text('M  地图   ·   I  背包   ·   H  操作',C,H-31*U,12.88,'#e9eadd',520,'center')
  }
  if(n){
   if(ctrl.board)scoreboard(n);
   else if(blocked)matchNotice(g,mobile)
  }
  c.restore();
  hit=max(0,hit-dt);score=max(0,score-dt);blink=max(0,blink-dt);mag=max(0,mag-dt)
 }
 return {draw,event,reset,resize}
}
