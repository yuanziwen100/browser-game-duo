import {roofSide,roofOverhang,canopy as eaveSpec} from './roofs.js';
import {T,V,P,TAU,mesh,group,box,rod,tube,steel,tile,batch,shade,plane,plate,ink,halo,glow,egg,paint,decal,form,ring} from './kit.js';
import {clamp,random,mix,step} from './math.js';
import {district} from './district.js';
import {palms,solids,stations,mods,poles} from './layout.js';
import {motorboat} from './boat.js';
const {sin,cos,abs,min,max,hypot,floor,ceil}=Math;
function surfaces(m){
 const t=m.maps;
 m.timber=[0x878474,0x719288,0x977558,0xcc9e6a,0x767a70].map(c=>steel(c,.68,.02,tile(t.board,2.24,1.03),.056));
 m.corr=[0x778281,0x926542,0xb0aaa1,0x72685c].map(c=>steel(c,.48,.39,tile(t.tin,1.86,1.2),.043));
 m.sidewall=steel(0xe5e2d8,.64,.2,tile(t.shed,2.08,1),.03);
 m.bamboo=steel(0xbcb6a7,.69,.04,tile(t.bamboo,2.36,1.18),.027);
 m.shutters=steel(0xcac1ab,.59,.11,t.shutters,.019);
 m.door=steel(0xc2bcad,.71,.057,t.door,.015);
 m.post=steel(0x5e4832,.66,.03,tile(t.board,1,2),.02);
 m.olive=steel(new T.Color(0x909385).multiplyScalar(1.18),.75,.035,t.canvas,.026);
 m.tarp=steel(0xc4b697,.81,.015,tile(t.canvas,1.6,1),.024);
 m.army=steel(0x7b8367,.53,.37,t.shed,.016);
 m.jeep=steel(0x444b36,.48,.37);
 m.case=steel(0xd3d1be,.54,.22,t.case,.018);
 m.packing=steel(0xbbb09d,.66,.021,t.cargo,.029);
 m.crate=[m.case,m.packing,m.packing];
 m.casement=steel(0x827d65,.579,.356,tile(t.alloy,1.22,1.467),.0047);
 m.redcloth=steel(0xb62412,.76,.03,t.khaki,.001);
 m.hessian=steel(0xb8ac8f,.77,.015,tile(t.khaki,1.2,.73),.02);
 m.stone=steel(0xb0aaa2,.75,.07,t.stone,.068);
 m.yellow=steel(0xddad44,.62,.12);
 m.tint=steel(0x253438,.23,.51);
 m.rust2=steel(0x7d3b29,.58,.4);
 m.steeltube=steel(0x645c4c,.45,.53);
 m.window=steel(0x36261b,.86,.06,null,0,{emissive:0x6c3c10,emissiveIntensity:.75});
 m.blackwell=steel(0x161511,.93,0);
 m.pad=steel(0x525437,.67,.13,tile(t.khaki,2),.018);
 m.slab=steel(0xb4b09d,.56,.19,tile(t.stone,1.6,.85),.049);
 m.bronze=steel(0x8f693a,.44,.36);
 m.sign=decal(384,160,c=>{
  c.fillStyle='#7a2617';c.fillRect(0,0,384,160);c.fillStyle='#d5bf87';
  for(let s of [-1,1]){
   c.save();c.translate(192,87);c.scale(s,1);
   for(let i=0;i<3;i++){let x=102-i*15,y=-48+i*22;c.beginPath();c.moveTo(0,4+i*17);c.lineTo(x-28,y+3);c.lineTo(x,y);c.lineTo(x-21,y+18);c.lineTo(0,19+i*17);c.fill()}
   c.restore()
  }
  c.fillRect(180,51,24,58);c.fillRect(172,48,31,11);
 });
 m.pool=new T.MeshBasicMaterial({map:m.soft,transparent:true,depthWrite:false,color:0xff8b28,blending:T.AdditiveBlending,opacity:.317,polygonOffset:true,polygonOffsetFactor:-3});
 m.deepshadow=new T.MeshBasicMaterial({map:m.soft,transparent:true,depthWrite:false,color:0x030302,opacity:.77,polygonOffset:true,polygonOffsetFactor:-6});
 m.lantern=ink(0xffbc5a,4.3);
 m.haze=new T.SpriteMaterial({map:m.soft,color:0xff922b,transparent:true,opacity:.65,blending:T.AdditiveBlending,depthWrite:false});
 m.warm=decal(512,256,c=>{
   c.fillStyle='#271b10';c.fillRect(0,0,512,256);let r=random(3271);
   for(let i=0;i<28;i++){
    c.fillStyle='rgba(243,131,33,'+(.03+r()*.21)+')';c.fillRect(r()*528,r()*260,3+r()*25,76+r()*153)
   }
   const g=c.createRadialGradient(248,70,0,242,69,159);g.addColorStop(0,'#fff7ad');g.addColorStop(.125,'#ffa429');g.addColorStop(.47,'#ff941766');g.addColorStop(1,'#f78b0800');c.fillStyle=g;c.fillRect(0,0,512,256)
 },{transparent:false,depthWrite:true,color:new T.Color(1.8,1.5,1.14)});
}
function bulb(a,m,x,y,z,r=1){
 const g=group(a,x,y,z);g.scale.setScalar(r);
 rod(g,m.black,[0,0,0],[0,.35,0],.014,6);
 rod(g,m.iron,[0,.015,0],[0,.143,0],.18,12,.054);
 rod(g,m.lantern,[0,-.127,0],[0,.01,0],.06,8,.083);
 let u=new T.Sprite(m.haze);u.position.set(0,-.09,.033);u.scale.set(1.67,1.36,1);g.add(u)
}
function buildHouse(p,m,b,r){
 const {x,z,w,d,h,style:s,roof:rise,direction:q}=b,levels=h>4.34&&s!==4?2:1,upper=h/levels;
 let wall=s===4?m.sidewall:s===3?m.bamboo:m.timber[s];
 let a=group(p,x,0,z);
 box(a,wall,0,h/2,0,w,h,d);
 box(a,m.post,0,.21,0,w+.103,.43,d+.091);
 if(levels>1)box(a,m.beam,0,upper-.04,0,w+.33,.194,d+.29);
 box(a,m.post,0,h-.11,0,w+.34,.198,d+.31);
 let roof=(s===4?m.corr[0]:m.corr[(b.idx+2)%4]),ro=group(a,0,h,0);
 ro.rotation.y=q*P/2;
 const U=q?d:w,D=q?w:d,ex=roofOverhang,L=hypot(rise,D/2);
 for(let j of [-1,1]){
  let R=group(ro,0,rise*.5,j*D*.25);
  R.rotation.x=j*Math.atan2(rise,D/2);
  box(R,roof,0,.03,j*ex*.47,U+2*roofSide,.092,L+ex);
  box(R,m.beam,0,-.046,j*(L*.5+ex-.18),U+1.67,.145,.128);
  for(let i=0;i<=floor((U+1)*1.52);i++){
   let x=-(U/2+.62)+i*.66;
   box(R,m.beam,x,-.083,ex*j*.48,.063,.114,L+.72);
   if(i%2===0)box(R,m.steeltube,x,.085,ex*j*.48,.034,.037,L+.68);
  }
  const tri=group(ro,j*(U*.5+.018),0,0);tri.rotation.y=j*P/2;
  plate(tri,m.bamboo,[[-D/2,-.022],[D/2,-.022],[0,rise]],0,.053,0);
  for(let n=-2;n<=2;n++)box(tri,m.beam,n*.34,rise*.45,.056,.041,rise*.59,.034)
 }
 rod(ro,m.iron,[-U*.5-.81,rise+.062,0],[U*.5+.81,rise+.062,0],.096,8);
 for(let i=0;i<4;i++){
  let side=group(a);side.rotation.y=i*P/2;
  let W=i%2?d:w,Z=(i%2?w:d)*.5,fr=group(side,0,0,Z);
  let north=i===2,main=i===(q?1:0),balcony=levels===2&&(main||i===0);
  let spots=ceil(W/2.68);
  for(let j=0;j<=spots;j++){
   let px=(j/spots-.5)*W;
   box(fr,m.post,px,h*.5,.062,.148,h+.12,.157);
   for(let k=0;k<levels;k++)box(fr,m.beam,px-.014,k*upper+.32,.097,.189,.29,.145);
  }
  for(let k=0;k<levels;k++){
   const yy=k*upper;
   box(fr,m.beam,0,yy+.49,.078,W+.18,.087,.096);
   let door=main||i===0?floor(spots*.5):-1;
   for(let j=0;j<spots;j++){
    let X=((j+.5)/spots-.5)*W,space=W/spots;
    let Y=yy+min(upper*.6,1.65);
    if(j===door&&k===0){
     let height=min(2.25,upper-.14),ww=s===4?space*.89:min(space-.16,1.31);
     box(fr,m.beam,X,height*.5,.106,ww+.099,height+.089,.095);
     plane(fr,m.door,X,height*.5,.16,ww,height);
     if(s===4||s===1)plane(fr,m.sign,X,height+.31,.12,1.28,.49)
    }else{
     let A=space*.66,B=min(1.074,upper*.43),warm=(!north||b.idx%2)&&((j+b.idx+k)%3===0||k===1&&main);
     box(fr,m.beam,X,Y,.07,A+.119,B+.13,.134);
     plane(fr,warm?m.warm:(j%2||s===4?m.blackwell:m.shutters),X,Y,.143,A,B);
     if(warm||j%2||s===4){
      for(let l=-1;l<=1;l++)box(fr,m.beam,X+l*A*.265,Y,.164,.043,B+.02,.048);
      box(fr,m.post,X,Y+B*.236,.165,A,.058,.046);
      if(warm)plane(fr,m.pool,X,Y,.172,A*2.5,B*2.2)
     }
     box(fr,m.beam,X,Y-B*.52,.143,A+.215,.086,.237)
    }
   }
  }
  if(balcony){
   box(fr,m.wood,0,upper-.02,.621,W+.41,.164,1.46);
   box(fr,m.beam,0,upper+.89,1.282,W+.35,.093,.085);
   box(fr,m.post,0,h-.23,1.34,W+.39,.138,.179);
   let count=ceil(W/.228);for(let j=0;j<=count;j++){
    let px=(j/count-.5)*W;box(fr,m.post,px,upper+.444,1.28,.066,.826,.067)
   }
   for(let j=0;j<=spots;j++){
    let px=(j/spots-.5)*W;
    box(fr,m.beam,px,h*.5,1.235,.124,h+.05,.128);
    rod(fr,m.beam,[px,upper-.66,1.2],[px,upper,0],.069,5);
    rod(fr,m.beam,[px,h-.65,1.2],[px,h,.22],.069,5);
   }
   const ac=eaveSpec(true,h);
   box(fr,m.corr[1],0,ac.y,ac.z,W+ac.extra,ac.thickness,ac.depth).rotation.x=ac.angle;
   bulb(fr,m,W*.22,upper+1.913,.79,.94);
   let fabric=group(fr,-W*.19,upper+.24,1.354);fabric.rotation.z=-.048;
   box(fabric,m.redcloth,0,0,0,1.28,1.62,.038);
   plane(fabric,m.sign,0,.325,.024,1.22,.53);
   for(let j=0;j<9;j++)box(fabric,m.redcloth,-.57+j*.139,-.38+.053*r(),.012,.095,.87+.19*r(),.034)
  }
  if(main||i===0&&!q){
   const yy=levels===2?upper-.24:2.35,awning=!balcony;
   if(awning){
    const ac=eaveSpec(false,h);
    box(fr,m.corr[(b.idx+1)%4],0,ac.y,ac.z,W+ac.extra,ac.thickness,ac.depth).rotation.x=ac.angle;
    box(fr,m.beam,0,yy+.041,1.86,W+.58,.115,.161);
    for(let j of [-1,1]){
     box(fr,m.post,(W*.5-.118)*j,yy*.5,1.81,.113,yy,.118);
     rod(fr,m.beam,[(W*.5-.118)*j,yy-.56,1.81],[(W*.5-.118)*j,yy+.269,.34],.073,5)
    }
   }
   bulb(fr,m,-.65,yy-.32,awning?1.43:.75,1);
   plane(fr,m.pool,-.65,yy-.55,.192,3.78,3.19);
   plane(fr,m.pool,-.65,.027,1.03,4.6,3.16,-P/2);
   if(s===4)for(let j=0;j<4;j++)box(fr,j%2?m.yellow:m.black,-W*.5+.56+j*.17,1.3,.214,.098,.229,.013).rotation.z=-.35
  }
 }
 shade(a,m,0,.018,0,w+6.19,d+6.19);
 return a
}
function canopy(p,m,b,r){
 const {x,z,w,d,h,style}=b,a=group(p,x,0,z);
 let H=h-.54,wide=w*.5,rise=w*.221,len=hypot(wide,rise),ang=Math.atan2(rise,wide),c=style===1?m.olive:m.tarp;
 box(a,c,0,H*.5,0,w,H,d);
 for(let s of [-1,1]){
  const side=group(a);side.rotation.y=s<0?P:0;
  plate(side,c,[[-wide,H-.14],[wide,H-.14],[0,H+rise]],d*.5,.19,0);
  box(side,c,w*.25,H+rise*.49-.027,0,len+.55,.111,d+.58).rotation.z=-ang;
  box(side,m.blackwell,0,1.03,d*.5+.161,1.98,2.08,.02);
  for(let t of [-1,1]){
   let drape=group(side,t*1.11,H*.58,d*.5+.197);
   box(drape,c,0,0,0,.613,H*1.29,.06).rotation.z=t*.24;
   rod(side,m.beam,[t*wide,-.01,d*.5+.086],[t*wide,H+.063,d*.5+.086],.065);
   rod(side,m.beam,[t*.914,-.01,d*.5+.196],[t*.914,H+.318,d*.5+.196],.043);
   for(let i=0;i<4;i++){
    let Z=d*(i/3-.5);
    rod(side,m.stitch||m.olive,[t*wide,.018,Z],[t*wide,H+.09,Z],.036,6);
    rod(side,m.black,[t*wide,H+.093,Z],[0,H+rise+.087,Z],.019,6);
    if(t>0)rod(side,m.iron,[wide,H,Z],[wide+.713,.04,Z],.012,5)
   }
  }
  box(side,m.post,0,H+rise-.05,d*.5+.096,.09,.25,.101);
  bulb(side,m,-.59,1.77,d*.5+.398,.88);plane(side,m.pool,-.5,1.27,d*.5+.25,2.38,2.71);plane(side,m.pool,0,.017,d*.5+.25,3.9,3.9,-P/2);
  plane(side,m.sign,0,H+rise*.35,d*.5+.138,1.06,.474)
 }
 shade(a,m,0,.016,0,w+5,d+5)
}
function truck(p,m,b){
 let a=group(p,b.x,0,b.z);a.rotation.y=b.style*P/2;
 let body=m.jeep;
 // High suspension and three pairs of tires; the shaded wheel wells and bed are visible from behind.
 box(a,m.black,0,.67,0,1.89,.45,5.81,.08);
 box(a,m.jeep,0,1.01,.63,2.36,.23,5.08,.042);
 box(a,body,0,1.17,-2.23,2.24,.62,1.93,.084);
 box(a,m.olive,0,1.77,-1.55,2.31,.89,1.39,.076);
 box(a,body,0,2.45,-1.67,2.37,.184,1.57,.073);
 box(a,m.tint,0,2.071,-1.655,2.19,.661,1.423,.09);
 box(a,body,0,1.56,-2.614,2.16,.366,1,.099);
 box(a,m.black,0,1.32,-3.191,1.6,.543,.08);
 for(let j=0;j<11;j++)box(a,m.iron,(j-5)*.137,1.29,-3.255,.056,.515,.082);
 box(a,m.steeltube,0,.797,-3.24,2.44,.233,.154,.04);
 box(a,m.iron,0,2.14,-2.355,.064,.652,.077);
 box(a,m.pad,0,1.339,1.191,2.386,.569,4.027);
 box(a,m.olive,0,2.144,1.177,2.338,1.402,3.98,.193);
 box(a,m.blackwell,0,2.161,3.173,2.03,1.06,.067);
 box(a,m.tarp,0,2.248,3.23,1.971,.895,.08,.038);
 for(let j=0;j<4;j++)box(a,m.jeep,0,1.17+j*.132,3.215,2.4,.102,.07);
 for(let s of [-1,1]){
  box(a,body,1.12*s,1.684,-1.635,.11,.6,1.375);
  box(a,m.black,1.18*s,1.71,-1.52,.05,.039,.278);
  rod(a,m.iron,[1.128*s,1.94,-2.281],[1.47*s,2.248,-2.231],.027);
  box(a,m.iron,1.47*s,2.203,-2.228,.153,.228,.074,.018);
  for(let z of [-2.353,-.998])box(a,body,1.117*s,2.112,z,.087,.612,.097);
  for(let z of [-2.26,1.14,2.38]){
   rod(a,m.rubber,[.8*s,.573,z],[1.26*s,.573,z],.576,22);
   rod(a,m.black,[1.22*s,.573,z],[1.27*s,.573,z],.451,24);
   rod(a,m.jeep,[1.265*s,.573,z],[1.29*s,.573,z],.325,16);
   rod(a,m.iron,[1.28*s,.573,z],[1.318*s,.573,z],.163,12);
   for(let j=0;j<22;j++){let R=TAU*j/22;
    box(a,m.rubber,1.04*s,.573+.57*sin(R),z+.57*cos(R),.464,.102,.055).rotation.x=-R;
    if(j%3===1)rod(a,m.bolt,[1.28*s,.573+sin(R)*.234,z+cos(R)*.234],[1.303*s,.573+sin(R)*.234,z+cos(R)*.234],.025,6)
   }
   shade(a,m,1.03*s,.013,z,1.39,2.75)
  }
  for(let j=0;j<=5;j++){
   let z=-.699+j*.734;
   box(a,body,s*1.19,1.524,z,.061,.836,.068);
   box(a,m.black,s*1.171,2.201,z,.039,.979,.052);
   box(a,m.black,0,2.845,z,1.96,.024,.046);
   rod(a,m.black,[s*1.184,2.648,z],[s*.94,2.853,z],.018)
  }
  box(a,m.iron,s*1.177,1.228,-2.5,.16,.158,1.39);
  box(a,m.lamp,s*.977,1.315,-3.197,.273,.218,.077,.031);
  box(a,m.black,s*.91,.935,3.181,.5,.212,.121);
  box(a,m.warn,s*.92,.959,3.254,.256,.116,.042);
  box(a,m.rust2,s*.683,.96,3.254,.144,.118,.042);
  box(a,m.rubber,s*1.04,.687,3.07,.475,.723,.052)
 }
 box(a,m.iron,0,.743,3.24,2.37,.17,.14);
 shade(a,m,0,.015,0,5.62,9.27);shade(a,m,0,.025,0,4.38,8.61)
}
function crate(p,m,b){
 let {x,z,w,h,d,style:s}=b,a=group(p,x,0,z),fin=s===0?m.casement:m.beam;
 let layers=h>1.4?2:1;
 for(let j=0;j<layers;j++){
  let H=h/layers,v=j*H+H*.5;
  box(a,m.crate[s],0,v,0,w-.035,H-.034,d-.034);
  for(let k of [-1,1]){
   for(let l of [-1,1]){
    box(a,fin,(w*.5-.044)*l,v,(d*.5-.04)*k,.078,H,.073);
    if(!s)box(a,m.steeltube,(w*.5-.085)*l,v+H*.24,k*d*.5,.098,.149,.03)
   }
   box(a,fin,0,v+(H*.5-.027)*k,0,w,.052,d);
   if(!s)box(a,m.black,w*.211*k,v,0,.049,H+.009,d+.016)
  }
 }
 shade(a,m,0,.012,0,w*2,d*2)
}
function sacks(p,m,b,r){
 let len=max(b.w,b.d),depth=min(b.w,b.d),a=group(p,b.x,0,b.z);
 a.rotation.y=b.w>b.d?0:P/2;
 let Y=4,N=ceil(len/.91),H=b.h/Y;
 for(let j=0;j<Y;j++){
  let c=N+(j%2),L=len/c;
  for(let i=0;i<c;i++){
   let x=(i+.5)*L-len/2,bag=group(a,x,(j+.5)*H,(r()-.5)*.078);
   bag.rotation.y=(r()-.5)*.28;bag.rotation.z=(r()-.5)*.083;
   let w=L*.547,d=depth*(.41+.062*r());
   let s=form(bag,m.hessian,[[0,-H*.54,0,.84*w,d*.82],[0,-H*.38,0,.95*w,d*.957],[0,H*.025,0,w,d],[0,H*.38,0,.949*w,d*.93],[0,H*.54,0,.76*w,d*.75]],10,.64,.089);
   if(j===Y-1){
    tube(bag,m.pad,[[-w*.79,0,d*.875],[0,.004,d],[w*.72,-.005,d*.867]],.009,5,4);
    rod(bag,m.hessian,[w*.83,0,0],[w*1.047,.03,.145],.034,6,.075)
   }
  }
 }
 shade(a,m,0,.012,0,len*1.75,depth*3.9)
}
function barrier(p,m,b){
 let L=max(b.w,b.d),W=min(b.w,b.d),a=group(p,b.x,0,b.z);a.rotation.y=b.w>b.d?0:P/2;
 box(a,m.stone,0,.49,0,L,.995,.33,.024);
 box(a,m.slab,0,.121,0,L+.073,.242,W,.03);
 for(let s of [-1,1]){
  box(a,m.stone,0,.31,s*.187,L,.333,.157).rotation.x=s*-.327;
  for(let i=0;i<6;i++)box(a,i%2===0?m.yellow:m.black,(i-2.5)*.147,.857,s*.17,.123,.184,.021).rotation.z=-.35;
  ring(a,m.rust2,L*.37*s,1,0,.07,.014,0,P,9,5)
 }
 shade(a,m,0,.017,0,L*1.68,1.74)
}
function drum(p,m,b){
 const {x,z}=b;let a=group(p,x,0,z);
 rod(a,b.style?m.rust:m.corr[b.idx%3],[0,0,0],[0,.94,0],.314,20);
 for(let i=0;i<4;i++)rod(a,m.steeltube,[0,.014+i*.31,0],[0,.046+i*.31,0],.326,22);
 rod(a,m.black,[0,.94,0],[0,.953,0],.297,22);
 if(b.style){rod(a,m.hot,[0,.955,0],[0,.967,0],.253,20);plane(a,m.pool,0,.021,0,4.4,4.41,-P/2)}
 shade(a,m,0,.016,0,1.49,1.53)
}
function aerial(p,m,b){
 let a=group(p,b.x,0,b.z);
 box(a,m.army,0,1,0,2.26,2,2.26);
 for(let s of [-1,1])for(let t of [-1,1]){
  let w=1.28;
  for(let i=0;i<10;i++){
   let h=i*2.13,r=w-i*.096,R=r-.096,c=floor(i/2)%2===0?m.red:m.white;
   rod(a,c,[s*r,h,t*r],[s*R,h+2.13,t*R],.072,6);
   rod(a,c,[s*r,h,t*r],[-s*R,h+2.13,t*R],.034,5);
   rod(a,c,[s*r,h,t*r],[-s*r,h,t*r],.048,5);
   rod(a,c,[s*r,h,t*r],[s*R,h+2.13,-t*R],.034,5);
   rod(a,c,[s*r,h,t*r],[s*r,h,-t*r],.042,5)
  }
  box(a,m.red,s*.65,18.59,t*.647,.19,2.74,.08);
  rod(a,m.steeltube,[s*.43,18.4,t*.433],[s*2.44,18.41,t*1.46],.05);
  rod(a,m.iron,[s*.43,17.7,t*.433],[s*1.74,18.41,t*1.22],.056);
  box(a,m.white,s*1.764,18.69,t*1.24,.31,1.26,.18);
  if(t===1)rod(a,m.white,[s*1.5,14.93,.48],[s*1.7,14.89,.67],.613,24,.65)
 }
 rod(a,m.red,[0,21.24,0],[0,24.31,0],.071);
 rod(a,m.warn,[0,24.31,0],[0,24.58,0],.118);
 box(a,m.iron,0,14,0,3.21,.151,2.89);
 for(let j=0;j<33;j++)box(a,m.steeltube,0,2+j*.37,.66,.468,.043,.05);
 for(let s of [-1,1])rod(a,m.iron,[s*.23,.57,.66],[s*.23,13.91,.66],.035)
}
function signals(scene,root,m,r){
 const flags=[];
 let sheet=paint(512,256,(c,W,H)=>{
   c.fillStyle='#a52d1c';c.fillRect(0,0,W,H);c.drawImage(m.sign.map.image,76,58,360,156);
   c.globalCompositeOperation='destination-out';for(let i=0;i<42;i++){
    let y=r()*H;c.beginPath();c.moveTo(W,y);c.lineTo(W-r()**3*103,y+6);c.lineTo(W,y+5+r()*8);c.fill()
   }
 });
 const mat=steel(0xece8d8,.72,.057,sheet,.01,{side:T.DoubleSide,alphaTest:.43,emissive:0x4d0902,emissiveIntensity:.32});
 for(let [x,z,h,az] of [[-4.96,11.21,5.9,-.29],[5.59,14.83,4.88,.39],[-14.48,-10.35,6.46,.07],[15.2,-14.79,5.66,-.87],[1.88,-14.01,8.37,.37],[13.78,7.52,4.22,.89],[-7.39,4.17,4.87,-.43],[27.77,-35.1,6.8,.34],[34.48,12.82,5.01,-.42],[-13.03,-35.49,5.41,.15],[23.37,-7.06,5.22,.46]]){
  rod(root,m.beam,[x,0,z],[x,h,z],.062,7,.038);
  let g=new T.PlaneGeometry(1.924,1.066,26,12);g.translate(.962,-.533,0);
  let o=mesh(scene,g,mat,x,h-.117,z);o.rotation.y=az;
  o.castShadow=true;flags.push(o)
 }
 const pole=(x,z,h)=>{
   rod(root,m.post,[x,0,z],[x,h,z],.133,7,.085);
   box(root,m.beam,x,h-.38,z,1.84,.127,.16);
   for(let j of [-1,0,1])rod(root,m.white,[x+j*.725,h-.38,z],[x+j*.725,h-.145,z],.061);
   box(root,m.iron,x,h-1.45,z,.5,.734,.44,.065);
   return [x,h-.188,z]
 };
 const lines=poles.map(x=>pole(...x));
 for(let [i,j,num] of [[0,1,3],[1,2,3],[2,3,2],[3,4,2],[4,5,2],[5,6,2],[0,5,2],[1,4,2],[1,7,2],[7,8,3],[3,9,2],[9,10,2],[5,10,2],[10,11,2],[11,12,3],[12,13,2],[13,14,2],[14,15,2],[15,16,2],[16,17,2],[17,18,3],[17,19,2],[19,20,2],[20,21,2],[21,22,2],[22,23,2]]){
  let a=lines[i],b=lines[j];
  for(let k=0;k<num;k++){
   let u=(k-1)*.67;
   tube(root,m.black,[[a[0]+u,a[1],a[2]],[(a[0]+b[0])*.5+u,(a[1]+b[1])*.5-(k===0?1.38:.79)-.34*r(),(a[2]+b[2])*.5],[b[0]+u,b[1],b[2]]],.016,14,4)
  }
 }
 return t=>{
  for(let j=0;j<flags.length;j++){
   let a=flags[j].geometry.attributes.position,uv=flags[j].geometry.attributes.uv;
   for(let i=0;i<a.count;i++){
    let u=uv.getX(i),v=uv.getY(i),f=sin(u*9.3+v*1.31-t*4.72+j);
    a.setZ(i,(f*.157+.197*sin(5*u-t*2.63-.37*v)+.038*sin(23*u+6*v-4*t))*u);
    a.setY(i,(v-1)*1.066+u*(.128*f-.344+.143*cos(t*3.2+j)))
   }
   a.needsUpdate=true;flags[j].geometry.computeVertexNormals()
  }
 }
}
function supply(p,m,b){
 let a=group(p,b.x,0,b.z);
 if(b.kind==='station'){
  box(a,m.packing,0,.44,0,1.53,.88,.8,.021);box(a,m.board,0,.86,0,1.64,.097,.91);
  box(a,m.black,0,.924,-.148,.576,.068,.337,.013);
  box(a,m.iron,0,1.12,-.289,.579,.376,.032,.011).rotation.x=-.21;
  box(a,m.glass,0,1.12,-.267,.519,.319,.011).rotation.x=-.21;
  for(let j=0;j<7;j++)box(a,m.lime,-.178+j*.011,1.243-j*.021,-.284+j*.005,.101+.014*j,.007,.006);
  box(a,m.khaki,.479,.94,.05,.278,.068,.368).rotation.y=.21;
  rod(a,m.iron,[-.658,.906,-.224],[-.658,1.26,-.224],.053,9);rod(a,m.lantern,[-.658,.961,-.224],[-.658,1.143,-.224],.068,12);
  rod(a,m.iron,[-.658,1.141,-.224],[-.658,1.186,-.224],.081,12);
  ring(a,m.iron,-.658,1.24,-.224,.093,.008,0,P,16,4);
  plane(a,m.pool,-.39,.924,-.05,.96,.91,-P/2)
 }else{
  box(a,m.case,0,.271,0,.811,.531,.594,.021);
  box(a,m.black,0,.495,0,.827,.087,.613,.016);
  box(a,m.iron,0,.536,0,.76,.036,.502,.018)
 }
 shade(a,m,0,.019,0,b.w*2.22,b.d*2.81)
}
function jetty(p,m,r){
 for(let i=0;i<32;i++){
  let z=i*.279+26.783;
  box(p,i%4===0?m.board:m.wood,0,-.047,z,4.61+.112*r(),.129,.269).rotation.y=(r()-.5)*.004;
  for(let s of [-1,1])box(p,m.bolt,s*1.71,.022,z,.026,.012,.026)
 }
 for(let s of [-1,1]){
  box(p,m.beam,s*1.715,-.151,31.5,.178,.222,9.1);
  for(let j=0;j<4;j++){
   let z=28.28+2.36*j;rod(p,m.post,[s*2.28,-.91,z],[s*2.28,.639,z],.143,9);
   for(let k=0;k<4;k++)ring(p,m.hessian,s*2.28,.369+.027*k,z,.145,.016,0,TAU,12,4).rotation.x=P/2;
   if(j<3)tube(p,m.hessian,[[s*2.28,.414,z],[s*2.32,.206,z+1.182],[s*2.28,.414,z+2.36]],.023,8,6);
   if(j===3)bulb(p,m,s*2.28,.9,z,.611)
  }
 }
 for(let i=0;i<229;i++)box(p,i%3===0?m.board:m.wood,-23.018,-.076,i*.317-43.84,2.77,.164,.303);
 for(let j=0;j<26;j++){
  let z=-43.6+j*2.813;
  rod(p,m.post,[-24.31,-.69,z],[-24.31,.55,z],.117);
  if(j<25)tube(p,m.hessian,[[-24.31,.43,z],[-24.36,.21,z+1.46],[-24.31,.43,z+2.813]],.027,8,6)
 }
 box(p,m.rock,10,-.46,28.47,64,.77,.16);
 for(let j=0;j<48;j++){
  let x=j*1.392-22;let a=mesh(p,new T.DodecahedronGeometry(.67,0),m.rock,x,-.34,28.46+r()*.27);
  a.rotation.set(r(),r(),r());a.scale.set(1.28+r(),.615,.619+r()*.35)
 }
}
export function village(scene,m){
 const r=random(849);surfaces(m);
 const p=group(scene);
 const methods={house:buildHouse,tent:canopy,crate,truck,bags:sacks,barrier,drum,tower:aerial,station:supply,loot:supply};
 for(let b of solids)methods[b.kind]?.(p,m,b,r);
 const flags=signals(scene,p,m,r);
 jetty(p,m,r);district(p,m,r,bulb);
 const boat=motorboat(scene,m);boat.position.set(0,-.155,36.92);
 batch(p,true);
 const light=glow(scene,0xff2d08,4.67,24.45,-12.08,2.23,2,.7,m.soft);
 return {boat,update(t){
  flags(t);
  light.material.opacity=.2+.79*max(0,sin(t*3.81));
  boat.userData.travel(t);boat.position.y=-.155+sin(t*1.733)*.043;boat.rotation.x=.015*sin(t*1.971);boat.rotation.z=.012*sin(t*2.14)
 }}
}
