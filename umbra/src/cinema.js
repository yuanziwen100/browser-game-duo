import {clamp} from './layout.js';
const {sin,cos,PI}=Math;
const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const ramp=(a,b,t)=>ease((t-a)/(b-a));
const blend=(a,b,t)=>a+(b-a)*t;
const mix3=(a,b,t)=>a.map((v,i)=>blend(v,b[i],t));
export const duration=18.6;
export const cuts=[0,4.54,8.56,12.38,15.35,duration];
export function cinematic(t){
 let pos,look,fov,roll=0,shot,u,entry=1;
 let dark=(1-ramp(.01,.79,t))*.995;
 let flash=0,flare=0,ignite=ramp(11.39,12.98,t);
 if(t<cuts[1]){
  shot=0;u=t/cuts[1];
  pos=mix3([-27.04,19.56,2.9],[-13.44,16.38,5.46],u);
  let tilt=blend(.432,.019,ramp(-1.11,5.25,t));
  look=[pos[0]+6.41+u*6.73,pos[1]+32*tilt,pos[2]-32];
  fov=blend(36,55,ramp(-.56,5.53,t));roll=.024*sin(PI*u);
 }else if(t<cuts[2]){
  shot=1;u=(t-cuts[1])/(cuts[2]-cuts[1]);
  pos=mix3([20.65,15.51,20.5],[8.33,9.66,21.34],u);
  look=mix3([-4.3,7.56,-15.1],[-1.11,8.36,-11.64],u);
  fov=60-4*u;roll=.042-.067*u;
 }else if(t<cuts[3]){
  shot=2;u=(t-cuts[2])/(cuts[3]-cuts[2]);
  const phi=.66-1.24*u,dist=21.6-u*6.48;
  pos=[sin(phi)*dist,11.91+u*4.29,cos(phi)*dist-22.9];
  look=[0,15.24,-22.9];fov=55-6*u+5*ramp(11.51,11.87,t);
  roll=-.062+.083*u;
  flare=ramp(9.96,11.56,t)*1.42+ramp(11.51,11.65,t)*1.48;
  flash=ramp(11.51,11.7,t)*(1-ramp(11.77,12.34,t))*.49;
 }else if(t<cuts[4]){
  shot=3;u=(t-cuts[3])/(cuts[4]-cuts[3]);
  pos=mix3([-8.23,2.12,13.92],[-1.85,3.157,14.52],u);
  look=mix3([-4.26,3.31,9.43],[-2.03,3.13,8.6],u);
  fov=52+u*6;roll=-.11+.14*u;flare=.58;
 }else{
  shot=4;u=(t-cuts[4])/(duration-cuts[4]);const s=ramp(15.31,18.29,t);
  pos=mix3([0,3.5,31.8],[0,1.68,28],s);
  look=mix3([0,11.74,-12],[0,1.68+40*Math.tan(.084),-12],s);
  fov=blend(69,60,s);roll=-.025*(1-s);entry=1-ramp(16.98,18.52,t);
 }
 return {cinematic:true,shot,pos,look,fov,roll,entry,dark,flash,flare,ignite,letterbox:1-ramp(17.11,duration,t)}
}
export function subtitles(t){
 if(t>1.01&&t<4.37)return '雪线观测站，已经失联七十二小时。';
 if(t>4.85&&t<8.19)return '东西两座信标，全部离线。';
 if(t>9.26&&t<11.75)return '等等……环里有东西。';
 if(t>12.55&&t<14.89)return '棱体群正在苏醒！';
 if(t>15.45&&t<18.50)return '重启两座信标，切断蚀心的能量。';
 return ''
}
