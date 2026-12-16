import {random} from './math.js';
import {T,P,TAU,group,box,rod,tube,steel,shade,plane,ink,paint,ring,tile} from './kit.js';
import {decks,ladders,tanks,logs,posts,rails} from './layout.js';
const {sin,cos,max,abs,ceil}=Math;
export function district(p,m,r,bulb){
 const enamel=paint(256,512,(c,w,h)=>{
  const rnd=random(77802);
  c.fillStyle='#db9b34';c.fillRect(0,0,w,h);
  for(let i=0;i<22320;i++){
   let x=rnd()*w,y=rnd()*h,a=rnd();
   const chip=i<695,edge=x<17||x>w-17;
   c.globalAlpha=chip?(edge?.7:.42)*rnd():.26*a;
   c.fillStyle=chip?'#3e3021':rnd()<.51?'#794725':'#ffebae';
   c.fillRect(x,y,chip?rnd()*3.1:.64+1.46*rnd(),chip?.61+9*rnd():.39+2.1*rnd())
  }
  c.globalAlpha=1
 });
 const ochre=steel(0xecddcb,.627,.243,tile(enamel,1,5),.0019,{emissive:0xbc9347,emissiveMap:enamel,emissiveIntensity:.169});
 const trim=steel(0xfffce7,.587,.326,enamel,.0021,{emissive:0xffe8a2,emissiveMap:enamel,emissiveIntensity:.425});
 const plates=paint(1024,1024,(c,w,h)=>{
   for(let i=0;i<4;i++){
    c.save();c.translate(0,i*256);c.fillStyle=['#a14825','#435945','#224d4a','#8e2916'][i];c.fillRect(0,0,w,256);
    c.strokeStyle='#dbcead';c.lineWidth=9;c.strokeRect(16,16,w-32,224);
    c.fillStyle='#e8ddba';c.font='bold 145px Arial';c.fillText('0'+(i+1),56,185);
    c.font='bold 86px Arial';c.fillText(['FERRY','SAWMILL','RIVER PUMP','NORTH DEPOT'][i],274,126);
    c.font='bold 34px Arial';c.fillText('M E I L A N    /    F R E I G H T   C O .',279,189);
    c.fillStyle='#0d180f';
    for(let j=0;j<640;j++){c.globalAlpha=r()*.39;c.fillRect(r()*w,r()*256,1+r()**2*26,1+r()*4)}
    c.restore()
   }
 });
 const title=steel(0xfaf2e3,.6,.27,plates,.012,{emissive:0x30240c,emissiveIntensity:.43});
 function board(owner,index,x,y,z,rot,w){
   const a=group(owner,x,y,z);a.rotation.y=rot;
   box(a,m.iron,0,0,0,w+.061,w*.25+.061,.073);
   const b=plane(a,title,0,0,.042,w,w*.25),uv=b.geometry.attributes.uv;
   for(let i=0;i<uv.count;i++)uv.setY(i,(3-index+uv.getY(i)*.989+.005)*.25);
   box(a,m.beam,0,w*.143,.091,w+.14,.09,.35);
   box(a,m.lantern,0,w*.143-.055,.22,w*.66,.019,.038)
 }
 for(let b of posts){
   box(p,m.post,b.x,b.h*.5,b.z,b.w,b.h,b.d);
   box(p,m.stone,b.x,.127,b.z,.309,.257,.307);
   box(p,m.iron,b.x,b.h-.19,b.z,.21,.207,.218);
   shade(p,m,b.x,.016,b.z,1.21,1.17);
 }
 for(let b of decks){
  const wide=b.w>b.d,L=wide?b.w:b.d,W=wide?b.d:b.w;
  const n=ceil(L/.234),u=group(p,b.x,b.top,b.z);u.rotation.y=wide?0:P/2;
  for(let j=0;j<n;j++)box(u,j%6===0?m.wood:m.board,(j+.5)*L/n-L/2,-.051-.011*r(),0,L/n-.008,.115,W);
  for(let s of [-1,1]){
   box(u,m.beam,0,-.167,s*(W*.5-.18),L,.197,.194);
   box(u,m.rust2,0,-.141,s*(W*.5-.013),L,.159,.054);
  }
  for(let {deck,y,A,B,x,continuous,j} of rails){
   if(deck!==b)continue;
   if(!continuous)box(u,m.steeltube,A,.436,y,.057,.894,.057);
   box(u,m.steeltube,B,.436,y,.057,.894,.057);
   box(u,m.post,x,.852,y,B-A+.05,.09,.087);
   tube(u,m.hessian,[[A,.542,y],[x,.426,y+.033],[B,.542,y]],.014,5,4);
   if(j%2===0)box(u,ochre,x,.852,y,.216,.094,.09)
  }
  let num=ceil(L/4.62);
  for(let j=0;j<=num;j++){
   let x=(j/num-.5)*(L-.61);
   box(u,m.post,x,-.266,0,.158,.188,W+.123);
   for(let s of [-1,1])rod(u,m.beam,[x,-.924,s*(W*.5-.28)],[x,-.187,s*.246],.071,5)
  }
  shade(p,m,b.x,.016,b.z,b.w*1.83,b.d*1.97);
  bulb(u,m,0,-.52,0,.72)
 }
 for(let a of ladders){
   let q=group(p,a.x,0,a.z);q.rotation.y=Math.atan2(a.nx,a.nz);
   const n=ceil(a.top/.295);
   for(let s of [-1,1]){
    const x=.373*s;
    box(q,ochre,x,(a.top+.528)/2,.151,.061,a.top+.528,.081);
    box(q,m.iron,x,.119,.151,.086,.242,.094);
    box(q,trim,x,a.top+.274,.151,.076,.468,.093,.005);
    box(q,m.steeltube,x,a.top+.498,.151,.076,.026,.091,.004);
    for(let k=0;k<4;k++){
     const y=.192+(a.top-.234)*k/3;
     rod(q,m.steeltube,[x,y,.187],[x,y,.202],.016,6);
     rod(q,m.bolt,[x,y,.202],[x,y,.205],.012,6)
    }
    for(let j=0;j<3;j++){let y=.318+j*(a.top-.462)/2;box(q,m.iron,x,y,.052,.088,.091,.168)}
   }
   for(let j=1;j<=n;j++){
    let y=(j-.35)*a.top/n;
    rod(q,j%4===0?m.steeltube:trim,[-.374,y,.156],[.374,y,.156],.029,14);
    for(let s of [-1,1])rod(q,m.iron,[s*.325,y,.156],[s*.354,y,.156],.038,7)
   }
   box(q,m.beam,0,a.top-.061,-.091,1.17,.101,.235);
   for(let j=-3;j<=3;j++)box(q,trim,j*.156,a.top-.059,.038,.086,.095,.008).rotation.z=-.39;
 }
 for(let b of logs){
  const L=max(b.w,b.d),q=group(p,b.x,0,b.z);
  q.rotation.y=b.d>b.w?P/2:0;
  for(let i=0;i<3;i++)for(let j=0;j<3-i;j++){
   let x=(r()-.5)*.27,y=.195+.343*i,z=(j-(2-i)*.5)*.399;
   rod(q,m.bark,[x-L*.48,y,z],[x+L*.48,y,z],.203,10,.197);
   for(let s of [-1,1])rod(q,m.hessian,[x+L*.48*s,y,z],[x+(L*.48+.018)*s,y,z],.167,10)
  }
  for(let s of [-1,1])for(let x of [-L*.286,L*.286])box(q,m.post,x,.488,s*.637,.124,1.014,.13).rotation.x=.064*s;
  shade(q,m,0,.021,0,L*1.64,2.64)
 }
 for(let [x,z,radius,H] of tanks){
  let q=group(p,x,0,z),L=radius*.65;
  for(let u of [-1,1])for(let j of [-1,1]){
   box(q,m.rust2,u*L,H*.5,j*L,.172,H,.168);
   box(q,m.stone,u*L,.26,j*L,.35,.52,.36);
   rod(q,m.iron,[u*L,H*.5,j*L],[-u*L,H-.26,j*L],.046,5);
   rod(q,m.iron,[u*L,H*.5,j*L],[u*L,H-.26,-j*L],.046,5)
  }
  box(q,m.beam,0,H-.114,0,radius*2.36,.216,radius*2.36);
  rod(q,m.corr[1],[0,H,0],[0,H+2.626,0],radius,28);
  for(let j of [.09,.451,1.94,2.56])rod(q,m.iron,[0,H+j-.052,0],[0,H+j+.052,0],radius+.036,28);
  rod(q,m.corr[0],[0,H+2.62,0],[0,H+3.44,0],radius+.18,28,.072);
  rod(q,m.black,[0,H+3.42,0],[0,H+4.27,0],.062);
  rod(q,m.warn,[0,H+4.24,0],[0,H+4.35,0],.094);
  board(q,2,0,H+1.22,radius+.018,0,radius*1.29);
  shade(q,m,0,.032,0,radius*3.89,radius*3.86)
 }
 board(p,0,10.01,2.581,26.956,0,2.87);
 board(p,1,29.54,3.22,24.97,0,3.37);
 board(p,2,-15.55,3.48,-37.016,0,3.75);
 board(p,3,30.62,4.32,-36.42,0,4.28)
}
