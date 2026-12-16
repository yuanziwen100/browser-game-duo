export const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(h,v));
export const mix=(u,v,t)=>u+(v-u)*t;
export const fade=t=>{t=clamp(t);return t*t*(3-2*t)};
export const step=(l,h,x)=>fade((x-l)/(h-l));
export const damp=(a,b,t,dt)=>mix(a,b,1-Math.exp(-t*dt));
export const TAU=Math.PI*2;
export const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
export const v3=(x,y,z)=>({x,y,z});
export const planar=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
export const facing=(yaw,pitch)=>v3(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
export const targetYaw=(a,b)=>Math.atan2(a.x-b.x,a.z-b.z);
export function random(seed=38053){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}}
export const fmtTime=t=>[Math.floor(t/60),Math.floor(t%60)].map(a=>('0'+a).slice(-2)).join(':');
