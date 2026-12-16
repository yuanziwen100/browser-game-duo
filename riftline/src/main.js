import {length,sample,curve,pads} from './track.js';
import {createAudio} from './sound.js';
import {createRace} from './race.js';
import {stage} from './stage.js';
const $=id=>document.getElementById(id),audio=createAudio(),keys=new Set(),cfg={view:'chase',quality:'normal',mute:false,level:'normal',best:0};
try{Object.assign(cfg,JSON.parse(localStorage.getItem('riftline.single.v1'))||{})}catch{}
function save(){try{localStorage.setItem('riftline.single.v1',JSON.stringify(cfg))}catch{}}
let state='menu',back='race',world,race,tm=0,left=0,acc=0,prev=0,toast=0,dirty=false,count=0;
const fmt=t=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':')+'.'+String(Math.floor(t*1000)%1000).padStart(3,'0');
const mode=name=>{state=name;audio.setMode(name)};
const views={chase:'近距离跟随',far:'远距离跟随',nose:'第一视角'};
const clear=()=>{keys.clear();document.querySelectorAll('.down').forEach(b=>b.classList.remove('down'))};
function openPanel(title,html,actions){
 $('overlay').hidden=false;$('topic').textContent=title;$('details').innerHTML=html;$('buttons').replaceChildren();
 for(let i=0;i<actions.length;i++){
  const [label,fn]=actions[i],b=document.createElement('button');b.textContent=label;if(!i)b.className='primary';
  b.onclick=()=>{audio.event('select');fn()};$('buttons').append(b);
 }
 $('buttons').firstChild.focus({preventScroll:true});
}
const pair=(a,b)=>'<div class="pair"><span>'+a+'</span><b>'+b+'</b></div>';
function menu(){
 clear();mode('menu');$('overlay').hidden=$('loading').hidden=$('hud').hidden=$('pause').hidden=true;
 $('cover').hidden=$('menu').hidden=false;$('best').textContent=cfg.best?fmt(cfg.best):'--:--.---';
}
function mute(){audio.setMuted(cfg.mute);$('mute').classList.toggle('on',cfg.mute);$('mute').title=cfg.mute?'开启声音 (M)':'静音 (M)'}
$('mute').onclick=()=>{cfg.mute=!cfg.mute;mute();save()};
$('full').hidden=!document.fullscreenEnabled;
$('full').onclick=()=>{(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>{})};
$('help').onclick=()=>{
 audio.event('select');
 openPanel('驾驶说明',pair('向左 / 向右','A D　或　← →')+pair('冲刺','按住空格')+pair('刹车','S　或　↓')+pair('切换视角 / 暂停','C　/　Esc')+pair('重新发车 / 静音','R　/　M')+'<p>自动给油。沿潮汐港跑完一圈，争取第一个冲线。压过青色箭头能加速并补充能量。擦碰护栏会减速，弯道上提早向内转。</p>',[['开始比赛',start],['返回',menu]]);
};
$('settings').onclick=()=>{
 audio.event('select');
 const fields=[['level','对手难度',{easy:'新手',normal:'普通',hard:'挑战'}],['quality','画面质量',{low:'流畅',normal:'均衡',high:'精细'}],['view','驾驶视角',views]];
 openPanel('设置',fields.map(([id,title])=>'<div class="pair"><span>'+title+'</span><button id="opt'+id+'"></button></div>').join('')+'<p>点选右侧选项即可切换。如果画面卡顿，可以选择「流畅」。</p>',[['返回',menu]]);
 for(const [id,,options] of fields){
  const b=$('opt'+id),values=Object.keys(options);b.textContent=options[cfg[id]]+'　›';
  b.onclick=()=>{cfg[id]=values[(values.indexOf(cfg[id])+1)%values.length];b.textContent=options[cfg[id]]+'　›';audio.event('select');save()};
 }
};
function notify(name,arg){
 audio.event(name);
 if(name==='hit')world.hit(race.cars[0],arg);
 if(name==='pad')notice('能量补充');
 if(name==='pass')notice('超越成功');
}
function notice(s){$('note').textContent=s;toast=1.1}
function pause(){
 if(state!=='race'&&state!=='countdown')return;
 back=state;mode('paused');clear();
 openPanel('比赛暂停',pair('当前用时',fmt(race.time))+pair('赛程',Math.floor(race.cars[0].s/length*100)+'%')+'<p>A / D 转向　·　空格冲刺　·　S 刹车　·　C 切换视角</p>',[['继续',resume],['重跑',start],['退出',menu]]);
}
function resume(){$('overlay').hidden=true;mode(back);prev=performance.now();dirty=true}
$('pause').onclick=pause;
async function start(){
 if(state==='loading')return;
 clear();$('overlay').hidden=true;$('loading').hidden=false;state='loading';audio.unlock();audio.event('select');
 try{
  if(!world)world=await stage($('world'),cfg.quality);
  world.reset();world.resize(cfg.quality);
  race=createRace(length,curve,pads,cfg.level,notify);
  left=3;acc=tm=toast=0;count=3;$('note').textContent='';$('count').textContent='3';
  world.draw(race,0,.016,cfg.view,1);
  $('menu').hidden=$('cover').hidden=$('loading').hidden=true;$('hud').hidden=$('pause').hidden=false;
  $('hint').hidden=false;mode('countdown');audio.event('count');prev=performance.now();update();
  if(document.hidden)pause();
 }catch(e){
  console.error(e);$('loading').hidden=true;mode('menu');
  openPanel('无法启动画面','<p>请在启用硬件加速的新版 Chrome 或 Safari 中打开此文件。</p>',[['返回',menu]]);
 }
}
$('start').onclick=start;
function finish(){
 mode('finish');audio.event('finish');clear();
 const t=race.cars[0].finishTime,pb=!cfg.best||t<cfg.best;if(pb){cfg.best=t;save()}
 $('hud').hidden=$('pause').hidden=true;
 openPanel(race.rank===1?'冠军　/　01':'完赛　/　第 '+race.rank+' 名',pair('潮汐港　·　单圈',(length/1000).toFixed(2)+' 公里')+pair('本圈用时','<time>'+fmt(t)+'</time>')+pair(pb?'个人新纪录':'最佳用时','<time>'+fmt(cfg.best)+'</time>'),[['再跑一圈',start],['返回主菜单',menu]]);
}
const map=$('mini').getContext('2d'),route=new Path2D();
function xy(s){const v=sample(s).pos;return [29+v.x*.19,20+(v.z+1475)*.17]}
for(let i=0;i<=256;i++){const p=xy(i*length/256);if(i)route.lineTo(...p);else route.moveTo(...p)}
function update(){
 const c=race.cars[0];$('timer').textContent=fmt(race.time);$('rank').textContent=race.rank;
 $('distance').style.transform='scaleX('+c.s/length+')';$('km').textContent='距终点 '+((length-c.s)/1000).toFixed(2)+' km';
 $('speed').textContent=Math.round(c.v*3.6);$('fuel').style.transform='scaleX('+c.energy+')';
 $('power').textContent=(c.boost>.4?'冲刺中':c.empty?'充能中':'冲刺能量')+'　'+Math.round(c.energy*100)+'%';
 $('hint').hidden=race.time>3.5;
 map.clearRect(0,0,300,370);map.lineWidth=15;map.strokeStyle='#060b1b8f';map.stroke(route);map.lineWidth=5;map.strokeStyle='#ffffffe0';map.stroke(route);
 for(let i=5;i>=0;i--){const [x,y]=xy(race.cars[i].s);map.beginPath();map.arc(x,y,i?6:11,0,2*Math.PI);map.fillStyle=i?'#fff':'#dcff13';map.lineWidth=3;map.strokeStyle='#0a131a';map.stroke();map.fill()}
}
window.addEventListener('pointerdown',()=>audio.unlock(),{capture:true});
for(const b of document.querySelectorAll('[data-key]')){
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);b.classList.add('down');keys.add(b.dataset.key)};
 b.onlostpointercapture=()=>{b.classList.remove('down');keys.delete(b.dataset.key)};
}
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey)return;
 audio.unlock();const k=e.code;
 if(['Space','ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(k)&&state!=='menu')e.preventDefault();
 if(e.repeat)return;
 if(k==='Escape'||k==='KeyP'){
  if(state==='paused')resume();else if(state==='race'||state==='countdown')pause();else if(state!=='loading')menu();
  return;
 }
 if(k==='KeyM')$('mute').click();
 if(k==='KeyR'&&!['loading','menu'].includes(state)){start();return}
 if(k==='Enter'&&$('overlay').hidden&&state==='menu'&&document.activeElement.tagName!=='BUTTON'){e.preventDefault();start();return}
 if(['race','countdown'].includes(state)){
  if(k==='KeyC'){const v=Object.keys(views);cfg.view=v[(v.indexOf(cfg.view)+1)%v.length];notice(views[cfg.view]);save()}
  keys.add(k);
 }
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',()=>{clear();pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();audio.setMode('paused')}else audio.setMode(state==='loading'?'menu':state)});
addEventListener('resize',()=>{if(world){world.resize(cfg.quality);dirty=true}});
$('world').addEventListener('webglcontextlost',e=>{e.preventDefault();pause()});
$('world').addEventListener('webglcontextrestored',()=>{dirty=true});
function loop(now){
 const dt=Math.min(.125,Math.max(0,(now-prev)/1000));prev=now;
 const active=state==='countdown'||state==='race';
 if(active){
  tm+=dt;toast-=dt;if(toast<=0)$('note').textContent='';
  if(state==='countdown'){
   left-=dt;const num=Math.max(0,Math.ceil(left));
   if(count!==num){count=num;$('count').textContent=num||'出发';
    if(!num){mode('race');audio.event('go')}else audio.event('count');
   }
  }else{
   if(race.time>.66)$('count').textContent='';
   const steer=+(keys.has('ArrowRight')||keys.has('KeyD')) - +(keys.has('ArrowLeft')||keys.has('KeyA'));
   const ctl={gas:true,steer,boost:keys.has('Space')||keys.has('ShiftLeft'),brake:keys.has('KeyS')||keys.has('ArrowDown')};
   acc+=dt;
   while(acc>=1/120&&!race.finished){race.step(1/120,ctl);acc-=1/120}
  }
  update();
 }
 if(world&&race&&(active||dirty)&&state!=='menu'){
  world.draw(race,tm,dt,cfg.view,Math.max(0,(left-1.2)/1.8));dirty=false;
  if(state==='race'&&race.finished)finish();
 }
 const car=race?.cars[0];
 audio.tick(dt,active?car.v/147:0,active?car.boost:0,active?car.steer:0);
 requestAnimationFrame(loop);
}
mute();menu();requestAnimationFrame(loop);
