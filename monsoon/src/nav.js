import {solidAt,bounds} from './layout.js';
import {clamp,planar} from './math.js';
// Static clearance grid. A single breadth-first search supplies distance fields to the whole patrol.
const dx=.575,W=Math.ceil((bounds.east-bounds.west)/dx)+1,H=Math.ceil((35.64-bounds.far)/dx)+1,N=W*H;
const blocked=new Uint8Array(N),x=i=>i%W*dx-24.15,z=i=>Math.floor(i/W)*dx+bounds.far;
const at=(u,v)=>clamp(Math.round((u+24.15)/dx),0,W-1)+clamp(Math.round((v-bounds.far)/dx),0,H-1)*W;
let mapped=false;
const cardinal=[1,-1,W,-W],diag=[1+W,W-1,1-W,-W-1];
function nearest(u,v){
 const id=at(u,v);
 if(!blocked[id])return id;
 let best=1e8,found=-1;
 for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
  let n=id+i*W+j;
  if(n<0||n>=N||blocked[n])continue;
  let ds=(x(n)-u)**2+(z(n)-v)**2;
  if(ds<best){best=ds;found=n}
 }
 return found
}
export function field(){
 let distances=new Int16Array(N),queue=new Uint16Array(N),prev=-1;
 function refresh(u,v){
  if(!mapped){
   for(let i=0;i<N;i++)blocked[i]=solidAt(x(i),0,z(i),.38)?1:0;
   mapped=true
  }
  const id=nearest(u,v);if(id<0||id===prev)return;
  prev=id;distances.fill(-1);distances[id]=0;queue[0]=id;
  let end=1;
  for(let q=0;q<end;q++){
   const cur=queue[q],t=distances[cur]+1;
   for(let dir of cardinal){
    const n=cur+dir;if(blocked[n]||distances[n]!==-1)continue;
    distances[n]=t;queue[end++]=n
   }
  }
 }
 function toward(u,v){
  let i=nearest(u,v);
  if(i<0||distances[i]<1)return null;
  let best=distances[i],dest=i;
  for(let n of cardinal){let a=i+n;if(distances[a]===-1||distances[a]>=best)continue;best=distances[a];dest=a}
  for(let n of diag){
   let j=n>0?W:-W,a=i+n;
   if(blocked[i+j]||blocked[i+n-j]||distances[a]===-1||distances[a]>=best)continue;
   best=distances[a];dest=a
  }
  if(i===dest)return null;
  return {x:x(dest),z:z(dest)}
 }
 function path(u,v){
  let a={x:u,z:v},route=[];
  for(let i=0;i<500;i++){a=toward(a.x,a.z);if(!a)break;route.push(a)}
  return route
 }
 return {refresh,toward,path,distances}
}
