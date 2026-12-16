// A contact and a separate sole release. Timing, side, pressure and material are
// chosen at the instant the game reports actual ground travel, never on a timer.
import {clamp,random,TAU} from './math.js';

const surfaces=['mud','wood','metal','stone','cloth'];
const {abs,exp,min,max,round,sin,sqrt}=Math;

// The audible detail is below 8 kHz. A 24 kHz source keeps even a cold first
// footfall cheap on high sample-rate devices. Web Audio resamples on playback.
function renderStep(ctx,ground,seed,release){
 const rate=min(ctx.sampleRate,24000),r=random(seed);
 const n=round(rate*(release?.264:.308));
 const out=ctx.createBuffer(2,n,rate),left=out.getChannelData(0),right=out.getChannelData(1);
 const between=(a,b)=>a+(b-a)*r(),pitch=between(.91,1.09);
 // Filter a short burst of air, or excite a ringing surface with a pitch glide.
 // Two stages of damping roll off the sharp top of grit and water.
 function layer(start,gain,attack,decay,pan,low,high,tone=false){
  const from=round(start*rate),to=min(n,from+round(decay*6.5*rate));
  const down=exp(-1/(rate*decay)),up=1/(attack*rate);
  const l=gain*sqrt(1-pan),h=gain*sqrt(1+pan);
  const a=1-exp(-TAU*low/rate),b=1-exp(-TAU*high/rate);
  const glide=exp(-1/(rate*min(.013,decay))),omega=TAU*low/rate;
  let slide=TAU*(high-low)/rate,phase=0,level=1,base=0,band=0,air=0;
  for(let i=from;i<to;i++){
   let value;
   if(tone){
    phase+=omega+slide;slide*=glide;value=sin(phase)
   }else{
    const x=r()*2-1;
    base+=(x-base)*a;band+=(x-base-band)*b;air+=(band-air)*b;value=air
   }
   value*=min(1,(i-from)*up)*level;level*=down;
   left[i]+=value*l;right[i]+=value*h
  }
 }
 const tap=(at,gain,hz,offset,decay,pan=0)=>layer(at,gain,.0016,decay,pan,hz,hz+offset,true);
 function flecks(count,water,span){
  for(let i=0;i<count;i++){
   const t=between(.005,span),pan=between(-.53,.53),weight=between(.39,1);
   layer(t,.27*weight,.0009,between(.0025,.009),pan,water?740:1260,between(2700,5080));
   if(water&&i%2===0)tap(t+.001,.047*weight,between(590,1460),-between(110,370),between(.003,.008),pan)
  }
 }
 const pan=between(-.083,.083);
 if(!release){
  // The sole compresses before the floor responds. Avoid a pitched bass drum.
  const soft=ground==='cloth',rise=soft?.011:between(.002,.0048);
  layer(0,1.47,rise,.031,pan,52,337*pitch);
  layer(.004,.68,rise*1.4,.029,-pan,183,soft?613:1170);
  tap(.002,.112,88*pitch,54,.023);
  if(ground==='mud'){
   layer(.006,.78,.008,.037,pan,238,1560);
   layer(between(.017,.029),.52,.012,.027,-pan,570,2400);
   flecks(8,true,.085)
  }else if(ground==='wood'){
   layer(.001,.89,.0012,.012,pan,220,1900);
   tap(.002,.211,131*pitch,19,.042);
   tap(.004,.113,249*pitch,9,.034,-pan);
   tap(.006,.052,437*pitch,17,.023,pan)
  }else if(ground==='metal'){
   layer(.001,.68,.0012,.011,pan,482,3140);
   // Damped, non-harmonic panel modes, with a small loose edge.
   for(const [hz,gain,time] of [[163,.16,.068],[316,.098,.054],[552,.054,.042],[973,.033,.03]])
    tap(.002,gain,hz*pitch,6,time,pan);
   layer(between(.018,.035),.4,.002,.017,-pan,490,2310)
  }else if(ground==='stone'){
   layer(.001,.99,.0012,.013,pan,349,2620);
   layer(.007,.58,.002,.019,-pan,207,993);
   flecks(9,false,.072)
  }else{
   layer(.008,.79,.019,.054,pan,93,538);
   layer(.024,.36,.024,.036,-pan,266,1020)
  }
 }else{
  // A moving contact patch, followed by water, wood fibres, gravel or fabric.
  const lift=between(.041,.074);
  layer(0,.65,.011,.037,pan,106,713);
  if(ground==='mud'){
   layer(.003,.73,.014,.041,pan,238,1480);
   layer(lift,.46,.013,.027,-pan,438,2280);
   layer(lift+.016,.28,.009,.028,pan,1030,3230);
   flecks(18,true,lift+.097)
  }else if(ground==='wood'){
   layer(.002,.58,.004,.021,pan,176,1590);
   tap(.004,.102,178*pitch,13,.032);
   layer(lift,.27,.015,.022,-pan,681,2140);
   flecks(5,true,.119)
  }else if(ground==='metal'){
   layer(.001,.62,.002,.016,pan,431,2390);
   tap(.003,.124,295*pitch,8,.042);
   tap(.009,.037,824*pitch,4,.029,-pan);
   flecks(4,true,.103)
  }else if(ground==='stone'){
   layer(.001,.66,.003,.021,pan,429,2160);
   flecks(17,false,.121);
   flecks(3,true,.112)
  }else{
   layer(.003,.67,.028,.045,pan,190,1110);
   layer(lift,.31,.024,.031,-pan,527,1620)
  }
 }
 // Match energy across takes, leave headroom for overlap, remove subsonic
 // movement and fade the tail to zero even on a long metal resonance.
 let peak=.001,power=0,dl=0,dr=0;
 const pole=1-exp(-TAU*39/rate);
 for(let i=0;i<n;i++){
  const fade=min(1,(n-1-i)/(rate*.018));
  dl+=pole*(left[i]-dl);dr+=pole*(right[i]-dr);
  const l=left[i]=(left[i]-dl)*fade,h=right[i]=(right[i]-dr)*fade;
  peak=max(peak,abs(l),abs(h));power+=l*l+h*h
 }
 const gain=min(.84/peak,(release?.089:.109)*sqrt(2*n/power));
 for(let i=0;i<n;i++){left[i]*=gain;right[i]*=gain}
 return out
}

