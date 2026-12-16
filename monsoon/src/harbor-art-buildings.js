// Tropical port architecture. Block hulls always use the authoritative floor,
// footprint and height. Signs and ornaments stay on walls or over the roof.
import {P,TAU} from './kit.js';
import {blocks,harborBounds} from './harbor-layout.js';
import {tint,directional} from './harbor-art.js';
const {sin,cos,abs,max,min,floor,ceil,round}=Math;
const plaster=[0xe5d6bd,0xe9e1cc,0xd0c3a8,0xe4a97e,0xaebdba];
const skirting=[0x718183,0x36747a,0x865d45,0x995039,0x506d75];
const wood=0x775338,brass=0xbc9256,iron=0x333939,tar=0x182329,ivory=0xf1ddba;
const entries={
 0:'tea',1:'warehouse',2:'quay',3:'hotel',4:'power',5:'office',6:'warehouse',7:'store',8:'quay',
 9:'hotel',10:'tea',11:'store',12:'transit',13:'quay',14:'customs',15:'hotel',16:'warehouse',
 17:'street6',18:'quay',19:'store',20:'street3',21:'tea',22:'office',23:'office',24:'power',25:'store'
};
// Front = south, right = east, rear = north and left = west.
function eachFace(ctx,b,draw){
 for(let i=0;i<4;i++){
  const w=i%2?b.d:b.w,d=i%2?b.w:b.d;
  const f=ctx.frame(b.x,b.z,i*P/2).sub(0,d/2);
  const pt=f.pt(0,0,.02);
  if(pt[0]<harborBounds.west-.02||pt[0]>harborBounds.east+.02||pt[2]<harborBounds.far-.02||pt[2]>harborBounds.near+.02)continue;
  draw(f,w,i)
 }
}
function signboard(f,key,x,y,z,w,h){
 f.box('wood',wood,x,y,z,w+.104,h+.105,.089);
 f.box('metal',brass,x,y,z+.05,w+.045,h+.054,.021);
 f.label(key,x,y,z+.062,w,h);
 for(let s of [-1,1])f.box('metal',iron,x+s*w*.374,y,z-.048,.06,h*.84,.12)
}
function lamp(f,x,y,n=.164,k=1){
 f.box('metal',iron,x,y+.191*k,n/2,.094*k,.084*k,n+.058);
 f.box('metal',iron,x,y+.143*k,n,.263*k,.081*k,.219*k);
 f.box('light',0xffc76e,x,y,n,.156*k,.239*k,.131*k);
 f.box('metal',brass,x,y-.139*k,n,.219*k,.048*k,.164*k);
 for(let a of [-1,1])f.box('metal',iron,x+a*.078*k,y,n+.067*k,.014*k,.251*k,.014*k);
 f.panel('wash',0xffac45,x,y,n+.105*k,1.47*k,1.34*k);
 f.panel('wash',0xff8d28,x,y-.32*k,.116,1.83*k,1.65*k)
}
function arch(f,x,y,n,width,rise,thick,color,segments=16){
 // Elliptical stone voussoirs in relief. No intrusion into the opening.
 for(let i=0;i<segments;i++){
  const a=P*i/segments+.004,b=P*(i+1)/segments-.004;
  const outer=width*.5+thick,high=rise+thick;
  const ends=(t,r,h,z)=>[x+cos(t)*r,y+sin(t)*h,z];
  const A=ends(a,width*.5,rise,n),B=ends(a,outer,high,n);
  const C=ends(b,outer,high,n),D=ends(b,width*.5,rise,n);
  f.sheet('stone',tint(color,.93+.097*sin(i*16)),A,B,C,D);
  f.sheet('stone',color,B,[B[0],B[1],n-.063],[C[0],C[1],n-.063],C);
  f.sheet('stone',tint(color,.65),D,[D[0],D[1],n-.063],[A[0],A[1],n-.063],A)
 }
}
function awning(f,x,y,w,accent,deep){
 const n=deep?.61:.315,h=deep?.24:.125;
 const count=max(3,round(w/.36)|1);
 for(let i=0;i<count;i++){
  const a=x+(i/count-.5)*w,b=a+w/count;
  const col=i%2?0xe5ce9e:accent;
  f.sheet('cloth',col,[a,y,.031],[a,y-h,n],[b,y-h,n],[b,y,.031]);
  f.sheet('cloth',col,[b,y,.031],[b,y-h,n],[a,y-h,n],[a,y,.031]);
  f.box('cloth',col,(a+b)/2,y-h-.059,n,b-a,.132,.035)
 }
 f.box('metal',brass,x,y-h+.005,n,w+.084,.039,.052);
 for(let s of [-1,1]){
  const u=x+s*w*.39;
  f.pole('metal',iron,[u,y-h-.23,.014],[u,y-h,n-.026],.023,5)
 }
}
function windowBay(f,x,y,w,h,kind,lit,r){
 const dark=kind===0?0x294044:0x223c39;
 f.box('stone',0xb4a38c,x,y,.023,w+.225,h+.21,.084);
 f.box('paint',tar,x,y,.064,w+.057,h+.049,.049);
 if(kind===2){
  f.panel('shutter',0xebe4d3,x,y,.097,w,h);
  f.box('wood',wood,x,y,.109,.052,h+.028,.053)
 }else{
  f.panel(lit?'light':'glass',lit?tint(0xda8339,.49+r*.571):dark,x,y,.096,w,h,undefined,lit?.36:.73,lit?1.1:1.46);
  const rim=kind===0?0x354c51:0x433a32;
  const cols=w>1.41?4:3;
  for(let j=0;j<=cols;j++)f.box('metal',rim,x+w*(j/cols-.5),y,.112,.042,h+.042,.038);
  for(let j of [-1,0,1])f.box('metal',rim,x,y+j*h*.49,.113,w+.028,.042,.039);
  if(kind===1)for(let side of [-1,1]){
   const u=x+side*(w/2+.092);
   f.panel('shutter',ivory,u,y,.129,.217,h+.052)
  }
  if(lit)f.panel('wash',0xff8c32,x,y,.149,w*1.62,h*1.62)
 }
 f.box('stone',ivory,x,y-h/2-.082,.082,w+.324,.119,.215,1.35);
 if(r>.77)f.box('stone',ivory,x,y+h/2+.081,.062,w+.211,.104,.159,1.15)
}
function balcony(f,x,y,w){
 f.box('stone',ivory,x,y,.157,w+.277,.155,.439,1.7);
 f.box('metal',brass,x,y+.611,.35,w+.17,.052,.061);
 f.box('metal',iron,x,y+.196,.35,w+.17,.043,.041);
 const n=max(3,ceil(w/.183));
 for(let j=0;j<=n;j++){
  const u=x+(j/n-.5)*(w+.1);
  f.box('metal',j%4?iron:brass,u,y+.326,.35,.025,.564,.026)
 }
 for(let side of [-1,1])f.box('metal',brass,x+side*(w/2+.052),y+.611,.195,.046,.052,.343)
}
function entrance(f,x,w,style){
 const frame=style===4?0x506366:0xe3ceab;
 const h=2.32;
 f.box('stone',frame,x,h/2,.032,w+.32,h,.071,1.26);
 f.box('paint',tar,x,h*.49,.077,w+.089,h*.98,.047);
 f.panel(style===4?'tin':'door',style===4?0x829598:0xefdbbc,x,1.127,.105,w,2.254);
 f.box('metal',brass,x,2.26,.111,w+.076,.06,.048);
 f.box('metal',iron,x,1.12,.128,.048,2.23,.038);
 for(let s of [-1,1]){
  f.box('metal',brass,x+s*.092,1.04,.149,.035,.206,.034);
  for(let y of [.35,1.85])f.box('metal',iron,x+s*(w*.5-.079),y,.13,.148,.077,.042)
 }
}
function mural(f,site,x,y,w,h,edge=true){
 const tone=site==='A'?0xeead54:0x56b9bc;
 f.box('stone',tone,x,y,.066,w+.172,h+.17,.138,2.26);
 f.panel('paint',site==='A'?0x713d28:0x1f5355,x,y,.139,w,h);
 f.label('route'+site,x,y,.146,w,h,0xfffcf4);
 if(edge)for(let a of [-1,1])lamp(f,x+a*(w/2+.316),y+.43)
}
function house(ctx,b){
 const {rng:r,world}=ctx,{x,z,w,d,h,style:s,idx}=b;
 const main=idx===14||idx===24,large=h>5.73;
 const top=h-.18;
 world.box('stone',plaster[s],x,h/2,z,w,h,d,3.69,.61);
 const frame=ctx.frame(x,z);
 frame.box('stone',0xaaa084,0,h-.08,0,w+.178,.16,d+.178,2.25);
 frame.box('metal',skirting[s],0,h-.22,0,w+.092,.083,d+.092);
 const sideA=idx===4,sideB=idx===1;
 eachFace(ctx,b,(f,width,side)=>{
  const count=max(1,floor(width/2.79)),step=width/count;
  const doorSlot=floor((count-1)/2);
  const hero=main&&(side===0||idx===24&&side===2);
  const marker=(sideA||sideB)&&side===0;
  const warehouse=s===4;
  const levels=large?2:1;
  f.box('stone',skirting[s],0,.514,.017,width,.998,.054,2.13,.57);
  f.box('stone',0x5f6257,0,.122,.054,width+.024,.231,.088,1.81,.51);
  f.box('metal',brass,0,1.051,.056,width,.038,.038);
  f.box('stone',ivory,0,1.119,.019,width,.063,.068,1.14);
  if(large)f.box('stone',ivory,0,3.267,.042,width+.169,.197,.157,1.86);
  if(warehouse&&large){
   f.panel('tin',0xa1b8bd,0,(3.52+top)/2,.02,width,top-3.52,[0,0,width*.335,1])
  }
  for(let j=0;j<=count;j++){
   const u=(j/count-.5)*(width-.184);
   if(j===0||j===count||warehouse||b.style===2){
    const col=s===4?0x4c6262:ivory;
    f.box('stone',col,u,h/2,.036,.168,h-.171,.129,2.83,.64);
    f.box('stone',skirting[s],u,.41,.087,.212,.786,.095);
    f.box('stone',col,u,h-.406,.086,.28,.232,.111)
   }
  }
  const midSigns=hero||marker;
  for(let j=0;j<count;j++){
   const u=(j+.5-count/2)*step,door=j===doorSlot&&width>2.54;
   const ww=min(1.77,step*.581),lit=r()>.69;
   if(!midSigns){
    if(door){
     entrance(f,u,min(2.04,step*.68),s);
     if(!large&&width>3.6)signboard(f,entries[idx],u,3.128,.116,min(width-.722,2.78),.733);
     if(width>3.2)lamp(f,u+(min(2.04,step*.68)*.5+.311),1.952,.177,.88)
    }else{
     windowBay(f,u,1.886,ww,1.25,warehouse?0:2,lit,r());
     if(!warehouse&&r()<.41)arch(f,u,2.6,.095,ww+.032,.34,.11,ivory,10)
    }
    if(width>3.4&&r()>.59&&!warehouse)awning(f,u,2.906,ww+.478,skirting[s],!door)
   }
   if(levels>1){
    const tall=h>7,w2=warehouse?min(step*.76,2.31):ww;
    const wy=3.294+(h-3.294)*.473,wh=min(1.77,(h-3.47)*.548);
    windowBay(f,u,wy,w2,wh,warehouse?0:(j+side+idx)%3,lit&&j!==doorSlot,r());
    if(!warehouse&&r()>.52)balcony(f,u,wy-wh/2-.082,w2+.134);
    if(tall&&!warehouse)arch(f,u,wy+wh/2+.131,.122,w2+.04,.406,.179,ivory,12);
    if(j===doorSlot&&width>5.5&&side%2===0&&!marker)signboard(f,entries[idx],u,3.248,.166,min(step+.54,3.38),.693)
   }
  }
  if(hero){
   entrance(f,0,1.843,s);
   for(let dir of [-1,1]){
    let u=dir*width*.321;
    directional(f,u,1.769,.129,side===0?(dir<0?'B-1':'A1'):(dir<0?'A-1':'B1'),2.41,1.267);
    lamp(f,dir*1.411,2.042,.174,1.13)
   }
   signboard(f,idx===14?'customs':'power',0,3.563,.167,4.087,1.046);
   awning(f,0,2.969,width-.332,idx===14?0x2c7475:0x83432f,true)
  }else if(marker){
   const code=sideA?'A':'B';
   mural(f,code,sideA?-1.07:0,1.879,sideA?3.484:4.508,2.49);
   for(let side of [-1,1])entrance(f,side*width*.323,2.25,4);
   awning(f,0,3.429,width-.113,sideA?0x995339:0x285854,true)
  }
  if(width>3.45&&r()>.277){
   const u=-width/2+.361;
   f.pole('metal',iron,[u,.128,.111],[u,h-.124,.111],.056,7);
   for(let j=0;j<3;j++)f.box('metal',brass,u,.384+j*h*.363,.086,.161,.064,.14)
  }
  if(width>4.4){
   f.flat('shade',0x030607,0,.011,.084,width*1.64,1.581)
  }
 });
 // Low parapets and rails are rooted in the roof slab. No extra obstacles
 // are placed on a traversable street.
 if(idx%3!==1||main){
  for(let sign of [-1,1])frame.box('stone',plaster[s],0,h+.098,sign*(d/2-.128),w,.204,.217,2.29);
  for(let sign of [-1,1])frame.box('stone',plaster[s],sign*(w/2-.105),h+.098,0,.212,.204,d-.13,2.29)
 }
 if(!sideA&&!sideB&&w>4&&d>3.5){
  const ux=w*.249,n=-d*.223;
  frame.box('tin',0x99a2a1,ux,h+.384,n,1.288,.774,1.134);
  frame.box('metal',iron,ux,h+.83,n,1.368,.123,1.184);
  for(let j=0;j<5;j++)frame.box('metal',0x303839,ux,h+.24+j*.081,n+.572,.908,.04,.035);
  frame.pole('metal',0x65665b,[-ux,h-.02,n],[-ux,h+.929,n],.159,10,.159,true);
  frame.pole('metal',iron,[-ux,h+.905,n],[-ux,h+1.01,n],.207,10,.207,true)
 }
}
function wall(ctx,b){
 const {world}=ctx,{x,w,h,d,z,style:s}=b;
 const dir=w>=d?0:P/2,D=min(w,d),W=max(w,d),f=ctx.frame(x,z,dir);
 world.box('stone',plaster[s],x,h/2,z,w,h,d,3.07,.5);
 f.box('stone',0x928c7c,0,.197,0,W+.01,.394,D+.048,1.58,.48);
 f.box('stone',ivory,0,h-.096,0,W+.061,.191,D+.141,1.79);
 f.box('metal',brass,0,h-.204,0,W+.038,.066,D+.078);
 const n=max(1,ceil(W/4.29));
 for(let i=0;i<=n;i++){
  const u=(i/n-.5)*(W-.246);
  f.box('stone',tint(plaster[s],.77),u,h*.507,0,.226,h*.966,D+.141,1.95,.68);
  f.box('stone',ivory,u,h-.182,0,.367,.31,D+.185,1.28);
  f.box('stone',skirting[s],u,.398,0,.31,.776,D+.19,1.41)
 }
 for(let side=0;side<2;side++){
  const a=f.sub(0,side?-D*.5:D*.5,side*P);
  a.panel('stone',skirting[s],0,.672,.038,W,.56,[0,0,W*.49,.43]);
  a.panel('paint',ivory,0,.985,.034,W,.055);
  a.flat('shade',0x030704,0,.012,.086,W*1.44,1.42);
  if(W<27&&W>3.1)lamp(a,W*.5-.412,2.477,.178,.86);
  if([32,33,35,43].includes(b.idx))grille(a,-.14,1.918,min(1.908,W*.52),.844);
  if(W>8&&W<27)for(let u of [-.077,.077])grille(a,u*W,1.87,1.65,.81)
 }
}
function grille(f,u,y,w,h){
 f.box('stone',0xc3baa2,u,y,.054,w+.214,h+.203,.082,1.33);
 f.panel('paint',0x343b38,u,y,.099,w,h);
 const n=ceil(w/.168);
 for(let i=0;i<=n;i++)f.box('metal',brass,u+(i/n-.5)*w,y,.125,.031,h,.045);
 for(let sign of [-1,1])f.box('metal',brass,u,y+sign*h*.334,.137,w+.047,.029,.036)
}
function lintel(ctx,b){
 const {world}=ctx,{x,w,h,d,z,y,style:s}=b;
 world.box(s?'tin':'stone',s?0x8c918b:ivory,x,y+h*.5,z,w,h,d,s?2.84:2.1);
 if(b.idx===50){
  // Tie the offset eastern gate to the adjoining customs building.
  const link=blocks[13],u=b.r-.09;
  world.box('metal',iron,u,b.top-.1,(b.f+link.n)/2,.325,.188,link.n-b.f+.133);
  world.pole('metal',brass,[u,b.top-.18,b.f],[link.l+.127,link.y+4.38,link.n+.016],.069,7)
 }
 if(s){
  const f=ctx.frame(x,z);
  const n=ceil(d/2.27);
  for(let j=0;j<=n;j++){
   let v=(j/n-.5)*(d-.161);
   f.box('metal',iron,0,y+.064,v,w+.028,.127,.113);
   f.box('metal',brass,0,y+.017,v,w+.05,.035,.174);
   if(j%2===1){
    f.box('metal',iron,0,y+.029,v+.123,w*.47,.058,.18);
    f.box('light',0xffd483,0,y+.013,v+.126,w*.44,.031,.086);
    f.flat('wash',0xffaf5e,0,.021,v,w*.951,4.39)
   }
  }
  for(let sign of [-1,1])f.box('metal',iron,sign*(w-.117)*.5,y+h/2,0,.165,h,d+.074)
 }else{
  for(let i of [0,2]){
   const f=ctx.frame(x,z,i*P/2).sub(0,d*.5);
   f.panel('stone',0x686d62,0,y+h*.426,.009,w,h*.842,[0,0,w*.486,.58]);
   arch(f,0,y+.011,.098,w-.43,h-.26,.188,ivory,21);
   f.box('metal',brass,0,y+h-.046,.053,w+.15,.09,.155);
   for(let side of [-1,1])lamp(f,side*(w*.5-.226),y+.441,.158,.703);
   signboard(f,b.idx===48?'street4':b.idx===50?'street2':'street5',0,y+h*.671,.161,min(2.13,w*.54),.533)
  }
 }
}
export function architecture(ctx){
 for(let b of blocks){
  if(b.kind==='house')house(ctx,b);
  if(b.kind==='wall')wall(ctx,b);
  if(b.kind==='lintel')lintel(ctx,b)
 }
}
