// All music, movement, pressure and impact sounds are generated in real time.
import {clamp,random} from './layout.js';
import {crystalAudio} from './echo.js';
const {sin,cos,min,max,PI}=Math;
export function soundscape(options){
 let crystal,ctx,master,duck,air,echo,noise,beat=0,next=0,phase='menu',seq=0,last=-1,voice,callTimer,active=[],lastWarn=-10,nextSurge=-1;
 const rnd=random(1876);
 function enable(){
   if(ctx){if(ctx.state==='suspended')ctx.resume().catch(()=>{});return}
   try{
    ctx=new (window.AudioContext||window.webkitAudioContext)();
    let limit=ctx.createDynamicsCompressor();limit.threshold.value=-14;limit.ratio.value=4.2;limit.knee.value=16;limit.attack.value=.004;limit.release.value=.23;
    master=ctx.createGain();duck=ctx.createGain();air=ctx.createGain();
    limit.connect(master);master.connect(ctx.destination);
    duck.connect(limit);air.connect(duck);air.gain.value=.38;
    let ir=ctx.createBuffer(2,ctx.sampleRate*1.9|0,ctx.sampleRate);
    for(let j=0;j<2;j++){
      const d=ir.getChannelData(j);
      for(let i=0;i<d.length;i++)d[i]=(rnd()*2-1)*(1-i/d.length)**3.19*(i<ctx.sampleRate*.043?.012:.88)
    }
    const convol=ctx.createConvolver();convol.buffer=ir;convol.connect(duck);echo=ctx.createGain();echo.gain.value=.19;echo.connect(convol);
    crystal=crystalAudio(ctx,limit,echo);
    noise=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate);
    const x=noise.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=rnd()*2-1;
    try{window.speechSynthesis?.getVoices()}catch{}
    for(let i=0;i<3;i++){
     const src=ctx.createBufferSource(),b=ctx.createBiquadFilter(),lfo=ctx.createOscillator(),g=ctx.createGain(),vol=ctx.createGain();
     src.buffer=noise;src.loop=true;src.playbackRate.value=.63+i*.3;
     b.type='bandpass';b.frequency.value=[217,462,812][i];b.Q.value=[.6,1.3,6.1][i];
     lfo.frequency.value=[.14,.09,.063][i];g.gain.value=[110,120,231][i];lfo.connect(g);g.connect(b.frequency);
     vol.gain.value=[.24,.087,.061][i];src.connect(b);b.connect(vol);vol.connect(air);src.start(0,rnd()*3);lfo.start()
    }
    update();ctx.resume().catch(()=>{});
   }catch(e){console.warn('音频不可用',e);ctx=null}
 }
 function update(){
  if(!ctx)return;
  const now=ctx.currentTime;
  master.gain.setTargetAtTime(options.muted?0:options.volume*.95,now,.028);
  if(options.radio===false||options.muted||!options.volume)stopCall()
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
  if(!ctx)return;
  const now=ctx.currentTime;
  for(const a of active)if(a.end>now){
   a.v.gain.cancelScheduledValues(now);a.v.gain.setTargetAtTime(.0001,now,.03);
   try{a.source.stop(now+.15)}catch{}
  }
  active=[];stopCall()
 }
 const lines=[
 '雪线观测站，已经失联七十二小时。',
 '东西两座信标，全部离线。',
 '等等，环里有东西。',
 '棱体群正在苏醒！',
 '重启两座信标，切断蚀心的能量。',
 '护盾增强，西侧信标已上线。',
 '冲刺加速，东侧信标已上线。',
 '连接已恢复。蚀心暴露。',
 '警告，检测到新一批棱体。',
 '干扰解除。前往巨环下方撤离。',
 '你做到了。欢迎回家。'
];
 function stopCall(){
   clearTimeout(callTimer);
   if(voice){
     voice=null;
     try{window.speechSynthesis.cancel()}catch{}
   }
   if(ctx){duck.gain.cancelScheduledValues(ctx.currentTime);duck.gain.setTargetAtTime(.95,ctx.currentTime,.09)}
 }
 // Prefer a device-local voice. Captions and mission prompts work independently.
 function call(n,delay=0){
  if(!ctx||options.muted||!options.volume||options.radio===false)return;
  stopCall();
  rush(4620,950,.14,.12,delay);note(900,920,.079,.044,'sine',delay+.038);
  callTimer=setTimeout(()=>{
    if(document.hidden||options.muted||!options.radio||!options.volume)return;
    try{
     const synth=window.speechSynthesis;
     const v=synth?.getVoices().find(a=>a.localService&&/^zh[-_](CN|Hans)/i.test(a.lang));
     if(!v||synth.speaking)return;
     const line=new SpeechSynthesisUtterance(lines[n]);
     line.voice=v;line.lang=v.lang;line.volume=Math.min(.91,options.volume*.92);
     line.rate=1.17;line.pitch=.92;
     line.onstart=()=>{if(voice===line){
      duck.gain.setTargetAtTime(.52,ctx.currentTime,.03);
      duck.gain.setTargetAtTime(.95,ctx.currentTime+3.25,.15)
     }};
     line.onend=line.onerror=()=>{
       if(line!==voice)return;
       voice=null;duck.gain.cancelScheduledValues(ctx.currentTime);
       duck.gain.setTargetAtTime(.95,ctx.currentTime,.12);
       rush(2600,3200,.16,.09)
     };
     voice=line;synth.speak(line)
    }catch{voice=null}
  },(delay+.041)*1000)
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
 function cue(type,amount=0,pan=0){
  if(!ctx||options.muted)return;
  switch(type){
   case 'hover':note(604,691,.059,.03);break;
   case 'ui':note(733,620,.11,.047);note(1265,1065,.06,.028,'sine',.044);break;
   case 'close':note(484,275,.14,.046);break;
   case 'open':rush(528,2750,.23,.097);note(368,550,.37,.064,'triangle');break;
   case 'dash':rush(5100,132,.53,.391);note(215,33,.46,.235,'sine');break;
   case 'cast':{
    active.push(crystal('pulse'+amount,amount===1?.79:.65,0,.078));
    break
   }
   case 'reload':note(233,112,.33,.121,'triangle');rush(625,2952,.5,.187,.051,1.08);break;
   case 'ready':note(870,1014,.18,.071);note(1265,1352,.19,.067,'sine',.06);break;
   case 'loot':case 'install':{
    rush(1503,353,.23,.144);
    for(let i=0;i<3;i++)note([448,671,895][i], [448,671,895][i]*1.01,.52,.084,'sine',.071*i,.007,1.25);
    break
   }
   case 'jump':rush(1910,448,.21,.13);break;
   case 'step':rush(1010,241,.11,.134,0,.75,pan);note(88,41,.12,.065);break;
   case 'land':rush(573,186,.32,.192);note(108,52,.27,.143);break;
   case 'charge':note(214,597,.63,.057,'sine',0,.083,.75,pan);break;
   case 'orb':note(394,106,.39,.108,'triangle',0,.006,.7,pan);break;
   case 'field':note(426,288,.26,.11);note(426,288,.26,.109,'sine',.29);break;
   case 'eruption':boom(.55);break;
   case 'damage':rush(1440,126,.45,.238);note(149,36,.385,.27,'triangle');break;
   case 'impact':active.push(crystal('contact',.405,.031,pan*.49));break;
   case 'destroy':
    active.push(crystal('break',.68,.042,pan));
    note(1224,1457,.345,.093,'sine',.09,.003,.59,pan);
    note(1770,1870,.321,.062,'sine',.143,.002,.78,pan);
    break;
   case 'boss':boom();call(9,.39);chord(73,[0,7,12,16,21],4,.087);break;
   case 'surge':boom(.46);if(ctx.currentTime-lastWarn>5){lastWarn=ctx.currentTime;call(8,.18)}break;
   case 'station':
    chord(146,[0,7,12,16],2.2,.084);note(118,591,1.33,.141,'sine',0,.07,1.67);
    call(amount===2?7:5+amount,.13);break;
   case 'lost':boom(.75);note(446,39,1.59,.29,'sine');break;
   case 'win':chord(98,[0,7,14,19,28],5,.115);call(10,.27);break
  }
 }
 function movie(t){
  const events=[
   [0,()=>{boom(.65);chord(55,[0,7,12,14,19],6,.099)}],
   [.93,()=>call(0)],[3.99,()=>rush(151,2846,.96,.216,0,.69,.17,.48)],
   [4.51,()=>{boom(.69);chord(43.65,[0,7,14,17,24],5,.136)}],[4.91,()=>call(1)],
   [7.61,()=>{rush(182,1683,1.34,.26,0,.89,.17,.64);note(64,147,1.2,.163,'triangle',0,.41)}],
   [8.54,()=>{chord(41.2,[0,7,15,24,27],4,.134);boom(.71)}],[9.29,()=>call(2)],
   [9.95,()=>{note(70,531,1.64,.209,'triangle',0,1.37,1.4);rush(137,3240,1.5,.189,0,1.14,0,1.14)}],
   [11.55,()=>{boom(1.36);rush(3728,126,1.73,.37);chord(36.7,[0,7,12,15,22],5,.127)}],
   [12.52,()=>call(3)],[13.73,()=>{cue('orb',0,-.65);note(286,172,.45,.16,'triangle',.087,.06,.92,.61)}],
   [15.32,()=>{boom(.72);chord(55,[0,7,12,19,22],4.3,.087)}],[15.43,()=>call(4)],
   [17.63,()=>{rush(861,2387,.69,.14);cue('ready')}]
  ];
  for(let [q,act] of events)if(last<q&&t>=q)act();
  last=t
 }
 function tick(mode,g,t){
  if(!ctx)return;
  if(phase!==mode){
   if(phase==='movie'||mode==='movie')silence();
   phase=mode;last=-1;beat=0;next=ctx.currentTime;
   air.gain.setTargetAtTime(mode==='play'||mode==='movie'?.614:.25,ctx.currentTime,.24);
  }
  active=active.filter(a=>a.end>ctx.currentTime);
  if(options.muted)return;
  if(mode==='movie'){movie(t);return}
  if(mode!=='play'&&mode!=='menu'&&mode!=='bench')return;
  if(ctx.currentTime<next)return;
  const fight=mode==='play'&&(g.combat>0||g.phase===1),danger=mode==='play'&&g.phase===1;
  const root=[55,43.65,48.999,41.2][Math.floor(beat/16)%4];
  let step=danger?.236:fight?.286:.399;
  if(beat%16===0)chord(root,[0,7,12,15,26],step*19,fight?.061:.044);
  if(beat%8===2||beat%16===13){
   let f=root*[3,4,6,4.5][Math.floor(beat/8)%4];
   note(f,f*.999,2.59,.043,'sine',0,.063,3.16,.47*sin(beat))
  }
  if(fight){
   if(beat%4===0||beat%16===11){note(109,37,.43,.168,'sine');rush(233,91,.24,.17)}
   if(beat%4===2)rush(2804,218,.146,.073);
   if(beat%2===0||danger)note(root*(beat%3?2:3),root*(beat%3?2:3),.327,.063,'triangle',0,.009,.7);
  }
  beat++;next+=step;if(next<ctx.currentTime-.05)next=ctx.currentTime+step;
 }
 return {enable,tick,update,cue,silence,stopCall}
}
