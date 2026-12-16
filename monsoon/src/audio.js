// All music, movement, pressure and impact sounds are generated in real time.
import {clamp,random} from './math.js';
import {library} from './foley.js';
import {contacts} from './nearby-steps.js';
import {footPlayer} from './steps.js';
const {sin,cos,max}=Math;
const proximity=(event,falloff)=>1/(1+falloff*(Number.isFinite(event?.distance)?max(0,event.distance):0));
export function soundscape(options){
 let effects,feet,ctx,master,duck,air,echo,noise,beat=0,next=0,phase='menu',callId=0,voice,voiceGain,active=[],decoded=[],decoding=[],radioIndex=0,lastWarn=-45;
 const rnd=random(1876);
 const listen=contacts(e=>feet.nearby(e));
 function enable(){
   if(ctx){if(ctx.state==='suspended')ctx.resume().catch(()=>{});return}
   try{
    ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});
    // Unlock inside the gesture. Each effect is built on first use, so the
    // first click, step or other sound is never waiting on a background task.
    ctx.resume().catch(()=>{});
    effects=library(ctx);feet=footPlayer(effects,sample);
    let limit=ctx.createDynamicsCompressor();limit.threshold.value=-7;limit.ratio.value=8;limit.knee.value=9;limit.attack.value=.002;limit.release.value=.149;
    master=ctx.createGain();duck=ctx.createGain();air=ctx.createGain();voiceGain=ctx.createGain();
    master.gain.value=options.muted?0:options.volume*.86;
    voiceGain.gain.value=options.radio===false?0:.84;
    limit.connect(master);master.connect(ctx.destination);
    duck.connect(limit);air.connect(duck);voiceGain.connect(limit);air.gain.value=.38;
    let ir=ctx.createBuffer(2,ctx.sampleRate*1.9|0,ctx.sampleRate);
    for(let j=0;j<2;j++){
      const d=ir.getChannelData(j);
      // Interpolate the smooth decay every 64 samples. Keep the noise and
      // first reflection sample-accurate without computing 180,000 powers.
      const onset=ctx.sampleRate*.043;
      for(let k=0;k<d.length;k+=64){
       const end=Math.min(k+64,d.length),start=(1-k/d.length)**3.19;
       const slope=((1-end/d.length)**3.19-start)/(end-k);
       for(let i=k;i<end;i++)d[i]=(rnd()*2-1)*(start+slope*(i-k))*(i<onset?.012:.88)
      }
    }
    const convol=ctx.createConvolver();convol.buffer=ir;convol.connect(duck);echo=ctx.createGain();echo.gain.value=.19;echo.connect(convol);
    noise=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate);
    const x=noise.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=rnd()*2-1;
    for(let i=3;i<=10;i++){
      const base64=ART['call'+i]?.split(',')[1];
      if(!base64)continue;
      let bytes;
      if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(base64);
      else{
       const raw=atob(base64);bytes=new Uint8Array(raw.length);
       for(let j=0;j<raw.length;j++)bytes[j]=raw.charCodeAt(j)
      }
      decoding[i]=ctx.decodeAudioData(bytes.buffer).then(a=>decoded[i]=a).catch(()=>null);
    }
    for(let i=0;i<5;i++){
     const src=ctx.createBufferSource(),b=ctx.createBiquadFilter(),lfo=ctx.createOscillator(),g=ctx.createGain(),vol=ctx.createGain();
     src.buffer=noise;src.loop=true;src.playbackRate.value=.63+i*.3;
     b.type='bandpass';b.frequency.value=[169,772,2119,5134,8505][i];b.Q.value=[.93,.8,1.69,1.28,2.1][i];
     lfo.frequency.value=[.14,.09,.063,.188,.48][i];g.gain.value=[39,120,231,420,559][i];lfo.connect(g);g.connect(b.frequency);
     vol.gain.value=[.186,.106,.059,.038,.029][i];src.connect(b);b.connect(vol);vol.connect(air);src.start(0,rnd()*3);lfo.start()
    }
    // Spend idle time on the longest buffers, at most one per callback.
    // If there is no slack, the same getters work synchronously on demand.
    let i=0;
    function warm(deadline){
     if(options.muted||!ctx||deadline.timeRemaining()<13)return;
     void effects.burst[i%3][Math.floor(i/3)];
     if(++i<9)window.requestIdleCallback(warm)
    }
    if(window.requestIdleCallback&&!options.muted)window.requestIdleCallback(warm);
   }catch(e){console.warn('音频不可用',e);ctx=null}
 }
 function update(){
  if(!ctx)return;
  const now=ctx.currentTime;
  master.gain.setTargetAtTime(options.muted?0:options.volume*.86,now,.028);
  voiceGain.gain.setTargetAtTime(options.radio===false?0:.84,now,.018)
 }
 function env(source,out,gain,when,attack,length,space=0,pan=0){
  let v=ctx.createGain();v.gain.setValueAtTime(.0001,when);
  v.gain.exponentialRampToValueAtTime(max(.00012,gain),when+attack);
  v.gain.exponentialRampToValueAtTime(.0001,when+attack+length);
  out.connect(v);
  if(pan&&ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=clamp(pan,-1,1);v.connect(p);p.connect(duck)}
  else v.connect(duck);
  if(space){let wet=ctx.createGain();wet.gain.value=space;v.connect(wet);wet.connect(echo)}
  source.start(when);source.stop(when+attack+length+.014);
  active.push({source,v,when,end:when+attack+length+.015})
 }
 function note(f,to,len,gain,wave='sine',delay=0,attack=.006,wet=.52,pan=0){
   if(!ctx||options.muted)return;
   const s=ctx.createOscillator(),t=ctx.currentTime+delay;s.type=wave;
   s.frequency.setValueAtTime(f,t);s.frequency.exponentialRampToValueAtTime(max(14,to),t+len*.82+attack);
   env(s,s,gain,t,attack,len,wet,pan)
 }
 function rush(freq,end,len,gain,delay=0,q=.8,pan=0,attack=.002){
  if(!ctx||options.muted)return;
  let s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),t=ctx.currentTime+delay;
  s.buffer=noise;s.playbackRate.value=.82+rnd()*.34;
  f.type='bandpass';f.Q.value=q;f.frequency.setValueAtTime(freq,t);f.frequency.exponentialRampToValueAtTime(end,t+len+attack);
  s.connect(f);env(s,f,gain,t,attack,len,.54,pan)
 }
 function silence(){
  radioIndex=0;lastWarn=-53;feet?.reset();
  if(!ctx)return;
  const now=ctx.currentTime;
  for(const a of active)if(a.end>now){
   a.v.gain.cancelScheduledValues(now);a.v.gain.setTargetAtTime(.0001,now,.03);
   try{a.source.stop(now+.15)}catch{}
  }
  active=[];stopCall()
 }
 function stopCall(){
   callId++;
   if(voice){try{voice.stop()}catch{}voice=null}
   if(ctx){duck.gain.cancelScheduledValues(ctx.currentTime);duck.gain.setTargetAtTime(.95,ctx.currentTime,.09)}
 }
 function call(n,delay=0){
  if(!ctx||options.muted||options.radio===false)return;
  if(!decoded[n]){
   const id=++callId,at=ctx.currentTime+delay;
   decoding[n]?.then(buffer=>{if(buffer&&id===callId)call(n,max(0,at-ctx.currentTime))});
   return
  }
  stopCall();
  let s=ctx.createBufferSource(),b=decoded[n];s.buffer=b;voice=s;s.onended=()=>{if(voice===s)voice=null};
  let t=ctx.currentTime+delay;
  duck.gain.setTargetAtTime(.607,t,.038);duck.gain.setTargetAtTime(.95,t+b.duration,.17);
  if(n!==7){
   // A short relay and two low-level bursts bracket a radio call.
   sample(effects.clack,.075,-.17,delay,.81);
   rush(3440,1261,.112,.045,delay);
   rush(2470,1620,.124,.046,delay+b.duration);
   sample(effects.clack,.047,-.09,delay+b.duration+.052,1.19)
  }
  s.connect(voiceGain);s.start(t+.041)
 }
 function boom(depth=1){
  note(111,24,1.79,.55*depth,'sine',0,.018,2.6);
  note(67,33,1.94,.256*depth,'triangle',.04,.072,2.2);
  rush(1115,75,1.54,.65*depth,0,.58);rush(273,120,1.97,.45*depth,.109,.96)
 }
 function chord(root,intervals,seconds,vol=.06){
  intervals.forEach((i,j)=>{
    const f=root*2**(i/12);note(f,f*(j%2?.992:1.005),seconds,vol/(j*.31+1),'triangle',j*.052,.473,2.76,sin(j*4)*.48);
    note(f*2,f*2.014,seconds*.83,.39*vol,'sine',j*.031,.74,2.65,-.45*cos(j*1.4))
  })
 }
 function sample(buffer,gain=1,pan=0,delay=0,rate=1,space=0){
   if(!ctx||options.muted||!buffer)return;
   let s=ctx.createBufferSource(),v=ctx.createGain(),when=ctx.currentTime+delay;
   s.buffer=buffer;s.playbackRate.value=rate;v.gain.value=gain;s.connect(v);
   if(Math.abs(pan)>.01&&ctx.createStereoPanner){
    const p=ctx.createStereoPanner();p.pan.value=clamp(pan,-1,1);v.connect(p);p.connect(duck)
   }else v.connect(duck);
   if(space){
    let wet=ctx.createGain();wet.gain.value=space;v.connect(wet);wet.connect(echo)
   }
   s.start(when);
   active.push({source:s,v,when,end:when+buffer.duration/rate+.012})
 }
 function cue(type,amount=0,pan=0){
  if(!ctx||options.muted)return;
  let jitter=.92+rnd()*.147;
  const f=effects;
  switch(type){
   case 'hover':note(484,468,.054,.027);break;
   case 'ui':sample(f.clack,.168,0,0,1.59);break;
   case 'close':sample(f.clack,.179,-.16,0,.821);rush(1533,508,.17,.076);break;
   case 'open':sample(f.clack,.238,.22);rush(328,1336,.31,.151);break;
   case 'shot':{
    sample(f.burst[amount.kind][Math.floor(rnd()*3)],amount.first?1.18:1,.028,0,.948+.106*rnd(),.172);
    if(amount.last)sample(f.clack,.27,.31,.095,1.21);
    let now=ctx.currentTime;
    air.gain.cancelScheduledValues(now);air.gain.setTargetAtTime(.226,now,.004);air.gain.setTargetAtTime(.78,now+.12,.178);
    if(amount.surface!=='air'&&amount.surface!=='actor'){
     let k=clamp(1.4/(1+amount.distance*.104),.28,1);
     if(amount.surface==='metal'){
      sample(f.clack,.398*k,pan,.041,1.71*jitter);
      for(let j=0;j<3;j++)note([2893,4683,6534][j]*jitter,[2877,4651,6496][j]*jitter,.296-j*.037,.067*k,'sine',.043+j*.004,.001,.47,pan)
     }else if(amount.surface==='wood'){
      sample(f.knock,.379*k,pan,.031,1.17);rush(1597,321,.257,.359*k,.037,.68,pan)
     }else if(amount.surface==='water'||amount.surface==='mud'){
      rush(6583,742,.354,.473*k,.039,.83,pan);rush(373,97,.331,.249*k,.055,.54,pan)
     }else sample(f.snap,.321*k,pan,.038,1.18)
    }
    break
   }
   case 'hit':
    sample(amount.dead?f.knock:f.snap,amount.dead?.774:.587,pan*.17,.038,jitter*(amount.critical?1.19:.99),.16);
    sample(f.clack,amount.dead?.493:.226,-.17,.059,amount.dead?1.45:1.97);
    if(amount.dead){
     note(167,42,.217,.246,'sine',.04,.002,.46);
     note(2143,2041,.184,.075,'sine',.081,.001,.25);
     note(2884,2753,.121,.044,'sine',.093,.001,.24);
     sample(f.knock,.29,pan,.477,.672*jitter)
    }
    break;
   case 'enemy':
    sample(f.far,clamp(.624/(1+amount.distance*.084),.17,.52),pan,.006,.895+.17*rnd(),.72);
    if(!amount.hit&&rnd()<.33)rush(5257,574,.171,.196,.016,.93,pan>0?-.78:.78,.009);
    break;
   case 'alert':if(ctx.currentTime-lastWarn>49&&!voice&&radioIndex<2){lastWarn=ctx.currentTime;call(radioIndex++?10:8,.28)}break;
   case 'reminder':if(!voice)call(9,.34);break;
   case 'damage':
    sample(f.knock,.44,pan,0,.72,1.19);rush(2199,126,.412,.238,0,.88,pan);note(159,36,.373,.221,'triangle');
    if(amount<29){note(86,71,.32,.22,'sine',.263,.012,.21);note(84,64,.318,.157,'sine',.436,.013,.21)}
    break;
   case 'loot':sample(f.clack,.371,.11,0,.813);sample(f.clack,.28,.04,.124,1.54);note(565,647,.265,.068,'sine',.124);break;
   case 'install':sample(f.clack,.46,-.19,0,.626);sample(f.clack,.47,.14,.128,1.029);note(132,65,.192,.142,'triangle',.122);break;
   case 'swap':rush(1799,413,.251,.18);sample(f.clack,.269,.38,0,.87);sample(f.clack,.338,-.14,.284,1.4);break;
   case 'reload':
    rush(1102,330,.193,.164);sample(f.clack,.395,.213,.05,.789);sample(f.clack,.432,-.36,.19*amount,.933);
    rush(3382,497,.373,.204,.19*amount,.88,-.163,.037);
    sample(f.clack,.16,-.43,amount*.51,1.113);rush(612,2187,.383,.243,.39*amount,.93,.03,.128);
    sample(f.clack,.579,.08,amount*.68,.71);sample(f.knock,.196,.13,amount*.713,1.07);
    sample(f.clack,.42,.11,amount*.867,1.36);
    break;
   case 'ready':sample(f.clack,.237,.15,0,1.13);break;
   case 'climb':rush(875,278,.357,.167);sample(f.knock,.19,-.34,.127,.74);sample(f.clack,.079,.18,.183,.634);break;
   case 'rung':{
    const k=amount%2===0?.31:-.31;
    sample(f.knock,.184,k,.008,.854*jitter);
    rush(1954,475,.168,.093,.041,1.19,k);
    note(421+amount*31,232,.198,.036,'sine',0,.004,.26,k);break
   }
   case 'jump':rush(2731,497,.322,.172);break;
   case 'step':case 'land':feet.play(type,amount||{},ctx.currentTime);break;
   case 'bagOpen':case 'bagClose':{
    const open=type==='bagOpen',side=open?1:-1;
    sample(f.scuffs.cloth[open?1:2],.155,-.13*side,0,open?.88:1.16);
    rush(open?530:1920,open?2040:490,.135,.139,.009,.96,.12*side,.058);
    sample(f.clack,.098,.14*side,open?.018:.122,open?1.19:.82);
    break
   }
   case 'pickup':
    sample(f.scuffs.cloth[1],.122,pan,0,1.29);
    sample(f.clack,.118,pan,.039,1.23*jitter);
    break;
   case 'putdown':
    sample(f.scuffs.cloth[2],.114,pan,0,.96);
    sample(f.knock,.107,pan,.033,1.19*jitter);
    break;
   case 'heal':
    sample(f.scuffs.cloth[3],.189,-.16,0,.81);
    rush(1821,483,.198,.109,.047,.78,.11,.034);
    note(392,396,.184,.065,'sine',.092,.014,.43);
    note(588,596,.242,.048,'sine',.205,.018,.48);
    break;
   case 'pulseThrow':{
    const level=proximity(amount,.22);
    sample(f.scuffs.cloth[4],.104*level,pan-.09,0,1.47);
    rush(408,1534,.233,.276*level,0,.71,pan-.16,.061);
    note(278,612,.179,.077*level,'sine',.067,.009,.47,pan+.11);
    break
   }
   case 'pulse':{
    const level=proximity(amount,.091);
    note(231,48,.588,.284*level,'sine',0,.009,1.27,pan);
    note(318,796,.296,.067*level,'sine',.018,.028,1.1,pan);
    rush(1733,172,.47,.314*level,.008,.64,pan,.021);
    note(168,71,.433,.124*level,'sine',.157,.018,1.59,pan);
    break
   }
   case 'swing':{
    const level=proximity(amount,.24);
    sample(f.scuffs.cloth[0],.119*level,pan-.16,0,1.23*jitter);
    rush(361,1864,.137,.427*level,0,.65,pan-.23,.049);
    rush(934,182,.196,.347*level,.054,.78,pan+.22,.023);
    break
   }
   // The fictional core shares a three-note motif. Its position ping is a
   // one-shot event, so the game can stop it immediately on a round change.
   case 'armed':
    rush(267,1390,.263,.127,0,.8,0,.091);
    note(220,330,.268,.139,'sine',0,.009,.67);
    note(481,494,.219,.107,'sine',.096,.008,.63);
    note(650,659,.354,.09,'sine',.197,.01,.79);
    break;
   case 'defused':
    note(659,659,.244,.104,'sine',0,.013,.67);
    note(494,494,.279,.091,'sine',.091,.013,.74);
    note(330,330,.498,.119,'sine',.179,.018,.92);
    note(220,220,.617,.097,'sine',.184,.021,.91);
    break;
   case 'beep':{
    const level=proximity(amount,.112);
    note(659,653,.149,.134*level,'sine',0,.006,.14,pan);
    note(988,984,.097,.032*level,'sine',.004,.009,.12,pan);
    break
   }
   case 'detonate':
    note(330,87,.854,.269,'sine',0,.013,1.36);
    note(494,988,.394,.106,'sine',.012,.032,1.19,-.19);
    note(659,1318,.371,.061,'sine',.031,.036,1.24,.19);
    rush(682,1837,.639,.371,0,.73,0,.064);
    note(165,53,1.24,.246,'sine',.082,.029,1.81);
    rush(1317,158,1.13,.285,.087,.63,0,.051);
    break;
   case 'station':sample(f.clack,.37);chord(110,[0,7,14,15],1.7,.062);call(amount===2?5:3+amount,.219);break;
   case 'leader':boom(.52);call(6,.36);chord(73,[0,7,12,16,21],3,.074);break;
   case 'lost':stopCall();boom(.78);note(241,34,1.431,.146,'sine');break;
   case 'win':
    rush(106,171,4.92,.341,0,2.18,-.31,.75);rush(1146,272,4.03,.227,.14,1.21,.67,.63);
    note(57,84,4.773,.133,'triangle',0,.873,1.87,-.13);
    chord(98,[0,7,14,19,28],5,.119);call(7,.27);break;
   case 'resume':rush(451,882,.383,.157);break
  }
 }
 function tick(mode,g){
  if(!ctx)return;
  if(phase!==mode){
   phase=mode;beat=0;next=ctx.currentTime;
   air.gain.cancelScheduledValues(ctx.currentTime);
   air.gain.setTargetAtTime(mode==='play'?.78:.24,ctx.currentTime,.21);
  }
  active=active.filter(a=>a.end>ctx.currentTime);
  if(options.muted)return;
  if(!['play','menu','bench'].includes(mode))return;
  if(mode==='play'&&options.volume>0)listen(g);
  if(ctx.currentTime<next)return;
  const fight=mode==='play'&&(g.combat>0||g.phase===1),danger=mode==='play'&&g.phase===1;
  const root=[48.999,36.708,43.654,41.203][Math.floor(beat/16)%4];
  let step=danger?.228:fight?.269:.437;
  if(options.music!==false){
   if(beat%16===0)chord(root,[0,7,12,15,26],step*18,fight?.033:.026);
   if(beat%8===2||beat%16===13){
    let f=root*[3,4,6,4.5][Math.floor(beat/8)%4];
    note(f,f*.999,2.29,.024,'sine',0,.061,2.89,.51*sin(beat))
   }
   if(fight){
    if(beat%4===0||beat%16===11){note(121,37,.47,.106,'sine');rush(243,87,.264,.136)}
    if(beat%4===2)rush(2704,213,.146,.041);
    if(beat%2===0||danger)note(root*(beat%3?2:3),root*(beat%3?2:3),.37,.037,'triangle',0,.009,.78)
   }
  }
  if(!fight&&beat%8===6&&rnd()<.76){
   let f=1961+rnd()*1301,pan=rnd()>.5?.753:-.84;
   for(let i=0;i<3;i++)note(f-i*103,f*.76,.127,.012,'sine',i*.147,.028,1.369,pan)
  }
  if(beat%128===73&&!fight)boom(.149);
  beat++;next+=step;if(next<ctx.currentTime-.05)next=ctx.currentTime+step
 }
 return {enable,tick,update,cue,silence,stopCall,decoded}
}
