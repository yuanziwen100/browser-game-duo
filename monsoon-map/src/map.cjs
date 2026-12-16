// Rebuild cs_monsoon from our original browser layout, in Hammer units.
// East is +X, north is +Y. Render details can be edited in a standard map editor.
const fs=require('fs'),path=require('path')
const {world,trim,detail,decor,entity,lamp,group,block,box,cylinder,fit,style,poly,card,panel,beam,finish}=require('./geometry.cjs')
const {PI,round,cos,sin,abs,max,min}=Math
let seed=9182014
const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296)
const dir=path.join(__dirname,'../build'),rx=v=>round((v-8)*22)*2,ry=v=>round((-v-4)*22)*2,ru=v=>round(v*22)*2
const ink='mn_metal',post='mn_pine',wall='mn_wood',floor='mn_pier',concrete='mn_slab'
const light=(x,y,z,c)=>lamp(x,y,z,c||'255 168 88 235')
const mode=process.argv[2]||'full'
const art=mode!=='shell',garden=mode==='full'
const data={actors:[],teams:[[],[]],houses:[],paths:[],ladders:[],viewpoints:[]}
function zone(label,name,x,y,halfW,halfD,z=110){
 const g=group(label,{classname:name});block(g,x,y,0,halfW*2,halfD*2,z,'AAATRIGGER')
}
function terrain(){
 // The playable port ends at the railings; the water and islands continue beyond.
 const edge=2688,sky=1088
 box(world,-edge-32,-edge-32,-168,edge+32,edge+32,-112,style('mn_bed',5))
 box(world,-edge-32,-edge-32,sky,edge+32,edge+32,sky+32,'sky')
 for(let s of [-1,1]){
  block(world,s*(edge+16),0,-112,32,edge*2,sky+112,'sky')
  block(world,0,s*(edge+16),-112,edge*2+64,32,sky+112,'sky')
 }
 // The main island, storm water and south landing; water is a real liquid volume.
 box(world,-1576,-1416,-112,1576,2216,0,side=>side==='+z'?style('mn_mud',1.04):'mn_rocks')
 box(world,-edge,-edge,-112,edge,-1416,-35,style('!mnriver',3.25))
 box(world,-edge,-1416,-112,-1576,edge,-35,style('!mnriver',3.25))
 box(world,1576,-1416,-112,edge,edge,-35,style('!mnriver',3.25))
 box(world,-1576,2216,-112,1576,edge,-35,style('!mnriver',3.25))
 box(world,-775,-1810,-24,71,-1416,0,side=>side==='+z'?style(floor,.64):'mn_pine')
 // Window to the water is clear of visible, impassable walls.
 for(let x of [-1460,1515]){
  block(world,x,410,0,18,3600,92,'mn_rocks')
  block(world,x,410,92,15,3600,460,'CLIP')
  for(let y=-1260;y<=2100;y+=220)block(detail,x,y,90,26,24,22,'mn_slab')
 }
 for(let y of [2138]){
  block(world,24,y,0,3000,22,121,'mn_shed');block(world,24,y,121,3000,10,420,'CLIP')
 }
 for(let [a,b] of [[-1460,-775],[71,1515]]){
  box(world,a,-1402,0,b,-1382,46,'mn_slab');box(world,a,-1400,46,b,-1384,325,'CLIP')
  for(let x=a+24;x<b;x+=96)block(detail,x,-1390,44,12,12,38,post)
  box(detail,a,-1397,77,b,-1388,83,post)
 }
 for(let x of [-769,65]){
  block(world,x,-1614,0,12,402,45,post);block(world,x,-1614,45,6,402,215,'CLIP')
  block(detail,x,-1614,65,11,398,6,wall)
  for(let y=-1792;y<-1388;y+=96)block(detail,x,y,-107,18,18,182,post)
 }
 box(world,-775,-1816,0,71,-1805,23,post);box(world,-775,-1815,23,71,-1806,276,'CLIP')
 for(let x=-760;x<=66;x+=98)block(detail,x,-1808,-109,16,19,159,post)
 zone('extract','func_hostage_rescue',-352,-1628,399,171,137)
 zone('ct-shop','func_buyzone',-352,-1586,405,196,143);group('ct-shop').props.team='2'
 zone('t-shop','func_buyzone',-190,1918,422,169,143);group('t-shop').props.team='1'
 for(let t of [0,1]){
  // Two staggered rows, each spawn has a full standing hull and clear headroom.
  for(let j=0;j<2;j++)for(let i=0;i<8;i++){
   const x=(t?-192:-352)+(i-3.5)*82+j*26,y=t?1856+99*j:-1518-101*j
   entity(t?'info_player_deathmatch':'info_player_start',[x,y,38],{angle:t?270:90,angles:t?'0 270 0':'0 90 0'})
   data.teams[t].push([x,y,38])
  }
 }
 for(let [x,y,z,a] of [[-352,-1700,208,'10 90 0'],[-1100,111,121,'7 107 0'],[836,1174,182,'9 66 0'],[486,334,358,'27 211 0']]){
  entity('info_intermission',[x,y,z],{angles:a});data.viewpoints.push([x,y,z,a])
 }
 entity('light_environment',[112,127,710],{angles:'0 133 0',pitch:-47,_light:'238 211 168 118',_diffuse_light:'117 159 192 76',_spread:4})
 entity('env_rain',[88,138,192])
 entity('env_fog',[84,138,174],{rendercolor:'85 110 108',density:0.00032})
 entity('ambient_generic',[-352,-1626,80],{message:'monsoon/drizzle.wav',health:'6',spawnflags:1,preset:0,pitch:100,pitchstart:100})
}
function roof(x,y,z,w,d,h,tex,axis,thick=6){
 // Two roof slabs with a real ridge and an open underside.
 const len=axis?d:w,span=axis?w:d
 const local=(u,v,k)=>axis?[x-v,y+u,z+k]:[x+u,y+v,z+k]
 for(let s of [-1,1]){
  let pts=[-len/2,len/2].flatMap(u=>[local(u,0,h),local(u,s*span/2,0),local(u,s*span/2,thick),local(u,0,h+thick)])
  poly(detail,pts,[[0,1,2,3],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]],style(tex,.69))
 }
 if(axis)block(trim,x,y,z+h+thick,9,d+6,6,ink)
 else block(trim,x,y,z+h+thick,w+6,9,6,ink)
}
// Front v is towards the street, positive u goes right when seen from outside.
function facade(x,y,side){
 const a=side*PI/2,U=[round(cos(a)),round(sin(a))],V=[U[1],-U[0]]
 const pt=(u,v,z=0)=>[x+U[0]*u+V[0]*v,y+U[1]*u+V[1]*v,z]
 return {pt,
  beam(g,u,v,z,w,d,h,t){let [x,y]=pt(u,v);block(g,x,y,z,side%2?d:w,side%2?w:d,h,t)},
  card(u,v,z,w,h,t,g=decor(x,y,t[0]==='{')){let [X,Y]=pt(u,v);card(X,Y,z,w,h,a,t,g)},
  lamp(u,v,z,c){let [x,y]=pt(u,v);light(x,y,z,c)}
 }
}
function lightbox(f,u,v,z,cold=false){
 f.beam(trim,u,v,z+2,32,9,5,ink)
 f.beam(trim,u,v,z-3,27,6,5,cold?'mn_cool':'mn_lamp')
 f.lamp(u,v+5,z-8,cold?'151 218 249 202':'255 159 71 258')
}
function house(b,i){
 const x=rx(b.x),y=ry(b.z)
 let w=ru(b.w),d=ru(b.d),h=ru(b.h),K=ru(b.roof),main=b.direction
 const west=i===4,north=i===16
 if(west){w=356;d=288;main=0}if(north){w=468;d=302;main=0}
 const shed=b.style===4
 const skin=['mn_mat','mn_wood','mn_slab','mn_pier','mn_shed'][b.style]
 const roofTex=['mn_tin','mn_rust','mn_tarp','mn_tin','mn_shed'][b.style]
 const interior=west||north||i===0||i===6||i===9||i===18
 data.houses.push([x,y,w,d,h,interior?1:0])
 if(interior){
  // At least two 100-unit doorways on different sides. No step on civilian paths.
  for(let side=0;side<4;side++){
   const f=facade(x,y,side),D=(side%2?w:d)/2,W=(side%2?d:w)-(side%2?24:0)
   const door=side===main||side===(main+2)%4||side===(west?1:3)
   const doorW=side===main?(north?166:112):94
   if(!door)f.beam(world,0,D-6,0,W,12,h,skin)
   else{
    for(let s of [-1,1])f.beam(world,s*(doorW+W)/4,D-6,0,(W-doorW)/2,12,h,skin)
    f.beam(world,0,D-6,108,doorW,12,h-108,skin)
    f.beam(trim,0,D+2,108,doorW+18,6,9,post)
    for(let s of [-1,1])f.beam(trim,s*(doorW/2+4),D+2,0,8,6,108,post)
   }
  }
  block(world,x,y,h-8,w-24,d-24,8,post)
  block(trim,x,y,h-10,w-29,6,2,'mn_black')
  block(trim,x,y,h-13,63,14,4,'mn_lamp')
  light(x,y,h-19,'255 201 131 354')
  if(west||north){
   const s=west?-1:1
   for(let oy of [-52,52]){
    let spot=[x+s*(w/2-76),y+oy,4]
    entity('hostage_entity',spot,{model:'models/hostage.mdl',angles:west?'0 345 0':'0 190 0',skin:0})
    data.actors.push(spot)
   }
   light(x-s*58,y-24,87,'161 201 228 174')
   block(detail,x-s*(w/2-42),y+84,0,49,41,48,fit('mn_box'))
   block(trim,x+s*(w/2-16),y,12,4,d-32,4,'mn_gold')
   // Two dressed control rooms. Furniture only occupies the closed wall strip.
   const inner=facade(x,y,0)
   const desk=x+s*(w/2-36)
   block(detail,desk,y,0,37,112,34,'mn_bark')
   block(trim,desk,y,34,40,116,4,'mn_wood')
   block(trim,desk,y+29,38,24,32,20,'mn_metal')
   block(trim,desk-s*13,y+29,44,2,27,9,'mn_cool')
   block(trim,desk+s*8,y+26,58,2,2,25,'mn_black')
   for(let i=0;i<3;i++)block(trim,desk-i*s,y-25+i*4,38+i*2,21,26,2,i===1?'mn_wood':'mn_canvas')
   block(trim,x,y+d/2-16,0,98,5,4,'mn_gold')
   block(trim,x,y-d/2+16,0,98,5,4,'mn_gold')
   for(let side of [-1,1])for(let k of [-1,1]){
    let xx=x+side*(w/2-27),yy=y+k*(d/2-22)
    if((side===-s&&k===1))continue
    block(trim,xx,yy,1,12,12,h-14,ink)
   }
   const rail=facade(x,y,1)
   for(let k of [-1,1])rail.beam(trim,k*64,0,h-32,d*.031,w-30,9,post)
   light(x+s*(w/2-79),y-3,92,west?'248 176 108 166':'140 215 225 154')
   const f=facade(x,y,west?3:1);f.card(0,-w/2+14,75,123,46,west?'mn_signeda':'mn_signedb')
  }
 }else block(world,x,y,0,w,d,h,style(skin,.72))
 roof(x,y,h,w+32,d+32,K,roofTex,main)
 if(!art)return
 for(let side=0;side<4;side++){
  const W=side%2?d:w,D=(side%2?w:d)/2,f=facade(x,y,side)
  const front=side===main
  const door=interior&&(front||side===(main+2)%4||side===(west?1:3))
  f.beam(trim,0,D+2,h-7,W+5,6,9,post)
  if(!interior)f.beam(trim,0,D+1,0,W,4,17,'mn_night')
  f.beam(trim,-W/2+3,D,0,10,10,h,post)
  if(h>186)f.beam(trim,0,D+1,115,W,5,6,ink)
  if(front&&!interior){
   f.card(0,D+2,0,shed?82:57,92,'mn_door')
   f.beam(trim,0,D+3,94,shed?92:69,9,6,post)
  }
  for(let s of [-1,1]){
   if(!door&&!front||W>=216){
    const u=s*(W/2-39)
    f.beam(trim,u,D+2,41,50,5,51,post)
    f.card(u,D+6,44,44,44,((i+side+(s+1)*.5)%3===1)?'mn_warm':'mn_shutter')
    f.beam(trim,u,D+6,39,56,11,4,ink)
   }
   if(h>188)f.card(s*(front&&west?W*.365:W*.289),D+3,h-69,48,47,((i+side)%2===0)?'mn_warm':'mn_shutter')
  }
  if(front){
   let wide=west||north
   f.beam(trim,0,D+31,112,W-8,68,5,shed?'mn_rust':'mn_tin')
   for(let s of [-1,1]){
    f.beam(detail,s*(W/2-13),D+56,0,7,7,112,post)
    f.beam(trim,s*(W/2-13),D+56,15,9,9,14,'mn_mark')
   }
   if(wide){
    f.card(0,D+9,124,162,61,west?'mn_signeda':'mn_signedb')
    for(let s of [-1,1])f.beam(trim,s*92,D+7,124,8,8,61,'mn_gold')
   }else if(h>180)f.beam(trim,0,D+2,125,4,6,h-128,post)
   lightbox(f,0,D+27,108,shed&&!wide)
  }
 }
}
function tent(b){
 let x=rx(b.x),y=ry(b.z),w=ru(b.w),d=ru(b.d),h=ru(b.h)
 block(world,x,y,0,w,d,h,'mn_tarp')
 roof(x,y,h,w+22,d+26,53,'mn_olive',0)
 if(!art)return
 for(let s of [-1,1])for(let t of [-1,1])block(trim,x+s*w/2,y+t*d/2,0,6,6,h,post)
 const f=facade(x,y,0);f.beam(trim,0,d/2+3,0,67,7,h-6,fit('mn_canvas'))
 f.beam(trim,0,d/2+8,0,5,3,h-7,ink);f.beam(trim,0,d/2+2,h-8,w+6,9,9,post)
 lightbox(f,w/2-22,d/2+11,h-8)
}
function ramparts(b){
 let x=rx(b.x),y=ry(b.z),z=ru(b.y),w=max(4,ru(b.w)),d=max(4,ru(b.d)),h=max(4,ru(b.h))
 let g=detail
 switch(b.kind){
 case 'crate':
  block(g,x,y,z,w,d,h,fit(b.idx%5===1?'mn_case':'mn_box'))
  if(art&&b.idx%5!==1){
   block(trim,x,y,h+z-4,w+4,d+4,4,post)
   if(b.idx%3===1)block(trim,x,y,z+5,w+3,d+3,5,'mn_black')
  }
  break
 case 'tent':tent(b);break
 case 'bags':case 'logs':case 'barrier':
  block(g,x,y,0,w,d,h,b.kind==='logs'?'mn_bark':b.kind==='bags'?'mn_canvas':concrete)
  if(art){
   let t=b.kind==='barrier'?'mn_mark':b.kind==='bags'?'mn_olive':post
   block(trim,x,y,h-7,w+3,d+3,6,t)
   if(b.kind==='bags')block(trim,x,y,round(h/2)-5,w+2,d+2,3,'mn_moss')
  }
  break
 case 'tank':case 'drum':{
  const tank=b.kind==='tank',r=w/2
  cylinder(g,x,y,z,r,h,tank?12:8,tank?'mn_shed':b.style?'mn_rust':'mn_olive')
  for(let q of [4,h-(tank?13:6)])cylinder(trim,x,y,z+q,r+2,tank?7:2,tank?12:8,ink)
  if(tank)block(trim,x,y,z+h+2,16,18,22,'mn_rust')
  break}
 case 'leg':case 'stanchion':block(g,x,y,0,w,d,h,post);break
 case 'deck':block(g,x,y,z,w,d,h,floor);break
 case 'rail':
  block(g,x,y,z+h-7,w,d,7,post)
  if(art){block(trim,x,y,z+7,w,d,4,wall);block(trim,x-w*.47,y-d*.47,z,5,5,h,post)}
  break
 case 'ladder':{
  const f=!!b.anchor.nx,L=group('ladder'+b.idx,{classname:'func_ladder'})
  block(L,x,y,0,f?9:40,f?40:9,h+7,'AAATRIGGER')
  let a=f?PI/2:0
  for(let s of [-1,1])block(detail,x+(f?0:s*20),y+(f?s*20:0),1,4,4,h+8,'mn_gold')
  for(let k=9;k<h;k+=14)block(trim,x,y,k,f?5:40,f?40:5,3,'mn_gold')
  data.ladders.push([x,y,h]);break}
 case 'truck':{
  const f=facade(x,y,b.w>b.d?1:0),W=min(w,d),D=max(w,d)
  f.beam(detail,0,0,14,W-4,D,29,'mn_night')
  f.beam(detail,0,-38,43,W-6,D-81,h-48,'mn_olive')
  f.beam(detail,0,(D-83)/2,43,W,82,36,'mn_shed')
  f.beam(detail,0,(D-119)/2,79,W-5,49,26,ink)
  f.beam(trim,0,(D-119)/2,105,W+1,53,6,'mn_shed')
  f.beam(trim,0,D/2,42,W-11,6,23,'mn_night')
  f.beam(trim,0,D/2+2,18,W+6,9,9,ink)
  for(let s of [-1,1]){
   f.beam(trim,s*(W/2-12),D/2+4,55,14,6,10,'mn_amber')
   f.beam(trim,s*(W/2-12),-D/2-2,30,17,5,9,'mn_red')
   for(let yy of [-D/2+36,-D/2+84,D/2-39]){
    f.beam(detail,s*(W/2-3),yy,0,14,36,36,id=>id.endsWith(b.w>b.d?'y':'x')?fit('mn_wheel'):'mn_black')
   }
   f.beam(trim,s*(W/2-2),-38,51,5,D-79,5,post)
   for(let yy of [-D/2+5,-47,D/2-85])f.beam(trim,s*(W/2-2),yy,57,5,6,h-58,'mn_moss')
  }
  break}
 case 'tower':{
  block(detail,x,y,0,w,d,h,'mn_shed')
  for(let s of [-1,1])for(let t of [-1,1]){
   block(detail,x+s*39,y+t*39,h,9,9,488,ink)
   for(let k=0;k<5;k++)beam(decor(x,y),[x+s*39,y+t*39,h+k*94],[x+s*39,y-t*39,h+(k+1)*94],5,5,'mn_rust')
  }
  for(let k=0;k<=5;k++)block(trim,x,y,h+k*94,93,95,5,'mn_rust')
  block(trim,x,y,h+484,14,14,121,ink)
  block(trim,x,y,h+602,19,19,15,'mn_amber')
  light(x,y,h+626,'255 46 10 229')
  break}
 }
}
function harbor(){
 // Timber portal at the south gate and ferry tied up beyond the rescue area.
 const arch=(x,y,w,name)=>{
  for(let s of [-1,1]){
   block(detail,x+w/2*s,y,0,18,24,204,post)
   block(trim,x+w/2*s,y,10,23,29,40,fit('mn_mark'))
   const X=x+w/2*s
   // Ribbed, copper-capped river lanterns.
   cylinder(trim,X,y,133,20,6,8,'mn_metal')
   cylinder(trim,X,y,139,15,25,8,'mn_amber')
   cylinder(trim,X,y,164,21,6,8,'mn_metal')
   for(let sign of [-1,1])for(let d of [-1,1])block(trim,X+10*sign,y+10*d,137,3,3,29,'mn_black')
   cylinder(trim,X,y,150,17,2,8,'mn_black')
   light(x+w/2*s,y-33,125,'255 171 75 302')
   beam(decor(x,y),[x+w/2*s,y,99],[x+(w/2-85)*s,y,168],12,16,wall)
  }
  block(detail,x,y,170,w+50,29,12,post)
  block(trim,x,y,184,w+70,62,10,'mn_tin')
  // One two-sided board. Both sides read left to right, with a painted rim.
  block(trim,x,y,104,178,5,66,side=>side[1]==='y'?fit(name):'mn_metal')
 }
 arch(-352,-1352,422,'mn_pierid')
 arch(-176,1751,446,'mn_ferry')
 // Green edge strips mark the full width of the boarding area.
 for(let i=0;i<8;i++)block(trim,-712+103*i,-1454,0,80,6,1,'mn_cool')
 for(let x of [-749,42]){
  block(trim,x,-1613,58,10,370,7,'mn_cool')
  light(x,-1620,87,'89 238 211 241')
 }
 const ferry=decor(-200,-2010)
 block(ferry,-316,-2010,-55,591,199,50,'mn_night')
 block(ferry,-316,-2010,-5,602,209,11,'mn_pier')
 block(ferry,-418,-2015,6,261,161,48,'mn_shed')
 block(ferry,-418,-2015,54,252,151,37,'mn_warm')
 block(ferry,-418,-2015,91,272,177,15,'mn_pine')
 block(ferry,-471,-2015,106,18,18,126,'mn_rust')
 block(ferry,-471,-2015,225,110,6,6,ink)
 light(-428,-1932,142,'245 174 83 342')
 for(let k=0;k<7;k++)block(ferry,-589+94*k,-1913,5,6,6,35,ink)
 block(ferry,-305,-1913,40,576,7,4,post)
 for(let [x,y,a,tex,s] of [[-442,-648,0,'mn_signeda',0],[126,-634,0,'mn_signedb',1],[-834,66,0,'mn_signeda',0],[846,938,0,'mn_signedb',1],[388,16,0,'mn_pierid',0],[56,-965,0,'mn_pierid',0]]){
  block(detail,x,y,0,7,7,136,post)
  card(x,y-6,95,105,39,a,tex)
  if(tex!=='mn_pierid')card(x,y-7,66,58,27,a,'mn_arrow'+s)
 }
}
function foliage(palms,poles){
 let leaves=0
 const fronds=(x,y,k)=>group('crown'+(x<0?'e':'w')+(y<0?'n':'s')+k,{classname:'func_illusionary',zhlt_noclip:1,rendermode:4,renderamt:255,skin:-1})

 function palm(x,y,h,r,bend,dense){
  const base=decor(x,y,false),plant=decor(x,y,true)
  const p=[x+bend,y+round(bend*.6),h]
  beam(base,[x,y,-14],p,r,r,'mn_bark')
  if(dense)block(detail,x,y,0,Math.max(10,r-3),Math.max(10,r-3),113,'mn_bark')
  const count=dense?7:5
  const offset=rand()*PI
  for(let j=0;j<count;j++){
    let theta=j*PI*2/count+offset,a=cos(theta),b=sin(theta)
    const deep=j%3===0
    let width=deep?84:67,len=round(h*(.29+.155*rand()))
    let sag=deep?-.65*len:len*(rand()*.59-.23)
    const u=[-b*width,a*width,0],v=[-a*len,-b*len,-sag]
    const anchor=[p[0]-v[0]-u[0]/2,p[1]-v[1]-u[1]/2,p[2]-v[2]+6]
    panel(fronds(x,y,j),anchor,u,v,'{mnpalm',2);leaves++
  }
 }
 for(let [x,z,h,w,bend] of palms){
  const X=rx(x),Y=ry(z)
  if(Y < -1360||Y>1744||X<-1434||X>1494)continue
  palm(X,Y,ru(h),ru(w),round(28*bend),true)
  for(let i=0;i<2;i++)card(X,Y,1,118,75,i*PI/2+.37,'{mnfern')
 }
 for(let t=0;t<4;t++){
  for(let i=0;i<13;i++){
   let a=round(-2320+i*385+rand()*54),b=(t===0||t===3?-1:1)*(t<2?1850:2410)
   let x=t<2?b:a,y=t<2?a:b
   let g=decor(x,y)
   const baseH=round(121+rand()*157)
   block(g,x,y,-106,507,513,baseH,style('mn_rocks',3.55))
   const canopy=round(450+rand()*310)
   card(x,y,baseH-135,725,canopy,t<2?PI*.5:0,rand()>.4?'{mnoak':'{mntree')
   card(x,y,baseH-171,532,canopy*.65,t<2?PI*.34:PI*.17,'{mnbush',fronds(x,y,11))
   if(i%3===1)palm(x,y,round(560+rand()*260),22,round(rand()*80-40),false)
  }
 }
 // Riverbanks with irregular outlines.
 for(let i=0;i<32;i++)for(let s of [-1,1]){
   let y=-1320+108*i,x=s===-1?-1510:1545,h=round(158+rand()*196)
   card(x,y,23,round(256+rand()*161),h,PI*.5+(rand()-.5)*.84,'{mnbush')
   card(x-s*65,y,0,164,91,PI*.5+(rand()-.5)*.96,i%3?'{mngrass':'{mnfern',fronds(x,y,17+i%3))
 }
 let prev=null
 let line=0;for(let [X,Z,H] of poles){
   let x=rx(X),y=ry(Z),h=ru(H)
   block(detail,x,y,0,9,9,h,post)
   block(trim,x,y,h-28,60,6,5,ink)
   if(prev&&Math.hypot(prev[0]-x,prev[1]-y)<790){
    let cur=[x,y,h-21],mid=[(x+prev[0])*.5,(y+prev[1])*.5,(h-21+prev[2])*.5-36]
    let a=group('wire'+(line++%4),{classname:'func_illusionary',zhlt_noclip:1,skin:-1})
    const adjust=(p,m)=>p.map((v,i)=>v+.015*(m[i]-v))
    beam(a,adjust(prev,mid),mid,3,3,'mn_cable');beam(a,mid,adjust(cur,mid),3,3,'mn_cable')
   }
   prev=[x,y,h-21]
   if(rand()>.53)card(x+30,y,h-136,49,106,0,'mn_banner')
 }
 for(let i=0;i<92;i++){
  let x=round(rand()*2800-1320),y=round(rand()*2930-1340)
  panel(decor(x,y,true),[x,y,1.2],[72,0,0],[0,-72,0],'{mnlitter',.82)
 }
 console.log('fronds',leaves)
}
;(async()=>{
 const {solids,houses,palms,poles}=await import('../../monsoon/src/layout.js')
 terrain()
 houses.forEach(house)
 if(art){for(let b of solids)ramparts(b);harbor()}
 if(garden)foliage(palms,poles)
 finish(path.join(dir,'cs_monsoon.map'))
 fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(data))
})()
