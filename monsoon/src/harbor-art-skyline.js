import {P,TAU} from './kit.js';
import {blocks,sites,ORIGIN,harborBounds as bounds} from './harbor-layout.js';
import {tint} from './harbor-art.js';
const {sin,cos,hypot,max,min,abs,pow,ceil}=Math;
const brass=0xca9b57,iron=0x3d494c,rust=0xab5633,teal=0x358486,linen=0xe7d9b6;

function tank(ctx){
 const f=ctx.frame(sites[0].x+.9,bounds.far-8.2),R=3.07;
 const a=(i,y,r=R)=>[sin(i)*r,y,cos(i)*r];
 for(let j=0;j<8;j++){
  const t=j*TAU/8,u=(j+1)*TAU/8;
  f.pole('metal',iron,a(t,-2,2.88),a(t,14.3,2.24),.176,8,.118);
  for(let y=2;y<14;y+=4){
   const d=2.88-(y+2)*.04,e=d-.16;
   f.pole('metal',brass,a(t,y,d),a(u,y+4,e),.08,5);
   f.pole('metal',iron,a(u,y,d),a(t,y+4,e),.076,5);
   f.pole('metal',iron,a(t,y,d),a(u,y,d),.124,6)
  }
 }
 const hub=(c,y,d,r,k=r)=>f.pole('metal',c,[0,y,0],[0,y+d,0],r,32,k,true);
 hub(iron,13.8,.42,3.687);hub(rust,14.17,.15,3.62);
 f.pole('tin',0x408185,[0,14.3,0],[0,19.92,0],R,32,R,true);
 hub(linen,15.07,.286,R+.017);hub(linen,18.74,.31,R+.024);
 for(let y of [14.54,15.03,15.4,18.7,19.13,19.855])hub(brass,y,.069,R+.07);
 for(let j=0;j<32;j++){
  const t=TAU*j/32,u=TAU*(j+1)/32;
  f.pole('metal',iron,a(t,14.27,3.533),a(t,15.39,3.533),.036,5);
  for(let y of [14.689,15.384])f.pole('metal',brass,a(t,y,3.533),a(u,y,3.533),.034,6);
  if(j%4===0)f.pole('metal',teal,a(t,15.47),a(t,18.67),.049,6);
  f.pole('metal',brass,a(t,20.005,R+.148),a(t,21.37,.34),.026,5)
 }
 hub(iron,19.892,.141,3.311);hub(0x724530,19.98,1.409,3.274,.293);
 hub(brass,21.366,.276,.38);hub(iron,21.613,1.42,.062);
 f.pole('light',0xff5425,[0,22.96,0],[0,23.22,0],.109,7,.109,true);
 f.panel('wash',0xff562b,0,23.1,.112,2.161,2.161);
 // Wrap the painted letter around the tank so it stays flush from side streets.
 const [u0,v0,u1,v1]=ctx.lookup.A;
 for(let i=0;i<16;i++){
  const p=(i/16-.5)*1.76,q=((i+1)/16-.5)*1.76;
  f.sheet('sign',0xffffff,a(p,15.604,R+.029),a(q,15.604,R+.029),
   a(q,18.654,R+.029),a(p,18.654,R+.029),
   [u0+i*(u1-u0)/16,v0,u0+(i+1)*(u1-u0)/16,v1])
 }
 for(let s of [-1,1]){
  f.pole('metal',brass,[s*2.245,13.89,1.868],[s*2.245,19.98,2.309],.063,6);
  f.pole('metal',iron,[s*2.245,13.7,1.868],[s*2.245,-2,1.868],.182,7)
 }
}
function crane(ctx,x,z,rot,scale=1){
 // The gantry stands beyond the seawall. The boom and both cables stay
 // outside the playable space, leaving the gallery and sight lines clear.
 const f=ctx.frame(x,z,rot),beam=(a,b,r=.108,c=rust)=>f.pole('metal',c,a.map(v=>v*scale),b.map(v=>v*scale),r*scale,5);
 const block=(c,x,y,z,w,h,d)=>f.box('metal',c,x*scale,y*scale,z*scale,w*scale,h*scale,d*scale);
 for(let s of [-1,1]){
  for(let i of [-1,1])beam([i*2.23,-1,s*1.86],[i*1.02,17,s*.99],.28);
  for(let i=0;i<7;i++){
   const y=i*2.39,u=2.18-y*.07,v=u-.164,z0=1.77-y*.044;
   beam([-u,y,s*z0],[v,y+2.39,s*(z0-.114)],.099,brass);
   beam([u,y,s*z0],[-v,y+2.39,s*(z0-.114)],.091,iron);
   beam([u,y,s*z0],[-u,y,s*z0],.129)
  }
  for(let y of [17.071,18.366])beam([-6.7,y,s*.83],[13.4,y,s*.83],.151);
  for(let j=0;j<16;j++){
   const u=-6.7+j*1.256;
   beam([u,17.071,s*.83],[u+1.256,18.366,s*.83],.079,brass);
   beam([u,18.366,s*.83],[u+1.256,17.071,s*.83],.063,rust);
   if(j%2===0)beam([u,17.071,-.83],[u,17.071,.83],.07,iron)
  }
  beam([s*1.2,18.36,0],[0,22.569,0],.179,rust);
  beam([0,22.569,0],[s<0?-6.7:13.4,18.366,0],.051,iron);
  beam([10.821+s*.082,17.02,0],[10.821+s*.082,10.67,0],.036,iron)
 }
 block(0x58605e,-5.519,16.21,0,2.223,1.644,2.164);
 block(rust,1.36,16.134,.3,2.248,1.79,2.009);
 block(0x173237,1.36,16.359,1.341,1.949,.949,.069);
 block(brass,10.82,17.216,0,1.292,.63,1.953);
 block(rust,10.82,10.43,0,.665,.556,.712);
 beam([10.82,10.24,0],[10.82,9.88,0],.076,iron);
 beam([10.82,9.88,0],[11.06,9.963,0],.076,iron);
 f.box('light',0xff7b44,0,22.64*scale,0,.213,.241,.19);
 f.panel('wash',0xff5326,0,22.674*scale,.12,1.361,1.361)
}
function cables(ctx){
 const poles=new Map(),w=ctx.world;
 function top(i){
  if(poles.has(i))return poles.get(i);
  const b=blocks[i],x=b.x+(i%2?1:-1)*(b.w/2-.56),z=b.z+(i%3?1:-1)*(b.d/2-.59);
  const y=b.top+1.614+.736*ctx.rng(),p=[x,y,z];
  w.pole('wood',0xb39265,[x,b.top-.089,z],[x,y+.261,z],.079,8,.053,true);
  w.box('metal',iron,x,y-.14,z,1.309,.096,.125);
  for(let j=-1;j<=1;j++)w.box('metal',brass,x+j*.559,y-.02,z,.1,.246,.1);
  poles.set(i,p);return p
 }
 for(let [i,j] of [[10,14],[14,11],[12,13],[14,15],[15,17],[17,19],[19,21],[21,24],[21,2],[24,22],[22,23],[23,20],[20,16],[16,11],[15,19],[6,7],[7,8],[3,4],[0,1],[3,24]]){
  const a=top(i),b=top(j),sag=min(2.13,.086*hypot(a[0]-b[0],a[2]-b[2]));
  for(let s of [-1,0,1]){
   const point=t=>[a[0]+t*(b[0]-a[0])+.559*s,a[1]+t*(b[1]-a[1])-sag*(.99+.207*s)*4*t*(1-t),a[2]+t*(b[2]-a[2])];
   for(let k=0;k<13;k++)w.pole('metal',s?0x292e2e:0x161e21,point(k/13),point((k+1)/13),s?.016:.029,4);
   if(j%4===2&&s===1){
    for(let k=0;k<9;k++){
     const t=.139+k*.077,p=point(t),q=point(t+.028),bottom=point(t+.015);
     bottom[1]-=.441-.12*sin(k*3.8);bottom[0]+=.12;bottom[2]+=.13;
     const color=[0xffaa46,0xddeac5,0x53d4dd,0xcb5e36][k%4];
     w.sheet('paint',color,q,p,bottom,bottom);w.sheet('paint',color,p,q,bottom,bottom)
    }
   }
  }
 }
}
function ridge(ctx){
 const r=ctx.rng,w=ctx.world;
 // Distant land under the docks and two irregular, gently eroded ridges.
 w.flat('stoneHill',0x738b6d,ORIGIN,-.067,0,171,171,[0,0,23,23]);
 for(let j=0;j<2;j++){
  const n=420,edge=[];
  for(let i=0;i<n;i++){
   const t=TAU*i/n;
   const peak=pow(.5+.5*sin(7*t+.55*sin(t*13)+j*4.149),3.45);
   const sweep=pow(.5+.5*cos(t*11+.68*sin(t*4)+j),2.71);
   const h=14+j*6.23+8.84*peak+4.92*sweep+1.49*cos(25*t)+.573*sin(55*t)+.54*r();
   const R=61+j*31+2.86*sin(t*9)+2.78*sin(t*13),points=[];
   for(let k=0;k<6;k++){
    const v=k/5,D=R+13*(1-pow(1-v,1.67))+1.04*r();
    points.push([ORIGIN+D*cos(t),h*v-1.5,D*sin(t)])
   }
   edge.push(points)
  }
  for(let i=0;i<n;i++)for(let k=0;k<5;k++){
   const p=edge[i],q=edge[(i+1)%n];
   w.sheet('stoneHill',tint(j?0x95b8ae:0x557769,.94+r()*.15),p[k],q[k],q[k+1],p[k+1],
    [i*.096,k*.42,(i+1)*.096,(k+1)*.42],.64+.065*k,.71+.065*k)
  }
 }
}
function palm(ctx,x,z,h,angle,lean=.8,y=0){
 const r=ctx.rng,w=ctx.world;
 const xy=t=>[x+sin(angle)*(t+.186*sin(t*P))*lean,y+h*t,z+cos(angle)*(t+.186*sin(t*P))*lean];
 const width=min(.295,h*.0198);
 for(let i=0;i<7;i++){
  const v=i/7,d=width*(1.1-.417*v);
  w.pole('wood',0xa08f77,xy(v),xy(v+1/7),d,7,d*.933);
  w.pole('metal',0x746452,xy(v),xy(v+.0089),d*1.022,7)
 }
 const [u,H,n]=xy(1);
 for(let i=0;i<14;i++){
  const f=i/14,spin=i*2.399+r()*.218,leaf=ctx.frame(u,n,spin),L=min(5.48,h*.48)*(.762+r()*.48)*(1-.274*f);
  const reach=(1-.41*f)*L,lift=(f*1.37-.595)*L,W=L*.398;
  const point=(t,s)=>[s*W*.5+t*t*W*.156,H-.139+t*lift+sin(t*P)*L*.26-.097*L*abs(s),reach*t];
  for(let k=0;k<6;k++){
   const a=k/6,b=(k+1)/6;
   for(let q=-1;q<1;q++)leaf.sheet('palm',f<.26?0x918966:0xa8ac8b,point(a,q),point(a,q+1),point(b,q+1),point(b,q),[(q+1)/2,a,(q+2)/2,b],.61+.39*a,.61+.39*b)
  }
 }
}
function growth(ctx){
 const r=ctx.rng;
 for(let side=0;side<4;side++){
  const border=ctx.frame(ORIGIN,0,side*P/2);
  for(let j=0;j<17;j++){
   const u=j*5.32-43+r()*2.35,n=42.8+r()*14.3,h=r()*10.73+8.14;
   border.panel(j%2?'oak':'rubber',0x99aa87,u,h*.5-1,n,h*1.217,h,undefined,.58,.96);
   if(j%2===0){
    const [x,_,z]=border.pt(u+r()*3,0,37.694+r()*3.648);
    palm(ctx,x,z,8.293+r()*8.34,r()*TAU,1+r())
   }
   border.panel('hedge',0xaabe9f,u,2.31,n-1.61,8.35,5.263)
  }
 }
 // Ferns in roof planters and short runners on the coping. All start
 // on a parapet or wall, with no standalone obstruction in a playable lane.
 for(let b of blocks){
  if(b.kind!=='house'&&b.kind!=='wall')continue;
  const turn=b.d>b.w?P/2:0,h=b.top,f=ctx.frame(b.x,b.z,turn);
  const W=max(b.w,b.d),D=min(b.w,b.d);
  for(let sign of [-1,1]){
   const front=f.sub(0,D*.5*sign,sign===1?0:P);
   if(b.kind==='wall'&&(b.idx>=30&&b.idx<=38||[40,42,43,46].includes(b.idx)))continue;
   for(let i=0;i<ceil(W/7.51);i++){
    const u=(r()-.5)*(W-.97),y=h+(b.kind==='house'?.143:0);
    if(b.kind==='house'){
     front.box('stone',0xab8065,u,h+.194,-.351,1.77,.398,.54,1.39);
     for(let k=0;k<4;k++){
      const frond=front.sub(u-.642+.39*k,-.329,r()*1.65-.79);
      frond.panel('fern',0xc7c7ab,0,h+.594,0,1.226,.689+r()*.323)
     }
    }
    const leaf=front.sub(u,0);
    for(let k=0;k<6;k++){
     const a=(r()-.5)*1.31,len=.384+r()*.871;
     leaf.sheet('hedge',0xadc197,[a-.347,y+.072,-.181],[a+.347,y+.072,-.181],[a+.367,y+.132,.166],[a-.351,y+.132,.166]);
     leaf.sheet('hedge',0x98a984,[a-.366,y+.133,.165],[a+.358,y+.133,.165],[a+.255,y-len,.157],[a-.282,y-len,.166])
    }
   }
   for(let i=0;i<W*.421;i++){
    const u=(r()-.5)*W,h=.17+r()*.161;
    front.panel('tuft',0xd7dba5,u,h*.475,.142,h*1.55,h,undefined,.62,1.06)
   }
  }
 }
}
export function skyline(ctx){
 ridge(ctx);growth(ctx);cables(ctx);tank(ctx);
 crane(ctx,sites[1].x,bounds.far-8.508,-.236,1.021);
 crane(ctx,bounds.west-7,-14,P/2+.187,.794);
 crane(ctx,bounds.east+8,11,P/2-.2,.823)
}
