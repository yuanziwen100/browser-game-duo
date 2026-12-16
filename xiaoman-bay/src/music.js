// A tiny original score for the bay. Generated locally, no assets fetched or permissions requested.
export function makeMusic(){
 let ctx,gain,score,wind,rainGain,canPlay=false,tickAt=0,pulse=0,musicOn=true;
 const hz=n=>440*Math.pow(2,(n-69)/12);
 function unlock(){
  if(!canPlay||typeof window==='undefined')return;
  try{
   if(!ctx){
    const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
    ctx=new C();
    gain=ctx.createGain();gain.gain.value=.5;
    const lim=ctx.createDynamicsCompressor();lim.threshold.value=-16;lim.ratio.value=6;gain.connect(lim);lim.connect(ctx.destination);
    score=ctx.createGain();score.gain.value=musicOn?1:0;score.connect(gain);
    const buf=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate),xs=buf.getChannelData(0);
    for(let i=0;i<xs.length;i++)xs[i]=Math.random()*2-1;
    const air=ctx.createBufferSource();air.buffer=buf;air.loop=true;
    const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=630;
    wind=ctx.createGain();wind.gain.value=.04;air.connect(lp).connect(wind).connect(gain);
    const hp=ctx.createBiquadFilter();hp.type='bandpass';hp.frequency.value=3600;hp.Q.value=.6;
    rainGain=ctx.createGain();rainGain.gain.value=0;air.connect(hp).connect(rainGain).connect(gain);air.start();
    tickAt=ctx.currentTime+.25;
   }
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  }catch{ctx=null}
 }
 function prefs(s){
  canPlay=s.audio;musicOn=s.music;
  if(ctx){gain.gain.setTargetAtTime(canPlay?.5:0,ctx.currentTime,.033);score.gain.setTargetAtTime(musicOn?1:0,ctx.currentTime,.065)}
 }
 function tone(n,start,duration,level,type='sine',bend=0,dest=gain){
  if(!ctx||!canPlay)return;
  const a=ctx.createOscillator(),v=ctx.createGain();
  a.type=type;a.frequency.setValueAtTime(hz(n),start);
  if(bend)a.frequency.exponentialRampToValueAtTime(hz(n+bend),start+duration*.83);
  v.gain.setValueAtTime(.00001,start);
  v.gain.exponentialRampToValueAtTime(level,start+Math.min(.017,duration*.2));
  v.gain.exponentialRampToValueAtTime(.00005,start+duration);
  a.connect(v);v.connect(dest);a.start(start);a.stop(start+duration+.02);
  a.onended=()=>{a.disconnect();v.disconnect()};
 }
 const motifs={click:[74],seed:[62,69],hoe:[43,35],water:[77,72,81,74],sickle:[67,71,74],pet:[72,76],apple:[64,71],shop:[65,69,74],house:[69,66,62],sell:[76,83,88],pick:[79,86],goal:[62,66,69,76],dawn:[55,62,67,71,74],night:[71,69,62],boom:[62,74,78,81,86],error:[53,50],eat:[64,67,74]};
 function play(id){
  if(!ctx||!canPlay||ctx.state!=='running')return;
  const t=ctx.currentTime;
  (motifs[id]||motifs.click).forEach((note,j)=>{
   const blunt=id==='hoe',long=['dawn','goal','night','boom'].includes(id);
   tone(note,t+j*(long?.129:.071),long?1.02:.32,blunt?.15:.077,blunt?'triangle':'sine',blunt?-10:id==='water'?6:id==='pet'?3:0);
  });
 }
 const chords=[[50,57,62,66,69],[45,52,61,66,69],[47,54,62,66,71],[43,50,59,62,69],[42,49,57,61,66],[43,50,59,62,67],[40,47,55,62,66],[45,52,61,64,71]];
 const tune=[74,0,0,76,78,0,81,0, 76,0,73,0,69,0,0,0, 71,0,74,0,78,0,76,74, 71,0,69,0,67,0,0,0, 69,0,73,74,76,0,73,0, 71,0,74,0,79,0,0,0, 78,0,76,0,74,0,71,0, 73,0,69,0,0,0,0,0];
 function tick(s,rain){
  if(!ctx||!canPlay||ctx.state!=='running')return;
  const t=ctx.currentTime;
  if(tickAt>t+.13)return;
  wind.gain.setTargetAtTime(.042+.024*Math.sin(t*.74),t,.38);
  rainGain.gain.setTargetAtTime(rain?.036:0,t,.5);
  if(tickAt<t-.08)tickAt=t+.02;
  let night=s.minute>1110;
  const i=pulse%8,c=chords[Math.floor(pulse/8)%8],l=tune[pulse%64];
  if(musicOn){
   if(i===0||i===4)tone(c[i===0?0:1],tickAt,1.62,.062,'sine',0,score);
   const j=[1,3,2,0,4,3,2,0][i];
   if(j)tone(c[j]+(pulse%128>=64&&i===4?12:0),tickAt,.93,.028,'triangle',0,score);
   if(l&&pulse%192<128){
    const n=(pulse%128>=64&&pulse%16>9?l+12:l)-(night?12:0);
    tone(n,tickAt,1.1,.053,'sine',0,score);tone(n+12,tickAt+.01,.27,.009,'sine',0,score);
   }
  }
  pulse++;tickAt+=night?.469:rain?.428:.363;
 }
 function visibility(hidden){
  if(!ctx)return;
  if(hidden)ctx.suspend().catch(()=>{});else if(canPlay)ctx.resume().catch(()=>{});
 }
 return {unlock,prefs,play,tick,visibility};
}
