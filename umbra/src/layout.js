// World metres. Shared by the world meshes, visibility, and the character controller.
export const H=3.8, bounds={x:31.5,near:34,far:-29.5}, SPAWN={x:0,z:28}, gate={x:0,z:-22.4};
export const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
export const ground=(x,z)=>H*clamp(Math.min((Math.abs(x)-9)/7,(10-z)/17));
export const stations=[-1,1].map((s,i)=>({x:s*22,z:-11.4,id:i,letter:'AB'[i],name:i?'空间站':'光学站',perk:i?'冲刺冷却减半':'护盾上限 +40',label:i?'空间结构研究室':'天体测光实验室'}));
export const slots=['晶核','光环','翼片'];
export const mods=[
 {name:'碎星',color:0x39faff,x:-1.23,z:25.75,area:'起降平台',desc:'一发脉冲分成三束光，近处可同时命中。',tag:'三束分光',power:17,rate:7.3},
 {name:'极昼',color:0xffb348,x:0,z:-7.4,area:'巨环前庭',desc:'凝成一道高能白光，单次强度提高，频率降低。',tag:'高能凝光',power:78,rate:3.6},
 {name:'弧链',color:0xc794ff,x:-11.7,z:13,area:'西侧坡道下',desc:'命中后向附近的另一个目标跳跃，传递六成能量。',tag:'连锁共鸣'},
 {name:'凝霜',color:0x77a7ff,x:11.7,z:13,area:'东侧坡道下',desc:'命中的棱体减速两秒，行动与蓄能都会变慢。',tag:'低温迟滞'},
 {name:'回声',color:0x49ffc1,x:-25.1,z:-16.4,area:'A 站内侧',desc:'每击散一个棱体，恢复 20 点护盾与 8 格能量。',tag:'击散回复'},
 {name:'潮汐',color:0xff8962,x:25.1,z:-16.4,area:'B 站内侧',desc:'能量容量增至 36 格，补能时间缩短至 0.75 秒。',tag:'能量扩容'}
].map((o,i)=>({...o,id:i,slot:i>>1,full:o.name+slots[i>>1]}));
export function specs(a){
 const crystal=mods[a[0]];
 const v={power:crystal?.power??32,rate:crystal?.rate??8.2,cap:a[2]===5?36:24,refill:a[2]===5?.75:1.22,count:a[0]===0?3:1,color:crystal?.color??0x99f5ff};
 v.intensity=v.power*v.count;return v;
}
export const solids=[],boxes=[],walls=[],bays=[];
function box(x,z,w,d,h,kind='case',skin=0,y=ground(x,z)){
 let b={x,y,z,w,d,h,kind,skin,l:x-w/2,r:x+w/2,n:z-d/2,f:z+d/2,top:y+h};
 solids.push(b);return b;
}
function crate(x,z,w=2.45,d=2,h=1.8,t=0){boxes.push(box(x,z,w,d,h,'crate',t))}
function wall(x,z,w,d,h,variant=0){walls.push(box(x,z,w,d,h,'wall',variant))}
for(const s of [-1,1]){
  // Each lab is open to the front, to a sheltered rear walk, and to the inner terrace.
  let X=s*22;
  for(const u of [-1,1]){
   bays.push(box(X+u*6.3,-11.9,5.1,8.8,8.8,'bay',s));
   bays.push(box(X+u*6.3,-19.4,5.1,2.4,8.8,'buttress',s));
  }
  box(X,-14.05,7.55,13.1,3.45,'lintel',s,H+5.35);
  box(X,-11.4,1.24,1.24,1.47,'terminal');
  wall(s*14.3,-25,4.6,5.2,11.5,2);
  wall(s*29,-25.7,5.5,2.6,2.36,1);
  // Split the uphill access into a broad ramp and a bypass.
  wall(s*13.05,1.4,1.14,10.6,2.45,1);
  wall(s*29.15,4.5,4.55,6.5,2.82);
  crate(s*5.55,13.8,3.85,2.4,1.72,s>0?1:0);
  crate(s*16.9,13.9,3.3,2.25,2.38,s<0?1:2);
  crate(s*25,17.75,2.15,4,1.53,0);
  crate(s*26.3,-22.64,3.55,2.6,2.25,1);
  crate(s*6,-18,3.75,2.5,1.96,0);
  crate(s*22.6,28.4,5.2,2.25,3.85,2);
}
crate(-6.35,20.65,4,3.6,2.06,1);
crate(-8.8,18.35,2.7,2.65,1.55,2);
crate(6.52,22.5,3.2,2.6,1.47,0);
crate(8.99,19.9,2.4,2.4,2.6,1);
crate(-4.8,2.4,3.5,2.5,1.7,0);
crate(6.6,-3.2,3.45,2.6,2.45,1);
crate(4.1,-3.4,1.5,2.12,1.41,0);
crate(-5,-10,2.15,4.3,2.45,2);
crate(-14,25,3,2.45,2.07,0);
crate(14,25.6,2.3,3,1.76,1);
for(const b of bays)b.y=0;
for(const m of mods)box(m.x,m.z,.94,.94,.58,'pedestal',m.id);
// Treat the tops of low solid props as surfaces, so a jump has a stable landing.
export function supportAt(x,y,z,r=.4){
 let h=ground(x,z);
 for(const b of solids)if(b.top<=y+.038&&b.top>h&&x>b.l-r&&x<b.r+r&&z>b.n-r&&z<b.f+r)h=b.top;
 return h;
}
export function solidAt(x,y,z,r=.4,height=1.78){
 if(Math.abs(x)>bounds.x-r||z<bounds.far+r||z>bounds.near-r)return true;
 for(let b of solids)if(x>b.l-r&&x<b.r+r&&z>b.n-r&&z<b.f+r&&y<b.top-.035&&y+height>b.y+.04)return true;
 return false;
}
// Parametric intersection of the line with solid blocks and the terraced deck.
export function worldRay(x,y,z,dx,dy,dz,max=115,skip=''){
 let dist=max;
 let ix=1/(Math.abs(dx)<1e-8?1e-8:dx),iy=1/(Math.abs(dy)<1e-8?1e-8:dy),iz=1/(Math.abs(dz)<1e-8?1e-8:dz);
 for(const b of solids){
  if(b.kind===skip)continue;
  let u=(b.l-x)*ix,v=(b.r-x)*ix;
  let a=(b.n-z)*iz,c=(b.f-z)*iz;
  let start=Math.max(0,Math.min(u,v),Math.min(a,c)),end=Math.min(dist,Math.max(u,v),Math.max(a,c));
  if(start>end)continue;
  u=(b.y-y)*iy;v=(b.top-y)*iy;
  start=Math.max(start,Math.min(u,v));if(start<=Math.min(end,Math.max(u,v)))dist=start;
 }
 if(y+dy*dist<H||y<H){
  if(dy<0)dist=Math.min(dist,-y/dy);
  const step=1.2;
  for(let i=step;i<dist+step;i+=step){
    let t=Math.min(i,dist);
    if(y+dy*t<ground(x+dx*t,z+dz*t)){
     let a=i-step,b=t;
     for(let j=0;j<6;j++){let m=(a+b)/2;if(y+dy*m<ground(x+dx*m,z+dz*m))b=m;else a=m}
     dist=b;break;
    }
  }
 }
 return dist;
}
export function clear(a,b,extra=.04,skip=''){
 const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,dist=Math.hypot(dx,dy,dz);
 if(dist<=extra)return true;
 return worldRay(a.x,a.y,a.z,dx/dist,dy/dist,dz/dist,dist,skip)>=dist-extra;
}
export function random(seed=1137){
 return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
}
