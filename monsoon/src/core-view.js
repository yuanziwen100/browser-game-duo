import {T,group,box,glow,ink,ring,mesh,P,TAU} from './kit.js'

// A single floating relay crystal represents the shared objective. Its physical
// location is sent by the room owner only while visible to this team.
export function coreView(scene,m){
 const root=group(scene),jewel=group(root,0,.48,0)
 const face=ink(0xffcf61,1.63),glass=ink(0xffffcb,1.8)
 const halo=glow(root,0xffb137,0,.45,0,1.85,1.85,.38,m.soft)
 root.name='greywater-core';root.visible=false
 for(let i=0;i<2;i++){
  const ringY=.047+i*.055
  ring(root,face,0,ringY,0,.544-.079*i,.009,0,TAU,40,5).rotation.x=P/2
 }
 box(root,m.iron,0,.083,0,.43,.157,.43,.037).rotation.y=P/4
 mesh(jewel,new T.OctahedronGeometry(.144),glass).scale.y=1.32
 for(let i=0;i<4;i++){
  const side=group(jewel)
  side.rotation.y=i*P/2
  for(const dir of [-1,1])box(side,face,.104,.117*dir,0,.036,.304,.063,.008).rotation.z=dir*.614
 }
 return (g)=>{
  const b=g.net?.core
  root.visible=!!b&&(b.state==='drop'||b.state==='armed'||b.state==='defused')
  if(!root.visible)return
  const t=g.time,armed=b.state==='armed',speed=armed&&b.clock<=8?12:5
  root.position.set(b.x,b.y,b.z)
  face.color.setHex(b.state==='defused'?0x91ff7c:armed?0xff882e:0xffce4c).multiplyScalar(1.65)
  jewel.rotation.y=t*(armed?1.64:.725)
  jewel.position.y=halo.position.y=.503+.05*Math.sin(t*3)
  halo.material.opacity=.414+.21*Math.sin(t*speed);halo.material.color.copy(face.color)
 }
}
