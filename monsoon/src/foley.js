// Short procedural sound effects. Sources are shaped noise, resonant modes, and an outdoor stereo tail.
import {random,clamp} from './math.js';
const {sin,cos,exp,tanh,PI,max,min,floor}=Math;
export function library(ctx){
 const F=ctx.sampleRate,twopi=PI*2;
 function bake(seed,length,build,norm=.93){
  let rnd=random(seed),N=Math.ceil(length*F),out=ctx.createBuffer(2,N,F),l=out.getChannelData(0),r=out.getChannelData(1);
  const noise=()=>2*rnd()-1;
  function voice(delay,duration,pan,gain,func){
    const q=floor(F*delay),end=min(N,q+floor(F*duration));
    const left=gain*Math.sqrt(1-pan),right=gain*Math.sqrt(1+pan);
    for(let j=q;j<end;j++){
      let x=func((j-q)/F,j);
      l[j]+=x*left;r[j]+=x*right
    }
  }
  const band=(delay,amplitude,decay,low,high,pan=0,rise=.00048)=>{
    let smooth=0,dc=0,a=1-exp(-twopi*low/F),b=1-exp(-twopi*high/F);
    voice(delay,decay*7.1,pan,amplitude,t=>{
      const n=noise();smooth+=(n-smooth)*b;dc+=(smooth-dc)*a;
      return (smooth-dc)*min(1,t/rise)*exp(-t/decay)
    })
  };
  const thump=(delay,amplitude,base,offset,decay,pan=0)=>{
    voice(delay,decay*6.8,pan,amplitude,t=>sin(twopi*(base*t+offset*.014*(1-exp(-t/.014))))*exp(-t/decay)*min(1,t/.00061))
  };
  build({rnd,noise,voice,band,thump,l,r,N});
  let peak=.025;
  for(let i=0;i<N;i++){
   l[i]=tanh(l[i]);r[i]=tanh(r[i]);peak=max(peak,Math.abs(l[i]),Math.abs(r[i]))
  }
  for(let i=0;i<N;i++){l[i]*=norm/peak;r[i]*=norm/peak}
  return out
 }
 function report(j,short=false){
  return bake(12681+913*j,1.14,({rnd,noise,voice,thump,band,l,r,N})=>{
   const k=short?1.23:1,tail=short?.84:1;
   // A compact, sharply transient attack. Sub-100ms layers have different textures.
   band(0,2.41,.0029,1730,15510);
   band(.00042,2.19,.0123*tail,362*k,7480*k);
   band(.00113,3.28,.0188*tail,134*k,1660*k);
   thump(.00114,.89,74*k,143,.022*tail);
   thump(.00051,.422,52*k,64,.0464*tail);
   thump(.00222,.325,122*k,83,.022);
   band(.003,2.71,.069,57,411*k,-.095,.00036);
   band(.006,1.58,.038*tail,240*k,1610,.096);
   band(.005,.605,.022,1980,8010,-.157);
   // Fragmented metallic slips after the transient.
   for(let i=0;i<4;i++){
    let t=[.012,.029,.047,.078][i]+.003*rnd();
    band(t,[.67,.58,.83,.41][i],.0032+i*.001,622,5670,.24+.26*i/4,.00007);
    thump(t,.083,1173+i*257,316,.0039,.36)
   }
   // Early outdoor reflections and a diffuse decaying tail.
   let picture=l.slice(0,floor(.05*F));
   for(let j=0;j<11;j++){
    let dt=.036+(j+.38*rnd())*.021,q=floor(dt*F);
    let value=(.052+.064*rnd())*exp(-dt*7),pan=.86*noise(),a=0;
    for(let n=0;n<picture.length;n++){a+=(picture[n]-a)*.287;l[q+n]+=a*value*(1-pan);r[q+n]+=a*value*(1+pan)}
   }
   for(let s of [-.82,.82]){
    band(.014+rnd()*.018,.463,.098,164,1456,s,.012);
    band(.049+rnd()*.029,.584,.149,99,532,s,.023);
    band(.093+rnd()*.069,.138,.176,437,2626,s,.023)
   }
   band(.121,.212,.267,63,266,.17,.041)
  })
 }
 const burst=[0,1].map(k=>Array.from({length:3},(_,i)=>report(k*4+i,!!k)));
 burst.push(Array.from({length:3},(_,i)=>bake(14609+i,1.48,({rnd,band,thump})=>{
  band(0,3.32,.004,1900,14800);band(.001,2.73,.023,335,6440);
  band(.003,3.6,.059,122,1110);thump(.001,1.32,64,192,.04);thump(.006,.714,43,87,.078);
  for(let side of [-1,1]){
   band(.083+rnd()*.027,.81,.19,116,1390,side*.76,.013);
   band(.143+rnd()*.035,.57,.247,62,481,side*.6,.02)
  }
  for(let t of [.375,.508]){band(t,1.61,.008,437,5771,.18);band(t+.018,1,.011,260,1440,.23)}
 })));
 // Pre-render slight changes in heel weight, toe timing and surface response.
 const steps={};
 for(const [index,mat] of ['mud','wood','metal','stone','cloth'].entries()){
  steps[mat]=Array.from({length:5},(_,j)=>bake(35801+index*71+j,.44,({band,thump,rnd})=>{
   const q=.88+.24*rnd(),toe=.056+.039*rnd(),pan=(rnd()-.5)*.211;
   band(0,1.23,.037,56,511,pan,.006);thump(.002,.266,69*q,43,.029);
   band(.006,.47,.025,323,1852,pan,.003);
   band(toe,.72,.044,92,763,-pan,.008);
   band(toe+.018,.139,.05,1380,4430,pan,.014);
   if(mat==='mud'){
    band(.009,.41,.029,452,2544,0,.009);
    band(toe,.74,.046,240,1677,0,.014);
    band(toe+.026,.32,.059,634,3420,-pan,.024);
    for(let k=0;k<14;k++){
     const t=.018+rnd()*.149;
     band(t,.15+.23*rnd(),.002+.006*rnd(),1470,5630,rnd()-.5);
     if(k<5)thump(t,.047,393+rnd()*641,-162,.006,rnd()-.5)
    }
   }else if(mat==='wood'){
    thump(.003,.29,134*q,46,.043);thump(.009,.102,246*q,28,.058);
    band(.003,1.47,.013,172,1430);band(toe,.52,.023,310,2400);
    band(toe+.021,.27,.025,703,1654,pan,.011)
   }else if(mat==='metal'){
    band(.001,.947,.009,1124,5770);band(.024,.8,.041,280,1275);
    for(let [hz,g] of [[157,.25],[298,.097],[577,.052],[1132,.029]]){
     thump(.002,g,hz*q,6,.084);thump(toe,g*.35,hz*q,-4,.048)
    }
   }else if(mat==='stone'){
    band(.001,1.06,.011,506,4415);band(toe,.49,.019,790,3302);
    for(let i=0;i<6;i++)band(rnd()*.064,.23,.005,1702,6000,rnd()-.5)
   }else{
    band(.017,.592,.061,123,730,0,.022);band(toe,.51,.061,166,907,0,.024)
   }
  },.83))
 }
 const far=bake(392,.82,({thump,band})=>{
  band(0,3.1,.008,1050,8300);band(.001,2.16,.021,340,2711);
  band(.005,3.27,.063,133,776);thump(.002,.71,103,186,.023);
  band(.039,.687,.122,201,887,.2,.018);band(.081,.322,.16,81,786,-.41,.038)
 });
 const snap=bake(133,.219,({thump,band})=>{
  band(0,1.66,.015,657,3881);band(.012,1.13,.013,173,1186);thump(.002,1.02,111,169,.028);
  band(.009,1.061,.043,47,496);band(.023,1.23,.014,1240,4713);
  thump(.014,.271,1723,0,.018);thump(.015,.231,2407,0,.021)
 });
 const knock=bake(327,.36,({thump,band,rnd})=>{
  thump(0,1.79,62,131,.04);band(.002,2.72,.067,85,513);
  band(.003,1.85,.021,823,3669);band(.016,1.06,.009,2031,9098);
  for(let i=0;i<4;i++){
   let t=.024+i*.012+.007*rnd();band(t,.66,.012,433,4893,.13*i);
   thump(t,.254,1054+i*321,-173,.024,.25)
  }
 });
 const clack=bake(78,.27,({band,thump})=>{
  band(0,2.55,.004,783,8712);band(.004,2.37,.009,526,2093);
  thump(.001,.382,231,97,.016);thump(.002,.153,1647,21,.021);
  band(.011,.921,.0062,1604,9279);band(.018,1.39,.012,181,1372);band(.015,.571,.037,1444,6004)
 });
 return {steps,burst,far,snap,knock,clack}
}
