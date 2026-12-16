// Ground routes for Greywater's simulated players. Only build the grid on
// entering a drill. The server continues to resolve actual motion and contact.
import {blocks,harborBounds} from '../harbor-layout.js'
import {solidAt} from '../layout.js'
import {planar} from '../math.js'

const {west,east,near,far}=harborBounds,cell=.625
const width=Math.ceil((east-west)/cell)+1,height=Math.ceil((near-far)/cell)+1
const point=i=>({x:west+i%width*cell,z:far+Math.floor(i/width)*cell})
const directions=[1,-1,width,-width,width+1,width-1,1-width,-width-1]
let grid
function floorGrid(){
 const open=new Uint8Array(width*height)
 for(let i=0;i<open.length;i++){
  const p=point(i)
  open[i]=Number(!solidAt(p.x,0,p.z,.54))
 }
 return open
}

function nearest(p,open){
 const x=Math.round((p.x-west)/cell),y=Math.round((p.z-far)/cell)
 const id=x+y*width
 if(open[id])return id
 let closest=-1,best=Infinity
 for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
  const n=id+i+j*width
  if(!open[n])continue
  const d=planar(point(n),p)
  if(d<best){best=d;closest=n}
 }
 return closest
}

// Collapse stair-step paths into straight runs only where a whole player
// fits. High lintels are open below, as in the shared collision geometry.
function direct(a,b,obstacles){
 const dx=b.x-a.x,dz=b.z-a.z
 for(const wall of obstacles){
  if(wall.y>=1.77)continue
  const l=wall.l-.49,r=wall.r+.49,n=wall.n-.49,f=wall.f+.49
  if(a.x<=l&&b.x<=l||a.x>=r&&b.x>=r||a.z<=n&&b.z<=n||a.z>=f&&b.z>=f)continue
  if(!dx||!dz)return false
  const x1=(l-a.x)/dx,x2=(r-a.x)/dx,z1=(n-a.z)/dz,z2=(f-a.z)/dz
  if(Math.max(0,Math.min(x1,x2),Math.min(z1,z2))<=Math.min(1,Math.max(x1,x2),Math.max(z1,z2)))return false
 }
 return true
}

export function harborPath(from,to,avoid=[]){
 const obstacles=avoid.length?[...blocks,...avoid.map(p=>({l:p.x-.27,r:p.x+.27,n:p.z-.27,f:p.z+.27,y:0}))]:blocks
 if(direct(from,to,obstacles))return [{x:to.x,z:to.z}]
 grid??=floorGrid()
 const open=avoid.length?grid.slice():grid
 if(avoid.length)for(let i=0;i<open.length;i++)if(open[i]&&avoid.some(p=>planar(p,point(i))<.85))open[i]=0
 const start=nearest(from,open),end=nearest(to,open)
 if(start<0||end<0)return []
 const prev=new Int16Array(open.length).fill(-1),queue=new Uint16Array(open.length)
 queue[0]=prev[start]=start
 let size=1
 for(let j=0;j<size&&prev[end]<0;j++){
  const id=queue[j]
  for(const dir of directions){
   const next=id+dir
   if(!open[next]||prev[next]>=0)continue
   if(Math.abs(dir)>1&&Math.abs(dir)!==width){
    const vertical=dir>0?width:-width
    if(!open[id+vertical]||!open[next-vertical])continue
   }
   prev[next]=id;queue[size++]=next
  }
 }
 if(prev[end]<0)return []
 const chain=[]
 for(let i=end;i!==start;i=prev[i])chain.push(point(i))
 chain.reverse()
 if(!solidAt(to.x,0,to.z,.46)&&direct(chain.at(-1)||from,to,obstacles))chain.push({x:to.x,z:to.z})
 const result=[]
 for(let i=0;i<chain.length;i++){
  const a=result.at(-1)||from
  while(i+1<chain.length&&direct(a,chain[i+1],obstacles))i++
  result.push(chain[i])
 }
 return result
}
