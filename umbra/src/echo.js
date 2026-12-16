// Short, stereo textures baked in memory once, avoiding per-shot oscillator allocation.
import {random} from './layout.js';
const {sin,exp,min,max,PI,tanh}=Math;
const TAU=2*PI;
export function crystalAudio(ctx,out,reverb){
 const bank=new Map(),rng=random(328865);
 function render(key,length,fn){
   const rate=ctx.sampleRate;
   const buf=ctx.createBuffer(2,Math.round(rate*length),rate);
   for(let c=0;c<2;c++){
     const data=buf.getChannelData(c);
     let brown=0,fine=0,mid=0;
     for(let i=0;i<data.length;i++){
       const t=i/rate,x=rng()*2-1;
       brown+=(x-brown)*min(1,1830/rate);
       fine+=(x-fine)*min(1,31900/rate);
       mid+=(x-mid)*min(1,10300/rate);
       const env=min(1,t*3100,(length-t)*180);
       data[i]=env*tanh(fn(t,c,x-fine,mid-brown,brown)*1.26)*.93;
     }
   }
   bank.set(key,buf)
 }
 // Evolving paired pitches make the equipped crystal audible even on small speakers.
 function pulse(mode){
   const heavy=mode===1,split=mode===0;
   const span=heavy?.69:split?.38:.34;
   const low=heavy?48:split?79:64;
   render('pulse'+mode,span,(t,c,hi,mid,brown)=>{
     const u=t*(heavy?.66:1),delta=c*.0012;
     const env=exp(-u*17),excite=exp(-u*63);
     const ph=TAU*(t*low+2.29*(1-exp(-u*108)));
     const thump=sin(ph)*env*.9+sin(ph*1.982)*env*.31;
     const edge=hi*excite*.51+mid*exp(-u*43)*1.71;
     const f=heavy?190:split?431:283;
     const chime=sin(TAU*(f*t+(16+delta*180)*(1-exp(-u*40))))*exp(-u*27)*.287;
     const sheen=sin(TAU*(.52*f*(t+delta)+9.63*(1-exp(-u*33))))*exp(-u*14)*.155;
     let after=(brown*exp(-u*13)*.85+mid*exp(-u*15)*.22)*(1-exp(-u*35));
     if(split){
       let a=t-.021-.003*c;
       if(a>0)after+=(sin(TAU*(a*(502+c*49)+4.84*(1-exp(-a*60))))*.25+mid*.59)*exp(-a*27);
     }else if(heavy){
       let a=t-.042;
       if(a>0)after+=(sin(TAU*(65*a+1.7*(1-exp(-a*43))))*.291+mid*.67)*exp(-a*11)
     }
     return edge+thump+chime+sheen+after
   })
 }
 for(let i of [-1,0,1])pulse(i);
 render('contact',.236,(t,c,hi,mid,brown)=>{
    const twang=sin(TAU*t*(1860+39*c))*exp(-t*52)+.69*sin(TAU*t*(2784+61*c))*exp(-t*31);
    const tail=sin(TAU*(t*470+2.67*(1-exp(-t*41))))*exp(-t*42);
    return (mid*1.65+hi*1.72)*exp(-t*85)+twang*.346+tail*.388
 });
 render('break',.68,(t,c,hi,mid,brown)=>{
   const tick=sin(TAU*(t*94+2.82*(1-exp(-t*44))))*exp(-14*t);
   let v=.72*tick+1.94*mid*exp(-t*20)+.91*hi*exp(-t*31);
   for(let i=0;i<9;i++){
     let u=t-(.009+.0093*i+.00239*i*i+.003*c*(i%3));
     if(u<0)continue;
     const wave=sin(TAU*u*(912+((i*2719)%3300)+c*3.9));
     v+=(wave*.15+hi*.29)*exp(-u*(21+i*1.66))*(1-i*.071);
   }
   return v
 });
 return function play(key,amp,delay=0,pan=0){
   let src=ctx.createBufferSource(),gain=ctx.createGain();
   src.buffer=bank.get(key);if(!src.buffer)return;
   src.playbackRate.value=.932+.134*rng();
   gain.gain.value=amp;src.connect(gain);
   if(pan&&ctx.createStereoPanner){
      let stereo=ctx.createStereoPanner();stereo.pan.value=max(-.76,min(.76,pan));gain.connect(stereo);stereo.connect(out)
   }else gain.connect(out);
   let send=ctx.createGain();send.gain.value=key==='contact'?.32:.91;gain.connect(send);send.connect(reverb);
   const when=ctx.currentTime+delay;
   src.start(when);
   return {source:src,v:gain,when,end:when+src.buffer.duration/src.playbackRate.value};
 }
}
