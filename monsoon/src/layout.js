import {inHarbor,blocks as portBlocks,harborBounds,portSurface} from './harbor-layout.js';
import {makeRoofs} from './roofs.js';
import {v3,dist,clamp,random} from './math.js';
export {clamp,random};
export const SPAWN={x:0,z:26.4}, gate={x:0,z:33.6,name:'撤离艇'};
export const bounds={west:-24.2,east:42.6,far:-43.825,near:28.5};
export const stations=[{id:0,code:'A',x:-17.9,z:-8.55,name:'河岸木屋',file:'转运账本',reward:'取得医疗补给，恢复速度提升'},{id:1,code:'B',x:28.45,z:-33.88,name:'北侧仓库',file:'货运清单',reward:'取得补给包，补满备用弹药'}];
export const models=[
 {name:'灰鹭',code:'K4',label:'均衡',blurb:'平稳回正，适合连续交战。',power:47,rate:9.8,cap:30,refill:1.52,kick:1,spare:150,handling:1},
 {name:'雨燕',code:'V9',label:'轻快',blurb:'举起更快，连发节奏更紧。',power:39,rate:12.2,cap:32,refill:1.26,kick:.87,spare:160,handling:1.22},
 {name:'岚隼',code:'L3',label:'狙击',blurb:'慢节奏，远景放大。',power:152,rate:1.16,cap:6,refill:2.09,kick:1.62,spare:36,handling:.79,scope:true}
];
export const slots=['瞄具','握持','供弹'];
export const mods=[
 {title:'翠环',name:'翠环瞄具',tag:'镜内放大',text:'放大视野，绿色圆环标出中心。',x:-1.43,z:24.92,slot:0},
 {title:'琥珀',name:'琥珀瞄具',tag:'快速举起',text:'琥珀色标记，举起更迅速。',x:-15.8,z:-34.17,slot:0},
 {title:'赤土',name:'赤土织带',tag:'回弹减轻',text:'连发时镜头跳动更小。',x:5.55,z:19.5,slot:1},
 {title:'雨林',name:'雨林缠布',tag:'移动更稳',text:'移动和急停时画面更稳。',x:-15.7,z:-5.9,slot:1},
 {title:'青石',name:'青石扩容包',tag:'容量 +12',text:'容量增加 12，换弹稍慢。',x:-8.25,z:4.4,slot:2},
 {title:'沙砾',name:'沙砾快换包',tag:'换弹加快',text:'缩短换弹的等待时间。',x:33.5,z:7.38,slot:2}
].map((m,id)=>({...m,id,area:['登陆点','北岸泵站','帐篷外','木屋东侧','西街路口','东侧锯木场'][id]}));
export function specs(gear=[-1,-1,-1],kind=0){
 const v=models[kind],has=i=>gear.includes(i);
 const zoom=v.scope?(has(0)?6:4):1;
 return {...v,zoom,cap:v.cap+(has(4)?12:0),kick:v.kick*(has(2)?.67:1),steady:has(3)?.5:1,
  handling:v.handling*(has(1)?1.42:1),fov:v.scope?360/Math.PI*Math.atan(Math.tan(Math.PI/6)/zoom):has(0)?32:has(1)?50:46,refill:v.refill*(has(5)?.68:has(4)?1.13:1)}
}
export const solids=[];
function block(kind,x,z,w,d,h,mat='wood',style=0,y=0,extra={}){
 const b={idx:solids.length,kind,x,y,z,w,d,h,top:y+h,mat,style,l:x-w/2,r:x+w/2,n:z-d/2,f:z+d/2,...extra};
 solids.push(b);return b
}
export const houses=[];
function house(x,z,w,d,h,style,roof=1,direction=0){
 const b=block('house',x,z,w,d,h,'wood',style,0,{roof,direction});houses.push(b);return b
}
house(-9.65,15.2,6.4,7.6,5.14,1,1.5,1);
house(-18.15,18.1,5.6,5.06,2.91,3,.89,0);
house(-16.4,6.24,8.15,5.6,3.39,0,1.17,0);
house(-7.45,-4.7,5.22,7.3,3.23,2,.95,1);
house(-18.45,-13.3,7.4,5.64,4.41,1,1.16,0);
house(-16.9,-23.65,9,4.6,3.29,2,.83,0);
house(-1.4,-17.3,9.85,6.1,5.65,0,1.76,0);
house(7.82,-21.48,5.6,6.23,3.32,1,.97,1);
house(17.8,-20.6,9.84,7.55,4.32,4,1.36,0);
house(19.5,1.25,6.13,8,3.04,2,1.21,1);
house(18.1,17.06,6.65,7.15,3.44,3,1.17,0);
house(7.34,1.3,5.2,6.72,3.73,0,1.02,1);
block('tent',9.25,14.04,6.28,6.53,2.36,'cloth');
block('tent',-8.94,-22.71,4.5,5,2.47,'cloth',1);
block('tent',11.63,-6.44,4.32,4.62,2.34,'cloth',1);
block('tower',4.67,-12.08,2.27,2.27,1.98,'metal');
block('truck',-3.22,11.02,2.54,6.63,2.75,'metal',0);
block('truck',16.34,9.5,6.64,2.66,2.74,'metal',1);
block('truck',-.67,-7.6,6.64,2.66,2.7,'metal',3);
// East sawmill and the river bend beyond the original customs compound.
house(-15.5,-39.93,9.08,5.53,4.3,4,1.44,0);
house(-4.74,-36.68,5.63,8.13,4.83,1,1.29,1);
house(9.54,-39.32,10.42,5.4,3.42,3,1.26,0);
house(19.83,-33.79,5.25,6.65,3.91,0,1.54,1);
house(30.53,-39.57,10.44,6.03,5.23,4,1.77,0);
house(39.27,-29.35,4.16,7.9,3.41,2,1.07,0);
house(33.55,-16.32,9,6.6,3.46,4,.96,0);
house(38.62,3.16,5.42,7.43,4.99,1,1.04,0);
house(29.54,21.79,8.21,6.08,4.01,3,1.17,1);
block('truck',30.83,-25.98,6.64,2.66,2.74,'metal',1);
block('truck',31.07,-3.37,2.54,6.63,2.75,'metal',0);
block('tent',32.34,10.86,5.46,4.23,2.42,'cloth',1);
block('tent',6,-31.17,5.6,4.47,2.45,'cloth',0);
const crates=[

 [3.51,22.45,1.59,1.31,1.18],[4.85,21.87,1,1.19,.72],[5.04,17.95,1.48,1.08,1.53],
 [-7.4,20.85,2.33,1.41,1.33],[-13.72,12,1.55,1.72,1.78],[-9.7,5.3,1.19,2.04,1.58],
 [-18.38,11.53,2.37,1.39,1.56],[-20.02,2.49,1.58,1.48,.84],[-19.66,-5.68,1.61,1.43,1.44],
 [-12.65,-8.05,2.12,1.36,1.83],[-13.2,-6.64,1.08,1.39,1.13],[-5.27,-10.24,1.69,1.62,1.36],
 [-8.52,-15.54,1.88,1.6,1.57],[.76,-11.11,1.53,1.36,.9],[6.1,-7.07,1.72,1.5,1.54],
 [5.91,6.04,2.59,1.32,1.79],[17.62,6.46,1.64,1.21,1.24],[12.37,1.89,1.41,1.26,1.02],
 [14.78,-3.62,1.85,1.62,1.58],[18.12,-9.56,1.76,2.42,1.87],[20.39,-13,1.48,1.38,1.15],
 [12.54,-15.8,2.43,1.48,1.83],[10.85,20.83,1.6,1.28,1.7],[18.05,22.6,1.86,1.43,1.26],
 [-17.25,-18.16,1.62,1.6,1.38],[-2.83,-21.63,2.55,1.32,1.51],[-1.68,1.32,1.7,1.53,1.98],[-3.13,1.33,1.14,1.53,1.09],
 [-20.53,-27.07,2.1,1.68,1.67],[-11.53,-31.56,2.33,1.54,1.21],[-10.23,-37.39,1.32,1.44,1.79],
 [-3.48,-27.16,1.84,1.53,1.49],[1.82,-38.55,2.12,1.96,1.77],[9.65,-33.27,1.53,1.48,1.61],
 [13.65,-27.72,2.26,1.51,1.41],[21.23,-40.67,1.88,1.51,1.56],[26.7,-33.31,1.48,1.58,1.85],
 [35.53,-33.97,1.89,1.65,1.66],[35.41,-32.59,1.63,1.11,.98],[30.54,-30.01,2.13,1.36,1.52],
 [24.71,-22.17,1.51,1.52,1.73],[31.3,-20.96,2.16,1.61,1.54],[39.16,-21.7,1.49,1.37,1.12],
 [26.1,-11.63,1.79,1.7,1.51],[33.45,-10.54,1.75,1.42,1.24],[35.24,-10.51,1.79,1.39,1.82],
 [39.15,-4.23,1.9,1.51,1.35],[25.03,-2.06,1.7,1.68,1.19],[31.28,3.78,1.96,1.71,1.84],
 [23.13,5.61,1.53,1.44,1.47],[28.53,10.63,1.19,1.53,1.48],[39.18,14.24,1.74,1.77,1.87],
 [23.25,18.24,1.58,1.62,1.55],[37.43,21.59,2.1,1.45,1.27],[20.59,26.29,1.66,1.21,1.62],
 [12.38,23.39,1.39,1.42,1.65],[-9.87,-26.17,1.77,1.54,1.71],[5.72,-27.46,1.51,1.52,1.6]
];
crates.forEach(([x,z,w,d,h],i)=>block('crate',x,z,w,d,h,i%3?'wood':'metal',i%3));
for(let [x,z,w,d,h] of [
 [3.62,16.96,3.27,.78,1.03],[-3.56,16.58,2.83,.68,.93],[-3.75,6.15,3.63,.75,.82],
 [2.7,9.91,3.16,.74,1.02],[-10.12,9.52,2.73,.79,1.03],[10.4,9.26,.71,2.83,.92],
 [-14.54,-2.1,3.52,.81,1.03],[-9.82,-12.4,.68,3.77,.9],
 [12.61,5.81,3.37,.82,1],[10.48,-12.83,3.92,.8,1],[20.53,-5.45,3.21,.77,1.04],
 [-3.42,-3.3,2.75,.7,.96],[1.7,-2.8,.69,3.16,1.06],[-4.15,22.24,2.78,.68,.94],
 [-18.32,24.1,3.42,.76,.97],[9.5,23.63,3.81,.87,.96],[5.12,-16.1,3.16,.78,.99],
 [-18.1,-31.97,3.18,.78,1.04],[-8.66,-34.24,.69,3.17,.91],[1.63,-32.61,3.78,.72,.96],
 [13.01,-34.75,3.22,.76,1.02],[19.96,-27.83,3.55,.81,.97],[24.07,-32.33,.78,3.11,1.04],
 [33.28,-29.69,.74,3.21,.96],[29.83,-22.13,3.27,.78,1.03],[24.18,-14.18,3.34,.82,.98],
 [36.71,-6.31,3.08,.74,1.04],[27.32,-5.01,3.28,.81,1.01],[28.58,2.1,.83,3.63,.91],
 [34.97,15.97,3.39,.74,1.01],[24.93,21.54,.73,3.22,.98],[37.37,25.41,3.13,.71,.94]
])block('bags',x,z,w,d,h,'cloth');
for(let [x,z,w,d] of [[-5.41,8.47,.61,2.8],[1.99,4.69,2.82,.56],[8.31,7.51,2.77,.56],[-11.55,.22,.56,3.24],[-12.16,-15.23,3.52,.6],[14.68,-8.61,.6,2.88],[12.73,18.5,.57,3.59],[-13.24,19.22,.53,2.91]])block('barrier',x,z,w,d,1.025,'stone');
for(let [x,z,hot=0] of [[3.69,6,1],[-1.23,10.21],[-14.24,14.53],[-6.46,5.63],[-14.1,-7.85,1],[-11.13,-19.21],[5.97,-15.39],[16.12,-11.29,1],[6.79,18.38],[17.14,12.12],[16.43,12.68],[13.56,2.56],[14.13,1.32],[-3.53,-13.01,1],[-2.2,2.63],[3.43,21.38],[-6.86,23.42],[-18.53,2.28],[-17.8,2.31]])block('drum',x,z,.63,.63,.98,'metal',hot);
export const decks=[],ladders=[],posts=[],logs=[],rails=[];
function walk(name,x,z,w,d,top,hooks){
 const o=block('deck',x,z,w,d,.219,'wood',0,top-.219,{name});decks.push(o);
 let wide=w>d;const n=Math.ceil(Math.max(w,d)/4.62);
 for(let j=0;j<=n;j++)for(let k of [-1,1]){
  let f=j/n-.5,px=x+(wide?f*(w-.61):k*(w*.5-.28)),pz=z+(wide?k*(d*.5-.28):f*(d-.61));
  posts.push(block('leg',px,pz,.186,.186,top-.141))
 }
 for(let [face,v] of hooks){
  const nx=face==='W'?-1:face==='E'?1:0,nz=face==='N'?-1:face==='S'?1:0;
  let a={x:x+nx*w*.5+v*Math.abs(nz),z:z+nz*d*.5+v*Math.abs(nx),nx,nz,face,top,deck:o};
  ladders.push(a);block('ladder',a.x+nx*.105,a.z+nz*.105,nx?.202:.8,nz?.202:.8,top,'metal',0,0,{anchor:a})
 }
}
// L-shaped gallery linking the landing area to the east lane.
walk('南岸栈道',10.75,25.68,8.5,2.44,2.91,[['W',0]]);
walk('南岸栈道',13.9,21.93,2.2,5.06,2.91,[['N',0]]);
walk('东场连桥',30.34,14.72,12.6,2.61,3.22,[['W',0],['E',0]]);
walk('东场连桥',26.4,7.53,2.34,11.77,3.22,[['N',0]]);
walk('河弯货台',-14.65,-29.44,9.0,2.64,2.78,[['W',0],['E',0]]);
walk('转运廊桥',.58,-25.74,7.64,2.34,3.01,[['S',.34],['E',0]]);
walk('北仓瞭台',33.63,-22.04,2.64,4.09,2.84,[['E',.17]]);
// The gaps in these handrails are also the physical openings in the level.
for(let b of decks){
 const wide=b.w>b.d,L=wide?b.w:b.d,W=wide?b.d:b.w,num=Math.ceil(L/1.67);
 for(let s of [-1,1]){
  let continuous=false;
  for(let j=0;j<num;j++){
   const y=s*(W*.5-.087),A=(j/num-.5)*L,B=((j+1)/num-.5)*L,x=(A+B)/2;
   let X=b.x+(wide?x:y),Z=b.z+(wide?y:-x);
   const gap=decks.some(q=>q!==b&&X>q.l-.64&&X<q.r+.64&&Z>q.n-.64&&Z<q.f+.64)||
     ladders.some(a=>a.deck===b&&Math.hypot(X-a.x,Z-a.z)<1.23)||
     (b.name==='南岸栈道'&&wide&&s<0&&X>10.6&&X<13.3);
   if(!gap){
    block('rail',X,Z,wide?B-A:.084,wide?.084:B-A,.889,'wood',0,b.top);
    rails.push({deck:b,y,A,B,x,continuous,j})
   }
   continuous=!gap
  }
 }
}
for(let [x,z,w,d] of [[23.59,10.08,1.37,4.94],[36.36,19.23,4.91,1.29],[32.23,6,5.09,1.21],[39.71,10.42,1.41,4.38],[-15.05,-26.94,4.46,1.32],[12.82,-30.51,1.36,4.07]]){
 logs.push(block('logs',x,z,w,d,1.08))
}
export const tanks=[[38.53,-10.41,1.97,5.38],[-8.41,-40.1,1.61,4.87],[22.6,22.46,1.32,4.16]];
for(let [x,z,r,h] of tanks){
 for(let i of [-1,1])for(let j of [-1,1])block('stanchion',x+i*r*.65,z+j*r*.65,.17,.17,h);
 block('tank',x,z,r*2,r*2,2.94,'metal',0,h-.21)
}
export const palms=[[-20.77,-35.53,10.5,.46,.57],[-11.17,-26.87,9.63,.38,.36],[-7.74,-31.47,12.11,.4,.62],[2.94,-36.54,9.79,.46,-.63],[14.89,-30.98,10.8,.44,-.88],[23.17,-37.57,12.7,.53,.38],[36.17,-38.45,11.92,.53,.97],[39.62,-23.19,11.78,.45,-.33],[27.22,-19.47,12.07,.53,.24],[23.86,-10.72,9.21,.47,-.54],[32.7,-7.03,10.03,.43,.37],[28.71,-.37,9.84,.49,-.87],[40.89,7.56,9.76,.48,.98],[34.92,4.37,10.15,.54,-.81],[24.91,7.64,10.32,.46,-.32],[21.76,12.05,10.59,.42,.36],[39.25,21.26,9.95,.38,.56],[35.76,26.08,13.15,.47,-.91],[25.61,25.1,10.9,.41,-.97],[-3.46,23.35,8.45,.6,1.14],[-5.65,19.27,10.1,.44,1.1],[5.64,20.91,8.9,.44,-1],[6.17,22.53,12.8,.38,.65],[-10.76,22.35,9.7,.48,1.11],[-13.83,9.38,12.68,.51,.44],[13.55,12.92,9.27,.38,-.54],[-6.2,3.34,9.7,.36,.83],[7.65,6.41,11.6,.46,-.78],[-20.98,3.17,7.8,.46,.43],[12.05,-1.72,10.55,.38,.32],[-9.26,-10.13,12.1,.43,.58],[-20.75,-7.48,9.34,.43,-.27],[17.52,-5.71,10.89,.47,-.93],[10.48,-17.39,11.7,.45,.82],[2.25,-12.42,10.47,.48,-.57],[15.98,24.27,8.5,.53,-.94],[-5.4,-20.68,10,.44,1.21]];
for(let [x,z,h,w] of palms)block('tree',x,z,w,w,h*.67,'wood');
export const poles=[[-5.77,17.4,6.26],[-4.57,5.19,6.24],[-4.07,-6.56,6.85],[4.36,-11.1,7.61],[4.42,3.23,5.68],[5.28,11.16,5.92],[6.13,18.46,6.18],[-11.58,3.06,5.18],[-14.74,-9.21,6.12],[13.53,-14.4,6.5],[14.07,6.85,5.65],[22.73,7.82,6.42],[28.74,6.83,6.87],[35.15,7.94,6.13],[35.86,-2.61,7.11],[27.21,-10.01,6.87],[26.17,-19.72,7.92],[25.01,-29.42,7.33],[33.68,-34.45,6.12],[15.93,-27.67,6.36],[6.27,-28.11,7.43],[-3.44,-29.22,6.67],[-10.41,-32.17,6.89],[-18.6,-35.34,6.45]];
for(let [x,z,h] of poles)block('post',x,z,.202,.202,h);
for(let b of houses)for(let i of [0,1]){
 const main=i===b.direction,bal=b.h>4.34&&b.style!==4&&(main||i===0),W=i?b.d:b.w,L=i?b.w:b.d;
 if(!bal&&!main)continue;
 const N=bal?Math.ceil(W/2.68):1;
 for(let j=0;j<=N;j++){
  let x=(j/N-.5)*(W-(bal?0:.236)),z=L*.5+(bal?1.235:1.81);
  block('post',b.x+(i?z:x),b.z+(i?-x:z),.116,.116,bal?b.h:2.36)
 }
}
mods.forEach(m=>block('loot',m.x,m.z,.8,.59,.54,'metal',m.id));
stations.forEach(s=>block('station',s.x,s.z,1.55,.83,.9,'wood',s.id));
export const nearbySolids=x=>inHarbor(x)?portBlocks:solids;
export function inBounds(x,z,r=.36){
 if(inHarbor(x)){
  const {west,east,far,near}=harborBounds;
  return x>west+r&&x<east-r&&z>far+r&&z<near-r
 }
 return x>bounds.west+r&&x<bounds.east-r&&z>bounds.far+r&&(z<bounds.near-r||Math.abs(x)<2.27-r&&z<35.64-r)
}
export const onPier=(x,z)=>z>26.77&&Math.abs(x)<2.3||x<-21.82;
export const ground=()=>0;
export const roofs=makeRoofs(houses);
export function surfaceAt(p){
 const {x,y,z}=p;
 if(y<.03)return inHarbor(x)?portSurface(x,z):onPier(x,z)?'wood':'mud';
 for(const a of roofs)if(a.covers(x,z,.079)&&Math.abs(a.height(x,z)-y)<.063)return 'metal';
 for(const b of nearbySolids(x))if(Math.abs(y-b.top)<.036&&x>b.l-.32&&x<b.r+.32&&z>b.n-.32&&z<b.f+.32)return b.mat;
 return 'mud'
}
export function solidAt(x,y,z,r=.33,height=1.77){
 if(!inBounds(x,z,r))return true;
 for(let b of nearbySolids(x))if(x>b.l-r&&x<b.r+r&&z>b.n-r&&z<b.f+r&&y<b.top-.019&&y+height>b.y+.03){
  if(b.sheet&&y>=b.sheet.height(x,z)-.054)continue;
  return true
 }
 if(!inHarbor(x)&&y+height>2.17)for(const a of roofs){
  if(!a.covers(x,z))continue;
  const top=a.height(x,z);
  if(y<top-.054&&y+height>top-.078)return true
 }
 return false
}
export function supportAt(x,y,z,r=.319){
 let h=0;
 for(let b of nearbySolids(x))if(!b.sheet&&b.top<=y+.03&&b.top>h&&x>b.l-r&&x<b.r+r&&z>b.n-r&&z<b.f+r)h=b.top;
 // The steepest roof rises < 4 cm during one simulation step.
 if(!inHarbor(x)&&y>2.12)for(const a of roofs){
  if(!a.covers(x,z,.072))continue;
  const top=a.height(x,z);if(top<=y+.054&&top>h)h=top
 }
 return h
}
export function worldRay(x,y,z,dx,dy,dz,range=110,skip='',impact=null){
 let dist=range,normal=0,surface='air',block=null;
 let ix=1/(Math.abs(dx)<1e-8?1e-8:dx),iy=1/(Math.abs(dy)<1e-8?1e-8:dy),iz=1/(Math.abs(dz)<1e-8?1e-8:dz);
 for(const b of nearbySolids(x)){
  if(b.kind===skip)continue;
  const u=(b.l-x)*ix,v=(b.r-x)*ix,a=(b.n-z)*iz,c=(b.f-z)*iz;
  const X=Math.min(u,v),Z=Math.min(a,c);let start=Math.max(0,X,Z),end=Math.min(dist,Math.max(u,v),Math.max(a,c));
  if(start>end)continue;
  const l=(b.y-y)*iy,t=(b.top-y)*iy,Y=Math.min(l,t);
  start=Math.max(start,Y);if(start>Math.min(end,Math.max(l,t)))continue;
  dist=start;block=b;surface=b.mat;normal=X===start?(dx>0?-1:1):Y===start?(dy>0?-2:2):(dz>0?-3:3)
 }
 if(!inHarbor(x)&&(y>2.16||y+dy*dist>2.16))for(const a of roofs){
  if(a.kind===skip)continue;
  const hit=a.intersection(x,y,z,dx,dy,dz,dist);
  if(hit<dist){dist=hit;normal=dy<=0?2:-2;surface=a.mat;block=a}
 }
 if(dy<-.00001&&-y/dy<dist){
  dist=-y/dy;normal=2;block=null;let px=x+dx*dist,pz=z+dz*dist;
  surface=inHarbor(x)?portSurface(px,pz):onPier(px,pz)&&inBounds(px,pz,0)?'wood':px<-22.13||pz>28.54?'water':'mud';
  if(surface==='water')dist=Math.min(range,dist-.157/dy)
 }
 if(impact){impact.normal=normal;impact.surface=surface;impact.block=block}
 return dist
}
export function clear(a,b,extra=.027,skip=''){
 const l=dist(a,b);
 if(l<=extra)return true;
 return worldRay(a.x,a.y,a.z,(b.x-a.x)/l,(b.y-a.y)/l,(b.z-a.z)/l,l,skip)>=l-extra
}
