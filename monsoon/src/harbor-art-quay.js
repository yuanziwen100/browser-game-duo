import {P,TAU} from './kit.js';
import {tint,directional} from './harbor-art.js';
import {blocks,sites,ORIGIN,streets} from './harbor-layout.js';
const {sin,cos,max,min,ceil,round,abs}=Math;
const iron=0x363e41,brass=0xae8753,rust=0x97532d,dark=0x282b2a,cream=0xcfba90;
function crate(ctx,b){
 const f=ctx.frame(b.x,b.z),{w,h,d}=b,steel=b.style===1,large=h>2;
 const trim=steel?0x536a6b:0x6d533a,main=steel?0x839792:0xdecfb6;
 const short=.065;
 f.box(steel?'case':'cargo',main,0,h/2,0,w-short,h-.06,d-short);
 f.flat('shade',0x020403,0,.009,0,w+.91,d+.91);
 for(let a of [-1,1])for(let n of [-1,1]){
  f.box('metal',iron,a*(w/2-.056),h/2,n*(d/2-.056),.111,h,.111);
  for(let y of [.101,h-.101])f.box('metal',steel?brass:iron,a*(w/2-.094),y,n*(d/2-.094),.188,.135,.188)
 }
 for(let i=0;i<4;i++){
  const W=i%2?d:w,D=i%2?w:d,F=ctx.frame(b.x,b.z,i*P/2).sub(0,D*.5);
  const steps=max(1,round(W/(large?1.63:1.88)));
  const layers=large?2:1;
  const xSpan=(W-.17)/steps,ySpan=(h-.141)/layers;
  for(let j=0;j<steps;j++)for(let k=0;k<layers;k++){
   const x=(j+.5-steps/2)*xSpan,y=(k+.5)*ySpan+.072;
   F.panel(steel?'case':'cargo',steel?0xddd8bd:0xe3d1bf,x,y,-.024,xSpan,ySpan);
   if(steel){
    for(let s of [-1,1])F.box('metal',brass,x+s*xSpan*.286,y,-.012,.037,ySpan,.018);
    F.box('metal',dark,x,y-.143,-.014,.19,.082,.024)
   }
   if((j+k+i+b.idx)%3===1)F.label('freight',x-.043,y+.112,-.006,min(xSpan*.41,.385),.17);
   if(j>0)F.box('metal',trim,x-xSpan/2,y,-.021,.076,ySpan,.041)
  }
  for(let y of [.053,h-.053])F.box(steel?'metal':'wood',trim,0,y,-.026,W-.129,.104,.048);
  if(steel&&i%2===0)F.label('stripes',0,h-.057,.002,W*.45,.069)
 }
 for(let j of [-1,1])f.box('metal',steel?brass:iron,j*w*.286,h-.014,0,.037,.028,d-.08)
}
function sacks(ctx,b){
 const turn=b.d>b.w,f=ctx.frame(b.x,b.z,turn?P/2:0),r=ctx.rng;
 const W=max(b.w,b.d),D=min(b.w,b.d),h=b.h;
 const rows=ceil(h/.319),cols=max(2,round(W/.841)),deep=max(2,round(D/.564));
 f.flat('shade',0x030704,0,.01,0,W+1.1,D+.94);
 // Rounded corners overlap at the seams. Stay inside the rectangular hull.
 for(let j=0;j<rows;j++){
  const c=cols+(j%2),sx=W/c,sz=D/deep,Y=h*j/rows,H=h/rows;
  for(let i=0;i<c;i++)for(let k=0;k<deep;k++){
   const center=f.sub((i+.5-c*.5)*sx,(k+.5-deep*.5)*sz);
   const col=tint(j%3===0?0xbfae92:0xd3ccb1,1.024+r()*.443);
   const sections=[[0,.769],[.147,.919],[.49,1],[.81,.954],[.954,.768]];
   const path=(id,y,size)=>{
    const a=id*TAU/12;
    const s=t=>Math.sign(t)*abs(t)**.48;
    return [sx*.5*size*s(cos(a)),Y+H*y,sz*.5*size*s(sin(a))]
   };
   for(let side=0;side<12;side++){
    for(let step=0;step<sections.length-1;step++){
     let low=sections[step],high=sections[step+1];
     center.sheet('cloth',col,path(side+1,...low),path(side,...low),path(side,...high),path(side+1,...high),
      [(side+1)/12,low[0],side/12,high[0]],.56+.44*low[1],.54+.46*high[1])
    }
    const v=[0,Y+H,0],a=path(side+1,.954,.768),c=path(side,.954,.768);
    center.sheet('cloth',col,v,a,c,v,[.5,.5,.5+a[0]/sx,.5-a[2]/sz,.5+c[0]/sx,.5-c[2]/sz,.5,.5])
   }
   if(k===0||k===deep-1){
    const sign=k===0?-1:1;
    center.box('cloth',0xb5a487,0,Y+H*.48,sign*(sz/2-.008),sx*.749,.012,.014)
   }
  }
 }
 f.box('cloth',0x8f825f,0,h*.482,0,W-.114,h*.922,D-.094,1.22)
}
function ringSegment(f,c,y,start,end,r0,r1){
 const p=(t,d)=>[d*cos(t),y,d*sin(t)];
 f.sheet('paint',c,p(start,r0),p(end,r0),p(end,r1),p(start,r1))
}
function landing(ctx,site){
 const f=ctx.frame(site.x,site.z),R=site.radius,col=site.code==='A'?0xffb43b:0x4ad6dc;
 // Leave the central beacon position unobstructed. The radius follows the
 // objective logic, including short dashes where the paving is worn.
 for(let i=0;i<96;i++){
  const a=i*TAU/96,b=(i+1)*TAU/96;
  ringSegment(f,0x383b35,.013,a,b,R-.304,R);
  ringSegment(f,tint(col,1.05+.134*sin(i*11)),.015,a,b,R-.117,R-.025);
  if(i%3!==2)ringSegment(f,col,.015,a,b-.007,R-.264,R-.198);
  if(i%4!==3)ringSegment(f,col,.012,a,b-.008,R-.681,R-.637);
  if(i%8<6)ringSegment(f,col,.014,a,b,1.822,1.866)
 }
 for(let j=0;j<4;j++){
  const p=f.sub(0,0,j*P/2);
  p.flat('paint',col,0,.017,R-.473,.399,.246);
  for(let s of [-1,1])p.flat('paint',col,s*.326,.017,R-.473,.056,.221);
  p.flat('light',tint(col,.39),0,.018,R-.082,.56,.057)
 }
 f.glyph(site.code,0,.018,0,5.21,2.96);
 for(let u of [-1,1])for(let v of [-1,1]){
  f.flat('paint',col,u*2.45,.016,v*2.09,.094,.569);
  f.flat('paint',col,u*2.227,.016,v*2.342,.538,.073)
 }
}
function paintRoutes(ctx){
 const front=(k,i,offset,label,w=2.62)=>{
  const b=blocks[k],d=i%2?b.w:b.d;
  const f=ctx.frame(b.x,b.z,i*P/2).sub(offset,d*.5);
  if(label[0]!=='s'){directional(f,0,1.99,.129,label,w,w*.478);return}
  const height=.703;
  f.box('stone',cream,0,1.99,.065,w+.113,height+.137,.122,1.6);
  f.label(label,0,1.99,.129,w,height);

 };
 front(30,0,6.64,'B-1',3.086);front(31,0,-3.454,'A1',3.011);
 front(30,2,-6.64,'B1',2.85);front(31,2,3.454,'A-1',2.81);
 front(38,0,.31,'B-1',2.31);front(46,0,-.14,'A1');front(42,0,.1,'A-1',3.36);
front(40,2,0,'street7',1.89);
front(36,0,.044,'street6',2.01);
 front(29,2,0,'street0',3.75);front(28,0,0,'street1',3.75);
 const water=streets[8],f=ctx.frame(water.x,water.z);
 for(let sign of [-1,1]){
  f.flat('metal',iron,0,.008,sign*1.158,23,.176);
  f.flat('paint',0xdcaf4e,0,.009,sign*1.165,23,.044);
  f.flat('metal',0x494f4b,0,.007,sign*.376,23,.079)
 }
 for(let x=-11.5;x<=11.5;x+=1.433)f.flat('metal',iron,x,.009,0,.074,2.485);
 for(let i of [-1,1])f.sub(i*4.282,0,P).glyph('street8',0,.012,0,1.77,.759);
 // Flush brass rails on the B gallery floor and paired quay paint traces.
 for(let sign of [-1,1]){
  const q=ctx.frame(streets[6].x+.5,2.946);
  q.flat('metal',brass,sign*1.12,.009,0,.093,14.281);
  for(let i=0;i<12;i++)q.flat('paint',0x43453d,sign*1.12,.011,i*1.184-6.479,.183,.168)
 }
 for(let [x,z,angle] of [[31.12,4.2,0],[-29.22,12.25,0],[-8.02,24.084,P*.5],[7.39,23.937,-P*.5],[.556,-10,0]]){
  const q=ctx.frame(ORIGIN+x,z,angle);
  for(let i=0;i<3;i++)q.flat('paint',tint(cream,.58),0,.012,-i*.341,1.74,.117)
 }
}
export function quay(ctx){
 for(const b of blocks){
  if(b.kind==='crate')crate(ctx,b);
  if(b.kind==='bags')sacks(ctx,b)
 }
 for(let site of sites)landing(ctx,site);
 paintRoutes(ctx)
}