export function footBanks(ctx,variants){
 const steps={},scuffs={};
 for(const [i,ground] of surfaces.entries()){
  steps[ground]=variants(5,j=>renderStep(ctx,ground,35801+i*71+j,false));
  scuffs[ground]=variants(5,j=>renderStep(ctx,ground,82571+i*113+j,true))
 }
 return {steps,scuffs}
}

// Keep the last two takes out of the next draw, separately for each layer
// and surface. Returning to a material doesn't restart a five-step loop.
export function footPlayer(bank,sample){
 const recent=new Map(),rnd=random(345861);
 let side=1,last=-1,landed=-1;
 function take(list){
  const [a,b]=recent.get(list)||[];
  let i;
  do{i=Math.floor(rnd()*list.length)}while(i===a||i===b);
  recent.set(list,[i,a]);return list[i]
 }
 function play(type,event,now){
  const land=type==='land';
  // A locally predicted landing can also arrive from the room owner.
  if(land?now-landed<.2:now-last<.085)return;
  if(!land&&(!Number.isFinite(event.speed)||event.speed<=.16||event.grounded===false||event.climb))return;
  const mat=surfaces.includes(event.ground)?event.ground:'mud';
  const soles=bank.steps[mat],textures=bank.scuffs[mat];
  const heel=take(soles),rub=take(textures);
  side=-side;last=now;
  const pan=side*(.094+.038*rnd()),tone=.966+.059*rnd()+side*.012;
  const level=(.955+.09*rnd())*(mat==='cloth'?.78:1);
  if(land){
   landed=now;
   const force=Number.isFinite(event.impact)?clamp((event.impact-3)/6):.2;
   const other=take(soles);
   sample(heel,(.315+.154*force)*level,pan,0,tone*.88,.084);
   sample(other,(.18+.104*force)*level,-pan,.032+.019*rnd(),.94*tone,.057);
   sample(rub,(.138+.099*force)*level,0,.052,.93,.051);
   return
  }
  if(event.quiet){
   // Set the forefoot down first, let the heel settle quietly afterwards.
   sample(rub,.056*level,pan,0,tone*.83,.017);
   sample(heel,.098*level,pan,.027+.018*rnd(),tone*.9,.022);
   return
  }
  const run=Number.isFinite(event.run)?clamp(event.run):Number(event.run===true),speed=clamp(event.speed/4.41);
  const weight=level*(.73+.27*speed),roll=.063+.017*rnd()+side*.005-.032*run;
  sample(heel,weight*(.234+.075*run),pan,0,tone*(1-.061*run),.041);
  sample(rub,weight*(.133+.057*run),pan*.73,roll,.956+.091*rnd()+.119*run,.035)
 }
 function nearby({ground,level,pan,quiet,run,direct}){
  const key=surfaces.includes(ground)?ground:'mud'
  const tone=(quiet?.85:.952+.1*rnd())*(direct?1:.88)
  sample(take(bank.steps[key]),(.177+.069*run)*level,pan,0,tone,.08)
  if(direct&&level>.12)sample(take(bank.scuffs[key]),.088*level,pan,.065-.016*run,tone*.984,.055)
 }
 return {play,nearby,reset(){side=1;last=landed=-1}}
}
