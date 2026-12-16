// Metres, seconds, and signed track curvature. This module owns its entire state.
// The renderer drives it at 120 Hz. No randomness or wall-clock dependencies.
const clamp = (x,l,h) => Math.min(h, Math.max(l,x));
const tiers = {
  easy:   {pace:95,  seek:.31, charge:.79, aid:.79},
  normal: {pace:101, seek:.52, charge:.60, aid:1},
  hard:   {pace:106, seek:.78, charge:.43, aid:1.08}
};
function chance(n) {
  let k = Math.imul(n ^ 0x45d9f3b, 0x27d4eb2d);
  k = Math.imul(k ^ (k >>> 16), 0x7feb352d);
  return ((k ^ (k >>> 15)) >>> 0) / 4294967296;
}
export function createRace(length,curve,pads=[],difficulty='normal',notify=()=>{}) {
  const tier = tiers[difficulty] || tiers.normal;
  const finish = length;
  const bands = pads.map(({s,x},id)=>({s,x,id}));
  bands.sort((a,b)=>a.s-b.s);
  const cars = Array.from({length:6},(_,id)=>({
    id, s:[0,9,14,23,28,40][id], x:[0,-4.8,4.8,-4.8,4.8,-4.8][id],
    v:0, vx:0, steer:0, boost:0, energy:.72, lap:1, finishTime:0, laps:[],
    free:0, firing:false, lastBoost:-10, empty:false, cooldown:0, wall:0,
    padIndex:0, collected:-1, lastContact:-10,
    home:[0,-6.7,6.7,-2.9,3.3,-.3][id],
    seek:tier.seek-.046*(5-id),
    cruise:id===0 ? 103 : tier.pace-(5-id)*2.25
  }));
  const player=cars[0];
  const state={cars,time:0,rank:6,finished:false,step};
  let lastPass=-1, lastHit=-1;
  function hit(strength) {
    if (state.time-lastHit < .45) return;
    lastHit=state.time;
    notify('hit',clamp(strength,.18,1));
  }
  // AI has the same inertia, boost supply and gate geometry as the player.
  // It plans lane changes ahead. Different preferred lanes keep the pack wide.
  function plan(c,pad,drift,grip) {
    const id=c.id;
    let lane = c.home + 1.75*Math.sin(c.s*.008+id*3.2) + 1.1*Math.sin(c.s*.015+id);
    if (pad && pad.s-c.s<230 && chance(c.padIndex*69+id*523)<c.seek) {
      const blend=clamp((230-(pad.s-c.s))/117,0,1);
      lane+=(pad.x-lane)*blend;
    }
    let closest=40;
    for(const other of cars) {
      if (other===c || other.finishTime) continue;
      const ds=other.s-c.s;
      if (ds < -6 || ds > 38 || Math.abs(ds)>=closest ||
          Math.abs(other.x-c.x)>5.5 || Math.abs(lane-other.x)>4.3) continue;
      closest=Math.abs(ds);
      let side=Math.sign(c.x-other.x) || (id%2 ? -1:1);
      if (Math.abs(other.x+side*4.55)>9) side=-side;
      lane=other.x+side*4.55;
    }
    return clamp((clamp(lane,-7.7,7.7)-c.x)*.248-c.vx*.027-drift/Math.max(grip,4),-1,1);
  }

  function drive(c,dt,control) {
    const human=c===player;
    const t=state.time;
    if (c.finishTime) {
      // Cruise away from the finish. Crossing times remain immutable.
      c.s+=c.v*dt;
      c.boost*=Math.exp(-5*dt);
      c.steer*=Math.exp(-8*dt);
      c.vx=0;
      return;
    }
    while (bands[c.padIndex] && c.s>bands[c.padIndex].s+16) c.padIndex++;
    const pad=bands[c.padIndex];
    const k=curve(c.s%length) || 0;
    const drift=clamp(-k*c.v*c.v*.072*(human ? tier.aid:1),-10.2,10.2);
    const grip=clamp(c.v*.04,0,1)*(17.5+c.v*.029);
    let turn,gas,brake,burst;
    let cruise=c.cruise;
    if (human) {
      turn=clamp(+control.steer||0,-1,1);
      gas=!!control.gas;
      brake=!!control.brake;
      burst=!!control.boost && !brake;
    } else {
      turn=plan(c,pad,drift,grip);
      gas=true;
      brake=false;
      const threshold=tier.charge-.056*(c.id%3);
      const launch=2.7+((c.id*3)%5)*1.07;
      const freeRun=!pad || pad.s-c.s>105;
      burst=c.firing ? c.energy>.013 :
        (t>launch && !c.free && ((c.energy>=threshold && Math.abs(k)<.007 && freeRun) ||
          finish-c.s < 395));
      // A limited slipstream correction, at most 2.6 m/s, never moves a rival.
      const gap=clamp((player.s-c.s)/270,-1,1);
      cruise+=gap*2.6+1.45*Math.sin(c.s*.009+c.id*2.8);
    }
    c.free=Math.max(0,c.free-dt);
    c.cooldown=Math.max(0,c.cooldown-dt);
    if (brake) c.free=0;
    if (c.energy>=.215) c.empty=false;
    if (!burst || c.energy<=0) c.firing=false;
    if (!c.firing && burst && !c.free && !c.empty && c.energy>=.045) {
      c.firing=true;
      if (human && t-c.lastBoost>.34) notify('boost');
      c.lastBoost=t;
    }
    // An active speed strip supplies the thrusters directly, saving the battery.
    if (c.firing && !c.free) {
      c.energy=Math.max(0,c.energy-dt*.238);
      c.cooldown=.58;
      if (!c.energy) {c.empty=true; c.firing=false;}
    } else if (!c.cooldown) {
      c.energy=Math.min(1,c.energy+dt*.040);
    }
    const powered=c.firing || c.free>0;
    c.boost+=((powered ? 1:0)-c.boost)*(1-Math.exp(-dt*(powered?15:6)));
    c.steer+=(turn-c.steer)*(1-Math.exp(-dt*12));
    const edge=Math.abs(c.x), side=Math.sign(c.x);
    // Lateral velocity stays continuous when releasing or reversing the stick.
    let vx=grip*c.steer+drift;
    const guard=clamp((edge-8.1)/1.9,0,1);
    vx -= side * guard * (human ? 4.55:6) * clamp(c.v/23,0,1);
    c.vx+=(vx-c.vx)*(1-Math.exp(-dt*8.85));
    c.x+=c.vx*dt;
    if (edge<8.6) c.wall=0;
    if (Math.abs(c.x)>=9.99) {
      const sign=Math.sign(c.x);
      const impact=Math.max(0,c.vx*sign);
      c.x=sign*9.99;
      if (c.wall!==sign && c.v>8) {
        c.wall=sign;
        const penalty=clamp(.074+.008*impact,.075,.245);
        c.v*=1-penalty;
        c.vx=-sign*(3.8+impact*.34);
        c.free=0;
        if (human) hit(penalty*4);
      } else c.vx=0;
    }
    const rubbing=(c.wall && edge>9.15 && side*vx>0);
    let target = powered ? 146 : (gas ? cruise : 0);
    target-=clamp(Math.abs(k)*460,0,5)+1.7*Math.abs(c.steer);
    if (rubbing) target*=.76;
    if (brake) target=0;
    const dv=Math.max(0,target)-c.v;
    const accel=powered ? 71 : (human ? 40 : 33+c.id*1.2);
    const decel=brake ? 67 : rubbing ? 38 : !gas && !powered ? 12 : 53;
    c.v=clamp(c.v+clamp(dv*(1-Math.exp(-dt*(powered ? 4.1:2.55))),-decel*dt,accel*dt),0,147);
    if (c.v<.04 && (brake || !gas && !powered)) c.v=0;
    const previous=c.s;
    c.s+=c.v*dt;
    if (pad && c.collected!==c.padIndex && c.s>=pad.s && previous<=pad.s+16 &&
        Math.abs(c.x-pad.x)<=2.8 && !brake) {
      c.collected=c.padIndex;
      c.energy=Math.min(1,c.energy+.145);
      c.free=.73;
      c.v=Math.min(147,c.v+19);
      c.boost=1;
      if (human) notify('pad',pad.id);
    }
    if (c.s>=finish) {
      const cross=t+dt*clamp((finish-previous)/Math.max(1e-8,c.s-previous),0,1);
      c.laps.push(cross);
      c.finishTime=cross;
      if (human) {c.s=finish; state.finished=true;}
    }
  }

  // Rounded, sliding contact hulls let a faster craft squeeze past a blocker.
  function contact(a,b) {
    if (a.finishTime || b.finishTime) return;
    let ds=b.s-a.s;
    if (Math.abs(ds)>length*.5) ds-=Math.round(ds/length)*length;
    if (Math.abs(ds)>=5.6) return;
    const dx=b.x-a.x;
    const extent=3.84*Math.sqrt(1-(ds/5.6)**2);
    if (Math.abs(dx)>=extent) return;
    const side=Math.sign(dx) || (b.x>0?-1:1);
    const overlap=extent-Math.abs(dx);
    const roomA=9.99+side*a.x,roomB=9.99-side*b.x;
    const shift=clamp(.5*overlap,Math.max(0,overlap-roomB),roomA);
    a.x-=side*shift;
    b.x+=side*(overlap-shift);
    if (state.time-Math.max(a.lastContact,b.lastContact)<.3) return;
    const closing=Math.max(0,(a.vx-b.vx)*side);
    const force=clamp(1.75+.35*closing,1.75,8);
    a.vx-=force*side; b.vx+=force*side;
    const drag=clamp((a.v-b.v)*.115,-4.2,4.2);
    a.v-=drag; b.v+=drag;
    a.lastContact=b.lastContact=state.time;
    if (a===player) hit(.21+Math.abs(drag)*.05+closing*.018);
  }

  function step(dt,control={}) {
    if (state.finished || !(dt>0)) return;
    for (const car of cars) drive(car,dt,control);
    for(let i=0;i<cars.length-1;i++)
      for(let j=i+1;j<cars.length;j++) contact(cars[i],cars[j]);
    state.time=state.finished ? player.finishTime : state.time+dt;
    let rank=1;
    for(let i=1;i<cars.length;i++) {
      const rival=cars[i];
      if (state.finished ? rival.finishTime && rival.finishTime<player.finishTime :
         rival.finishTime || rival.s>player.s) rank++;
    }
    if (rank<state.rank && state.time-lastPass>.32) {
      lastPass=state.time;
      notify('pass',rank);
    }
    state.rank=rank;
  }
  return state;
}
