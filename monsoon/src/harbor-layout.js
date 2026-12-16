// Greywater, a separate port district. Keep its coordinates away from the
// original campaign so two games can run simultaneously without global flags.
// +X is east, negative Z is north, Y is elevation. All layers share this file.
export const ORIGIN=128
export const inHarbor=x=>x>84
export const portPoint=(x,z,y=0)=>({x:x+ORIGIN,z,y})
export const harborBounds={west:ORIGIN-36,east:ORIGIN+36,far:-35,near:35}
export const sites=[
 {code:'A',name:'水塔广场',color:'#ffd16c',radius:4.35,...portPoint(24,-17)},
 {code:'B',name:'西岸货场',color:'#61e7eb',radius:4.35,...portPoint(-25,-15)}
]
export const berths=[
 [portPoint(0,29),portPoint(-2.2,30.6),portPoint(2.2,30.6),portPoint(-4.4,29),portPoint(4.4,29)],
 [portPoint(0,-29.5),portPoint(2.2,-31),portPoint(-2.2,-31),portPoint(4.4,-29.5),portPoint(-4.4,-29.5)]
]
export const streets=[
 ['南岸起点',0,30.6],['北岸起点',0,-30.7],['A 长街',31,4],['A 短道',13,-6],
 ['中门',2,5],['中庭',-1,-13],['B 货廊',-29,5],['B 侧巷',-15,-6.8],['水渠',0,-24]
].map(([name,x,z])=>({...portPoint(x,z),name}))
export const blocks=[]
function add(kind,left,north,right,south,h,mat='stone',style=0,y=0){
 const l=left+ORIGIN,r=right+ORIGIN,n=north,f=south
 if(l>=r||n>=f)throw Error('Invalid harbor block')
 const b={kind,l,r,n,f,x:(l+r)/2,z:(n+f)/2,y,w:r-l,d:f-n,h,top:y+h,mat,style,idx:blocks.length}
 blocks.push(b)
 return b
}
// The skyline follows a staggered row of customs buildings, broken by a
// covered lane in the west and a pair of orange bonded warehouses in the east.
for(const [l,n,r,f,h,s] of [
 [-36,-35,-29,-25,6.6,1],[-29,-35,-16,-27,8.1,4],[-16,-35,-8,-28,5.1,0],
 [8,-35,17,-27,6.4,1],[17,-35,31,-26,8.1,3],[31,-35,36,-21,5.2,2],
 [-36,-25,-33,-7,4.2,3],[-36,-7,-32,10,7.2,1],[-36,10,-33,23,5.4,2],
 [-36,23,-23,35,7.3,4],[-23,27,-13,35,4.7,0],
 [12,27,24,35,5.2,2],[24,25,36,35,8.7,3],[33,11,36,25,5.4,0],
 [-4.75,16,4.75,22,4.7,1],[-20,11,-10,19.5,6.2,0],[10,9,22.5,18.5,5.8,4],
 [-25,-3,-20,12,5.4,4],[22.5,8,26,13.8,4.5,2],
 [-17.5,-3.6,-7,2.6,6.6,2],[8,-2.8,17,4.1,4.8,1],
 [-17.5,-20,-8,-10,7.8,0],[8,-20,16.5,-10.2,6.3,3],
 [20,-7.6,27,4.6,5.4,0],[-6.5,-22,2,-17.6,4.9,4],
 [-27.8,14.2,-24.8,19,4.1,2]
])add('house',l,n,r,f,h,'stone',s)
// Courtyard walls, colonnades and the overhead parts of the three gates.
for(const [l,n,r,f,h,s] of [
 [-36.6,-35.6,-36,35.6,3.5,0],[36,-35.6,36.6,35.6,3.7,0],
 [-36,-35.6,36,-35,3.4,0],[-36,35,36,35.6,3.3,0],
 [-20,4.3,-.9,5.35,3.7,1],[5,4.3,17,5.35,3.7,1],
 [-9,-12.6,-4.8,-11.8,3.1,1],[4.8,-12.6,8.1,-11.8,3.1,1],
 [17,-3.6,20,-2.8,3.35,2],[26,9.3,29.2,10.1,3.6,0],
 [-25.5,-4.2,-21,-3.15,3.5,2],[-32,-4.2,-29.6,-3.1,3.5,2],
 [-29.6,9.9,-25,10.55,3.7,3],[-32.6,13.5,-31.65,17,3.2,2],
 [-21,-22.2,-16.7,-21.3,2.95,1],[12,-26.1,13,-22.7,3.5,2],
 [29.5,-10.2,36,-9.3,3.2,1],[-3.2,-2.8,.2,-2.05,2.88,3],
 [-10.6,22.2,-9.6,26.4,3.45,1],[7,14.1,10.5,15.2,3.45,3],
 [26.6,18.1,33,19,3.15,2],[25,-26,25.8,-23.1,3.1,1]
])add('wall',l,n,r,f,h,'stone',s)
for(const [l,n,r,f,y,h,style] of [
 [-.9,4.32,5,5.32,3.04,1,0],[-32,-4.1,-25,10.21,3.65,.25,1],
 [29.2,9.32,33,10.08,3.02,.82,0],[-4.8,-12.6,4.8,-11.8,3,.8,0],
 [17,-2.8,20,4.1,3.35,.21,1]
])add('lintel',l,n,r,f,h,'metal',style,y)
for(const [x,z,w,d,h,s] of [
 [-6.5,31.3,2,1.45,1.34,0],[8.9,26,2.7,1.6,1.25,2],[-17.2,23.1,2.6,1.3,1.35,0],
 [-5.8,11,1.68,2.25,1.3,1],[3.6,13.2,2.15,1.4,1.18,2],
 [-12.2,8,2.9,1.35,1.11,2],[9.6,7.4,2.8,1.3,1.21,1],
 [15,22.8,1.5,2.45,1.48,0],[24.1,14.88,2.55,1.37,1.46,2],
 [33.8,1.6,3.2,1.9,1.5,0],[28.3,-4.8,1.55,2.53,1.1,1],
 [-30,2,2.8,1.7,1.39,0],[-25.91,6.71,1.46,2.3,1.36,1],
 [-26.3,-7.6,2.45,1.36,1.25,2],[-21,-9.6,1.6,2.4,1.85,1],
 [-30.9,-17.7,2.4,4.3,2.45,0],[-23.1,-20.6,3.2,1.7,1.46,2],
 [-18.9,-14.35,1.76,2.55,1.61,0],[-12,-9.12,2.2,1.21,1.36,1],
 [-6.4,-6.1,1.62,2.7,1.35,1],[6.3,-1.8,1.62,1.4,1.42,0],
 [4.7,-14.7,2.55,1.41,1.57,1],[-7.15,-26.2,1.57,2.5,1.28,1],
 [12,-9.21,2.49,1.58,1.36,1],[19.4,-12.63,1.56,2.7,1.45,0],
 [30,-17.1,2.7,4,2.42,1],[21.6,-22.1,3.84,1.53,1.3,0],
 [18.58,-18.9,1.47,1.57,1.21,2],[6.44,-25,2.4,1.45,1.48,0],
 [-2.51,-14.52,1.45,1.55,1.34,2]
])add(s===2?'bags':'crate',x-w/2,z-d/2,x+w/2,z+d/2,h,s===2?'cloth':s?'metal':'wood',s)
export const portPacks=()=>[[6.9,22.1,1],[-21.9,14,3],[30.4,7,3],[-16,-7,1],[14,-5,3],
 [-10,-23.6,3],[9,-24.4,1],[-30,-11,1],[26.5,-12.1,1]].map(([x,z,item],id)=>({...portPoint(x,z),item,id,active:true}))
export const portSurface=(x,z)=>{
 x-=ORIGIN
 if(x<-24&&z>-4.3&&z<11)return 'wood'
 if(Math.abs(z+24)<1.25&&Math.abs(x)<11.5)return 'metal'
 if(z>22||x>27||x<-31)return 'mud'
 return 'stone'
}
export function sector(p){
 let chosen=streets[0],d=Infinity
 for(const s of [...sites,...streets]){
  const v=Math.hypot(p.x-s.x,p.z-s.z)
  if(v<d){chosen=s;d=v}
 }
 return chosen.code?chosen.code+' · '+chosen.name:chosen.name
}
