import {SPAWN,gate,stations,mods,specs,ground,supportAt,solidAt,worldRay,clear,clamp,random} from './layout.js';
const {PI,sin,cos,min,max,abs,hypot}=Math;
export const levels=[
 {name:'漫游',desc:'伤害较低，留出时间探索',damage:.52,hp:.72,delay:1.32,aim:1.35},
 {name:'标准',desc:'需要躲开来袭的光球',damage:1,hp:1,delay:1,aim:1},
 {name:'极夜',desc:'棱体更强，蓄能更快',damage:1.35,hp:1.42,delay:.83,aim:.76}
];
// Scale recovery only. Difficulty also affects orb speed, and the warning has its own timer.
const FOE_RECOVERY_SCALE=.75;
const ORB_SPEED_SCALE=1.2;
const xyz=(x,y,z)=>({x,y,z});
const distance=(a,b)=>hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const planar=(a,b)=>hypot(a.x-b.x,a.z-b.z);
export const clock=t=>[Math.floor(t/60),Math.floor(t%60)].map(a=>('0'+a).slice(-2)).join(':');
export function face(yaw,pitch){return xyz(-sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch))}
export class Mission{
 constructor(level=1,emit=()=>{}){
  this.level=level;this.lvl=levels[level];this.emit=emit;
  this.rng=random(201402);this.time=0;this.state='live';this.flags=[false,false];this.order=[];
  this.owned=Array(6).fill(false);this.gear=[-1,-1,-1];this.stat=specs(this.gear);
  this.foes=[];this.orbs=[];this.fields=[];this.nextID=0;
  this.track=-1;this.score={casts:0,hits:0,kills:0,deaths:0};this.combat=0;this.touched=false;
  this.p={};this.resetPlayer();
  this.spawn(3.55,5.7,4.4,-1,'shard');this.spawn(-6.6,-4.5,4.3,-1,'shard');
  this.spawn(-4.25,9.5,2.7,-1,'wisp');
  this.spawn(8.22,2.7,3.1,-1,'wisp');
  this.spawn(1.48,-10.5,4.86,-1,'spire');
  for(let s of [-1,1]){
    const i=s<0?0:1;
    this.spawn(19.5*s,1.6,2.8,i,'shard');
    this.spawn(24.85*s,-5.3,2.36,i,'spire');
    this.spawn(24.1*s,5.21,3.66,i,'wisp');
    this.spawn(19.8*s,-5.12,4.84,i,'shard');
  }
  this.boss=this.spawn(0,-22.9,15.24,2,'eclipse');this.boss.awake=false;
 }
 resetPlayer(){
  const i=this.order.at(-1),p=this.p;
  let x=i===undefined?SPAWN.x:stations[i].x,z=i===undefined?SPAWN.z:-6.15;
  if(this.boss?.awake){x=0;z=11.75}
  const y=ground(x,z);
  Object.assign(p,{x,z,y,eye:y+1.68,vx:0,vz:0,vy:0,yaw:x===0?0:-Math.sign(-x)*1.28,pitch:.084,hp:100,shield:this.shieldMax,charge:this.stat.cap,
    cd:0,reload:0,hurt:0,safe:2.6,aim:0,dash:0,dx:0,dz:0,dashCD:0,step:0,speed:0,bob:0,jump:0,grounded:true});
 }
 get shieldMax(){return this.flags[0]?100:60}
 get dashMax(){return this.flags[1]?1.35:2.7}
 get phase(){return this.boss?.dead?2:this.order.length===2?1:0}
 get eye(){return xyz(this.p.x,this.p.eye,this.p.z)}
 get progress(){return this.order.length}
 spawn(x,z,h,sector,type){
  const big=type==='eclipse',spire=type==='spire',wisp=type==='wisp';
  const hp=Math.round((big?2350:spire?254:wisp?88:151)*this.lvl.hp);
  let e={id:this.nextID++,x,y:ground(x,z)+h,z,h,homeX:x,homeZ:z,sector,type,big,spire,wisp,hp,maxHP:hp,r:big?3.59:spire?1.08:wisp?.68:.83,
   awake:true,dead:false,active:false,phase:this.rng()*PI*2,cd:1+this.rng(),wind:0,lit:0,seen:0,slow:0,cycle:0,stage:0,focus:null};
  this.foes.push(e);return e;
 }
 guards(i){return this.foes.filter(e=>e.sector===i&&!e.dead).length}
 install(slot,id){
  if(slot<0||slot>2||id!==-1&&(!this.owned[id]||mods[id].slot!==slot))return false;
  this.gear[slot]=id;
  const old=this.stat;this.stat=specs(this.gear);
  const p=this.p;
  p.charge=min(this.stat.cap,p.charge+(this.stat.cap>old.cap&&p.charge===old.cap&&p.reload<=0?this.stat.cap-old.cap:0));
  if(p.reload>0)p.reload*=this.stat.refill/old.refill;
  this.emit({type:'install',id,slot});return true;
 }
 nearby(){
  let p=this.p, near=null,range=3.25;
  const consider=(o,kind,id,y)=>{
   const d=planar(p,o);if(d>range||Math.abs(p.y-ground(o.x,o.z))>2.2)return;
   if(!clear(this.eye,xyz(o.x,y,o.z),.55,kind==='loot'?'pedestal':'terminal'))return;
   near={kind,id,o,d};range=d;
  };
  mods.forEach((m,i)=>{if(!this.owned[i])consider(m,'loot',i,ground(m.x,m.z)+1.05)});
  stations.forEach((s,i)=>{if(!this.flags[i])consider(s,'station',i,ground(s.x,s.z)+1.6)});
  if(this.phase===2)consider(gate,'gate',0,1.6);
  return near;
 }
 interact(){
  if(this.state!=='live')return;
  const n=this.nearby();
  if(!n){this.emit({type:'message',text:this.phase===2?'靠近巨环下的光柱':this.phase===1?'击散巨环里的蚀心':'靠近发光的配件或信标'});return}
  const {kind,id}=n;
  if(kind==='loot'){
   this.owned[id]=true;if(this.track===id)this.track=-1;this.emit({type:'loot',id});return;
  }
  if(kind==='gate'){
   this.state='won';this.emit({type:'win'});return;
  }
  if(this.guards(id)){this.emit({type:'blocked',id});return}
  this.flags[id]=true;this.order.push(id);
  const p=this.p;
  p.shield=this.shieldMax;p.hp=100;p.safe=2.85;p.charge=this.stat.cap;p.reload=0;p.dashCD=0;
  this.orbs=[];this.fields=[];
  if(this.progress===1){
   let s=id===0?-1:1;
   for(const [x,z,h,type] of [[8*s,6,4.1,'wisp'],[-2,5,3.82,'shard'],[-7*s,-3,5.9,'wisp']]){
    let n=this.spawn(x,z,h,-1,type);n.cd=3.4;n.born=this.time;
   }
  }
  if(this.progress===2){
   Object.assign(this.boss,{awake:true,cd:4.5,active:true});
  }
  this.emit({type:'station',id,progress:this.progress});
 }
 reload(){
  const p=this.p;if(this.state!=='live'||p.reload>0||p.charge>=this.stat.cap)return false;
  p.reload=this.stat.refill;this.emit({type:'reload'});return true;
 }
 jump(){
  const p=this.p;if(!p.grounded||this.state!=='live')return;
  p.vy=9.12;p.grounded=false;p.jump=.2;this.emit({type:'jump'});
 }
 dash(mx=0,mz=0){
  const p=this.p;if(p.dashCD>0||this.state!=='live')return;
  if(!mx&&!mz)mz=1;
  const len=hypot(mx,mz);
  p.dx=(cos(p.yaw)*mx-sin(p.yaw)*mz)/len;p.dz=(-sin(p.yaw)*mx-cos(p.yaw)*mz)/len;
  p.dash=.182;p.dashCD=this.dashMax;p.safe=max(.245,p.safe);this.touched=true;
  this.emit({type:'dash'});
 }
 move(dt,input){
  const p=this.p,{mx=0,mz=0,aim=false}=input;
  const len=max(1,hypot(mx,mz)),speed=(aim?4.3:7.6)/len;
  const sx=(cos(p.yaw)*mx-sin(p.yaw)*mz)*speed,sz=(-sin(p.yaw)*mx-cos(p.yaw)*mz)*speed;
  let k=1-Math.exp(-dt*(p.grounded?20:10));
  p.vx+=(sx-p.vx)*k;p.vz+=(sz-p.vz)*k;
  const dx=p.dash>0?p.dx*29:p.vx,dz=p.dash>0?p.dz*29:p.vz;
  const prevY=p.y;
  for(let a of ['x','z']){
   let x=p.x+(a==='x'?dx*dt:0),z=p.z+(a==='z'?dz*dt:0);
   const floor=ground(x,z);
   if(!solidAt(x,max(floor,p.y),z)){p.x=x;p.z=z}
   else if(a==='x')p.vx=0;else p.vz=0;
  }
  const floor=supportAt(p.x,p.y,p.z);
  if(p.grounded&&p.y>floor+.21)p.grounded=false;
  if(!p.grounded){
   p.vy-=22*dt;p.y+=p.vy*dt;
   if(p.y<=floor){if(p.vy<-4.5)this.emit({type:'land'});p.grounded=true;p.vy=0;p.y=floor}
   else if(p.vy>0&&solidAt(p.x,p.y,p.z)){p.y=prevY;p.vy=0}
  }else p.y=floor;
  p.speed=hypot(p.vx,p.vz);
  let step=p.step;p.step+=p.speed*dt*1.98;
  if(p.grounded&&Math.floor(step/Math.PI)!==Math.floor(p.step/Math.PI))this.emit({type:'step'});
  p.bob+=((p.grounded?min(1,p.speed/7):0)-p.bob)*k;
  p.eye=p.y+1.68+.032*sin(p.step*2)*p.bob;
  p.aim+=((aim&&p.reload<=0?1:0)-p.aim)*(1-Math.exp(-dt*14));
  if(planar(p,SPAWN)>3.5)this.touched=true;
 }
 pickRay(yaw,pitch,assist=1){
  const p=this.p,a=this.eye,d=face(yaw,pitch);
  let dist=worldRay(a.x,a.y,a.z,d.x,d.y,d.z),hit=null;
  for(const e of this.foes){
   if(e.dead)continue;
   const x=e.x-p.x,y=e.y-p.eye,z=e.z-p.z,t=x*d.x+y*d.y+z*d.z;
   if(t<0||t>dist+e.r)continue;
   const radius=e.r+(e.big?0:min(.53,.018*t)*this.lvl.aim*assist);
   const lateral=max(0,x*x+y*y+z*z-t*t);
   if(lateral>radius*radius)continue;
   const entry=max(0,t-Math.sqrt(radius*radius-lateral));
   if(entry<dist){dist=entry;hit=e}
  }
  return {target:hit,end:xyz(a.x+dist*d.x,a.y+dist*d.y,a.z+dist*d.z),dist};
 }
 cast(){
  const p=this.p,st=this.stat;
  if(p.cd>0||p.reload>0||this.state!=='live')return;
  if(!p.charge){this.reload();return}
  this.touched=true;
  p.cd=1/st.rate;p.charge--;this.score.casts++;
  const paths=[],chain=[],offset=p.aim>.5?.022:.048;
  let landed=false;
  const shots=(st.count===3?[0,-1,1]:[0]).map(s=>this.pickRay(p.yaw+s*offset,p.pitch+abs(s)*.006));
  let jumps=new Set();
  for(let {target:e,end,dist} of shots){
   paths.push({end,dist,hit:!!e?.awake});
   if(!e||e.dead)continue;
   if(!e.awake){if(!this.warned||this.time-this.warned>4){this.warned=this.time;this.emit({type:'sealed'})}continue}
   landed=true;
   this.burn(e,st.power,end);
   if(this.gear[1]===2&&!jumps.has(e.id)){
    jumps.add(e.id);
    let n=this.foes.filter(o=>o!==e&&o.awake&&!o.dead&&distance(o,e)<13&&clear(e,o)).sort((a,b)=>distance(a,e)-distance(b,e))[0];
    if(n){chain.push({from:xyz(e.x,e.y,e.z),end:xyz(n.x,n.y,n.z)});this.burn(n,Math.round(st.intensity*.6),n)}
   }
  }
  if(landed)this.score.hits++;
  this.emit({type:'cast',paths,chain,landed,color:st.color,core:this.gear[0]});
 }
 burn(e,amount,pos){
  if(e.dead||!e.awake)return;
  if(e.trailUntil!==this.time+.35){
    const residual=e.trailUntil?clamp((e.trailUntil-this.time)/.26):0;
    e.prior=e.hp+((e.prior??e.hp)-e.hp)*residual;
  }
  e.trailUntil=this.time+.35;
  e.lit=.18;e.seen=3.2;
  e.impact=clamp(amount/50,.62,1.34);
  e.lean=clamp((pos.x-e.x)*cos(this.p.yaw)-(pos.z-e.z)*sin(this.p.yaw),-.89,.89)||.24;e.active=true;this.combat=4;e.hp=max(0,e.hp-amount);
  if(this.gear[1]===3)e.slow=2;
  this.emit({type:'hit',at:xyz(pos.x,pos.y,pos.z),foe:e,amount});
  if(e.hp===0){
   e.dead=true;e.wind=0;this.score.kills++;
   if(this.gear[2]===4){
    this.p.shield=min(this.shieldMax,this.p.shield+20);
    this.p.charge=min(this.stat.cap,this.p.charge+8);
   }
   if(e.big){
    this.orbs=[];this.fields=[];this.p.shield=this.shieldMax;
    for(const n of this.foes){if(!n.dead){n.dead=true;this.emit({type:'burst',foe:n})}}
   }
   this.emit({type:'destroy',foe:e});
  }
 }
 hurt(amount,source){
  const p=this.p;if(p.safe>0||p.dash>0||this.state!=='live')return;
  amount=Math.round(amount*this.lvl.damage);let hit=min(p.shield,amount);
  p.shield-=hit;p.hp=max(0,p.hp-(amount-hit));p.hurt=4.2;p.safe=.27;
  this.emit({type:'damage',amount,source});
  if(p.hp<=0){this.state='lost';this.score.deaths++;this.emit({type:'lost'})}
 }
 respawn(){
  if(this.state!=='lost')return;
  this.state='live';this.orbs=[];this.fields=[];
  for(const e of this.foes)if(!e.dead){e.cd=2.5;e.wind=0;e.active=e.big&&e.awake;e.lit=0;e.slow=0}
  this.combat=0;this.resetPlayer();this.emit({type:'resume'});
 }
 fireOrb(e,target,spread=0){
  const dx=target.x-e.x,dy=target.y-e.y,dz=target.z-e.z,l=max(1,hypot(dx,dy,dz));
  const v=ORB_SPEED_SCALE*(e.big?13.5:e.spire?11.9:e.wisp?13.1:10.4)/Math.sqrt(this.lvl.delay);
  this.orbs.push({id:this.nextID++,x:e.x,y:e.y,z:e.z,vx:v*(dx*cos(spread)-dz*sin(spread))/l,vy:v*dy/l,vz:v*(dz*cos(spread)+dx*sin(spread))/l,life:7,source:e,damage:e.big?31:e.spire?24:e.wisp?11:17});
  this.emit({type:'orb',foe:e});
 }
 updateFoe(e,dt){
  if(e.dead)return;
  e.lit=max(0,e.lit-dt);e.seen=max(0,e.seen-dt);e.slow=max(0,e.slow-dt);
  const p=this.p,eye=this.eye,rd=planar(p,e),t=this.time;
  const aiDT=dt*(e.slow>0?(e.big?.68:.36):1);
  e.phase+=aiDT*(e.big?.49:e.spire?.77:e.wisp?1.69:1.06);
  if(!e.awake){e.y=e.h+.32*sin(e.phase);return}
  if(e.big){
   e.z+=(-14.5-e.z)*min(1,.72*dt);e.x=sin(e.phase)*2.55;
   e.y+=(7.7+.82*sin(e.phase*1.55)-e.y)*min(1,dt*.67);
   if(e.stage<2&&e.hp<=e.maxHP*(e.stage===0?.69:.32)){
    e.stage++;const s=e.stage===1?-1:1;
    for(const [x,z,h,type] of [[s*7.5,-6,4.7,'shard'],[-s*6.5,-9,4.43,'wisp'],[-s*2,2,3.8,e.stage===1?'wisp':'spire']]){
      let n=this.spawn(x,z,h,3,type);n.active=true;n.cd=1.9;n.born=this.time;
    }
    this.emit({type:'surge',stage:e.stage});
   }
  }else{
   let x=e.homeX+(e.spire?.83:e.wisp?2.63:1.7)*sin(e.phase),z=e.homeZ+1.41*cos(e.phase*.71);
   if(e.active&&rd>12){
    x+=clamp((p.x-e.homeX)*.15,-2.8,2.8);z+=clamp((p.z-e.homeZ)*.28,-4,4);
   }
   let k=1-Math.exp(-aiDT*1.5);
   let nx=e.x+(x-e.x)*k,nz=e.z+(z-e.z)*k,ny=ground(nx,nz)+e.h+.55*sin(e.phase*1.45);
   if(!solidAt(nx,ny-.66,nz,.64,1.3)){e.x=nx;e.z=nz}
   e.y+=(ground(e.x,e.z)+e.h+.55*sin(e.phase*1.45)-e.y)*min(1,dt*5);
   if(!e.active&&this.touched&&(rd<(e.sector<0?23:18)||e.sector>=0&&planar(p,stations[e.sector]??gate)<10))e.active=true;
  }
  if(!e.active||(!e.big&&rd>35))return;
  if(e.wind>0){
   e.wind-=aiDT;
   if(e.wind<=0){
    e.wind=0;
    if(e.big&&e.cycle%2===0){
     let target=e.focus;
     this.fields.push({id:this.nextID++,x:target.x,y:ground(target.x,target.z)+.055,z:target.z,r:3.75+e.stage*.45,life:1.7,total:1.7,source:e});
     this.emit({type:'field',at:target});
    }else{
     this.fireOrb(e,e.focus);
     if(e.spire||e.big)for(let s of [-1,1])this.fireOrb(e,e.focus,s*(e.big?.16:.21));
     if(e.big&&e.stage>0)for(let s of [-1,1])this.fireOrb(e,e.focus,s*.33);
    }
    e.cd=(e.big?1.45-e.stage*.25:e.spire?3.3:e.wisp?3.2+this.rng():2.6+this.rng()*.8)*this.lvl.delay*FOE_RECOVERY_SCALE;
   }
  }else{
   e.cd=max(0,e.cd-aiDT);
   if(e.cd===0){
    let field=e.big&&((e.cycle+1)%2===0);
    if(!field&&!clear(e,eye)){
     if(e.big)e.cycle++;
     e.cd=.32;return;
    }
    e.cycle++;e.wind=e.big?.86:e.wisp?.56:.77;e.focus=xyz(p.x,p.y+1.08,p.z);
    this.combat=4;this.emit({type:'charge',foe:e});
   }
  }
 }
 updateHazards(dt){
  const p=this.p;
  for(let o of this.orbs){
   o.life-=dt;o.x+=o.vx*dt;o.y+=o.vy*dt;o.z+=o.vz*dt;
   if(o.y<ground(o.x,o.z)+.09||solidAt(o.x,o.y-.05,o.z,.095,.1)){o.life=0;this.emit({type:'splash',at:o});continue}
   if(hypot(p.x-o.x,p.z-o.z,max(0,abs(p.y+1-o.y)-.71))<.69){
    this.hurt(o.damage,o.source);o.life=0;this.emit({type:'splash',at:o});
   }
  }
  for(let f of this.fields){
   f.life-=dt;
   if(f.life<=0){
    if(planar(f,p)<f.r&&p.y-ground(p.x,p.z)<1.02)this.hurt(38,f.source);
    this.emit({type:'eruption',at:f});
   }
  }
  this.orbs=this.orbs.filter(o=>o.life>0);this.fields=this.fields.filter(f=>f.life>0);
 }
 step(dt,input={}){
  if(this.state!=='live')return;
  this.time+=dt;const p=this.p;
  for(let a of ['cd','hurt','dashCD','dash','jump','safe'])p[a]=max(0,p[a]-dt);
  this.combat=max(0,this.combat-dt);
  if(p.hurt===0)p.shield=min(this.shieldMax,p.shield+dt*16);
  if(p.reload>0){
   p.reload-=dt;if(p.reload<=0){p.reload=0;p.charge=this.stat.cap;this.emit({type:'ready'})}
  }else if(p.charge===0&&p.cd<=0)this.reload();
  this.move(dt,input);
  if(input.fire&&p.dash<=0)this.cast();
  for(let e of this.foes)this.updateFoe(e,dt);
  this.updateHazards(dt);
 }
 advance(dt,input={}){
  let n=Math.ceil(dt*90);
  for(let i=0;i<n&&this.state==='live';i++)this.step(dt/n,input);
 }
}
