import {nearbySolids,solidAt,supportAt,ladders,surfaceAt,roofs} from './layout.js';
import {clamp,mix,step,planar} from './math.js';
const {abs,sin,cos,max,min,PI,hypot}=Math;
const radius=.319;
export const LEAN=.47;

export function leanLimit(p,value){
 if(abs(value)<1e-4)return 0;
 const dx=cos(p.yaw)*value*LEAN,dz=-sin(p.yaw)*value*LEAN;
 const obstruction=t=>solidAt(p.x+dx*t,p.eye-.12,p.z+dz*t,.119,.224);
 // Sweep from the eyes outwards so even very thin posts stop the view.
 const steps=Math.ceil(abs(value)*4);
 for(let j=1;j<=steps;j++)if(obstruction(j/steps)){
  let lo=(j-1)/steps,hi=j/steps;
  for(let i=0;i<6;i++){let test=(lo+hi)*.5;if(obstruction(test))hi=test;else lo=test}
  return value*lo
 }
 return value
}
export function ceiling(p){
 let y=1e3;
 for(const b of nearbySolids(p.x))if(b.y>p.y+1.74&&b.y<y&&p.x>b.l-radius&&p.x<b.r+radius&&p.z>b.n-radius&&p.z<b.f+radius)y=b.y;
 for(const a of roofs)if(a.covers(p.x,p.z)){
  const underside=a.height(p.x,p.z)-.088;
  if(underside>=p.y+1.74)y=min(y,underside)
 }
 return y-1.77
}
const allowed=new Set(['crate','bags','barrier','deck','logs']);
// x,z on the outer edge of the ledge. nx,nz is the horizontal outward normal.
function make(p,b,x,z,nx,nz,kind,foes){
 const ladder=kind==='ladder',vault=kind==='vault';
 const edge=!!b.height;
 let top=edge?b.height(x,z):b.top;
 const depth=nx?b.w:b.d,approach=ladder?.628:.385;
 let finish=vault?depth+.513:min(depth/2,.688);
 const from={x:p.x,y:p.y,z:p.z};
 let to={x:x-nx*finish,z:z-nz*finish,y:top};
 if(edge){
  to.y=b.height(to.x,to.z);
  top=max(top,to.y);
  if(top-p.y>2.84||to.y-p.y<.085)return null;
  if(Math.abs(supportAt(to.x,to.y,to.z)-to.y)>.008)return null
 }
 if(vault){
  to.y=supportAt(to.x,top,to.z);
  if(to.y>=top-.14||to.y<from.y-1.14)return null
 }
 if(solidAt(to.x,to.y,to.z,radius))return null;
 if(to.y<1.26&&foes.some(e=>!e.dead&&planar(e,to)<.55))return null;
 const height=top-p.y;
 const duration=ladder?1.01+height*.249:vault?.664+.074*depth:.486+.149*height;
 const label=edge?(b.kind==='awning'?'攀上屋檐':'登上屋顶'):ladder?'攀爬梯子':vault?'翻越':b.kind==='deck'?'登上栈道':b.kind==='crate'?'攀上货箱':'攀上掩体';
 const c={from,to,top,material:b.kind,x,z,nx,nz,approach,depth,kind,label,short:ladder?'爬梯':vault?'翻越':'攀爬',duration,elapsed:0,t:0,weight:0,grip:0,step:-1};
 // Validate the entire swept capsule, including the space above the top.
 for(let k=1;k<=28;k++){const q=position(c,k/28);if(solidAt(q.x,q.y,q.z,radius))return null}
 return c
}
function position(c,t){
 const {kind,from,to,x,z,nx,nz,approach,top}=c;
 const vault=kind==='vault',ladder=kind==='ladder';
 const gather=step(0,ladder?.135:.253,t);
 const up=ladder?.88*step(.079,.717,t)+.12*step(.594,.733,t):step(.042,vault?.375:.539,t);
 const across=step(ladder?.704:vault?.359:.523,vault?.762:.958,t);
 const down=step(vault?.747:ladder?.909:.826,1,t);
 const crest=top+(vault?.133:.096);
 return {
  x:mix(mix(from.x,x+nx*approach,gather),to.x,across),
  z:mix(mix(from.z,z+nz*approach,gather),to.z,across),
  y:mix(mix(from.y,crest,up),to.y,down)
 }
}
export function ledge(p,foes=[]){
 if(!p.grounded||p.climb||p.swap||p.settle>0)return null;
 const dx=-sin(p.yaw),dz=-cos(p.yaw);
 for(let a of ladders){
  if(p.y>=a.top-.25||a.top-p.y>3.66)continue;
  const u=p.x-a.x,v=p.z-a.z,d=u*a.nx+v*a.nz;
  if(d<.44||d>1.67||abs(u*a.nz-v*a.nx)>.879||dx*a.nx+dz*a.nz>-.61)continue;
  const c=make(p,a.deck,a.x,a.z,a.nx,a.nz,'ladder',foes);
  if(c)return c
 }
 let near=[];
 for(let b of nearbySolids(p.x)){
  if(!allowed.has(b.kind)||b.top<p.y+.39||b.top>p.y+2.045||b.y>p.y+2||abs(p.x-b.x)>b.w*.5+1.55||abs(p.z-b.z)>b.d*.5+1.55)continue;
  let ax=abs(dx)>.001?(p.x-(dx>0?b.l:b.r))/-dx:-1;
  let az=abs(dz)>.001?(p.z-(dz>0?b.n:b.f))/-dz:-1;
  const k=max(ax,az);if(k<.275||k>1.52)continue;
  let x=p.x+k*dx,z=p.z+k*dz;
  if(x<b.l-.109||x>b.r+.109||z<b.n-.109||z>b.f+.109)continue;
  const nx=ax>az?-Math.sign(dx):0,nz=az>=ax?-Math.sign(dz):0;
  if(dx*nx+dz*nz>-.53)continue;
  if(nx)z=clamp(z,b.n+min(.334,b.d*.5),b.f-min(.334,b.d*.5));
  else x=clamp(x,b.l+min(.334,b.w*.5),b.r-min(.334,b.w*.5));
  near.push({b,x,z,nx,nz,k})
 }
 for(const b of roofs){
  if(!b.covers(p.x,p.z,1.68)||b.covers(p.x,p.z))continue;
  const tx=abs(dx)>.001?((dx>0?b.l:b.r)-p.x)/dx:-Infinity;
  const tz=abs(dz)>.001?((dz>0?b.n:b.f)-p.z)/dz:-Infinity;
  const k=max(tx,tz);if(k<.245||k>1.55)continue;
  const x=p.x+k*dx,z=p.z+k*dz;
  if(!b.covers(x,z,.001))continue;
  const nx=tx>tz?-Math.sign(dx):0,nz=tz>=tx?-Math.sign(dz):0;
  if(dx*nx+dz*nz>-.5)continue;
  const edge=b.height(x,z);
  if(edge>p.y+2.68||edge<p.y+.07)continue;
  near.push({b,x,z,nx,nz,k})
 }
 near.sort((a,b)=>a.k-b.k);
 for(let {b,x,z,nx,nz} of near){
  if(['bags','barrier','logs'].includes(b.kind)&&(nx?b.w:b.d)<1.55&&b.top-p.y<1.19){
   const c=make(p,b,x,z,nx,nz,'vault',foes);if(c)return c
  }
  const c=make(p,b,x,z,nx,nz,'mantle',foes);if(c)return c
 }
 return null
}
export function startClimb(p,c,emit){
 Object.assign(p,{climb:c,low:false,grounded:false,vy:0,vx:0,vz:0,speed:0,reload:0,jump:0,land:0,combo:0});
 c.startEye=p.eye;c.startLean=p.lean;c.aim=p.aim;c.run=p.run;c.startCrouch=p.crouch;
 emit({type:'climb',kind:c.kind})
}
export function climbFrame(p,dt,emit){
 let c=p.climb;
 c.t=clamp((c.elapsed+=dt)/c.duration);
 const t=c.t,ladder=c.kind==='ladder',vault=c.kind==='vault';
 const w=c.weight=step(0,ladder?.119:.231,t)*(1-step(ladder?.818:.717,1,t));
 const q=position(c,t);
 const v=step(0,.147,t);
 let u=c.grip=step(.066,ladder?.755:.576,t);
 p.x=q.x;p.z=q.z;p.y=q.y;p.aim=c.aim*(1-v);p.bob=p.run=c.run*(1-v);p.crouch=c.startCrouch*(1-v);p.lean=leanLimit(p,c.startLean*(1-v));
 // Head clears the lip before the hips. Tuck the legs as the body rolls over.
 if(ladder){
  const duck=.728*step(.14,.46,t)*(1-step(.746,.985,t));
  p.eye=mix(c.startEye,q.y+1.633-duck+sin(PI*10*u)*.027*w,step(0,.231,t))
 }else{
  const brace=clamp(c.top+(vault?.257:.277),c.from.y+1.138,c.from.y+1.975);
  const start=mix(c.startEye,brace,step(0,.209,t));
  const pull=step(vault?.199:.229,vault?.616:.701,t);
  p.eye=max(q.y+.469,mix(start,q.y+1.633-w*(vault?.663:.546),pull))
 }
 p.dip=w*.43;
 if(ladder&&u>.003){
   const i=Math.floor(5.75*u);
   if(i!==c.step){c.step=i;emit({type:'rung',index:i})}
 }
 if(t>=1){
  Object.assign(p,{climb:null,x:c.to.x,y:c.to.y,z:c.to.z,eye:c.to.y+1.633,grounded:true,land:vault?.17:.116,settle:.093,dip:0});
  p.pace=0;emit({type:'land',ground:surfaceAt(p)})
 }
}
