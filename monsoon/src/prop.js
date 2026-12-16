// Original external game meshes. Arbitrary scene units, purely cosmetic shells.
import {T,V,P,TAU,group,mesh,box,tube,rod,ring,plane,plate,paint,decal,ink,steel,tile,glow,egg,batch,remapUV,form} from './kit.js';
import {clamp,fade,step,damp,random,mix} from './math.js';
const {cos,sin,abs,sqrt,max,min}=Math;
const colors=[0xeb432b,0x9cfc8e,0xff9228];
function finishes(m){
 const t=m.maps,a=tile(t.alloy),v=tile(t.weave,2),c=tile(t.camo,1.25),k=tile(t.khaki);
 const wet=(col,rough=.41,metal=.51,scale=1.5)=>steel(new T.Color(col).multiplyScalar(scale),rough,metal,a,.0021);
 const p={
  // Lit faces and the small worn rims deliberately catch different highlights.
  steel:wet(0xd1d2d5,.37,.48,1.53),graphite:wet(0x9a9c99,.45,.34,1.71),dark:wet(0x848487,.3,.47,1.05),
  park:wet(0xbcc1bc,.42,.57,1.86),oxide:wet(0x878984,.45,.56,1.17),nickel:wet(0xe1d7c4,.31,.63,4.32),
  shiny:steel(0x646762,.27,.72),bright:steel(0xb7aa8f,.35,.63),inner:steel(0x0d0e0d,.66,.01),rubber:steel(0x171715,.7,.05,a,.0014),hollow:ink(0x080806),
  tan:wet(0xf1d3a5,.48,.31,5.98),olive:wet(0xdbdc98,.68,.15,2.16),tape:steel(0x464939,.71,.03,k,.0034),
  strap:steel(0xb2a894,.68,.08,v,.0012),cloth:steel(0xcfc9bc,.59,.03,v,.0014),stitch:steel(0x625949,.76,.02),
  suede:steel(0xc4b99a,.79,.025,k,.0013),hide:steel(0x332f27,.62,.04,a,.0012),skin:steel(0x67422c,.55,0),
  cuff:steel(0x9f9d8d,.72,.02,c,.0031),jacket:steel(0xb7bea0,.6,.04,c,.002),patch:steel(0xb29e77,.66,.01,k,.004),
  patch2:steel(0xebe3cf,.5,.08,c,.002),band:steel(0x932e19,.58,.03),indicator:ink(0xff643e,1.9),
  glass:steel(0x162321,.29,.39,null,0,{transparent:true,opacity:.105,depthWrite:false,side:T.DoubleSide}),
  crystal:steel(0x1f3541,.17,.5,null,0,{transparent:true,opacity:.17,depthWrite:false,side:T.DoubleSide})};
 return p
}
function mark(s,small,shade='#b5b3a9',w=512,h=128){
 return decal(w,h,c=>{
  c.fillStyle=shade;c.textBaseline='middle';c.font='bold 68px Arial';c.fillText(s,6,44,w-10);
  c.font='bold 28px monospace';c.fillText(small,6,105,w-12);
  c.globalCompositeOperation='destination-out';
  let r=random(83);for(let i=0;i<2190;i++){c.globalAlpha=.3+r()*.69;c.fillRect(r()*w,r()*h,r()*4+.6,r()*2+1)}
 },{opacity:.84})
}
function side(o,m,x,path,w,b=.0014){
 // xy section of a decorative side panel, local positive x towards the front.
 const h=group(o,x,0,0);h.rotation.y=P/2;
 return plate(h,m,path,0,w,b)
}
function cap(o,m,x,y,z,r,h,n=24,a='Z'){
 const q=mesh(o,new T.CylinderGeometry(r,r,h,n),m,x,y,z);
 if(a==='Z')q.rotation.x=P/2;if(a==='X')q.rotation.z=P/2;return q
}
function screw(o,p,x,y,z,r=.004,a='X'){
 let f=(a==='Y'?y:a==='X'?x:z)<0?-1:1;
 if(a==='Z')f=1;
 let k=(mat,rr,h,d,n)=>cap(o,mat,x+(a==='X'?d*f:0),y+(a==='Y'?d:0),z+(a==='Z'?d:0),rr,h,n,a);
 k(p.inner,r*1.27,.0007,0,14);k(p.shiny,r,.0011,.0007,12);k(p.hollow,r*.5,.0004,.00153,6)
}
function millDew(o,p,seed,n,range){
 let rand=random(seed),c=steel(0x141512,.18,.4,null,0,{envMapIntensity:2.35});
 for(let i=0;i<n;i++){
  let [x,y,z,a]=range(rand,i),r=.00022+rand()**3*.00087;
  egg(o,c,x,y,z,r*(a===0?.48:1),r*(a===1?.55:1.14),r*(a===2?.5:1),6,4)
 }
}
function frame(o,p,style){
 const long=style===2;
 let compact=style===1,body=long?p.olive:compact?p.tan:p.steel,dark=long?p.rubber:compact?p.olive:p.dark;
 let front=long?1.107:compact?.773:.882;
 // Layered chamfered solid outer shape, chipped paint and recessed black graphic panels.
 cap(o,p.graphite,0,-.089,-.207,.034,.237,12);
 cap(o,p.oxide,0,-.089,-.187,.036,.025,24);
 cap(o,p.shiny,0,-.089,-.174,.034,.004,26);
 side(o,body,0,[[.191,-.065],[.211,-.056],[.481,-.056],[.516,-.07],[.51,-.113],[.457,-.12],[.418,-.114],[.26,-.114],[.231,-.102],[.191,-.097]],.061,.003);
 side(o,dark,0,[[.229,-.111],[.483,-.112],[.499,-.121],[.474,-.174],[.392,-.172],[.38,-.144],[.293,-.144],[.265,-.15],[.227,-.14]],.055,.002);
 side(o,body,0,[[.213,-.129],[.246,-.131],[.305,-.143],[.263,-.258],[.199,-.255],[.235,-.156]],.045,.0037);
 side(o,p.graphite,0,[[.229,-.149],[.293,-.15],[.26,-.251],[.205,-.249]],.048,.001);
 tube(o,p.oxide,[[0,-.134,-.267],[0,-.176,-.296],[0,-.177,-.369],[0,-.153,-.395]],.006,15,8);
 tube(o,p.dark,[[0,-.145,-.329],[0,-.158,-.334],[0,-.169,-.34]],.005,8,6);
 // Lower silhouette.
 const aft=compact?.403:.389;
 side(o,p.graphite,0,[[aft,-.15],[.48,-.159],[.473,-.22],[.465,-.26],[compact?.438:.445,-.323],[compact?.36:.349,-.294],[.381,-.227]],.049,.003);
 side(o,p.dark,0,[[.34,-.29],[.448,-.318],[.443,-.33],[.341,-.305]],.055,.0024);
 side(o,body,0,[[.375,-.117],[.499,-.117],[.482,-.172],[.373,-.161]],.065,.0023);
 side(o,dark,0,[[.369,-.155],[.487,-.165],[.485,-.175],[.372,-.165]],.068,.0015);
 for(let s of [-1,1]){
  side(o,dark,.032*s,[[.199,-.073],[.239,-.065],[.432,-.065],[.467,-.073],[.465,-.087],[.357,-.089],[.277,-.09],[.205,-.082]],.004,.0011);
  side(o,p.graphite,.033*s,[[.237,-.094],[.254,-.093],[.295,-.103],[.299,-.116],[.267,-.128],[.234,-.12]],.007,.002);
  side(o,p.park,.034*s,[[.271,-.064],[.311,-.066],[.312,-.09],[.277,-.088]],.005,.0011);
  box(o,p.inner,.034*s,-.077,-.38,.003,.014,.12,.0014);
  box(o,p.oxide,.036*s,-.077,-.387,.002,.009,.094,.0011);
  box(o,p.graphite,.035*s,-.141,-.437,.0035,.029,.063,.0013);
  for(let [z,y,r] of [[.253,-.112,.007],[.333,-.123,.004],[.475,-.114,.005],[.39,-.116,.004],[.286,-.076,.004]])screw(o,p,s*.037,y,-z,r);
  cap(o,p.oxide,s*.035,-.112,-.359,.01,.004,14,'X');
  box(o,p.shiny,s*.039,-.112,-.36,.004,.007,.018,.0012).rotation.x=.3;
  box(o,p.graphite,.035*s,-.097,-.428,.004,.006,.08,.0015);
  for(let i=0;i<3;i++){
   tube(o,p.oxide,[[s*.024,-.179,-.403-i*.023],[s*.0255,-.24,-.394-i*.023],[s*.025,-.293-i*.005,-.373-i*.023]],.0036,7,6)
  }
  for(let i=0;i<9;i++)box(o,p.oxide,s*.024,-.161-i*.009,-.256+i*.003,.0025,.0025,.038,.0007).rotation.x=-.075;
 }
 plane(o,mark(long?'L3  /  FALCON':compact?'V9  /  SWIFT':'K4  /  HERON','M O N S O O N     •     014'),-.0371,-.14,-.436,.058,.016,0,-P/2);
 plane(o,mark('M · 04','H R   0 1 4'),-.034,-.1,-.338,.038,.012,0,-P/2);
 let rim=compact?p.graphite:p.steel;
 // Raised bands and paneling.
 box(o,dark,0,-.06,-.372,.044,.017,.296,.002);
 box(o,p.park,0,-.052,-.369,.031,.008,.293,.002);
 for(let j=0;j<19;j++){
  let z=-.228-.0155*j;
  box(o,rim,0,-.047,z,.039,.009,.009,.001);
  if(j%4===0)box(o,p.nickel,-.0188,-.0434,z,.0015,.0009,.004,.00035)
 }
 let center=-(.509+front)*.5;
 cap(o,p.dark,0,-.087,-.509,.042,.031,28);
 for(let i=0;i<3;i++)cap(o,p.park,0,-.087,-.499-.008*i,.0435,.003,32);
 let shell=cap(o,body,0,-.087,center,.038,front-.521,compact?8:12);shell.rotation.y=.39;
 for(let j=0;j<4;j++){
  let pre=group(o,0,-.087,0);pre.rotation.z=j*P/2;
  let l=front-.556,mid=-(.536+l*.5);
  box(pre,p.dark,0,.036,mid,.027,.006,l,.0013);
  const n=compact?13:20;
  for(let i=0;i<n;i++){
   let z=-(.541+(l-.009)*i/(n-1));
   if(j===0||!compact)box(pre,j===0?p.park:p.graphite,0,.04,z,.033,.007,.009,.0008);
  }
  if(j!==0&&compact)for(let i=0;i<4;i++)box(pre,p.inner,0,.039,mid+.08-i*.054,.017,.003,.04,.0014);
  pre.rotation.z+=P/4;
  for(let i=0;i<(compact?6:9);i++)box(pre,p.inner,0,.036,-.554-i*.034,.015,.0036,.024,.00135)
 }
 cap(o,p.graphite,0,-.087,-front,.038,.022,20);
 cap(o,p.steel,0,-.087,-front-.036,.0147,.072,26);
 cap(o,p.dark,0,-.087,-front-.075,.019,.049,24);
 for(let i=0;i<3;i++)cap(o,p.park,0,-.087,-front-.06-i*.009,.0205,.003,24);
 cap(o,p.inner,0,-.087,-front-.0995,.014,.0015,18);
 for(let s of [-1,1]){
  side(o,p.graphite,s*.014,[[front-.06,-.058],[front-.027,-.013],[front-.021,-.013],[front-.011,-.06]],.006,.0013);
  box(o,p.oxide,.015*s,-.012,-front+.025,.006,.022,.017,.0015);
 }
 box(o,p.dark,0,-.024,-front+.025,.035,.012,.015,.002);
 box(o,p.park,0,-.012,-front+.025,.0045,.017,.005,.001);
 // Collapsible-looking solid rear profile. No internals.
 cap(o,p.dark,0,-.086,-.047,.023,.266,26);
 cap(o,p.park,0,-.086,-.15,.029,.039,22);
 cap(o,p.oxide,0,-.086,-.146,.031,.012,28);
 cap(o,p.graphite,0,-.087,.008,.035,.224,12);
 side(o,dark,0,[[-.137,-.052],[.092,-.052],[.116,-.064],[.11,-.113],[.061,-.124],[-.102,-.207],[-.133,-.204]],.059,.004);
 side(o,body,0,[[-.122,-.053],[.089,-.053],[.098,-.073],[.073,-.106],[-.111,-.122]],.07,.004);
 box(o,p.rubber,0,-.132,.132,.072,.17,.028,.007);
 for(let s of [-1,1]){
  side(o,p.inner,s*.032,[[-.09,-.13],[.016,-.121],[-.092,-.185]],.002,.001);
  for(let i=0;i<8;i++)box(o,p.oxide,s*.036,-.081,.065-i*.014,.002,.034,.003,.0009).rotation.x=.39;
 }
 // Close foreground detail.
 box(o,p.oxide,0,-.059,-.192,.089,.011,.027,.0028);
 box(o,p.steel,0,-.054,-.19,.084,.011,.022,.0024);
 for(let s of [-1,1]){
  box(o,p.graphite,.04*s,-.052,-.193,.016,.018,.032,.003).rotation.y=s*.16;
  screw(o,p,s*.035,-.046,-.194,.0036,'Y');
  for(let j=0;j<4;j++)box(o,p.shiny,s*.047,-.052,-.184-.005*j,.003,.012,.002,.00045)
 }
 side(o,p.graphite,0,[[.207,-.049],[.219,-.035],[.263,-.035],[.277,-.047]],.044,.002);
 box(o,p.steel,0,-.033,-.235,.05,.011,.042,.0023);
 box(o,p.inner,0,-.027,-.236,.021,.009,.026,.0014);
 for(let s of [-1,1]){
  box(o,p.oxide,s*.019,-.029,-.232,.01,.016,.034,.002);
  screw(o,p,s*.019,-.021,-.232,.0026,'Y')
 }
 cap(o,p.park,0,-.027,-.259,.0095,.054,18,'X');
 for(let i=0;i<7;i++)cap(o,p.shiny,-.016+i*.005,-.027,-.259,.0098,.0012,14,'X');
 millDew(o,p,701,124,(r,i)=>i%3===0?[-.034,-.058-.044*r(),-.192-.268*r(),0]:i%3===1?[(r()-.5)*.065,-.048,-.18-.017*r(),1]:[-.022,-.047,-.214-.31*r(),0]);
 millDew(o,p,1131,143,(r,i)=>i%3===0?[-.034,-.057-.044*r(),-.199-.268*r(),0]:i%3===1?[(r()-.5)*.066,-.050,-.05-.065*r(),1]:[-.036,-.1-.036*r(),-.24-.161*r(),0]);
 remapUV(o,.226);if(long)falcon(o,p);batch(o);return front+.102
}
// L3 has a separate illustrated glass insert. The reticle is rendered by the HUD.
function falcon(o,p){
 const hood=group(o,0,.017,-.399);
 const brass=steel(0xb48745,.32,.57),jade=steel(0x344840,.37,.36);
 cap(hood,jade,0,0,0,.036,.338,32);
 for(let s of [-1,1]){
  cap(hood,p.oxide,0,0,.146*s,.048,.095,40);
  cap(hood,jade,0,0,.176*s,.051,.052,40);
  cap(hood,brass,0,0,.188*s,.0516,.0032,40);
  cap(hood,p.rubber,0,0,.21*s,.052,.024,48);
  for(let j=0;j<7;j++)cap(hood,p.dark,0,0,s*(.126+.006*j),.049,.0035,40);
  box(hood,p.shiny,0,-.039,.079*s,.054,.044,.039,.003);
  cap(hood,p.dark,0,0,.079*s,.04,.031,32);
  box(hood,p.olive,0,-.051,.079*s,.071,.019,.048,.003);
  for(let i=0;i<24;i++){
   let a=i*TAU/24;
   box(hood,i%6===0?brass:p.graphite,.051*sin(a),.051*cos(a),s*.207,.0026,.004,.011).rotation.z=-a
  }
  cap(hood,p.hollow,0,0,s*.222,.043,.002,48);
  ring(hood,p.shiny,0,0,s*.223,.044,.0014,0,TAU,48,6)
 }
 cap(hood,p.oxide,0,.035,0,.028,.036,24,'Y');
 cap(hood,p.dark,0,.053,0,.031,.022,32,'Y');
 cap(hood,brass,0,.046,0,.0312,.002,32,'Y');
 for(let j=0;j<18;j++){
  let a=TAU*j/18;box(hood,j%3===0?p.nickel:p.oxide,.031*sin(a),.056,.031*cos(a),.0023,.009,.003).rotation.y=a
 }
 const disc=decal(256,256,c=>{
  const grad=c.createLinearGradient(40,10,180,240);
  for(const [x,k] of [[0,'#0e1722'],[.26,'#347275'],[.41,'#243f46'],[.66,'#061118'],[.91,'#24363e'],[1,'#4d3128']])grad.addColorStop(x,k);
  c.beginPath();c.arc(128,128,127,0,TAU);c.clip();c.fillStyle=grad;c.fillRect(0,0,256,256);
  c.fillStyle='#bbffed2c';c.beginPath();c.ellipse(81,44,93,18,-.42,0,TAU);c.fill();
  c.strokeStyle='#e3c98f66';c.lineWidth=3;c.beginPath();c.arc(128,128,119,1.2,2.4);c.stroke();
  c.fillStyle='#ffffff38';for(let i=0;i<18;i++)c.fillRect(15+i*13,68+13*sin(i*.7),1.2,1.2)
 });
 plane(hood,disc,0,0,.224,.085,.085);
 plane(o,mark('L3    /    FALCON','M O N S O O N   •   03','#e3c375'),-.037,-.07,-.354,.104,.023,0,-P/2);
 for(let s of [-1,1]){
  box(o,jade,.034*s,-.077,-.804,.012,.048,.448,.004);
  for(let i=0;i<6;i++)box(o,p.rubber,.041*s,-.077,-.724-i*.047,.003,.025,.036,.001);
  for(let i=0;i<3;i++)box(o,brass,.041*s,-.077,-1.012+i*.011,.002,.04,.005).rotation.x=.19;
 }
}
function optic(root,p,opt){
 const a=group(root,0,0,-.383),round=opt===1,closed=opt===2;
 box(a,p.oxide,0,-.037,.003,.064,.013,.137,.003);
 box(a,p.park,0,-.029,.009,.068,.01,.121,.002);
 box(a,p.dark,0,-.033,.059,.054,.019,.029,.003);
 for(let s of [-1,1]){
  for(let i=0;i<2;i++)screw(a,p,s*.035,-.034,-.032+.065*i,.0057);
  side(a,p.graphite,s*.033,[[.045,-.04],[.035,-.015],[-.017,-.016],[-.021,-.04]],.005,.0018)
 }
 if(!round){
  const shape=(w,h,r,z,d,m,b)=>{
   const path=[[-w,-.024],[-w,h-r],[-w+.002,h-r*.46],[-w+r*.55,h-.001],[-w+r,h],[w-r,h],[w-r*.55,h-.001],[w-.002,h-r*.46],[w,h-r],[w,-.024],[w-b,-.024],[w-b,h-r],[w-b-.003,h-r*.54],[w-r,h-b],[-w+r,h-b],[-w+b+.003,h-r*.54],[-w+b,h-r],[-w+b,-.024]];
   plate(a,m,path,z,d,.00065)
  };
  shape(.038,.026,.012,-.002,.037,p.steel,.0062);
  shape(.032,.022,.009,.002,.036,p.inner,.002);
  shape(.0395,.027,.014,-.005,.026,closed?p.tan:p.graphite,.0022);
  shape(.038,.026,.011,.0175,.002,p.park,.0026);
  box(a,p.graphite,0,-.023,.033,.068,.026,.067,.0045);
  box(a,p.dark,0,-.022,.067,.06,.019,.005,.002);
  box(a,p.inner,0,-.014,.026,.049,.009,.035,.002);
  for(let s of [-1,1]){
   screw(a,p,s*.024,-.023,.07,.002,'Z');
   box(a,p.rubber,s*.009,-.022,.07,.015,.01,.0034,.0015);
   box(a,p.shiny,s*.009,-.022,.0719,.006,.0007,.00025);
   if(s>0)box(a,p.shiny,s*.009,-.022,.0719,.0007,.006,.00025);
   cap(a,p.oxide,s*.037,-.018,-.008,.011,.012,22,'X');
   cap(a,p.shiny,s*.043,-.018,-.008,.0079,.001,22,'X');
   screw(a,p,s*.0435,-.018,-.008,.0042)
  }
  plane(a,p.glass,0,0,.003,.061,.041);
  plane(a,mark(closed?'COVE':'W-01','•  FIELD  •','#9b9e91',250),-.036,-.021,.037,.034,.014,0,-P/2);
  millDew(a,p,73,54,(r,i)=>i%2?[(r()-.5)*.058,-.0097,.024+r()*.036,1]:[-.0394,r()*.032-.015,-.015+.023*r(),0])
 }else{
  for(let [z,r1,r2,d,mat] of [[0,.033,.041,.12,p.graphite],[.055,.031,.043,.019,p.park],[-.045,.033,.042,.009,p.dark],[.063,.03,.04,.008,p.oxide],[.064,.03,.032,.005,p.nickel]]){
   let shape=new T.Shape();shape.absarc(0,0,r2,0,TAU,false);let hole=new T.Path();hole.absarc(0,0,r1,0,TAU,true);shape.holes.push(hole);
   mesh(a,new T.ExtrudeGeometry(shape,{depth:d,bevelSegments:1,bevelSize:.0008,bevelThickness:.0007,curveSegments:28}),mat,0,0,z-d*.5)
  }
  for(let j=0;j<2;j++){
   let k=group(a);k.rotation.z=-P*j/2;
   cap(k,p.dark,0,.043,-.018,.016,.014,26,'Y');cap(k,p.park,0,.049,-.018,.017,.01,26,'Y');
   for(let i=0;i<24;i++)cap(k,p.oxide,.017*sin(P*i/12),.049,-.018+.017*cos(P*i/12),.0011,.01,6,'Y')
  }
  mesh(a,new T.CircleGeometry(.032,36),p.crystal,0,0,.061);
 }
 remapUV(a,.179);batch(a);a.scale.set(1.079,1.051,1);return a
}
function accent(root,p,k){
 let a=group(root);
 if(k<4){
  let z=k===2?-.55:-.56;
  for(let i=0;i<5;i++)cap(a,k===3?p.patch2:p.patch,0,-.087,z-.017*i,.044+i%2*.001,.021,24).rotation.y=.025*sin(i*1.3);
  cap(a,k===3?p.tape:p.band,0,-.087,z-.013,.0457,.009,24);
  for(let i=0;i<4;i++)cap(a,k===3?p.patch2:p.patch,0,-.086,.044-i*.017,.051,.02,12)
 }else{
  let mat=k===4?p.tape:p.tan;side(a,mat,0,[[.357,-.254],[.48,-.272],[.448,-.341],[.336,-.317]],.062,.002);
  for(let j=0;j<4;j++)box(a,p.oxide,0,-.27-.013*j,-.412+.005*j,.066,.004,.107,.001).rotation.x=.19;
  for(let j=0;j<5;j++)box(a,mat,0,-.034,-.289-.013*j,.044,.015,.01,.001);
  for(let s of [-1,1])box(a,mat,s*.035,-.091,-.304,.007,.02,.074,.002)
 }
 batch(a);return a
}
export {finishes,frame,optic,accent,mark};
function sleeve(root,p,left,wrist,end){
 const arm=group(root,...wrist),line=new V(...end).sub(new V(...wrist)),L=line.length();
 arm.quaternion.setFromUnitVectors(new V(0,1,0),line.normalize());
 let s=group(arm);s.rotation.y=left?1.27:3.24;
 function band(mat,y,r,h,k=1.12){
  return form(s,mat,[[0,y-h*.5,0,r-.003,r*k-.003],[0,y-h*.48,0,r,r*k],[0,y+h*.42,0,r+.001,r*k+.001],[0,y+h*.5,0,r-.002,r*k-.002]],24,.86,.016)
 }
 band(p.skin,.056,.041,.063,1.13);
 const rows=[[.071,.039],[.073,.049],[.084,.056],[.113,.058],[.119,.056],[.124,.051],[.13,.05],[.135,.062],[.142,.065],[.161,.066],[.168,.063],[.18,.058],[.186,.059],[.196,.068],[.207,.071],[.229,.068],[.241,.063],[.247,.064],[.25,.07],[.26,.072],[.29,.075],[.316,.073],[.326,.069],[.34,.075],[.36,.079],[.401,.081],[.421,.076],[.441,.078],[.478,.085],[.49,.081],[.55,.084],[.61,.092]];
 let coat=form(s,p.jacket,rows.map(([y,r],j)=>[.003*cos(13*y),y,.003*sin(j*.72),r,r*1.12,.16*sin(j*.6)]),28,.96,.052);
 coat.userData.keepUV=true;
 band(p.cuff,.085,.057,.029);
 band(p.hide,.098,.056,.003);
 band(p.hide,.074,.052,.0025);
 for(let i=0;i<3;i++){
  let q=(i-1)*.046;
  tube(s,p.cuff,[[.052*cos(q),.107,q*.68],[.061*cos(q),.149,q*.76],[.06,.185,q*.84],[.063,.225,q*.9],[.063,.25,q]],.0027,13,7)
 }
 // Anatomical taper under the glove, folded cuff and overlapping wrist closure.
 form(s,p.cloth,[[0,-.049,0,.034,.052],[0,-.032,0,.043,.053],[0,-.018,0,.044,.05],[0,.006,0,.042,.047],[0,.036,0,.043,.048],[0,.046,0,.042,.047]],24,.86,.025);
 band(p.strap,.014,.046,.046);band(p.hide,-.009,.046,.004);band(p.hide,.034,.046,.005);
 band(p.strap,.048,.044,.017);
 for(let j=0;j<2;j++)band(p.hide,.044+.01*j,.045,.002);
 band(p.cuff,.068,.051,.012);
 for(let z of [-1,1]){
  box(s,p.suede,z*.044,.012,0,.009,.035,.053,.004);
  box(s,p.hide,z*.049,.014,0,.006,.026,.036,.0024);
  for(let i=0;i<3;i++)box(s,p.stitch,z*.052,.006+i*.007,0,.001,.002,.02,.0004)
 }
 batch(arm);return arm
}
function glove(parent,p,left){
 const hand=group(parent);
 if(left){
  let palm=form(hand,p.cloth,[
   [-.043,-.166,-.628,.021,.037,.33],[-.046,-.157,-.637,.039,.057,.32],[-.044,-.133,-.654,.045,.065,.29],
   [-.047,-.117,-.658,.041,.065,.2],[-.049,-.101,-.665,.035,.057,.1],[-.052,-.089,-.664,.025,.039,0],
   [-.051,-.082,-.662,.017,.027,0]
  ],24,.81,.032);
  egg(hand,p.cloth,-.07,-.141,-.599,.048,.042,.063,20,12).rotation.y=-.59;
  egg(hand,p.hide,-.077,-.129,-.622,.035,.028,.05,22,12).rotation.y=-.65;
  let wrap=group(hand,-.082,-.133,-.61);wrap.rotation.set(-.49,-.41,.57,'YXZ');
  egg(wrap,p.suede,0,.011,.004,.024,.014,.039,23,10);
  for(let s of [-1,1])tube(wrap,p.stitch,[[s*.011,.018,-.023],[s*.016,.021,0],[s*.011,.018,.027]],.001,12,5);
  for(let i=0;i<4;i++){
   let z=-.71+i*.0243,y=-.095-i*.003,r=.0139-.0006*i;
   const pts=[[-.058,-.12,z+.008],[-.043,-.144,z+.009],[-.013,-.154,z+.004],[.024,-.147,z],[.044,-.122,z],[.045,y,z],[.034,y+.009,z]];
   tube(hand,p.cloth,pts,r,21,11);
   egg(hand,p.hide,.044,y,z,r,r*1.38,r*.97,12,9);
   tube(hand,p.suede,pts.slice(2,5),r*1.03,12,9);
   let q=egg(hand,p.strap,-.059,-.126+i*.0005,z+.01,.03,.023,r,16,10);q.rotation.z=.6;
   egg(hand,p.hide,-.067,-.128,z+.012,.021,.018,r*.8).rotation.z=.58
  }
  // Separate metacarpal mass, flex at the thumb base, soft fingertip and stitched pad.
  const line=[[-.086,-.135,-.599],[-.075,-.108,-.608],[-.067,-.087,-.63],[-.057,-.079,-.655],[-.047,-.077,-.682],[-.041,-.079,-.699]];
  tube(hand,p.cloth,line,.0192,25,14);
  egg(hand,p.cloth,-.043,-.079,-.695,.021,.018,.021,16,10);
  tube(hand,p.hide,[[-.075,-.104,-.61],[-.068,-.087,-.63],[-.057,-.079,-.655],[-.048,-.077,-.679]],.0199,18,12);
  for(let i=0;i<3;i++){
    let f=i*.006; tube(hand,p.strap,[[-.089+f*.57,-.095+f*.61,-.617-f],[-.085+f*.61,-.085+f*.63,-.619-f],[-.074+f*.51,-.078+f*.61,-.615-f],[-.061+f*.5,-.078+f*.64,-.613-f]],.0022,10,7)
  }
  tube(hand,p.suede,[[-.091,-.097,-.609],[-.086,-.083,-.628],[-.074,-.069,-.652],[-.064,-.068,-.671]],.0063,16,8);
  tube(hand,p.stitch,[[-.093,-.106,-.61],[-.083,-.094,-.632],[-.075,-.079,-.653],[-.067,-.077,-.673]],.0012,12,5);
  for(let i=0;i<3;i++)tube(hand,p.strap,[[-.08-i*.003,-.117-i*.005,-.675],[-.083-i*.003,-.115-i*.006,-.651],[-.089-i*.003,-.116-i*.006,-.633]],.0022,8,6);
  sleeve(hand,p,true,[-.089,-.16,-.566],[-.451,-.367,-.167]);
 }else{
  egg(hand,p.cloth,.034,-.188,-.206,.046,.072,.046,20,13);
  egg(hand,p.hide,.043,-.177,-.231,.034,.047,.037,16,10);
  for(let i=0;i<3;i++){
   let y=-.191-i*.022,z=-.272+i*.006;
   tube(hand,p.cloth,[[.053,y,z+.047],[.041,y,z],[.015,y,z-.019],[-.018,y,z-.017],[-.035,y,z+.008]],.012,14,10);
   egg(hand,p.hide,-.035,y,z+.008,.012,.013,.018)
  }
  tube(hand,p.cloth,[[.041,-.164,-.235],[.038,-.159,-.29],[.024,-.157,-.335],[.002,-.157,-.337]],.012,16,10);
  tube(hand,p.cloth,[[.028,-.166,-.192],[-.011,-.149,-.214],[-.035,-.14,-.227],[-.04,-.144,-.261]],.017,14,9);
  sleeve(hand,p,false,[.039,-.206,-.161],[.344,-.396,.165])
 }
 batch(hand);return hand
}
function flashTexture(){
 return paint(256,256,c=>{
  let r=random(130),g=c.createRadialGradient(128,128,0,128,128,124);
  [[0,'#fff'],[.08,'#fffde6'],[.16,'#ffc14a'],[.27,'#fc6d1333'],[1,'#ff4d0000']].forEach(k=>g.addColorStop(...k));
  c.fillStyle=g;c.fillRect(0,0,256,256);
  c.globalCompositeOperation='lighter';c.translate(128,128);
  for(let i=0;i<33;i++){
   let a=TAU*r(),w=2+10*r(),h=22+99*r();c.rotate(a);
   const grad=c.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#ffffc2');grad.addColorStop(.52,'#fc791c92');grad.addColorStop(1,'#ff550000');c.fillStyle=grad;
   c.beginPath();c.moveTo(-w,-5);c.lineTo(.38*w,h*.4);c.lineTo(5,h);c.lineTo(w*.7,h*.44);c.lineTo(w,0);c.fill();c.rotate(-a)
  }
 })
}
export function held(m){
 const scene=new T.Scene(),lens=new T.PerspectiveCamera(54,16/9,.012,5);
 const prop=group(scene),rig=group(prop),p=finishes(m);
 scene.environment=m.maps.env;scene.environmentIntensity=1.54;
 const rim=new T.DirectionalLight(0xffdfad,3.64),fill=new T.DirectionalLight(0xc9dbec,1.53),hemi=new T.HemisphereLight(0xf2eee6,0x726251,1.49);
 rim.position.set(3,4,-4);fill.position.set(-3,2,.84);scene.add(rim,fill,hemi);
 const sideLight=new T.DirectionalLight(0xffc58e,.76);sideLight.position.set(-5,.3,-3);scene.add(sideLight);
 const shine=new T.PointLight(0xffab53,0,1.16,1.8);rig.add(shine);
 const kinds=[0,1,2].map(i=>{
  let o=group(rig),tip=frame(o,p,i);return {o,tip}
 });
 const optics=[0,1,2].map(i=>optic(rig,p,i)),extras=[2,3,4,5].map(i=>accent(rig,p,i));
 const left=glove(rig,p,true),right=glove(rig,p,false);
 const light=glow(rig,0xffba68,0,-.087,-1,.55,.55,.8,m.soft);
 const flare=glow(rig,0xffffff,0,-.087,-1,.24,.21,1,flashTexture());
 flare.material.color.multiplyScalar(4.2);
 const blast=glow(rig,0xffecd5,0,-.087,-1,.341,.217,1,m.maps.flare||m.soft);
 blast.material.color.multiplyScalar(3.78);
 const dot=glow(rig,0xff1b08,0,0,-.378,.017,.017,.72,m.soft);
 const led=glow(rig,0xff1607,0,0,-.378,.0037,.0037,1,m.soft);led.material.color.multiplyScalar(18);
 const ret=group(rig);let circle=ring(ret,ink(0xff3a12,2.2,{transparent:true}),0,0,-.378,.00825,.00026,.13,P-.13,32,4);
 let arc=ring(ret,circle.material,0,0,-.378,.00825,.00026,P+.13,TAU-.13,32,4);
 // Fleeting brass-coloured glints at the edge of the view.
 const spark=new V(),rand=random(3881);
 const glints=Array.from({length:4},()=>{
   const node=group(scene);
   const surface=steel(0xc39749,.287,.71),hot=steel(0xffdc8d,.287,.657);
   const fleck=mesh(node,new T.CylinderGeometry(.0035,.0042,.023,9),surface);
   mesh(node,new T.CylinderGeometry(.00428,.00431,.002,9),hot,0,-.009,0);
   mesh(node,new T.CylinderGeometry(.00291,.00291,.0004,9),p.inner,0,.0116,0);
   batch(node);node.visible=false;return {node,start:-50}
 });
 let chip=0;
 function glint(t,amount){
   const s=glints[chip++%glints.length];
   s.start=t;s.a=amount;s.v=1.25+rand()*.46;s.dx=2.13+rand()*.35;s.omega=(rand()-.5)*48;s.seed=rand()*TAU
 }
 function reset(){for(const s of glints){s.node.visible=false;s.start=-50}}

 function resize(aspect){lens.aspect=aspect;lens.fov=54;lens.updateProjectionMatrix()}
 function draw(o){
  const {kind=0,t=0,gear=[-1,-1,-1],a=0,stride=0,bob=0,run=0,roll=0,fall=0,lean=0,kick=0,punch=0,flame=0,sx=0,sy=0,reload=0,swap=0,rise=0,bench=false,spin=0,tip=.08,aspect=lens.aspect,lightAngle=0,dip=0,zoom=1}=o;
  const degrees=54+(bench?0:step(1.07,.42,aspect)*15);
  if(lens.fov!==degrees){lens.fov=degrees;lens.updateProjectionMatrix()}
  for(let s of glints){
   let f=t-s.start,o=s.node;
   o.visible=!bench&&f>=0&&f<.191;
   if(o.visible){
    o.position.set(.053+(1-s.a)*.142+f*s.dx,-.087-(1-s.a)*.067+s.v*f-f*f*6.4,-.397+.319*f);
    o.rotation.set(.4+s.omega*f,s.seed+f*37,.49+f*30);
   }
  }
  const v=gear[0]<0?0:gear[0]+1,h=1-a;
  kinds.forEach(({o},i)=>o.visible=i===kind);optics.forEach((o,i)=>o.visible=kind!==2&&i===v);extras.forEach((o,i)=>o.visible=gear.includes(i+2));
  const long=kinds[kind].tip;
  left.visible=right.visible=!bench;blast.visible=light.visible=flare.visible=!bench&&flame>.01;
  dot.visible=led.visible=kind!==2&&!bench&&run<.1&&!swap&&reload<.01;ret.visible=led.visible&&v>0;
  dot.material.color.set(colors[v]);led.material.color.set(colors[v]).multiplyScalar(18);
  circle.material.color.set(colors[v]).multiplyScalar(2.3);
  shine.intensity=bench?0:flame*.49;
  scene.environmentIntensity=bench?2.64:1.48;
  rim.intensity=bench?4.58:3.41;fill.intensity=bench?3.81:1.64;
  rim.position.set(3*cos(lightAngle)+4*sin(lightAngle),4,-4*cos(lightAngle)+3*sin(lightAngle));
  sideLight.intensity=bench?2.25:.73;sideLight.position.set(bench?-1:-5,1.3,bench?4:-3);
  prop.scale.setScalar(1);rig.position.set(0,0,0);
  if(bench){
   rig.position.set(0,.113,kind===2?.527:.414);let k=min(1.03,aspect*(aspect>1.08?.564:.75))*zoom;
   prop.scale.setScalar(kind===2?k*.815:k);prop.position.set(aspect>1.08?-.11*aspect:0,aspect>1.08?.038:.259,-1.065);
   prop.rotation.set(tip,1.23+spin,.066,'ZXY');return
  }
  let til=step(0,.22,reload)*(1-step(.64,1,reload)),reach=step(.03,.21,reload)*(1-step(.57,.82,reload)),clack=Math.exp(-Math.pow((reload-.72)/.05,2));
  left.position.set(-.054*reach,-.234*reach,.273*reach);left.rotation.set(-.023*reach,-.068*reach,.34*reach);
  const runBob=sin(stride)*run,bb=bob*(.24+.76*h),yWave=cos(2*stride+.28)*bb;
  const breadth=min(1,aspect/1.56),shift=sin(t*1.69)*.0009;
  prop.position.set(
   (.207*breadth+shift+.0049*sin(stride)*bb-.005*lean+sx*.054)*h+.013*roll+.0011*sx-.038*til-.025*run+.021*runBob+.029*swap,
   ((kind===2?-.106:-.067)+sin(t*1.77)*.00165-yWave*.0028+sy*.02)*h-.042*til-.041*run-run*yWave*.009-.12*swap-.23*rise-.008*fall-.018*dip-.015*kick-.019*clack,
   -.065-(kind===2?.052:0)*h+.029*a-.021*run-.019*til+.056*punch-.056*rise+.04*swap-.018*clack
  );
  prop.rotation.set(
   (.061+.003*cos(stride*2)*bb+sy*.071)*h+.062*kick-.022*fall-.012*dip+.263*til-.045*run-.62*swap-.64*rise,
   (.174*breadth+.007*sin(stride+.2)*bb+sx*.031)*h-.018*roll+.409*til+.36*run+.038*runBob+.46*swap+.086*rise,
   (-.035+sx*.05+.012*sin(stride)*bb)*h-.005*lean-.56*til-.29*run+.086*runBob+.036*roll+.28*swap+.17*rise,
   'YXZ');
  for(let o of [flare,light,shine])o.position.set(0,-.087,-long-.057);
  flare.material.rotation=t*714;flare.material.opacity=flame*(.68-.33*a);
  let size=(.109+.140*flame)*(1-.52*a)*(.96+.14*sin(t*31));flare.scale.set(size,size*.9,1);
  blast.position.copy(flare.position);blast.position.y+=.006;
  blast.scale.set(size*1.15,size*1.07,1);blast.material.opacity=flame*.8*(1-.23*a);
  blast.material.rotation=t*439.3;
  light.material.opacity=flame*.34*(1-.76*a);shine.position.z+=.133;
  // Projected reticle disappears under occlusion when the optic moves away from the eye.
  led.position.x=dot.position.x=-.003*h;led.position.y=dot.position.y=.0035*h;
  prop.updateWorldMatrix(true,true);spark.set(0,-.087,-long-.054).applyMatrix4(rig.matrixWorld).project(lens)
 }
 return {scene,lens,prop,draw,resize,spark,kinds,optics,extras,glint,reset}
}
