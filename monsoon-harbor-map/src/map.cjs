// Greywater Harbor. Gameplay solids, spawns, street centres and objective radii
// all come from the standalone game's layout. The native engine uses +Y north.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {world,detail,trim,decor,group,entity,lamp,style,fit,box,block,cylinder,panel,card,beam,finish}=require('../.stage/geometry.cjs')
const {ORIGIN,sites,streets,berths,blocks,portSurface}=require('../../monsoon/src/harbor-layout.js')
const {round,cos,sin,PI,hypot,min,max,abs}=Math
const unit=40,U=t=>round(t*unit),X=x=>U(x-ORIGIN),Y=z=>U(-z),at=p=>[X(p.x),Y(p.z)]
const q=([x,z,h])=>[U(x),Y(z),U(h)]
const ink='mn_metal',rail='mn_black',post='mn_pine'
const T='AAATRIGGER'
const geo=blocks.map(b=>{
 const x0=X(b.l),x1=X(b.r),y0=Y(b.f),y1=Y(b.n),z=U(b.y),top=U(b.top)
 return {id:b.idx,kind:b.kind,s:b.style,x0,x1,y0,y1,z,top,x:(x0+x1)/2,y:(y0+y1)/2,w:x1-x0,d:y1-y0,h:top-z}
})
const data={unit,origin:ORIGIN,blocks:geo,teams:[[],[]],sites:sites.map(p=>({code:p.code,name:p.name,color:p.color,r:U(p.radius),pos:at(p)})),
 streets:streets.map(p=>({name:p.name,pos:at(p)})),floors:[],views:[],cameras:[]}
