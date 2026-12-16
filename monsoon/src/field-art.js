// Original in-world props. All material maps are shared with the player's outfit.
import {T,P,TAU,group,mesh,box,rod,tube,ring,plane,plate,arc,steel,ink,glow,egg,batch,form,shade} from './kit.js';
const {cos,sin}=Math;
export function fieldPalette(m){
 const t=m.maps,cloth=(color,map,grain=.0015,scale=1,fill=.017)=>steel(new T.Color(color).multiplyScalar(scale),.74,.035,map,grain,{emissive:color,emissiveIntensity:fill});
 const alloy=(color,scale,rough=.36)=>steel(new T.Color(color).multiplyScalar(scale),rough,.47,t.alloy,.0016);
 return {
  rubber:steel(0x182024,.67,.053),edge:steel(0x818887,.33,.62),black:m.rubber,
  shell:alloy(0x6f7977,1.33),ceramic:alloy(0xe2dbc4,8.8,.44),amber:alloy(0xff832c,8.4,.47),
  blue:ink(0x22baf7,2.3),aqua:ink(0x5efdeb,2.6),ice:ink(0xc0fff7,2.81),lime:m.lime,
  quartz:steel(0x0a444d,.16,.33,null,0,{emissive:0x0b8589,emissiveIntensity:.44}),
  suede:cloth(0xc7ae89,t.khaki),palm:cloth(0xc2b396,t.ruck||t.weave,.0012,.83,.019),pad:steel(0x3a352d,.62,.037,t.alloy,.0016,{emissive:0x161512,emissiveIntensity:.64}),
  seam:steel(0x756548,.83,.016),sleeve:cloth(0xc0c5aa,t.camo,.0024),
  canvas:cloth(0xc3cea5,t.canvas||t.khaki,.003,1.48,.029),webbing:cloth(0x9b9e8f,t.ruck||t.khaki,.002,1.37,.017),
  rescue:cloth(0xffa246,t.khaki,.002,2.69,.089),soft:m.soft
 }
}
// Smooth stepped profile around the long axis. Rounded shoulders keep highlights
// continuous even where the inlay crosses a broad area of dark material.
function lathe(parent,material,rows,n=24){
 return form(parent,material,rows.map(([y,r])=>[0,y,0,r,r]),n)
}
function bands(parent,material,ys,radius,w=.0015){
 for(let y of ys)ring(parent,material,0,y,0,radius,w,0,TAU,28,5).rotation.x=-P/2
}
function rippleMark(parent,m,x,y,z,s){
 // A drop inside two interrupted tide lines, shared by both tools.
 const mark=group(parent,x,y,z);mark.scale.setScalar(s);
 plate(mark,m.ice,[[0,.86],[-.39,.153],[-.35,-.065],[-.17,-.228],[.17,-.228],[.35,-.065],[.39,.153]],0,.036,.01);
 for(let side of [-1,1]){
  tube(mark,m.aqua,[[side*.76,-.094,0],[side*.865,-.33,0],[side*.476,-.567,0],[0,-.619,0]],.056,10,5);
 }
}
export function ripple(root,m){
 const disk=group(root),shell=group(disk),face=group(shell);
 face.rotation.x=P/2;
 lathe(face,m.rubber,[[-.027,.031],[-.026,.045],[-.022,.054],[-.014,.061],[.011,.061],[.018,.058],[.021,.047]],48);
 lathe(face,m.shell,[[-.014,.061],[-.012,.064],[-.007,.064],[-.006,.061],[.006,.061],[.008,.064],[.014,.064],[.016,.062]],48);
 lathe(face,m.quartz,[[-.006,.0617],[.006,.0617]],48);
 bands(face,m.blue,[-.003,.003],.0618,.00115);
 ring(shell,m.edge,0,0,.017,.0586,.0012,0,TAU,54,5);
 ring(shell,m.rubber,0,0,.021,.0475,.004,0,TAU,54,8);
 ring(shell,m.blue,0,0,.022,.042,.00135,0,TAU,56,6);
 ring(shell,m.edge,0,0,.022,.037,.00115,0,TAU,56,6);
 for(let i=0;i<6;i++){
  const a=i*P/3+.17,b=a+.895,mid=(a+b)/2;
  arc(shell,i===1?m.amber:m.ceramic,0,0,.019,.0507,.0633,a,b,.005,.001,10);
  arc(shell,m.shell,0,0,.021,.054,.058,a+.074,b-.074,.0016,.0005,7);
  arc(shell,i===1?m.rubber:m.aqua,0,0,.022,.0555,.0568,a+.105,b-.105,.001,0,7);
  for(let off of [-.336,.336]){
   const angle=mid+off;box(shell,m.rubber,.06*cos(angle),.06*sin(angle),.02035,.0027,.0017,.0009).rotation.z=angle
  }
  let pad=group(shell);pad.rotation.z=a-.077;
  box(pad,m.rubber,.06,0,.005,.013,.009,.035,.0024);
  box(pad,m.edge,.0605,0,.023,.0086,.005,.001);
  box(pad,m.blue,.06,0,.0238,.0035,.002,.0008)
 }
 egg(shell,m.quartz,0,0,.0201,.0369,.0369,.0072,40,12);
 ring(shell,m.rubber,0,0,.026,.017,.0019,0,TAU,36,6);
 ring(shell,m.aqua,0,0,.027,.0149,.00055,0,TAU,36,6);
 rippleMark(shell,m,0,0,.0275,.0128);
 for(let i=0;i<24;i++){
  const a=i*TAU/24;
  box(shell,i%6?m.edge:m.ice,.0466*cos(a),.0466*sin(a),.025,i%6?.0022:.0036,.0011,.0007).rotation.z=a
 }
 batch(shell);
 const flux=group(disk);
 for(let i=0;i<3;i++){
  const a=i*TAU/3;
  arc(flux,m.blue,0,0,.027,.0304,.0332,a+.22,a+1.99,.0016,0,18);
  arc(flux,m.aqua,0,0,.028,.0245,.0272,a-.17,a+1.18,.0015,0,14);
  arc(flux,m.ice,0,0,.028,.0245,.0272,a+1.27,a+1.41,.0015,0,3)
 }
 batch(flux);
 const light=glow(disk,0x17e4fa,0,0,.033,.121,.121,.23,m.soft);
 return {disk,flux,light}
}
export function undertow(root,m){
 const stick=group(root);
 lathe(stick,m.rubber,[[-.093,.011],[-.092,.021],[-.086,.024],[-.078,.022],[-.073,.018],[.048,.018],[.064,.021],[.082,.023],[.308,.026],[.342,.024],[.36,.019],[.366,.006]],28);
 bands(stick,m.shell,[-.084,-.073,.055],.0203,.0022);
 bands(stick,m.aqua,[-.077,.061],.0211,.0012);
 for(let i=-5;i<5;i++){
  let o=ring(stick,m.pad,0,i*.011,0,.0186,.0015,0,TAU,20,5);o.rotation.set(-P/2+.14,0,0)
 }
 lathe(stick,m.shell,[[.067,.021],[.069,.024],[.075,.025],[.112,.025],[.117,.022]],28);
 lathe(stick,m.ceramic,[[.071,.024],[.074,.0255],[.095,.0255],[.097,.024]],28);
 lathe(stick,m.amber,[[.101,.024],[.102,.0259],[.106,.0259],[.107,.024]],28);
 bands(stick,m.edge,[.07,.113],.024,.0011);
 lathe(stick,m.shell,[[.119,.021],[.125,.024],[.276,.027],[.302,.025]],24);
 // Four rubber ribs framing a luminous curved channel. The long faces taper
 // into the tip so the silhouette stays blunt from every camera angle.
 for(let i=0;i<4;i++){
  const rail=group(stick);rail.rotation.y=i*P/2;
  plate(rail,m.rubber,[[-.009,.12],[-.015,.135],[-.016,.289],[-.012,.314],[.009,.314],[.015,.288],[.015,.133],[.008,.12]],.023,.008,.0016);
  plate(rail,m.quartz,[[-.003,.129],[-.008,.141],[-.009,.279],[-.004,.297],[.006,.297],[.01,.276],[.008,.143],[.003,.129]],.028,.002,.0008);
  plate(rail,m.blue,[[-.003,.14],[-.0045,.271],[-.001,.287],[.004,.277],[.004,.155],[.001,.139]],.0296,.001,0);
  box(rail,m.aqua,-.0009,.225,.03025,.0022,.104,.00075);
  box(rail,m.edge,.0176,.22,.019,.002,.151,.003).rotation.y=.65;
  for(let j=0;j<3;j++)box(rail,m.rubber,0,.151+j*.008,.03,.011,.0022,.002).rotation.z=.26;
  box(rail,m.shell,0,.085,.0258,.017,.019,.003,.0014);
  rippleMark(rail,m,0,.085,.0275,.0089)
 }
 lathe(stick,m.ceramic,[[.295,.024],[.299,.0305],[.313,.031],[.316,.028]],28);
 lathe(stick,m.quartz,[[.316,.028],[.318,.029],[.333,.029],[.338,.025]],28);
 bands(stick,m.aqua,[.319,.332],.029,.0016);
 bands(stick,m.edge,[.297,.315,.336],.029,.0012);
 lathe(stick,m.rubber,[[.336,.026],[.339,.032],[.349,.031],[.36,.026],[.367,.016],[.369,.007]],28);
 for(let i=0;i<12;i++){
  const cap=group(stick);cap.rotation.y=i*TAU/12;
  box(cap,m.shell,0,.344,.031,.008,.011,.003,.001);
  box(cap,m.amber,0,.306,.0306,.008,.007,.0012).rotation.z=-.34
 }
 batch(stick);
 const light=glow(stick,0x0fd7ff,0,.325,.024,.124,.124,.21,m.soft);
 return {stick,light}
}
// Compact soft case also visible in the player's hand during recovery.
export function recovery(root,m){
 const pouch=group(root);
 box(pouch,m.canvas,0,0,0,.116,.108,.054,.015);
 box(pouch,m.rubber,0,0,0,.121,.112,.015,.006);
 box(pouch,m.webbing,0,.006,.026,.079,.087,.011,.004);
 for(let side of [-1,1]){
  box(pouch,m.rescue,.046*side,0,0,.013,.113,.057,.005);
  box(pouch,m.rubber,.046*side,.025,.03,.017,.016,.005,.001)
 }
 box(pouch,m.rubber,0,.008,.032,.056,.055,.006,.004);
 box(pouch,m.lime,0,.008,.036,.013,.036,.002);
 box(pouch,m.lime,0,.008,.036,.036,.013,.0018);
 box(pouch,m.rubber,0,-.031,.032,.066,.011,.004);
 batch(pouch);
 const charge=box(pouch,m.lime,0,-.031,.035,.061,.006,.002);
 return {pouch,charge}
}
export function flyingRipple(m){
 const orb=group(null),body=group(orb);
 lathe(body,m.shell,[[-.044,.045],[-.033,.084],[.033,.084],[.044,.045]],16);
 lathe(body,m.aqua,[[-.009,.086],[.009,.086]],16);
 for(const s of [-1,1]){
  ring(body,m.ceramic,0,.027*s,0,.079,.009,0,TAU,20,5).rotation.x=P/2;
  ring(body,m.blue,0,.04*s,0,.055,.008,0,TAU,20,5).rotation.x=P/2;
  rod(body,m.ice,[0,.043*s,0],[0,.047*s,0],.024,12)
 }
 batch(body);
 glow(orb,0x28eaff,0,0,0,.72,.72,.75,m.soft);
 return orb
}
export function supplyPack(m,kit,pulse){
 const tag=pulse?m.aqua:m.lime;
 const pack=group(null),bag=group(pack,0,0,0);
 form(bag,m.canvas,[[0,.021,0,.16,.11],[0,.056,0,.211,.13],[0,.166,0,.208,.135],[0,.378,-.008,.192,.131],[0,.407,-.021,.174,.102]],16,.45,.038);
 form(bag,m.webbing,[[0,.01,0,.171,.106],[0,.021,0,.20,.123],[0,.073,0,.218,.142],[0,.084,0,.213,.135]],16,.47,.02);
 box(bag,m.webbing,0,.201,.122,.334,.207,.099,.033);
 box(bag,m.canvas,0,.236,.137,.342,.113,.089,.026);
 box(bag,m.rubber,0,.209,.179,.319,.011,.009);
 box(bag,m.rubber,0,.204,.184,.127,.126,.014,.006);
 for(let sz of [1,-1]){
  const patch=group(bag,0,.204,sz>0?.194:-.149);
  if(sz<0)box(patch,m.rubber,0,0,0,.127,.126,.014);
  if(pulse){
   ring(patch,tag,0,0,.009*sz,.039,.006,0,TAU,16,4);
   rod(patch,tag,[0,0,0],[0,0,.013*sz],.015,10)
  }else{
   box(patch,tag,0,0,.002*sz,.034,.088,.014);
   box(patch,tag,0,0,.002*sz,.088,.034,.012)
  }
  box(bag,m.webbing,sz*.212,.169,0,.089,.205,.176,.021);
  box(bag,m.canvas,sz*.211,.251,0,.099,.074,.186,.018);
  box(bag,m.rescue,sz*.255,.176,0,.014,.109,.035);
  box(bag,m.rubber,sz*.253,.221,0,.024,.041,.056);
  tube(bag,m.webbing,[[sz*.115,.358,-.089],[sz*.141,.299,-.184],[sz*.142,.128,-.17],[sz*.16,.088,-.092]],.025,8,6);
 }
 rod(bag,m.webbing,[-.215,.37,0],[.215,.37,0],.093,16);
 rod(bag,m.canvas,[-.217,.37,0],[.217,.37,0],.08,16);
 for(let s of [-1,1]){
  const x=.123*s;
  rod(bag,m.rescue,[x-.019,.37,0],[x+.019,.37,0],.099,16);
  box(bag,m.rescue,x,.221,.184,.038,.242,.012);
  const strap=group(bag,x,0,0);strap.rotation.y=-P/2;
  plate(strap,m.rescue,[[.061,.443],[.102,.414],[.128,.391],[.142,.356],[.158,.332],[.19,.293],[.19,.275],[.181,.275],[.18,.29],[.15,.322],[.13,.352],[.118,.385],[.097,.404],[.058,.434]],0,.036,.001);
  rod(bag,m.webbing,[x-.023,.317,.169],[x+.023,.317,.169],.008,7);
  box(bag,m.rubber,x,.179,.193,.055,.056,.018,.004);
  box(bag,m.edge,x,.182,.205,.039,.009,.008);
  box(bag,m.rescue,x,.137,.196,.035,.033,.008);
  box(bag,tag,x,.256,.193,.037,.011,.004)
 }
 tube(bag,m.rubber,[[-.084,.436,0],[-.065,.507,0],[.055,.526,0],[.088,.444,0]],.014,12,6);
 box(bag,tag,0,.51,0,.093,.017,.021);

 shade(pack,kit,0,.012,0,.97,.8);
 const beacon=group(pack);
 for(let i=0;i<4;i++){
  const a=i*P/2+.2;
  arc(beacon,tag,0,0,0,.345,.357,a,a+.74,.003,0,8)
 }
 beacon.rotation.x=-P/2;beacon.position.y=.022;
 batch(pack);
 const aura=ink(pulse?0x28eaff:0xcbff4b,.44,{map:m.soft,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
 const light=plane(pack,aura,0,0,0,.357,.26);light.userData.beacon=true;
 return pack
}

const prototypes=new WeakMap();
export function remoteTool(kit,kind){
 let cache=prototypes.get(kit);
 if(!cache)prototypes.set(kit,cache={m:fieldPalette(kit)});
 if(cache[kind])return cache[kind].clone();
 const m=cache.m,prop=group(null);
 if(kind===1){
  const disk=group(prop);disk.rotation.x=P/2;
  lathe(disk,m.shell,[[-.028,.04],[-.019,.073],[.019,.073],[.028,.04]],16);
  lathe(disk,m.aqua,[[-.006,.075],[.006,.075]],16);
  for(const s of [-1,1]){
   ring(prop,m.aqua,0,0,.027*s,.046,.007,0,TAU,18,5);
   rod(prop,m.aqua,[0,0,.027*s],[0,0,.031*s],.016,10)
  }
 }else if(kind===2){
  lathe(prop,m.rubber,[[-.096,.02],[.079,.021],[.11,.029],[.358,.033],[.377,.024]],12);
  for(let i=0;i<4;i++){
   const channel=group(prop);channel.rotation.y=i*P/2;
   box(channel,m.aqua,0,.215,.031,.013,.172,.004)
  }
  for(let y of [.102,.337])rod(prop,m.ceramic,[0,y-.011,0],[0,y+.011,0],.034,12);
  rod(prop,m.aqua,[0,.35,0],[0,.36,0],.034,12)
 }else if(kind===3){
  box(prop,m.canvas,0,0,0,.136,.125,.066,.01);
  for(let s of [-1,1])box(prop,m.rescue,s*.046,0,0,.018,.129,.07);
  box(prop,m.lime,0,0,.034,.022,.065,.004);
  box(prop,m.lime,0,0,.034,.065,.022,.003)
 }
 cache[kind]=batch(prop);
 // Keep the free end clear of the character's face, including at rest.
 if(kind===2)for(const child of prop.children)child.geometry.rotateZ(.435);
 return prop.clone()
}
