// Animated pixel surf. Each tuple gives the beach contour at low and high tide.
const shore=[[669,1680,1680],[681,1621,1608],[693,1530,1510],[706,1519,1466],[723,1479,1388],[737,1416,1330],[756,1374,1276],[776,1341,1208],[791,1349,1192],[805,1364,1203],[822,1354,1181],[838,1333,1193],[852,1358,1235],[863,1380,1298],[878,1407,1351],[899,1461,1383],[914,1486,1410],[941,1532,1434]];
const {sin,round,max,min,floor}=Math;
function smooth(a){a=max(0,min(1,a));return a*a*(3-2*a)}
const profile=[];
for(let y=669;y<942;y+=3){
 const j=shore.findIndex(([h])=>h>y),[y0,a,b]=shore[j-1],[y1,c,d]=shore[j],f=(y-y0)/(y1-y0);
 profile.push([y,a+(c-a)*f,b+(d-b)*f]);
}
export function surf(g,t,q,rain,night,dusk){
 if(q<.005)return;
 const step=3,w=1672,flow=t*1.88;
 const day=rain?[[105,170,166],[47,127,151],[37,106,129]]:[[105,217,205],[19,192,201],[14,162,187]];
 const dark=[[55,104,160],[28,81,140],[15,62,112]];
 const foam=night>.55?'#bdddf4':rain?'#e1f6ed':'#fffcf0';
 const mix=(a,b,f)=>a.map((k,j)=>round(k+(b[j]-k)*f));
 const ramp=day.map((c,i)=>mix(c,dark[i],night));
 const water=Array.from({length:36},(_,i)=>{
  const col=i<=18?mix(ramp[0],ramp[1],i/18):mix(ramp[1],ramp[2],(i-18)/17);
  return 'rgb('+col.join(',')+')';
 });
 const opacity=smooth(q*3.5);
 g.save();
 for(let j=0;j<profile.length;j++){
  const [y,a,b]=profile[j],pulse=sin(flow+j*.14)+.74*sin(flow*1.4-j*.21);
  const edge=step*round((a+(b-a)*q+q*(pulse*4.31+sin(j*.88)*2.91+sin(j*1.79+flow*.67)*2))/step);
  const width=min(w-edge+1,a-edge+96);
  if(width<1)continue;
  g.fillStyle=foam;g.globalAlpha=opacity*.21;g.fillRect(edge-6,y,18,step);
  for(let k=0;k<width;k+=6){
   const noise=sin((y+.24*k)*.43-.99*t)+.78*sin(.95*j+.048*k+flow)+.6*sin(j*6.07+.3*k-flow);
   const f=min(35,max(0,floor(k*.211+noise*2.2)));
   g.fillStyle=water[f];g.globalAlpha=opacity*min(.99,.44+k*.021)*smooth((width-k)/70);
   g.fillRect(edge+k,y,6,step);
  }
  const curl=round((30+8*pulse+sin(j*.27+flow*.69)*13+sin(j*1.2)*5)/3)*3;
  g.fillStyle=foam;g.globalAlpha=opacity*(.66+.23*sin(j*.42+flow));
  g.fillRect(edge,y,step*(j%4===0?3:2),step);
  if(j%4!==0){g.globalAlpha=.42*opacity;g.fillRect(edge+10+round(5*sin(j*1.6)),y,step*2,step)}
  if(curl<width-40&&sin(.52*j+flow*.7)>.06){g.globalAlpha=opacity*.62;g.fillRect(edge+curl,y,6+round(4*sin(1.12*j)),step)}
  if(j%3===1){
   const f=sin(4.3*j+flow*.3),foamX=round(55+(f+1)*29);
   g.globalAlpha=.44*opacity;
   if(foamX<width-25)g.fillRect(edge+foamX,y,15+round(8*sin(14*j)),3);
  }
 }
 g.restore();
}
