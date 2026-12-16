import {goalFor} from './net/demolition.js';
import {startBag,resetAction,manage,nearbyPack,takePack,tickAction,tickOrbs,triggerTool,interrupt} from './inventory.js';
import {LEAN,leanLimit,ledge,ceiling,startClimb,climbFrame} from './traversal.js';
import {SPAWN,gate,stations,mods,models,specs,solidAt,supportAt,clear,worldRay,surfaceAt} from './layout.js';
import {clamp,mix,step,damp,wrap,random,TAU,planar,dist,v3,facing,targetYaw} from './math.js';
import {field} from './nav.js';
export {fmtTime as clock} from './math.js';
const {PI,sin,cos,min,max,abs,hypot,atan2,sqrt,round}=Math;
export const levels=[
 {name:'剧情',desc:'敌人反应较慢，恢复更快',damage:.51,hp:.79,delay:1.39,aim:1.73,regen:2.8},
 {name:'标准',desc:'利用掩体，分区推进',damage:1,hp:1,delay:1,aim:1,regen:4},
 {name:'老兵',desc:'敌方出手更快，容错更低',damage:1.47,hp:1.14,delay:.79,aim:.58,regen:5.15}
];
export const platoon=[
 // x,z,appearance,initial heading,patrol amplitude,zone
 [-2.73,21.71,0,2.54,1.11,0],[3.12,20.17,1,-.76,.96,0],[.046,13.28,2,.44,.53,0],[1.24,6.26,0,-.19,1.04,0],
 [-8.01,8.27,1,.21,1.6,1],[-12.71,15.18,0,1.16,1.12,1],[-16.04,11.74,1,-1.04,1.39,1],[-17.63,.92,0,-.37,1.44,1],
 [-12.43,-3.12,2,.18,1.14,1],[-18.55,-6.91,1,-.57,.8,1],[-11.46,-10.1,0,.97,.91,1],
 [11.39,18.87,1,-.88,1.21,2],[8.41,8.88,0,-1.92,1.42,2],[14.3,2.82,1,-1.76,.99,2],[6.14,-3.91,2,.39,1.09,2],
 [17.84,-4.6,1,2.78,.97,2],[14.38,-13.12,2,-.21,.83,2],[20.97,-11.59,0,-.91,1.31,2],
 [-5.92,-.073,0,.721,1.32,0],[2.94,-5.48,1,-.52,.85,0],[-.03,-12.28,0,1.965,1.26,0],
 [-18.35,-32.89,1,1.2,1.08,1],[-9.13,-28.14,0,-.74,.91,1],[.74,-28.39,0,.15,1.31,1],[12.35,-32.94,1,.97,1.31,1],
 [24.82,12.27,0,-.6,1.18,2],[35.59,9.24,1,1.93,.85,2],[31.3,.95,2,.55,1.13,2],[25.12,-8.43,1,-1.06,1.07,2],
 [29.3,-11.96,0,.81,1.1,2],[26.6,-24.97,2,.36,1.27,2],[28.75,-31.46,1,.67,.99,2],[36.49,-26.48,0,-2.73,1.16,2]
];
export const backup=[[-4.74,-12.21,0,-.29,1,0],[9.21,-13.81,1,1,1,0],[-.43,-1.531,1,2,1,0]];
export const escort=[[.15,9.54,3,PI,1,3],[-4.67,3.23,2,-PI*.7,1.3,3],[3.32,11.66,1,PI*.8,1,3],[-5.11,15.181,0,PI*.82,1,3],[2.48,18.79,0,.68,1,3]];
export class Mission{
 constructor(level=1,emit=()=>{},first=0){
  this.level=level;this.lvl=levels[level];this.emit=emit;
  this.rng=random(204917);this.time=0;this.state='live';this.flags=[false,false];this.order=[];
  this.owned=Array(6).fill(false);this.gear=[-1,-1,-1];this.kind=first;this.stat=specs(this.gear,this.kind);
  this.foes=[];this.nextID=0;this.boss=null;this.extractionAt=0;this.path=field();this.navTime=0;
  this.track=-1;this.score={casts:0,hits:0,kills:0,deaths:0,critical:0,streak:0};this.combat=0;this.touched=false;
  this.lastKill=-100;this.lastThreat=-15;this.chain=0;this.noise=0;this.lastCall=-15;
  this.ammo=models.map(a=>({count:a.cap,reserve:a.spare}));
  this.p={};startBag(this);this.resetPlayer();
  platoon.forEach(args=>this.spawn(...args))
 }
 resetPlayer(){
  const i=this.order.at(-1),p=this.p;
  resetAction(p);this.orbs.length=0;
  let {x,z}=i===undefined?SPAWN:i===0?{x:-17.8,z:-7.21}:{x:28.43,z:-32.43};
  if(this.boss?.dead){x=0;z=15.481}
  const cooldown=this.time>0?3.48:1.1;
  Object.assign(p,{x,z,y:0,eye:1.631,vx:0,vz:0,vy:0,yaw:x===0?(this.boss?.dead?PI:0):x<0?-2.15:2.17,pitch:x===0?-.012:-.029,hp:100,
   cd:0,reload:0,hurt:0,safe:cooldown,aim:0,run:0,step:0,pace:.28,speed:0,bob:0,jump:0,grounded:true,climb:null,settle:0,low:false,crouch:0,lean:0,vertical:0,offset:0,
   lift:0,side:0,liftV:0,sideV:0,swap:0,change:null,heat:0,combo:0,last:-50,breath:0,dip:0,land:0,shove:0});
  this.sync()
 }
 get phase(){return this.boss?.dead?2:this.order.length===2?1:0}
 get eye(){
  let p=this.p,k=p.lean*LEAN;
  return v3(p.x+cos(p.yaw)*k,p.eye,p.z-sin(p.yaw)*k)
 }
 get view(){let p=this.p;return {yaw:p.yaw+p.side,pitch:clamp(p.pitch+p.lift,-1.46,1.46)}}
 get progress(){return this.order.length}
 get remaining(){return this.foes.reduce((n,e)=>n+(e.dead?0:1),0)}
 manage(cmd,a,b){return manage(this,cmd,a,b)}
 cycle(direction=1){
  if(this.p.tool)return this.manage('tool',0);
  return this.select((this.kind+models.length+direction)%models.length)
 }
 get rounds(){return this.ammo[this.kind]}
 sync(){
  this.stat=specs(this.gear,this.kind);this.p.charge=this.rounds.count;this.p.reserve=this.rounds.reserve;
 }
 spawn(x,z,kind,yaw,wander,zone){
  let hp=round([92,96,134,392][kind]*this.lvl.hp);
  if(solidAt(x,0,z,.307)){
   let found=false;
   for(let j=1;j<=12&&!found;j++)for(let i=0;i<12;i++){
    let X=x+j*.17*sin(i*.524),Z=z+j*.17*cos(i*.524);
    if(!solidAt(X,0,Z,.337)){x=X;z=Z;found=true;break}
   }
  }
  let id=this.nextID++;
  let e={id,x,z,y:0,hx:x,hz:z,kind,big:kind===3,yaw,wander,zone,hp,maxHP:hp,phase:this.rng()*TAU,seed:this.rng()*TAU,
   vx:0,vz:0,ready:0,walk:0,crouch:0,lit:0,flash:0,stun:0,dir:1,down:0,dead:false,active:false,sight:false,seen:0,memory:0,
   cd:1.05+this.rng()*.96,decide:.1*this.rng(),burst:0,tx:x,tz:z,hold:0,elevation:0,born:this.time};
  this.foes.push(e);return e
 }
 install(slot,id){
  if(!Number.isInteger(slot)||slot<0||slot>2||id!==-1&&(!this.owned[id]||mods[id].slot!==slot))return false;
  const old=this.stat;this.gear[slot]=id;this.sync();
  const p=this.p;
  for(let [i,round] of this.ammo.entries()){
   const cap=specs(this.gear,i).cap;
   let diff=cap-round.count;
   if(diff<0||old.cap<this.stat.cap&&diff===this.stat.cap-old.cap){let n=min(round.reserve,diff);round.count+=n;round.reserve-=n}
  }
  if(p.reload>0)p.reload*=this.stat.refill/old.refill;
  this.sync();this.emit({type:'install',id,slot});return true
 }
 select(kind,instant=false){
  const p=this.p;
  if(p.climb||p.action||!models[kind]||p.swap>0||this.state!=='live')return false;
  if(kind===this.kind)return p.tool?this.manage('tool',0):false;
  p.tool=0;
  p.reload=0;p.aim=0;
  if(instant){this.kind=kind;this.sync();this.emit({type:'install',id:-1,slot:-1});return true}
  p.change=kind;p.swap=.436;p.combo=0;this.emit({type:'swap',kind});return true
 }
 nearby(){
  let p=this.p,near=null,range=2.62;if(p.climb)return null;
  if(this.net?.core)return goalFor(this.net.core,p,this.net.team,this.net.self,this.eye)||nearbyPack(this);
  const relay=this.net?.beacon;
  if(relay&&planar(p,relay)<2.64&&Math.abs(p.y)<1.7&&clear(this.eye,v3(relay.x,1.08,relay.z),.25))
   return {kind:'relay',o:relay,d:planar(p,relay)};
  const consider=(o,kind,id,y)=>{
   const d=planar(p,o);if(d>range||abs(p.y)>1.7)return;
   if(!clear(this.eye,v3(o.x,y,o.z),.36,kind==='loot'?'loot':'station'))return;
   near={kind,id,o,d};range=d
  };
  mods.forEach((m,i)=>{if(!this.owned[i])consider(m,'loot',i,.68)});
  if(!this.net?.beacon)stations.forEach((s,i)=>{if(!this.flags[i])consider(s,'station',i,1.17)});
  if(this.phase===2)consider(gate,'gate',0,1.53);
  const pack=nearbyPack(this);
  if(pack&&(!near||near.kind==='loot'&&pack.d<near.d))return pack;
  return near
 }
 interact(){
  if(this.state!=='live'||this.p.climb||this.p.action)return;
  const n=this.nearby();
  if(!n){this.emit({type:'message',text:this.phase===2?'到码头尽头登艇':this.phase===1?'找到赤鹫军首领洛昆':'靠近补给、情报桌或配件箱再互动'});return}
  const {kind,id}=n;
  if(kind==='pack')return takePack(this,n.o);
  if(kind==='loot'){
   this.owned[id]=true;if(this.track===id)this.track=-1;this.emit({type:'loot',id});return
  }
  if(kind==='gate'){
   this.state='won';this.emit({type:'win'});return
  }
  this.flags[id]=true;this.order.push(id);
  const p=this.p;
  p.hp=100;p.safe=2.15;p.hurt=0;p.reload=0;
  for(let [i,a] of this.ammo.entries()){
   let max=specs(this.gear,i).cap;a.count=max;a.reserve=id===1?models[i].spare:min(models[i].spare,a.reserve+max)
  }
  this.sync();
  for(let args of (this.progress===1?backup:escort)){
   let e=this.spawn(...args);
   if(e.big)this.boss=e;
   e.cd=2.98+this.rng()*.54;e.active=true;e.memory=4.62
  }
  this.emit({type:'station',id,progress:this.progress})
 }
 reload(){
  const p=this.p;if(this.state!=='live'||p.tool||p.action||p.climb||p.reload>0||p.swap||p.charge>=this.stat.cap)return false;
  if(this.rounds.reserve===0){
   if(!p.charge&&p.cd<=0){
    const next=this.ammo.map((_,i)=>(this.kind+1+i)%models.length)
     .find(i=>this.ammo[i].count+this.ammo[i].reserve>0);
    if(next!==undefined)this.select(next);
    else {this.rounds.reserve=this.stat.cap;this.sync();this.emit({type:'message',text:'后勤补给已送达'})}
   }else if(p.charge)this.emit({type:'message',text:'备用弹药已用完'});
   return false
  }
  p.reload=this.stat.refill;this.emit({type:'reload',duration:p.reload});return true
 }
 climbHint(){return this.state==='live'&&!this.p.action?ledge(this.p,this.foes):null}
 jump(){
  const p=this.p;if(!p.grounded||this.state!=='live'||p.action)return;
  const c=this.climbHint();
  if(c){startClimb(p,c,this.emit);this.touched=true;return}
  p.low=false;p.vy=5.83;p.grounded=false;p.jump=.25;this.emit({type:'jump'})
 }
 move(dt,input){
  const p=this.p,{mx=0,mz=0,aim=false,fire=false,run=false,lean=0}=input;
  if(p.climb){climbFrame(p,dt,this.emit);return}
  const want=aim&&!p.tool&&!p.action&&p.reload<=0&&p.swap<=0;
  const sprint=run&&mz>0&&!p.action&&!aim&&!fire&&p.reload<=0&&!p.swap&&!lean&&p.cd<=0;
  if(sprint)p.low=false;
  p.run=damp(p.run,sprint?1:0,sprint?8.5:16,dt);p.crouch=damp(p.crouch,p.low?1:0,15.3,dt);
  p.aim=clamp(p.aim+(want?1:-1)*dt*this.stat.handling*(want?5.32:6.63));
  const len=max(1,hypot(mx,mz)),speed=(sprint?6.65:p.low?2.03:aim?2.32:4.41)/len;
  let c=cos(p.yaw),s=sin(p.yaw);
  let sx=(c*mx-s*mz)*speed,sz=(-s*mx-c*mz)*speed;
  p.vx=damp(p.vx,sx,p.grounded?18:7.7,dt);p.vz=damp(p.vz,sz,p.grounded?18:7.7,dt);
  const oldX=p.x,oldZ=p.z;
  for(let a of ['x','z']){
   let x=p.x+(a==='x'?p.vx*dt:0),z=p.z+(a==='z'?p.vz*dt:0);
   if(!solidAt(x,p.y,z,.319)){
    let blocked=false;
    for(let e of this.foes)if(!e.dead&&p.y<1.31&&(x-e.x)**2+(z-e.z)**2<.475**2&&(x-e.x)**2+(z-e.z)**2<(p.x-e.x)**2+(p.z-e.z)**2){blocked=true;break}
    if(!blocked){p.x=x;p.z=z}
   }else if(a==='x')p.vx=0;else p.vz=0
  }
  const floor=supportAt(p.x,p.y,p.z);
  if(p.grounded&&p.y>floor+.06)p.grounded=false;
  if(!p.grounded){
   p.vy-=18.45*dt;
   if(p.vy>0){let cap=ceiling(p);if(p.y+p.vy*dt>cap){p.y=cap;p.vy=0}}
   p.y+=p.vy*dt;
   if(p.y<=floor){if(p.vy<-3.2){p.land=.19;p.pace=0;this.emit({type:'land',impact:Math.abs(p.vy),ground:surfaceAt({...p,y:floor})})}p.grounded=true;p.vy=0;p.y=floor}
  }else p.y=floor;
  const travel=hypot(p.x-oldX,p.z-oldZ);
  p.speed=dt>0?travel/dt:0;
  if(p.grounded&&p.speed>.16){
   const stride=mix(p.low?.94:1.52,1.93,p.run);
   p.step+=PI*travel/stride;
   p.pace+=travel/stride;
   if(p.pace>=1){
    p.pace-=1;
    this.emit({type:'step',ground:surfaceAt(p),speed:p.speed,run:p.run,quiet:p.low})
   }
  }else if(!p.grounded||p.speed<.07)p.pace=.28;
  p.bob=damp(p.bob,p.grounded?min(1,p.speed/4.21):0,14,dt);
  p.dip=sin(clamp(p.land/.19)*PI);
  p.eye=p.y+1.633-.695*p.crouch-.046*p.dip+(.019+.012*p.run)*cos(p.step*2)*p.bob*(1-.77*p.aim)*this.stat.steady;
  const test=damp(p.lean,lean,14.8,dt);
  p.lean=leanLimit(p,test);
  if(!this.touched&&planar(p,SPAWN)>2.23)this.touched=true
 }
 pickRay(yaw,pitch,assist=1){
  const a=this.eye,d=facing(yaw,pitch);
  const info={};let distance=worldRay(a.x,a.y,a.z,d.x,d.y,d.z,111,'',info),target=null,critical=false;
  for(const e of this.foes){
   if(e.dead||e.friendly||e.protected)continue;
   let x=e.x-a.x,z=e.z-a.z,depth=x*d.x+z*d.z;
   if(depth<-.15||depth>distance+.5||abs(x*d.z-z*d.x)>.61)continue;
   let scale=e.big?1.096:e.kind===2?1.045:1;
   let crouch=e.crouch*.335,breath=e.walk*.053+e.stun*.145;
   const pad=min(.198,.0046*depth)*this.lvl.aim*assist+.017;
   // Small overlapping volumes follow the animation, including a lowered stance.
   for(let [h,r,head] of [[1.596,.145,true],[1.377,.228,false],[1.16,.228,false],[.941,.201,false],[.724,.196,false],[.52,.196,false],[.32,.186,false],[.144,.176,false]]){
    let y=(e.y||0)+(h-(crouch+breath)*min(1,h/.96))*scale-a.y,t=depth+y*d.y;
    let R=r*scale+pad;
    if(t<0||t-R>distance)continue;
    let lateral=max(0,x*x+y*y+z*z-t*t);
    if(lateral>R*R)continue;
    const entry=max(0,t-sqrt(R*R-lateral));
    if(entry<distance){distance=entry;target=e;critical=head}
   }
  }
  return {target,critical,end:v3(a.x+distance*d.x,a.y+distance*d.y,a.z+distance*d.z),dir:d,dist:distance,surface:target?'actor':info.surface,normal:info.normal,block:info.block}
 }
 fire(input={}){
  const p=this.p,st=this.stat,t=this.time;
  if(p.cd>0||p.reload>0||p.swap>0||p.waitRelease||p.action||this.state!=='live')return;
  if(p.tool){triggerTool(this);return}
  if(!p.charge){this.reload();return}
  // Immediate response at press. A running character settles before the next round.
  p.run=min(p.run,.19);p.cd=1/st.rate;this.rounds.count--;this.sync();this.score.casts++;
  this.touched=true;this.noise=1.38;
  if(t-p.last>.28)p.combo=0;
  let first=p.combo===0;
  let fuzz=(.0011+.0019*p.heat+.0032*p.bob)*st.steady*(1-.83*p.aim);
  const view=this.view;
  let ray=this.pickRay(view.yaw+(first?0:this.rng()-.5)*fuzz,view.pitch+(first?0:this.rng()-.5)*fuzz,input.touch?1.56:1);
  p.combo++;p.last=t;p.heat=clamp(p.heat+.198);
  const amplitude=st.kick*(1-.31*p.aim)*(1-.18*p.crouch);
  const dir=this.rng()-.5;
  p.liftV+=.72*amplitude*(1.05+.25*p.heat);p.sideV+=dir*.412*amplitude;
  p.lift+=.00279*amplitude;p.side+=.0018*dir;
  this.emit({type:'shot',...ray,kind:this.kind,first,dirRoll:dir,amp:amplitude,low:p.charge<=(st.scope?1:5),landed:!!ray.target});
  if(!ray.target)return;
  const e=ray.target;
  this.score.hits++;if(ray.critical)this.score.critical++;
  const amount=round(st.power*(ray.critical?(e.big?1.63:2.56):1));
  this.registerHit(e,ray.end,amount,ray.critical,dir,'shot')
 }
 registerHit(e,at,amount,critical,dir,source){
  const t=this.time;
  e.hp=max(0,e.hp-amount);e.stun=.237;e.seen=3.8;e.active=true;e.memory=5.2;e.dir=dir>=0?1:-1;
  e.cd=max(e.cd,e.big?.085:.218);e.burst=0;this.combat=4.37;
  let dead=e.hp<=0;
  if(dead){
   e.dead=true;e.down=t;e.flash=0;
   this.score.kills++;this.chain=t-this.lastKill<1.84?this.chain+1:1;this.lastKill=t;
   this.score.streak=max(this.score.streak,this.chain);
   if(this.score.kills%4===0)this.rounds.reserve=min(this.stat.spare,this.rounds.reserve+12);
   this.sync()
  }
  this.emit({type:'hit',at,foe:e,amount,critical,dead,chain:this.chain,source});
  if(dead&&e.big){
   if(this.p.hp>0){this.p.safe=1.74;this.p.hp=100}this.extractionAt=this.time+28;this.emit({type:'leader',foe:e})
  }
 }
 hurt(amount,foe){
  const p=this.p;if(p.safe>0||this.state!=='live')return;
  interrupt(this);amount=round(amount*this.lvl.damage);
  p.hp=max(0,p.hp-amount);p.hurt=this.lvl.regen;p.safe=.28;
  this.emit({type:'damage',amount,foe});
  if(p.hp<=0){p.climb=null;this.state='lost';this.score.deaths++;this.emit({type:'lost'})}
 }
 respawn(){
  if(this.state!=='lost')return;
  this.state='live';
  for(const e of this.foes)if(!e.dead){
   e.cd=2.64;e.burst=0;e.flash=0;e.active=false;e.memory=0;e.stun=0;e.seen=0;e.sight=false;e.ready=0;
   e.x=e.hx;e.z=e.hz;e.tx=e.x;e.tz=e.z
  }
  for(let [k,a] of this.ammo.entries()){a.count=specs(this.gear,k).cap;a.reserve=max(a.reserve,a.count*2)}
  this.lastThreat=this.time;this.combat=0;this.noise=0;this.touched=false;this.resetPlayer();
  this.emit({type:'resume'})
 }
 enemyTurn(e,dt,distance){
  let p=this.p,t=this.time;
  const high=e.big?1.526:e.kind===2?1.45:1.387;
  const eye=v3(e.x,high-e.crouch*.305,e.z);
  const canSee=distance<30&&clear(eye,this.eye);
  e.sight=canSee;
  let alarm=this.noise>0&&distance<14.5;
  if(!e.active&&this.touched&&(canSee&&distance<(p.crouch>.62?13.5:19.9)||alarm||e.big&&distance<26)){
   e.active=true;e.memory=3.38;
   e.cd=(.65+this.rng()*.892+(e.kind===2?.31:0))*this.lvl.delay;
   if(t-this.lastCall>5.35){this.lastCall=t;this.emit({type:'alert',foe:e})}
  }
  if(e.active&&canSee){e.memory=3.38;e.seen=2.47}
  if(distance>32||e.memory<=0&&distance>18&&!e.big){e.active=false}
  e.hold=max(0,e.hold-dt);
  const wave=t*.546+e.seed;
  if(!e.active){
   if(!this.touched&&this.progress===0){
    e.tx=e.hx+sin(t*.591+e.seed)*e.wander*.3;e.tz=e.hz-.351*sin(t*.667+e.seed);
    e.walking=.367
   }else{
    e.tx=e.hx+sin(wave)*e.wander;e.tz=e.hz+cos(wave)*e.wander*.87;e.walking=.68
   }
   e.dip=false;
  }else{
   if(canSee&&distance<18){
    if(e.hold<=0){
     let angle=atan2(p.x-e.x,p.z-e.z),s=sin(angle),c=cos(angle);
     let sidestep=Math.sign(sin(e.seed+e.id+floor(t*.431))||1)*(.84+1.47*this.rng());
     let close=clamp(distance-8,-1.39,2.41);
     e.tx=e.x+c*sidestep+s*close;e.tz=e.z-s*sidestep+c*close;
     e.hold=1.41+this.rng()*1.58;e.walking=e.big?1.67:1.15+this.rng()*.42;
     e.dip=!e.big&&this.rng()>.62&&distance>5.56
    }
   }else if(e.memory>0||distance<13.4||e.big){
    let v=this.path.toward(e.x,e.z);
    e.tx=v?.x??p.x;e.tz=v?.z??p.z;e.walking=e.big?1.68:2.09;e.hold=.178;e.dip=false
   }else{
    e.tx=e.hx;e.tz=e.hz;e.walking=.947;e.dip=false
   }
  }
 }
 enemyShot(e,distance){
  const p=this.p,contact=this.eye,start=v3(e.x,(e.big?1.514:1.386)-e.crouch*.32,e.z);
  if(!clear(start,contact))return;
  let chance=(e.big?.478:e.kind===1?.327:.388)*clamp(1.341-distance*.034,.56,1.28)*(1-p.run*.42-p.crouch*.113);
  let hit=p.safe<=0&&this.rng()<chance;
  let dx=contact.x-e.x,dz=contact.z-e.z,d=max(.1,hypot(dx,dz));
  let x=contact.x,y=contact.y-.061,z=contact.z;
  if(!hit){
   let k=(.56+this.rng()*1.46)*(this.rng()<.5?-1:1);
   x+=dz/d*k;y+=(this.rng()-.5)*1.29;z-=dx/d*k
  }
  const len=max(.05,hypot(x-start.x,y-start.y,z-start.z)),ax=(x-start.x)/len,ay=(y-start.y)/len,az=(z-start.z)/len;
  let info={surface:'air'};
  let l=worldRay(start.x,start.y,start.z,ax,ay,az,hit?len:len+16,'',info);
  if(l<len-.048)hit=false;
  e.flash=.113;e.seen=2.74;this.combat=4.2;
  this.emit({type:'enemy',foe:e,start,end:v3(start.x+l*ax,start.y+l*ay,start.z+l*az),hit,distance,...info});
  if(hit)this.hurt(e.big?17:e.kind===2?14:11,e)
 }
 updateFoe(e,dt){
  if(e.dead){e.stun=max(0,e.stun-dt);return}
  const p=this.p,t=this.time,d=planar(p,e);
  for(let k of ['stun','lit','flash','seen','memory','cd','hold'])e[k]=max(0,e[k]-dt);
  if(d>40&&!e.active)return;
  e.decide-=dt;
  if(e.decide<=0){
   e.decide=.108+this.rng()*.057;this.enemyTurn(e,dt,d)
  }
  let dist=hypot(e.tx-e.x,e.tz-e.z),spd=(e.walking||0)*min(1,dist*3.5);
  if(e.stun>.1||e.burst>0||e.dip&&e.hold<1.28)spd*=.13;
  let vx=spd*(e.tx-e.x)/max(.01,dist),vz=spd*(e.tz-e.z)/max(.01,dist);
  if(d<2&&this.touched){vx+=(e.x-p.x)/max(.38,d)*(2-d)*2.3;vz+=(e.z-p.z)/max(.38,d)*(2-d)*2.3}
  for(let o of this.foes){
   if(o===e||o.dead||abs(o.x-e.x)>.74||abs(o.z-e.z)>.74)continue;
   let u=planar(o,e);if(u>.001&&u<.74){vx+=(e.x-o.x)/u*(.74-u)*3.6;vz+=(e.z-o.z)/u*(.74-u)*3.6}
  }
  e.vx=damp(e.vx,vx,7.9,dt);e.vz=damp(e.vz,vz,7.9,dt);
  let x=e.x+e.vx*dt,z=e.z+e.vz*dt;
  if(!solidAt(x,0,e.z,.286)){e.x=x}else{e.vx=0;e.hold=0}
  if(!solidAt(e.x,0,z,.286)){e.z=z}else{e.vz=0;e.hold=0}
  let speed=hypot(e.vx,e.vz);
  e.walk=damp(e.walk,clamp(speed/1.49),9.8,dt);e.phase+=dt*(speed*4.44+.825);
  e.ready=damp(e.ready,e.active?1:.0,7,dt);
  e.crouch=damp(e.crouch,e.dip&&e.hold>.62&&e.hold<1.55?.91:0,7.48,dt);
  let face=atan2(p.x-e.x,p.z-e.z);
  if(!e.active){
   if(!this.touched&&this.progress===0)face=platoon[e.id][3]+.176*sin(e.phase*.46);
   else face=speed>.18?atan2(e.vx,e.vz):e.yaw
  }
  e.yaw+=wrap(face-e.yaw)*(1-Math.exp(-(e.active?7.83:3.23)*dt));
  e.elevation=atan2(1.407-e.crouch*.312-p.eye,d);
  if(!e.active||!e.sight||d>26||e.cd>0||e.stun>.064||abs(wrap(e.yaw-face))>.256||!this.touched)return;
  if(e.burst===0)e.burst=e.big?4:e.kind===1?2:3;
  this.enemyShot(e,d);e.burst--;
  e.cd=e.burst>0?.126+this.rng()*.031:((e.big?1.19:e.kind===2?1.93:2.24)+this.rng()*.76)*this.lvl.delay
 }
 stepPlayer(dt,input={}){
  if(this.state!=='live')return;
  this.time+=dt;const p=this.p;
  for(let key of ['cd','safe','hurt','jump','land','settle'])p[key]=max(0,p[key]-dt);
  this.combat=max(0,this.combat-dt);this.noise=max(0,this.noise-dt);
  if(this.extractionAt&&this.time>=this.extractionAt){this.extractionAt=0;if(planar(p,gate)>6)this.emit({type:'reminder'})}
  if(p.hurt===0&&p.action!==3)p.hp=min(100,p.hp+dt*(this.flags[0]?28:18));
  if(p.swap>0){
   p.swap=max(0,p.swap-dt);
   if(p.swap<.213&&p.change!==null){this.kind=p.change;p.change=null;this.sync()}
  }
  if(p.reload>0){
   p.reload-=dt;
   if(p.reload<=0){
    p.reload=0;const add=min(this.stat.cap-this.rounds.count,this.rounds.reserve);
    this.rounds.count+=add;this.rounds.reserve-=add;this.sync();this.emit({type:'ready'})
   }
  }else if(p.charge===0&&p.cd<=0&&!p.swap)this.reload();
  this.move(dt,input);
  if(!input.fire)p.waitRelease=false;
  tickAction(this,dt);
  p.heat=max(0,p.heat-dt*1.113);
  p.liftV+=(-p.lift*314-p.liftV*33)*dt;p.sideV+=(-p.side*378-p.sideV*31)*dt;
  p.lift=clamp(p.lift+p.liftV*dt,-.004,.055);p.side=clamp(p.side+p.sideV*dt,-.023,.023);
  if(input.fire&&!p.climb&&!p.settle)this.fire(input);
 }
 step(dt,input={}){
  if(this.state!=='live')return;
  this.stepPlayer(dt,input);tickOrbs(this,dt);
  this.navTime-=dt;
  if(this.navTime<=0){this.navTime=.282;this.path.refresh(this.p.x,this.p.z)}
  for(let e of this.foes){this.updateFoe(e,dt);if(this.state!=='live')break}
 }
 advance(dt,input={}){
  let n=Math.ceil(dt*120);for(let i=0;i<n&&this.state==='live';i++)this.step(dt/n,input)
 }
}
const floor=Math.floor;
