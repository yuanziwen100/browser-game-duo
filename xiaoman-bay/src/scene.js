import {surf} from './tide.js';
import {WIDTH as W,HEIGHT as H,plots} from './map.js';
import {beach,ITEMS,tide,clamp,isRain,cropReady,nextAction} from './farm.js';
const {sin,cos,floor,round,min,max,PI}=Math;
const lerp=(x,y,t)=>x+(y-x)*t;
function fade(x){x=clamp(x,0,1);return x*x*(3-2*x)}
function hash(i){let x=Math.sin(i*143.249+.1)*94352.164;return x-floor(x)}
export async function loadArt(assets){
 const imgs={};
 await Promise.all(Object.entries(assets).map(async([k,url])=>{
  const img=new Image();img.src=url;
  await img.decode();imgs[k]=img;
 }));
 return imgs;
}
export function scene(canvas,imgs){
 const g=canvas.getContext('2d',{alpha:false});
 canvas.width=W;canvas.height=H;
 g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
 let effects=[],night=0,dusk=0,raining=false,water=0;
 let showUntil=0,fireNext=0,fireSeed=1,fireworks=[],lowLast=null;
 const sprites={};
 function sprite(key,x,y,w,h=0,alpha=1,flip=false,lit=false){
  const im=imgs[key];if(!im||alpha<=0)return;
  if(lit&&(night>.04||raining||dusk>.1)){
   const f=Math.round(8*night),shade=raining?'rain':Math.round(dusk*4);
   const id=key+'/'+f+'/'+shade;
   if(!sprites[id]){
    const off=document.createElement('canvas');off.width=im.width;off.height=im.height;
    const c=off.getContext('2d');
    c.drawImage(im,0,0);c.globalCompositeOperation='source-atop';
    c.fillStyle=raining?'rgba(38,78,112,.09)':'rgba(242,106,45,'+(.028*shade)+')';c.fillRect(0,0,off.width,off.height);
    c.fillStyle='rgba(21,33,100,'+(f*.039)+')';c.fillRect(0,0,off.width,off.height);
    sprites[id]=off;
   }
   return bitmap(sprites[id],x,y,w,h,alpha,flip);
  }
  bitmap(im,x,y,w,h,alpha,flip);
 }
 function bitmap(im,x,y,w,h,alpha,flip){
  w=round(w);h=round(h||w*im.height/im.width);x=round(x);y=round(y);
  if(alpha<1)g.globalAlpha=alpha;
  if(flip){g.save();g.translate(x,y);g.scale(-1,1);g.drawImage(im,-Math.round(w/2),-Math.round(h/2),w,h);g.restore()}
  else g.drawImage(im,x-Math.round(w/2),y-Math.round(h/2),w,h);
  if(alpha<1)g.globalAlpha=1;
 }
 function shadow(x,y,w,h,alpha=.26){
  g.fillStyle='rgba(53,33,31,'+alpha+')';g.beginPath();g.ellipse(round(x),round(y),w/2,h/2,0,0,Math.PI*2);g.fill();
 }
 function glow(x,y,r,color,power){
  const grad=g.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,'rgba('+color+','+power+')');grad.addColorStop(1,'rgba('+color+',0)');g.fillStyle=grad;g.fillRect(x-r,y-r,2*r,2*r);
 }
 function fleck(x,y,r,alpha,c='#fffee7'){
  if(alpha<=0)return;g.globalAlpha=alpha;g.fillStyle=c;
  const a=round(x),b=round(y),h=max(1,round(r*.26)),s=round(r);
  g.fillRect(a-s,b-h,s*2,h*2);g.fillRect(a-h,b-s,h*2,s*2);g.globalAlpha=1;
 }
 function fx(kind,x,y,icon='',label=''){
  if(label)effects=effects.filter(e=>e.kind!=='gain');
  if(label)effects.push({kind:'gain',x,y,icon,label,age:0,limit:.92});
  let count=kind==='water'?14:kind==='hoe'?11:kind==='sickle'?14:kind==='pet'?4:6;
  for(let j=0;j<count;j++){
   const angle=Math.random()*PI*2,v=18+Math.random()*59;
   effects.push({kind,x:x+(Math.random()-.5)*29,y:y+8,vx:v*cos(angle),vy:-65+v*sin(angle),age:0,limit:.48+Math.random()*.31,j});
  }
 }
 function celebrate(t){showUntil=t+13;fireNext=t;fireSeed=1}
 function skyShow(t,dt,calm){
  if(t<showUntil&&t>fireNext){
   let x=690+((fireSeed*263)%560)+hash(fireSeed)*35,y=85+hash(fireSeed*9)*64;
   const c=['#ffda62','#ffa8a7','#eeffff','#77ffef','#ffad47'][fireSeed%5];
   for(let i=0;i<68;i++){
    let d=i/68*PI*2,r=(i%2?.72:1)*(56+hash(i*7)*54);
    fireworks.push({x,y,vx:r*cos(d),vy:r*sin(d),age:0,c:i%3?c:'#fff9d2',s:2+hash(i)*3});
   }
   fireNext=t+(calm?1.8:.87);fireSeed++;
  }
  for(const f of fireworks){
   f.age+=dt;const a=f.age,w=1-Math.exp(-a*2.4);
   const x=f.x+f.vx*w,y=f.y+f.vy*w+a*a*18;
   const br=1-fade((a-.45)/.95);
   const u=Math.max(0,a-.12),prev=1-Math.exp(-u*2.4);
   g.strokeStyle=f.c;g.globalAlpha=.64*br;g.lineWidth=1.9;g.beginPath();g.moveTo(f.x+f.vx*prev,f.y+f.vy*prev+u*u*18);g.lineTo(x,y);g.stroke();g.globalAlpha=1;
   fleck(x,y,f.s,br,f.c);
   g.fillStyle=f.c;g.globalAlpha=.6*br;g.fillRect(round(x-f.vx*.07),round(y-f.vy*.07),3,3);g.globalAlpha=1;
  }
  fireworks=fireworks.filter(f=>f.age<1.5);
 }
 function world(s,t,dt){
  const calm=s.prefs.calm,clock=s.minute;
  night=fade((clock-1080)/99);dusk=fade((clock-955)/124)*(1-night);raining=isRain(s.day);
  const low=tide(s).low;
  if(lowLast===null)water=low?0:1;
  lowLast=low;water=lerp(water,low?0:1,min(1,dt*(calm?14:1.13)));
  if(night<1)g.drawImage(raining?imgs.rain:imgs.base,0,0,W,H);
  if(night>0){g.globalAlpha=night;g.drawImage(imgs.night,0,0,W,H);g.globalAlpha=1}
  if(dusk>0){
   g.globalCompositeOperation='multiply';g.fillStyle='rgba(255,156,117,'+dusk*.68+')';g.fillRect(0,0,W,H);g.globalCompositeOperation='source-over';
   const grad=g.createLinearGradient(0,0,0,355);grad.addColorStop(0,'rgba(124,81,160,'+.39*dusk+')');grad.addColorStop(.64,'rgba(255,166,79,'+.57*dusk+')');grad.addColorStop(1,'rgba(255,142,36,0)');g.fillStyle=grad;g.fillRect(0,0,W,355);
   glow(886,170,240,'255,206,86',.4*dusk);
  }
  if(!calm){
   const breeze=sin(t*.33);
   for(let i=0;i<10;i++){
    const k=(t*.18+i/10)%1,x=389+sin(k*4.4+t*.38)*k*16-k*34+9*breeze;
    const y=214-k*108,size=(12+17*k)*(.81+.22*sin(k*31));
    g.fillStyle='rgba(254,241,228,'+(.62*(1-night*.53)*(1-k))+')';
    g.fillRect(round(x-size*.5),round(y-size*.36),round(size),round(size*.72));
    g.fillRect(round(x-size*.31),round(y-size*.61),round(size*.62),round(size*1.24));
   }
  }
  if(night>0){
   for(let i=0;i<58;i++){
    const x=778+hash(i*9)*851,y=hash(i*14)*121;
    fleck(x,y,1+hash(i*6)*2,night*(.5+.5*sin(2.1*t+i*125)));
   }
   glow(438,442,57,'255,221,116',night*(.27+.06*sin(5*t)));
   glow(1384,108,34,'255,199,94',night*(.5+.28*sin(1.4*t)));
   const r=cos(t*.65);
   g.save();g.translate(1384,111);g.scale(r,1);
   const beam=g.createLinearGradient(0,0,420,0);beam.addColorStop(0,'rgba(255,233,162,'+.32*night+')');beam.addColorStop(1,'#fff8a300');
   g.fillStyle=beam;g.beginPath();g.moveTo(0,-3);g.lineTo(430,-42);g.lineTo(430,42);g.lineTo(0,4);g.fill();g.restore();
  }
  const sunlight=(1-.77*night)*(raining?.35:1);
  for(let i=0;i<87;i++){
   let x=492+hash(i+9)*780,y=207+hash(19*i)*58;
   const br=max(0,sin(t*1.6+i*19));g.fillStyle='rgba(238,255,251,'+.66*br*sunlight+')';
   g.fillRect(round(x+6*sin(t+i)),round(y),round(6+12*hash(i)),2);
   if(i%4===1)fleck(x,y,4*br+.7,br*sunlight);
  }
  const seaT=calm?0:t;
  const bx=871+296*sin(.086*seaT+.26),by=239+sin(t*1.9)*1.5,bdir=cos(.086*seaT+.26)<0;
  g.fillStyle='rgba(255,255,255,.5)';g.fillRect(bx-52,by+30,94,2);g.fillRect(bx-35,by+33,75,2);
  sprite('boat',bx,by,79,71,1,bdir,true);
  if(night<.52&&!raining){
   for(let i=0;i<2;i++){
    const x=(1170+seaT*25+i*70)%1980-88,y=53+sin(.98*t+i)*10+27*i;
    if(x<772||x>1670)continue;
    sprite('gull'+((floor(2.65*t+i))%2),x,y,38-6*i,0,1-night);
   }
  }
  surf(g,seaT,water,raining,night,dusk);
  for(let i=0;i<21;i++){
   let p=sin(t*2+i*81);
   if(p>0)fleck(1477+191*hash(i+290),718+171*hash(i*7),4*p,.87*p);
  }
  for(const item of beach(s)){
   shadow(item.x,item.y+14,43,11);
   const x=item.x+(item.k==='crab'&&!calm?sin(t*2)*3:0);
   sprite(item.k,x,item.y,48,0,1,false,true);
   fleck(item.x+17,item.y-15,6*max(0,sin(3*t+item.id)),1);
  }
  if(!s.today.apple&&!calm)fleck(172,688,5+2*sin(2*t),.69+.27*sin(2*t));
  skyShow(t,dt,calm);
 }
 function land(s,t){
  for(const p of plots){
   const cell=s.field[p.i];
   const k=!cell.tilled?'uncut':cell.wet?'watered':cell.crop&&cell.age===0?'sown':'tilled';
   const x=p.x,y=p.y;
   shadow(x+1,y+p.h*.31,p.w*.96,p.h*.45,.23);
   sprite(k,x,y,p.w+.2,p.h+1,1,p.i%3===1,true);
   if(cell.crop){
    let mature=cropReady(cell),stage=mature?cell.crop:cell.age===0?'shoot':'leaves',w=mature?cell.crop==='radish'?48:cell.crop==='sunflower'?61:65:cell.age===0?38:49;
    const h=w*imgs[stage].height/imgs[stage].width;
    const z=mature?y+20:y+16;
    shadow(x,z-1,w*.9,12,.33);
    sprite(stage,x+(s.prefs.calm?0:sin(t*1.7+p.i)*.85),z-h/2,w,h,1,false,true);
    if(mature&&!s.prefs.calm){
     const b=max(0,sin(t*2+p.i*3.73)-.71)*3.4;
     if(b>.06)fleck(x+17,y-15,5*b,b*.98);
    }
    if(cell.wet&&!mature)sprite('drop',x+p.w*.32,y+p.h*.27,14);
   }
  }
 }
 function pet(s,t,glad){
  const nap=s.minute>1170&&glad<=0;
  const k=nap?'cat3':glad>0||sin(t*2.1)>.94?'cat1':'cat0';
  const y=659-(glad>0?absSin(glad*8)*6:0);
  shadow(301,y,73,12,.31);
  let w=nap?83:69,h=w*(imgs[k].height/imgs[k].width);
  sprite(k,304,y-h/2,w,h,1,false,true);
  if(glad>0)sprite('heart',314,566+glad*8,24,0,min(1,glad*2));
 }
 const absSin=x=>Math.abs(sin(x));
 function hero(s,v,t){
  const {x,y,dir}=s.hero;
  const performing=v.action&&v.action.type!=='walk';
  let q=v.action?clamp(v.action.age/v.action.duration,0,1):0;
  const idx=floor(v.stride*4)%4;
  let frame=dir==='up'?8:dir==='down'?0:4;
  frame+=v.moving?idx:1;
  let flip=dir==='left';
  let h=137+(y-520)*.112;
  let wRatio=1,dx=0,dy=v.moving?Math.abs(sin(v.stride*2*PI))*4:s.prefs.calm?0:sin(t*2.8)*1.3;
  if(performing&&q>.055&&q<.93){
   const a=v.action.act;
   frame=a==='hoe'||a==='sickle'?(q<.44?12:13):a==='water'?14:15;
   if(frame===12){h*=1.07;dx=-8}if(frame===13){h*=.87;dx=15}
   if(frame===14){h*=.97;dx=15;wRatio=1.17}if(frame===15){h*=.82;dx=10}
  }else if((dir==='down'||dir==='up')&&v.moving){flip=idx>=2}
  const key='p'+frame,w=h*imgs[key].width/imgs[key].height*wRatio;
  shadow(x+2,y-3,86,20,.23);shadow(x+1,y-1,54,11,.26);
  sprite(key,x+dx*(flip?-1:1),y-h*.5-dy,w,h,1,flip,true);
 }
 function frameAt(p,t,color='#fff99a',dull=false){
  const x=round(p.x-p.w*.5),y=round(p.y-p.h*.5),w=round(p.w),h=round(p.h);
  g.save();g.translate(x,y);
  g.fillStyle=dull?'#fff7ba15':'rgba(255,213,56,'+(.09+.04*sin(t*6))+')';g.fillRect(0,0,w,h);
  for(const dx of [1,-1])for(const dy of [1,-1]){
   g.save();g.translate(dx>0?1:w-1,dy>0?1:h-1);g.scale(dx,dy);
   for(const [thick,ink] of [[9,'#8f470dbd'],[7,'#ffaa16'],[3,color]]){
    g.lineWidth=thick;g.strokeStyle=ink;g.beginPath();g.moveTo(.5,19);g.lineTo(.5,1);g.lineTo(19,1);g.stroke();
   }g.restore();
  }g.restore();
 }
 function air(s,t,dt){
  if(!s.prefs.calm&&!raining&&night<.75){
     const x=793+239*sin(t*.29+1.9);
    sprite('butterfly',535+51*sin(.77*t),438+26*cos(.94*t),12+16*absSin(t*13),23,1-night);
    sprite('bee',x,411+17*sin(t*1.83),21,0,.92,cos(.29*t+1.9)<0);
    for(let i=0;i<10;i++){
     const a=(t*.095+hash(i))%1;
     const xx=64+hash(i+71)*404+46*sin(t*.97+i*3)+a*132;
     const yy=52+684*a;
     g.fillStyle='rgba(255,250,219,'+sin(a*PI)*.82+')';g.fillRect(round(xx),round(yy),round(3+5*absSin(t*3+i)),4);
    }
  }
  if(raining&&night<.99){
    g.globalAlpha=1-night;g.fillStyle='#35547609';g.fillRect(0,0,W,H);
    const m=s.prefs.calm?50:200;
    g.strokeStyle='rgba(213,244,255,.43)';g.lineWidth=1.9;g.beginPath();
    for(let i=0;i<m;i++){
     const x=((hash(i+15)*1900-t*127)%1900+1900)%1900-66;
     const y=(hash(i+39)*998+t*(625+181*hash(i)))%998-29;
     g.moveTo(x,y);g.lineTo(x-3,y+14);
    }
    g.stroke();g.globalAlpha=1;
  }else if(night>.05){
   for(let i=0;i<24;i++){
    const x=145+hash(i*9+42)*1451+18*cos(t*1.6+i),y=337+hash(i*8+70)*399+13*sin(t*1.5+i);
    const br=(.5+.49*sin(i*321+t*1.96))*night;
    glow(x,y,13,'235,248,83',br*.6);fleck(x,y,2.4,br,'#ffff9f');
   }
  }
  for(const f of effects){
   f.age+=dt;const a=f.age,q=a/f.limit;
   if(q>=1)continue;
   const alpha=1-fade((q-.6)*2.5);
   if(f.kind==='gain'){
    const y=f.y-86-34*Math.sqrt(q);
    g.font='800 25px system-ui, sans-serif';g.textAlign='center';g.textBaseline='middle';
    const w=g.measureText(f.label).width;
    g.lineWidth=6;g.lineJoin='round';g.strokeStyle='#52260d';g.fillStyle='#fff6c1';g.globalAlpha=alpha;
    g.strokeText(f.label,f.x+14,y);g.fillText(f.label,f.x+14,y);
    sprite(f.icon,f.x-w/2-7,y,30,0,alpha);g.globalAlpha=1;
   }else{
    const x=f.x+f.vx*a,y=f.y+f.vy*a+(f.kind==='pet'?0:180*a*a);
    if(f.kind==='water')sprite('drop',x,y,6+f.j%3*2,0,alpha);
    else if(f.kind==='pet')sprite('heart',x,y,12,0,alpha);
    else if(f.kind==='sickle')fleck(x,y,5,alpha,'#fff592');
    else {g.globalAlpha=alpha;g.fillStyle=f.j%2?'#895326':'#deb074';g.fillRect(round(x),round(y),6,6);g.globalAlpha=1}
   }
  }
  effects=effects.filter(f=>f.age<f.limit);
 }
 function draw(s,v,t,dt){
  world(s,t,dt);land(s,t);
  for(const it of v.queue||[])if(it.type==='plot'){const p=plots[it.i];g.fillStyle='#fff4ab';g.fillRect(p.x-4,p.y+21,8,6)}
  if(v.focus?.type==='plot')frameAt(plots[v.focus.i],t);
  const overPet=s.hero.y>647;
  if(overPet)pet(s,t,v.pet);
  hero(s,v,t);
  if(!overPet)pet(s,t,v.pet);
  air(s,t,dt);
 }
 return {draw,fx,celebrate,clear(){effects=[];fireworks=[];showUntil=0;lowLast=null}};
}