let seed=761819
const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
Object.assign(world.props,{wad:'greywater.wad;',message:'Monsoon | Greywater Harbor',skyname:'mlstorm',MaxRange:6100})
function terrain(){
 const edge=2144,z=-128,top=856
 const west=min(...geo.map(b=>b.x0)),east=max(...geo.map(b=>b.x1))
 const south=min(...geo.map(b=>b.y0)),north=max(...geo.map(b=>b.y1))
 box(world,-edge-32,-edge-32,z-32,edge+32,edge+32,z,style('mn_bed',4))
 box(world,-edge-32,-edge-32,top,edge+32,edge+32,top+32,'sky')
 for(const side of [-1,1]){
  block(world,side*(edge+16),0,z,32,edge*2,top-z,'sky')
  block(world,0,side*(edge+16),z,edge*2+64,32,top-z,'sky')
 }
 const sea=style('!mnriver',3.25)
 box(world,-edge,-edge,z,edge,south,-35,sea)
 box(world,-edge,south,z,west,edge,-35,sea)
 box(world,east,south,z,edge,edge,-35,sea)
 box(world,west,north,z,east,edge,-35,sea)
 // Split only at the actual changes in the surface function, then merge
 // equal neighbours. All slabs meet at z=0, including the covered arcade.
 const rows=[south,Y(22),Y(11),Y(-4.3),Y(-22.75),Y(-25.25),north]
 const cols=[west,U(-31),U(-24),U(-11.5),U(11.5),U(27),east]
 const skin={wood:style('mn_pier',.86),metal:style('gw_gutter',.57),mud:style('mn_mud',1.06),stone:style('mn_slab',1.13)}
 for(let j=1;j<rows.length;j++){
  const y0=rows[j-1],y1=rows[j]
  let row=[]
  for(let i=1;i<cols.length;i++){
   const x0=cols[i-1],x1=cols[i]
   const kind=portSurface(ORIGIN+(x0+x1)/(2*unit),-(y0+y1)/(2*unit))
   const prev=row.at(-1)
   if(prev?.kind===kind)prev.x1=x1
   else row.push({x0,x1,y0,y1,kind})
  }
  for(const f of row){
   const prev=data.floors.find(p=>p.x0===f.x0&&p.x1===f.x1&&p.y1===f.y0&&p.kind===f.kind)
   if(prev)prev.y1=f.y1
   else data.floors.push(f)
  }
 }
 for(const f of data.floors)box(world,f.x0,f.y0,z,f.x1,f.y1,0,id=>id==='+z'?skin[f.kind]:style('mn_rocks',2.1))
}
function objectives(){
 for(const {pos:[x,y],r,code} of data.sites){
  // A native volume and matching paint. All game rules live in the client/server.
  const goal=group('goal'+code,{classname:'func_bomb_target'})
  cylinder(goal,x,y,0,r,106,16,T,PI/16)
  panel(decor(x,y,true,'paint'),[x-r,y+r,1.3],[2*r,0,0],[0,-2*r,0],'{gw_site'+code.toLowerCase(),1.2)
 }
 for(let t=0;t<2;t++){
  const team=berths[t],yaw=t?270:90
  const sign=t?1:-1
  const points=team.map(at),xs=points.map(p=>p[0])
  const front=min(...points.map(p=>sign*p[1])),back=max(...points.map(p=>sign*p[1]))
  // Retain the five authored starts. Add clear, symmetric rows to support 16 per side.
  for(const y of [front-80,back+80])for(const x of xs)points.push([x,sign*y])
  points.push([0,sign*back])
  assert.equal(points.length,16)
  for(const [x,y] of points){
   assert(!geo.some(b=>b.z<72&&x>b.x0-16&&x<b.x1+16&&y>b.y0-16&&y<b.y1+16),'Occupied start')
   const origin=[x,y,38]
   data.teams[t].push(origin)
   entity(t?'info_player_start':'info_player_deathmatch',origin,{angles:'0 '+yaw+' 0',angle:yaw})
  }
  const shop=group('shop'+t,{classname:'func_buyzone',team:1+t})
  block(shop,0,sign*(front+back)/2,0,432,back-front+222,122,T)
 }
 const views=[
  ['中门',[2,12.15,1.85],[2,2.1,2.14],67],
  ['A 水塔',[30.3,-7.65,6.8],[24.2,-18.9,3.9],84],
  ['B 货场',[-29.8,-5.64,5.85],[-23.52,-16.68,3.27],81],
  ['鸟瞰',[5,42,75],[0,-1,.2],64],
  ['B 货廊',[-30.42,9.12,1.75],[-27.78,-4.5,1.81],64]
 ]
 for(const [label,start,end,fov] of views){
  const pos=q(start),look=q(end)
  data.views.push({label,pos,look,fov})
  if(label==='鸟瞰')continue
  const [a,b,c]=pos.map((v,i)=>look[i]-v)
  const angles=[round(-Math.atan2(c,hypot(a,b))*180/PI),round(Math.atan2(b,a)*180/PI),0]
  entity('info_intermission',pos,{angles:angles.join(' ')})
  data.cameras.push(pos)
 }
 entity('light_environment',[0,0,704],{angles:'0 112 0',pitch:-46,_light:'252 225 182 131',_diffuse_light:'138 171 195 84',_spread:4})
 entity('env_fog',[74,22,188],{rendercolor:'96 121 118',density:0.00029})
 entity('env_rain',[40,80,220])
 entity('ambient_generic',[0,-1100,80],{message:'monsoon/drizzle.wav',health:5,spawnflags:1,preset:0,pitch:100,pitchstart:100})
}
function solids(){
 for(const b of geo){
  let {x0,x1,y0,y1,z,top,kind,s}=b
  let mat
  if(kind==='house'){
   const skin=style(['gw_salt','gw_steel','mn_wood','gw_ochre','mn_shed'][s],1.08)
   mat=id=>id==='+z'?style(['mn_tin','mn_rust','mn_tarp','mn_tin','gw_steel'][s],1.27):skin
  }else if(kind==='wall')mat=style(['mn_slab','gw_salt','mn_shed','gw_cargo'][s],1.04)
  else if(kind==='lintel')mat=style(s?'mn_tin':'gw_steel',.84)
  else if(kind==='bags')mat=style('mn_canvas',.79)
  else if(kind==='crate')mat=fit(s?'mn_case':'mn_box')
  else throw Error('Unknown block '+kind)
  box(gSmall(b)?detail:world,x0,y0,z,x1,y1,top,mat)
  if(kind==='wall'&&b.id>=26&&b.id<=29)box(world,x0,y0,top,x1,y1,842,'CLIP')
 }
}
const gSmall=b=>b.kind==='bags'||b.kind==='crate'
// Front axis faces the street, horizontal U points right for a viewer in the street.
function face(b,side){
 const {x,y,w,d}=b
 const signs=['-y','+x','+y','-x']
 const [u,v]=[[1,0],[0,1],[-1,0],[0,-1]][side]
 const depth=(side%2?w:d)/2,span=side%2?d:w
 const point=(a,out,z)=>[x+a*u+(depth+out)*v,y+a*v-(depth+out)*u,z]
 function place(a,out,z,W,D,H,mat){
  block(trim,...point(a,out,z),side%2?D:W,side%2?W:D,H,mat)
 }
 function label(a,out,z,W,H,tex){
  place(a,out,z,W,2,H,id=>id===signs[side]?fit(tex):'NULL')
 }
 function bulb(a,out,z,cold=false){
  place(a,out,z,42,12,6,rail)
  place(a,out,z-4,38,9,4,cold?'mn_cool':'mn_lamp')
  lamp(...point(a,out+5,z-10),cold?'143 239 241 242':'255 174 90 268')
 }
 function clear(a){
  const [X,Y]=point(a,36,0)
  return !geo.some(c=>c!==b&&c.z<86&&c.top>85&&c.x0-24<X&&X<c.x1+24&&c.y0-24<Y&&Y<c.y1+24)
 }
 return {point,span,place,label,bulb,clear}
}
function architecture(b){
 const {x,y,w,d,top:h,s,id}=b
 const fascia=s===2?post:ink
 block(trim,x,y,h,w+16,d+16,7,style(fascia,1.62))
 // Ridge and folded seams break up the rooftop silhouettes from above.
 if(w>=d)block(trim,x,y,h+7,w+20,10,7,rail)
 else block(trim,x,y,h+7,10,d+20,7,rail)
 for(let side=0;side<4;side++){
  const f=face(b,side),W=f.span
  const bays=max(1,Math.floor(W/105)),cell=W/bays
  const open=Array.from({length:bays},(_,k)=>-W/2+(k+.5)*cell).filter(f.clear)
  if(!open.length)continue
  const market=side===0||side===2||W>220
  f.place(0,1,0,W,4,16,'mn_night')
  f.place(0,2,h-17,W,6,9,fascia)
  if(h>201)f.place(0,2,111,W,7,7,rail)
  for(const a of [-W/2+4,W/2-4])f.place(a,2,0,9,8,h,fascia)
  const door=market?open[Math.floor(open.length/2)]:null
  for(const [n,a] of open.entries()){
   const high=market&&(h>220||h>170&&n%2===0)
   const service=(id*3+side+n)%4===0
   if(a===door){
    const width=min(cell-15,service?101:68)
    f.label(a,4,1,width,94,service?'gw_roll':'mn_door')
    for(const k of [-1,1])f.place(a+k*(width/2+3),4,0,5,9,96,rail)
    f.place(a,5,94,width+15,12,6,fascia)
    f.place(a,20,105,width+20,47,4,style(s===3?'mn_rust':'mn_tin',1.24))
    if(side===0||id%3===1||side===2)f.bulb(a,17,102,s===1||s===4)
   }else{
    const glass=(id+side+n)%5===0?'mn_warm':s===2||s===0?'mn_shutter':'gw_glass'
    const ww=min(cell-18,64)
    f.place(a,3,37,ww+7,6,55,rail)
    f.label(a,7,40,ww,49,glass)
    f.place(a,9,34,ww+13,17,5,fascia)
   }
   if(high){
    const uz=round((h+105)/2)-23
    f.label(a,4,uz,min(cell-14,67),43,(id+side+2*n)%4===1?'mn_warm':s===2?'mn_shutter':'gw_glass')
    f.place(a,4,uz-4,min(cell-10,73),10,4,rail)
   }
  }
  if(W>228&&h>177&&market){
   const off=-W/2+20
   f.place(off,6,2,7,8,h-10,ink)
   for(const z of [21,h-34])f.place(off,7,z,12,10,6,rail)
  }
 }
 if(id%2===0&&w>=190&&d>=158&&id!==4){
  const xx=x+w*.19,yy=y+d*.2
  block(trim,xx,yy,h+7,62,54,39,'gw_tide')
  block(trim,xx,yy,h+46,70,60,6,ink)
  block(trim,xx,yy-28,h+16,48,4,22,style('gw_gutter',.47))
  block(trim,xx-46,yy,h+6,35,17,15,ink)
 }
}
function dress(b){
 const {x,y,w,d,top:h,z,kind,s,id}=b
 if(kind==='house')return architecture(b)
 if(kind==='wall'){
  const along=w>d,outer=id>=26&&id<=29
  block(trim,x,y,h,w+6,d+6,6,style(s===3?'mn_rust':'mn_night',1.47))
  const L=max(w,d),count=Math.ceil(L/(outer?204:142))
  for(let i=0;i<=count;i++){
   const v=(i/count-.5)*(L-10)
   const xx=along?x+v:x,yy=along?y:y+v
   block(trim,xx,yy,0,along?10:w+8,along?d+8:10,h+11,style(ink,1.12))
   if(!outer&&i===0)block(trim,xx,yy,4,along?12:w+10,along?d+10:12,27,style('mn_mark',.8))
  }
  if(!outer)block(trim,x,y,h-23,w+4,d+4,8,s===2?'gw_sea':'mn_gold')
 }else if(kind==='lintel'){
  block(trim,x,y,h,w+17,d+23,5,style(rail,1.42))
  if(s){
   const num=max(2,round(d/98))
   for(let j=0;j<=num;j++){
    const yy=y-d/2+(d*j)/num
    block(trim,x,yy,z-5,w+7,7,6,ink)
    if(j%2===1){
     block(trim,x,yy,z-8,64,10,4,'mn_cool')
     lamp(x,yy,z-18,'137 218 242 308')
    }
   }
   for(const k of [-1,1])block(trim,x+(w/2-4)*k,y,z-9,10,d,10,ink)
  }
 }else if(kind==='bags'){
  for(const base of [5,round(h*.49),h-6])block(trim,x,y,base,w+3,d+3,4,'mn_olive')
  for(const k of [-1,1])block(trim,x+k*.27*w,y,0,5,d+4,h+1,'mn_olive')
 }else{
  for(const base of [3,h-6])block(trim,x,y,base,w+2,d+2,4,s?ink:post)
  for(const k of [-1,1])block(trim,x+k*(w*.5-4),y,0,5,d+2,h+1,s?ink:post)
  if(id%3===1)block(trim,x,y-1-d*.5,h*.45,22,2,9,style('mn_mark',.32))
 }
}
function signs(){
 // All street-facing enamel signs are attached to existing edges. The letter
 // on a vertical pennant repeats the corresponding coloured ground circle.
 const sign=(i,side,offset,z,width,tex,bar=false)=>{
  const f=face(geo[i],side),h=round(width*.375)
  f.place(offset,10,z-4,width+8,8,h+8,rail)
  f.label(offset,15,z,width,h,tex)
  if(bar)f.bulb(offset,28,z+h+6,tex.endsWith('b')||tex.endsWith('c'))
 }
 sign(14,0,-92,117,137,'mn_arrowbl')
 sign(14,0,92,117,137,'mn_arrowar')
 sign(14,2,0,119,143,'mn_signeds')
 sign(16,0,0,127,164,'mn_arrowar')
 sign(15,0,-26,127,160,'mn_arrowbl')
 sign(48,0,0,124,94,'mn_signedm')
 sign(48,2,0,124,94,'mn_signeds')
 sign(30,0,300,51,118,'mn_arrowbl')
 sign(31,0,-160,50,118,'mn_arrowar')
 sign(43,0,0,42,110,'mn_arrowbl')
 sign(20,3,-5,125,118,'mn_arrowal')
 sign(23,1,0,138,138,'mn_arrowaf')
 sign(50,0,0,120,91,'mn_arrowaf')
 sign(51,0,0,119,103,'mn_signedc')
 sign(38,0,0,47,148,'mn_signedb')
 sign(36,2,0,52,109,'mn_arrowbf')
 sign(17,3,116,49,133,'mn_arrowbf')
 sign(24,2,0,101,147,'mn_signedp')
 sign(3,0,0,125,166,'mn_signedc')
 sign(42,0,-11,43,110,'mn_arrowat')
 sign(1,0,0,146,237,'mn_signedb',true)
 sign(4,0,0,144,248,'mn_signeda',true)
 for(const [id,side,x,z,name] of [[4,0,198,72,'a'],
    [23,1,-164,45,'a'],[6,1,-176,20,'b'],[22,1,144,46,'a'],[21,3,-148,51,'b']]){
   const f=face(geo[id],side)
   f.label(x,16,z,65,130,'gw_flag'+name)
   f.place(x,17,z+131,83,8,7,rail)
 }
 // Canopies and lamps frame the entrances, clear of the collision hull.
 for(const id of [48,50,51]){
  const b=geo[id],f=face(b,0)
  f.place(0,-b.d/2,b.top+6,b.w+30,b.d+56,6,style('mn_rust',1.3))
  for(const sign of [-1,1]){
   const xx=b.x+sign*(b.w/2+10)
   const yy=b.y0-5
   for(const [z,w,h,mat] of [[0,16,b.top+12,post],[8,23,26,'mn_mark'],[b.z-26,30,6,rail],[b.z-20,22,23,'mn_amber'],[b.z+3,31,7,rail]]){
    block(trim,xx,yy,z,w,w,h,mat)
   }
   lamp(xx,yy-18,b.z-8,'255 172 77 270')
  }
  block(trim,b.x,b.y,b.z-5,b.w*.65,8,5,'mn_lamp')
 }
 // Painted edge stripes and recessed grates follow the plaza perimeter.
 for(const {pos:[x,y],r,code} of data.sites){
  const color=code==='A'?'gw_wax':'gw_cyan'
  for(const sign of [-1,1])for(let i=-2;i<=2;i++){
   block(trim,x+sign*(r+12),y+52*i,.1,4,37,1,color)
   block(trim,x+52*i,y+sign*(r+12),.1,37,4,1,color)
  }
  const yy=code==='A'?999:1030
  for(const side of [-1,1])lamp(x+side*142,yy,139,code==='A'?'255 148 60 363':'130 229 246 351')
 }
 // Rooftop condenser banks and service pipes around the two industrial courts.
 for(const [id,side,surface] of [[22,1,'mn_rust'],[21,3,'gw_tide'],[6,1,'gw_steel'],[1,0,'gw_steel']]){
  const b=geo[id],f=face(b,side)
  for(const offset of [-f.span*.5+19,-f.span*.5+37]){
   const xx=f.point(offset,12,0)
   cylinder(trim,...xx,7,b.h+23,8,surface)
   for(const h of [31,b.h-37])cylinder(trim,...f.point(offset,12,h),9,5,8,ink)
  }
  const base=b.top+13
  for(const k of [-1,1]){
   const anchor=f.point(k*43,-45,base)
   block(trim,...anchor,74,74,62,surface)
   f.label(k*43,-6,base+6,59,48,'gw_gutter')
   block(trim,...f.point(k*43,-45,base+62),81,81,7,ink)
   cylinder(trim,...f.point(k*43,-45,base+69),23,9,8,rail)
  }
  // A verge of plants behind the parapet softens the metal skyline.
  for(const k of [-1,1]){
   const [xx,yy]=f.point(k*(f.span*.5-65),-21,0)
   card(xx,yy,b.top-8,179,96,side*PI/2,'{mnhdg')
   card(xx+13,yy+17,b.top+2,124,117,side*PI/2+.21,'{mnfern')
  }
 }
 for(const [x,y] of [[-210,-1170],[210,-1170],[-210,1190],[210,1190]]){
  for(let i=-2;i<=2;i++)block(trim,x,y+54*i,.1,4,36,1,'mn_gold')
 }
}
function tower(){
 const b=geo[4],x=b.x,y=b.y0+124,z=b.top+8
 const g=decor(x,y,false,'tower')
 for(const sx of [-1,1])for(const sy of [-1,1]){
  const a=x+sx*67,c=y+sy*67
  block(g,a,c,z,13,13,179,ink)
  for(const j of [0,1])beam(g,[a,c,z+8+j*84],[a,y-sy*67,z+86+j*84],6,6,'mn_rust')
  if(sy<0)for(const j of [0,1])beam(g,[a,c,z+8+j*84],[x-sx*67,c,z+86+j*84],7,7,'mn_rust')
 }
 for(const h of [0,84,167])block(g,x,y,z+h,158,158,8,'mn_rust')
 cylinder(g,x,y,z+175,115,13,16,ink)
 cylinder(g,x,y,z+188,102,115,16,style('gw_steel',1.14))
 for(const h of [191,241,290])cylinder(g,x,y,z+h,106,8,16,h===241?'mn_gold':'mn_rust')
 cylinder(g,x,y,z+303,114,10,16,ink)
 cylinder(g,x,y,z+313,92,13,16,'mn_tin')
 cylinder(g,x,y,z+326,63,8,16,'mn_tin')
 block(g,x,y,z+334,8,8,32,rail)
 block(g,x,y,z+366,16,16,12,'mn_amber')
 lamp(x,y,z+385,'255 70 25 192')
 block(g,x+94,y,z+4,15,15,188,'mn_rust')
 card(x,y-107,z+193,58,104,0,'gw_flaga')
}
function crane(x,y,z,dir){
 // Quayside lifting frame. The jib and its guide cables are scenery only.
 const g=decor(x,y,false,'crane')
 for(const sx of [-1,1])for(const sy of [-1,1]){
  const base=[x+sx*70,y+sy*47,z]
  beam(g,base,[x+sx*40,y+sy*32,z+166],21,17,'mn_rust')
  block(g,base[0],base[1],z,35,32,18,ink)
  beam(g,[base[0],base[1],z+20],[x-sx*40,y+sy*29,z+141],7,6,ink)
 }
 block(g,x,y,z+161,190,112,17,ink)
 block(g,x-dir*60,y,z+179,68,82,65,'gw_cargo')
 block(g,x+dir*27,y,z+179,68,61,52,fit('gw_glass'))
 block(g,x+dir*27,y,z+231,85,74,8,'mn_rust')
 block(g,x,y,z+223,20,22,124,'mn_rust')
 block(g,x,y,z+346,25,25,10,'mn_amber')
 const deck=z+250
 for(const dy of [-22,22]){
  for(const h of [0,24])block(g,x+dir*118,y+dy,deck+h,512,8,7,'mn_rust')
  for(let k=0;k<12;k++)beam(g,[x+dir*(-132+k*42),y+dy,deck+(k%2?25:4)],[x+dir*(-90+k*42),y+dy,deck+(k%2?4:25)],5,4,'mn_gold')
  for(const end of [-122,139,351])beam(g,[x,y+dy*.3,z+342],[x+dir*end,y+dy,deck+28],4,4,rail)
  block(g,x+dir*298,y+dy,z+135,4,4,118,rail)
 }
 block(g,x+dir*298,y,z+121,54,62,15,style('mn_mark',.72))
 lamp(x,y,z+364,'255 123 61 167')
}
function landscape(){
 const [A,B]=data.sites
 tower()
 crane(geo[1].x-122,geo[1].y,geo[1].top+12,1)
 crane(-1770,-754,10,1)
 crane(1685,-1343,26,-1)
 // Islands of dock machinery and tree canopies sit outside the playable quay.
 for(let side=0;side<4;side++){
  const vertical=side%2===1
  for(let j=0;j<10;j++){
   const s=(side<2?1:-1)*(1810+round(rand()*72)),t=round(-1820+j*405+rand()*75)
   const x=vertical?s:t,y=vertical?t:s
   const a=vertical?PI/2:0,h=round(75+rand()*115)
   block(decor(x,y),x,y,-116,414,416,130+h,style('mn_rocks',3.38))
   card(x,y,h-73,round(520+rand()*118),round(359+rand()*203),a,j%2?'{mntree':'{mnoak')
   card(x+(vertical?82:0),y+(!vertical?74:0),h-44,452,274,a+.13,'{mnbush')
   if((j+side)%3===0)palm(x,y,h,round(336+rand()*130))
  }
 }
 function palm(x,y,z,h){
  const crown=[x+round(rand()*53-25),y+round(rand()*75-32),z+h]
  beam(decor(x,y),[x,y,z-24],crown,17,16,'mn_bark')
  for(let j=0;j<7;j++){
   const angle=2*PI*j/7+.14*rand(),a=cos(angle),b=sin(angle),span=85
   const u=[-b*span,a*span,0],v=[-a*158,-b*158,j%2?64:-31]
   const g=decor(x,y,true,'leaf'+j)
   panel(g,crown.map((v0,k)=>v0-u[k]*.5-v[k]),u,v,'{mnpalm',2)
  }
 }
 for(const [x,y] of [[-1512,405],[-1510,-267],[1485,617],[1505,-419],[-380,1490],[374,1490],[-311,-1484],[311,-1484]]){
  palm(x,y,-65,round(433+rand()*92))
 }
 const poles=[[-30,14],[-22,12],[-19,5.1],[-7.5,5.1],[6,5.1],[16,5.1],[26.3,9.7],[28,18.5]]
 let prev
 for(const [i,pair] of poles.entries()){
  const x=U(pair[0]),y=Y(pair[1]),h=round(284+rand()*57)
  block(trim,x,y,0,10,10,h,post)
  block(trim,x,y,h-26,8,66,7,rail)
  for(const off of [-24,24]){
   const current=[x,y+off,h-18]
   block(trim,...current,6,6,9,'mn_amber')
   if(prev){
    const before=[prev[0],prev[1]+off,prev[2]-18]
    const g=decor(x,y,false,'wire'+i%2)
    const mid=before.map((v,k)=>(v+current[k])*.5-(k===2?31:0))
    beam(g,before,mid,2,2,'mn_cable')
    beam(g,mid,current,2,2,'mn_cable')
   }
  }
  prev=[x,y,h]
 }
 for(let i=0;i<58;i++){
  const x=round(rand()*2540-1270),y=round(rand()*2630-1315)
  if([A,B].some(g=>hypot(x-g.pos[0],y-g.pos[1])<260))continue
  if(geo.some(b=>b.z===0&&b.x0<x&&x<b.x1&&b.y0<y&&y<b.y1))continue
  panel(decor(x,y,true),[x,y,1.3],[65,0,0],[0,-65,0],'{mnlitter',1.1)
 }
 // Bridge handrails stay decorative above a continuous walkable channel grate.
 for(const sign of [-1,1])for(const x of [-371,-255,-139,-23,93,209,325]){
  block(trim,x,960+sign*54,.1,87,4,1.2,style('mn_mark',.73))
 }
}
terrain()
objectives()
solids()
geo.forEach(dress)
signs()
landscape()
finish('build/de_monsoon.map')
fs.writeFileSync('build/report.json',JSON.stringify(data,null,2)+'\n')
