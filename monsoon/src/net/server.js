// The room owner's game runs this module in its own Worker. Guests send controls,
// never their position, score, inventory, damage, side or outcomes.
import {newCore,dropCore,resolveCore,recoverCore,visibleCore,ROUND_TIME} from './demolition.js'
import {berths,portPacks} from '../harbor-layout.js'
import {Mission} from '../game.js'
import {supplyPoints,tickOrbs,interrupt} from '../inventory.js'
import {clamp,wrap,planar} from '../math.js'
import {clear,gate,models,specs,solidAt} from '../layout.js'
import {version,modes,alias,validKey,bounded,header,signals,COUNT_IN,SECONDS,SECURE,INTERVAL,victory,checkWinLimit,slotRow} from './rules.js'

export const actorFields='id x y z kind yaw hp maxHP phase vx vz ready walk crouch flash stun dir down seen elevation born flags team lean climbing tool action actionT'.split(' ')
const actorRow=e=>actorFields.map(k=>Number.isFinite(e[k])?round(e[k]):0)
const round=x=>Math.round(x*1000)/1000
const neutral=()=>({mx:0,mz:0,aim:false,fire:false,run:false,lean:0,touch:false})
const identity=s=>1000+s.id
function actor(s){
 const p=s.game.p
 return {
  id:identity(s),x:p.x,z:p.z,y:p.y,kind:s.team===0?1:0,team:s.team,yaw:wrap(p.yaw+Math.PI),
  tool:p.tool,action:p.action,actionT:p.actionT,phase:p.step,walk:p.bob,ready:p.climb?.weight>.2?.04:.72+.28*p.aim,
  vx:p.vx,vz:p.vz,hp:p.hp,maxHP:100,dead:!p.hp,down:s.down||0,seen:0,
  crouch:p.crouch,dir:1,stun:s.stun,flash:s.flash,elevation:-p.pitch,lean:p.lean,climbing:p.climb?.weight||0,
  protected:s.game.mode!=='story'&&p.safe>0,flags:4+(!p.hp?1:0)
 }
}
function cue(e){
 const info={type:e.type}
 for(let k of ['first','kind','dist','end','surface','normal','dirRoll','amp','low','landed','dead','at','amount','chain','critical','start','hit','distance','duration','index','text','progress','id','slot','quiet','ground','radius','impact','source']){
  if(e[k]!==undefined)info[k]=e[k]
 }
 if(e.foe){const {x,y,z,yaw,kind,big,id}=e.foe;info.foe={x,y,z,yaw,kind,big,id}}
 if(e.block)info.block={kind:e.block.kind}
 return info
}
const simple=new Set(['jump','low','use','reload','swap','equip','ping','tool','heal','move','drop','pass'])
const fps=60
export class Server {
 constructor({mode='relay',level=1},send,drop=()=>{}){
  this.mode=Object.hasOwn(modes,mode)?mode:'relay';this.level=bounded(level,0,2)?level:1
  this.send=send;this.drop=drop;this.seats=[];this.pending=new Map();this.links=new Map()
  this.clock=0;this.elapsed=0;this.next=1;this.tick=0;this.stage='lobby';this.stageTime=0;this.period=0;this.eventId=0
  this.points=[0,0];this.winner=-1;this.round=0;this.index=0;this.gap=0;this.paused=false;this.frame=0
 }
 get versus(){return this.mode!=='story'}
 get relay(){return this.mode==='relay'}
 get bomb(){return this.mode==='bomb'}
 get running(){return this.stage!=='lobby'&&this.stage!=='end'}
 get live(){return this.seats.filter(s=>s.link!==null)}
 get canBegin(){
  const n=this.live
  return n.length>=2&&(!this.versus||n.some(s=>s.team===0)&&n.some(s=>s.team===1))
 }
 add(link){if(bounded(link,0,100000)&&!this.links.has(link))this.pending.set(link,this.clock+14)}
 join(link,m){
  if(m?.v!==version||!validKey(m.key))return this.reject(link,'游戏版本不同，请使用同一版游戏')
  if(link!==0&&!this.links.has(0))return this.reject(link,'房主还在准备')
  let s=this.seats.find(a=>a.key===m.key)
  if(s){
   if(s.link!==null||s.id===0)return this.reject(link,'该席位已有人，请等上次连接断开')
   s.input=neutral();s.commands=[];s.link=link;s.events=[];s.ping=0;s.seq=-1;s.active=this.clock
  }else{
   if(this.running)return this.reject(link,'对局正在进行，请等房主返回大厅后再加入')
   if(this.seats.length>=modes[this.mode].limit)return this.reject(link,'房间已满')
   let id=link===0?0:this.next++
   let team=this.versus?Number(this.seats.filter(r=>!r.team).length>this.seats.length/2):0
   let name=alias(m.name)||('玩家'+(id+1))
   if(this.seats.some(p=>p.name===name))name=Array.from(name).slice(0,6).join('')+'_'+id
   s={id,key:m.key,team,name,kind:bounded(m.kind,0,models.length-1)?m.kind:0,link,kills:0,deaths:0,captures:0,events:[],ping:0,seq:-1,commands:[],input:neutral(),active:this.clock}
   this.seats.push(s)
  }
  this.pending.delete(link);this.links.set(link,s);s.incoming=0;s.last=this.clock
  this.send(link,{t:'hello',id:s.id,mode:this.mode,level:this.level,v:version})
  this.gap=0;this.paused=false;this.updateLobby()
  if(this.running)this.publish()
 }
 reject(link,reason){
  this.pending.delete(link)
  this.send(link,{t:'denied',reason})
  this.drop(link)
 }
 remove(link,discard=false){
  this.pending.delete(link)
  const s=this.links.get(link)
  if(!s)return
  if(this.bomb&&this.running)dropCore(this,s)
  this.links.delete(link)
  s.link=null;s.input=neutral();s.commands=[];s.expires=this.clock+(discard?0:27)
  if(!this.running||discard)this.seats=this.seats.filter(k=>k!==s)
  if(this.running&&!this.canBegin)this.paused=true
  this.updateLobby()
 }
 lobby(say=''){
  return {t:'lobby',v:version,mode:this.mode,level:this.level,stage:this.stage,can:this.canBegin,
   players:this.seats.map(slotRow),round:this.round,wins:this.points.slice(),winner:this.winner,say}
 }
 updateLobby(say=''){
  const msg=this.lobby(say)
  for(let s of this.live)this.send(s.link,msg)
 }
 receive(link,m){
  if(!header(m))return
  let s=this.links.get(link)
  if(!s){
   if(m.t==='hello'&&this.pending.has(link))this.join(link,m)
   return
  }
  if(++s.incoming>155){if(link!==0){this.remove(link);this.drop(link)}return}
  s.last=this.clock
  if(m.t==='ping'&&bounded(m.time,0,2**46)){
   if(bounded(m.rtt,0,5000))s.ping=m.rtt
   this.send(link,{t:'pong',time:m.time});return
  }
  if(m.t==='leave'&&link!==0){
   this.remove(link,true);this.drop(link)
   if(this.running&&!this.canBegin)this.reset('有玩家退出，已返回大厅')
   return
  }
  if(link===0){
   if(m.t==='stop'){this.reset('房主已结束对局');return}
   if(m.t==='kick'&&bounded(m.id,1,100000)&&!this.running){
    const v=this.seats.find(v=>v.id===m.id)
    if(v&&v.link!==null){const n=v.link;this.send(n,{t:'denied',reason:'已被房主移出房间'});this.remove(n,true);this.drop(n)}
    return
   }
   if(m.t==='begin'&&!this.running&&this.canBegin){this.start();return}
  }
  if(m.t==='side'&&!this.running&&this.versus&&this.live.filter(v=>v.team!==s.team).length<5){
   s.team=1-s.team;this.updateLobby();return
  }
  if(!this.running||m.t!=='input'||m.period!==this.period||!bounded(m.seq,0,2**31-1)||m.seq<=s.seq)return
  const q=m.axes
  if(!Array.isArray(q)||q.length!==6||!q.every(x=>Number.isFinite(x)&&Math.abs(x)<10000)||!bounded(q[4],0,31))return
  s.seq=m.seq;s.active=this.clock
  const p=s.game.p
  p.yaw=wrap(q[2]);p.pitch=clamp(q[3],-1.39,1.39)
  s.input={mx:clamp(q[0],-1,1),mz:clamp(q[1],-1,1),run:!!(q[4]&1),aim:!!(q[4]&2),fire:!!(q[4]&4),touch:!!(q[4]&8),use:!!(q[4]&16),lean:clamp(q[5],-1,1)}
  if(Array.isArray(m.cmd)&&this.stage==='active'&&!this.paused){
   for(let c of m.cmd.slice(0,5)){
    if(Array.isArray(c)&&simple.has(c[0])&&s.commands.length<10)s.commands.push(c.slice(0,3))
   }
  }
 }
 reset(reason){
  this.stage='lobby';this.paused=false;this.seats=this.live;this.winner=-1;this.round=0;this.points=[0,0]
  for(let s of this.seats){s.events=[];s.game=null;s.kills=s.deaths=s.captures=0}
  this.updateLobby(reason)
 }
 start(){
  this.seats=this.live;this.points=[0,0];this.round=0;this.winner=-1
  for(let s of this.live)s.kills=s.deaths=s.captures=0
  this.spawnRound()
 }
 spawnRound(){
  this.round++;this.period++;this.stage='ready';this.stageTime=COUNT_IN;this.left=SECONDS
  this.owner=-1;this.hold=SECURE;this.contested=false;this.roundWinner=-1;this.reason=''
  this.elapsed=0;this.since=0;let order=[0,0]
  this.beacon=this.relay?signals[(this.round-1)%signals.length]:null
  this.world=this.versus?null:new Mission(this.level)
  this.packs=this.bomb?portPacks():supplyPoints()
  this.core=this.bomb?newCore(this):null
  if(this.bomb)this.left=ROUND_TIME
  for(let s of this.seats){
   let g=s.game=new Mission(this.versus?1:this.level,e=>this.event(s,e),s.kind)
   s.seq=-1;s.active=this.clock;s.events=[];s.commands=[];s.input=neutral();s.flash=0;s.stun=0;s.down=0;s.revive=0;s.spawn=0;s.tagAt=-10
   s.index=order[s.team]++
   g.mode=this.mode;g.packs=this.packs
   if(this.versus){
    g.net={beacon:this.beacon,core:this.core,team:s.team,self:s.id,mode:this.mode};g.foes=[];g.owned.fill(true)
    const opposite=s.team^(Math.floor((this.round-1)/4)%2)
    const x=(opposite?[4.25,2.65,1.05,-.4,-1.83]:[0,-2,2,-4,4])[s.index],z=opposite?-23:26.4
    if(this.bomb){
     Object.assign(g.p,berths[opposite][s.index],{yaw:opposite?Math.PI:0,pitch:-.02,safe:0})
    }else Object.assign(g.p,{x,z,yaw:opposite?Math.atan2(x-4.25,-2.08):0,pitch:-.02,safe:0})
   }else{
    g.foes=this.world.foes;g.flags=this.world.flags;g.order=this.world.order
    g.p.x=[0,-2,2,4][s.index]
   }
  }
  this.updateLobby();this.publish()
 }
 push(s,e){if(s.link!==null&&s.events.length<64)s.events.push(e)}
 all(e,except){for(const s of this.live)if(s!==except)this.push(s,e)}
 broadcast(text){this.all({type:'message',text})}
 event(s,e){
  const g=s.game
  switch(e.type){
   case 'step':return // Local prediction handles footfalls. The audio engine merges predicted and confirmed landing sounds.
   case 'pulse':this.all(cue(e));return
   case 'swing':case 'pulseThrow':{
    this.all(cue({...e,foe:actor(s)}),s)
    break
   }
   case 'shot':{
    s.flash=.112
    this.all(cue({type:'enemy',foe:actor(s),start:g.eye,end:e.end,hit:!!e.landed,distance:e.dist,normal:e.normal,surface:e.surface}),s)
    break
   }
   case 'hit':{
    if(e.dead)s.kills++
    if(this.versus){
     const victim=this.seats.find(v=>identity(v)===e.foe.id)
     if(victim){
      const v=victim.game
      interrupt(v);v.p.hp=e.foe.hp;v.p.hurt=5;victim.stun=.222
      this.push(victim,cue({type:'damage',amount:e.amount,foe:actor(s)}))
      if(e.dead){
       if(this.bomb)dropCore(this,victim)
       v.state='lost';v.p.climb=null;victim.deaths++;victim.down=this.elapsed
       this.broadcast(s.name+'   ›   '+victim.name)
      }
     }
    }
    break
   }
   case 'lost':
    s.deaths++;s.down=this.elapsed;s.revive=5
    this.broadcast(s.name+' 暂时离队，5 秒后重返')
    return
   case 'win':this.conclude(0,'全队成功撤离');return
   case 'station':
    this.world.boss=g.boss;this.world.nextID=g.nextID
    for(let x of this.seats){x.game.boss=g.boss;x.game.nextID=g.nextID}
    this.all(cue(e));return
   case 'leader':
    for(let x of this.seats)if(x.game.p.hp>0)x.game.p.hp=100
    this.all(cue(e));return
   case 'enemy':case 'alert':case 'reminder':this.all(cue(e));return
   case 'damage':s.stun=.232;break
  }
  this.push(s,cue(e))
 }
 use(s){
  const g=s.game
  if(g.p.action||g.p.climb)return
  const n=g.nearby()
  if(n?.kind==='pack')return g.interact()
  if(this.bomb){
   if(n?.kind==='recover')recoverCore(this,s)
   else if(!n)this.push(s,{type:'message',text:'按 M 查看战术地图和目标'})
   return
  }
  if(n?.kind==='relay'){
   if(s.team===this.owner)return this.push(s,{type:'message',text:'本队正在传输'})
   this.owner=s.team;this.hold=SECURE;s.captures++
   this.broadcast(s.name+' 接通了信标')
   return
  }
  if(n?.kind==='gate'&&!this.versus&&this.live.some(v=>v!==s&&v.game.p.hp>0&&planar(v.game.p,gate)>6)){
   this.push(s,{type:'message',text:'等待队友在码头集合'});return
  }
  if(!this.versus)g.interact()
  else this.push(s,{type:'message',text:'靠近信标后再互动'})
 }
 stepSeat(s,dt){
  const g=s.game,p=g.p
  if(s.link===null)return
  g.time=this.elapsed-dt
  s.stun=Math.max(0,s.stun-dt);s.flash=Math.max(0,s.flash-dt)
  if(this.versus)g.foes=this.live.filter(v=>v.team!==s.team&&v.game.p.hp>0).map(actor)
  if(g.state==='lost'){
   tickOrbs(g,dt)
   s.commands=[]
   if(!this.versus&&(s.revive-=dt)<=0){
    g.state='live';g.resetPlayer();s.spawn++;s.down=0;s.revive=0
    const offsets=[0,-1.2,1.2,2.4],x=p.x+offsets[s.index]
    if(!solidAt(x,0,p.z,.34))p.x=x
    for(let [j,a] of g.ammo.entries()){
     a.count=specs(g.gear,j).cap;a.reserve=Math.max(a.reserve,2*a.count)
    }
    g.sync();this.push(s,{type:'resume'})
   }
   return
  }
  let commands=s.commands.splice(0)
  for(let [cmd,a,b] of commands){
   switch(cmd){
    case 'pass':if(this.bomb)dropCore(this,s,true);break
    case 'jump':g.jump();break
    case 'tool':case 'drop':case 'move':case 'heal':g.manage(cmd,a,b);break
    case 'low':if(!p.climb)p.low=!p.low;break
    case 'swap':if(bounded(a,0,models.length-1))g.select(a,false);break
    case 'reload':g.reload();break
    case 'equip':if(bounded(a,0,2)&&bounded(b,-1,5))g.install(a,b);break
    case 'use':this.use(s);break
    case 'ping':if(this.elapsed-s.tagAt>2.5){s.tagAt=this.elapsed;for(let e of this.live)if(e.team===s.team)this.push(e,{type:'message',text:s.name+' 请求集合'})}break
   }
  }
  if(this.stage!=='active')return
  g.stepPlayer(dt,this.clock-s.active>.43?neutral():s.input)
  tickOrbs(g,dt)
  g.navTime-=dt
  if(!this.versus&&g.navTime<=0){g.navTime=.29;g.path.refresh(p.x,p.z)}
 }
 tickNpc(dt){
  const humans=this.live.filter(v=>v.game.p.hp>0)
  if(!humans.length)return
  const targetable=humans.some(v=>v.game.touched)
  if(targetable)for(const v of humans)v.game.touched=true
  for(const e of this.world.foes){
   let pick=null,dist=Infinity
   for(const s of humans){
    if(s.game.p.hp<=0)continue
    let d=planar(e,s.game.p)
    if(e.focus===s.id)d-=1.1
    if(d<28&&!clear({x:e.x,y:1.35,z:e.z},s.game.eye))d+=11
    if(d<dist){dist=d;pick=s}
   }
   if(!pick)break
   e.focus=pick.id;pick.game.updateFoe(e,dt)
  }
 }
 score(dt){
  if(this.bomb)return this.finishRound(resolveCore(this,dt))
  const alive=[0,0],present=[0,0],local=[0,0]
  for(let s of this.live){
   present[s.team]++
   if(!s.game.p.hp)continue
   alive[s.team]++
   if(planar(s.game.p,this.beacon)<2.7&&s.game.p.y<1.75)local[s.team]++
  }
  this.contested=!!(local[0]&&local[1])
  this.left=Math.max(0,this.left-dt)
  if(this.owner>=0&&!this.contested)this.hold=Math.max(0,this.hold-dt)
  this.finishRound(victory(this,present,alive))
 }
 finishRound(a){
  if(!a)return
  this.roundWinner=a.winner
  if(a.winner>=0)this.points[a.winner]++
  this.reason=a.reason;this.stage='break';this.stageTime=INTERVAL
  this.publish()
 }
 conclude(team,reason){
  this.stage='end';this.winner=team;this.seats=this.live
  this.updateLobby(reason)
 }
 step(dt){
  this.clock+=dt;this.tick++
  for(const [link,t] of this.pending)if(this.clock>=t){this.pending.delete(link);this.drop(link)}
  if(this.tick%fps===0){
   for(let p of this.live){
    p.incoming=0
    if(p.link!==0&&this.clock-p.last>22){const n=p.link;this.remove(n);this.drop(n)}
   }
   const n=this.seats.length;this.seats=this.seats.filter(s=>s.link!==null||s.expires>this.clock)
   if(this.seats.length!==n)this.updateLobby('掉线席位已释放')
   if(!this.running)this.updateLobby()
  }
  if(!this.running)return
  if(!this.canBegin){
   this.paused=true;this.gap+=dt
   if(this.gap>=27)this.reset('队友未能重连，已回到大厅')
  }else if(this.stage==='ready'||this.stage==='break'){
   this.stageTime=Math.max(0,this.stageTime-dt)
   if(!this.stageTime){
    if(this.stage==='ready')this.stage='active'
    else{
     const stop=checkWinLimit(this.points)
     if(stop>=0||this.round>=18){
      const winner=stop<0?Math.sign(this.points[0]-this.points[1]):0
      this.conclude(stop>=0?stop:winner===0?-1:winner===1?0:1,'对局结束')
     }else this.spawnRound()
    }
   }
  }else{
   this.elapsed+=dt
   // Alternate processing order every tick, with one NPC simulation for the room.
   const order=this.tick%2?this.live:this.live.reverse()
   for(const s of order){this.stepSeat(s,dt);if(!this.running)break}
   if(!this.running)return
   if(this.versus)this.score(dt);else this.tickNpc(dt)
  }
  if(this.running&&this.tick%3===0)this.publish()
 }
 publish(){
  const players=this.seats.map(slotRow)
  const roster=this.live.map(actor).map(actorRow)
  const enemy=this.versus?[]:this.world.foes.filter(e=>!e.dead||this.elapsed-e.down<10).map(e=>actorRow({...e,flags:(e.dead?1:0)+(e.active?2:0)}))
  const boss=this.world?.boss
  if(boss&&!enemy.some(e=>e[0]===boss.id))enemy.push(actorRow({...boss,flags:1}))
  const packs=this.packs.filter(o=>o.active).map(o=>[o.id,round(o.x),round(o.y),round(o.z),o.item])
  const orbs=this.live.flatMap(s=>s.game.orbs.map(o=>[s.id*1000+o.id,round(o.x),round(o.y),round(o.z),round(o.life)]))
  const base={t:'state',packs,orbs,frame:++this.frame,period:this.period,mode:this.mode,stage:this.stage,hold:round(this.hold),left:round(this.left),
    beacon:this.relay?(this.round-1)%signals.length:-1,owner:this.owner,contested:this.contested,
    round:this.round,wins:this.points,wait:round(this.stageTime),winner:this.roundWinner,reason:this.reason,
    pause:this.paused?Math.ceil(27-this.gap):0,time:round(this.elapsed),players,actors:[...roster,...enemy]}
  for(let s of this.live){
   let g=s.game
   this.send(s.link,{...base,core:this.bomb?visibleCore(this,s):null,self:s.id,seq:s.seq,team:s.team,p:g.p,revive:Math.ceil(s.revive),spawn:s.spawn,kind:g.kind,score:g.score,
     bag:g.bag,flags:g.flags,order:g.order,gear:g.gear,owned:g.owned,ammo:g.ammo,combat:round(g.combat),events:s.events.splice(0)})
  }
 }
}
