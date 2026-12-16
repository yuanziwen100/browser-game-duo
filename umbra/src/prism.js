import {T,V,P,TAU,group,mesh,rod,box,plate,ring,arc,glow,plane,paint,ink,steel,tile,batch,decal,tube} from './kit.js';
import {mods,clamp} from './layout.js';
const {sin,cos}=Math;

// A faceted light source with a second suspended surface inside it.
export function gem(p,m,h,w,color,style=0){
 const root=group(p);
 const geo=new T.OctahedronGeometry(1,0);
 const shell=new T.ShaderMaterial({
  uniforms:{tone:{value:new T.Color(color)},phase:{value:style*.8}},
  vertexShader:'varying vec3 v,n,l;void main(){vec4 a=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=-a.xyz;l=position;gl_Position=projectionMatrix*a;}',
  fragmentShader:[
   'varying vec3 v,n,l;uniform vec3 tone;uniform float phase;',
   'void main(){vec3 eye=normalize(v);float fr=1.-abs(dot(normalize(n),eye));',
   'float rim=1.-smoothstep(.0,.068,min(abs(l.x),min(abs(l.y),abs(l.z))));',
   'float spark=smoothstep(.26,.88,.5+.5*sin(dot(l,vec3(13.,6.,3.))+phase));',
   'float ab=dot(normalize(n),normalize(vec3(.19,.75,1.)));',
   'float a=.16+pow(fr,2.)*1.96+max(0.,ab)*.47+spark*.15+rim*1.8;',
   'vec3 c=tone*a+vec3(.7,.86,1.)*(pow(max(ab,0.),12.)*.48+rim*.24);',
   'gl_FragColor=vec4(c,.83);',
   '#include <tonemapping_fragment>',
   '#include <colorspace_fragment>',
   '}'].join('\n'),transparent:true,depthWrite:false,side:T.DoubleSide
 });
 let a=mesh(root,geo,shell);a.scale.set(w,h,w);
 let inner=mesh(root,geo,ink(color,3.4));inner.scale.set(w*.37,h*.73,w*.37);inner.rotation.y=.75;
 let star=glow(root,color,0,0,0,h*2.8,h*2.9,.22,m.soft);
 return root;
}
function crystal(p,m,id){
 let c=mods[id]?.color??0xabeaff,kind=id===0?0:id===1?1:2;
 let core=group(p),rotor=group(core);
 if(kind===2){
   let s=mesh(rotor,new T.IcosahedronGeometry(.098,1),ink(c,2.8));s.scale.y=1.45;
   let cage=mesh(rotor,new T.IcosahedronGeometry(.159,0),ink(c,1.2,{wireframe:true}));cage.scale.y=1.35;
   glow(core,c,0,0,0,.65,.65,.22,m.soft);
 }else{
   gem(rotor,m,kind===0?.345:.292,kind===0?.137:.173,c);
   if(kind===0){
    for(let s of [-1,1])gem(core,m,.124,.052,c,1).position.x=s*.414;
    let r=ring(core,m.edge,0,0,0,.43,.009);r.rotation.x=1.47;
    ring(core,ink(c,2.4),0,0,0,.416,.003).rotation.x=1.46;
   }else{
    let mat=ink(c,2.3);
    for(let s of [-1,1]){
      ring(core,mat,0,0,0,.398,.006).rotation.set(1.28,s*.38,s*.44);
      ring(core,m.amber,0,0,0,.41,.011).rotation.set(1.26,s*.38,s*.44);
    }
    for(let i=0;i<6;i++){
     let a=i*P/3;let o=mesh(rotor,new T.OctahedronGeometry(.046),mat,.288*cos(a),.288*sin(a),0);o.scale.y=1.6;o.rotation.z=a;
    }
   }
 }
 core.userData.spin=rotor;return core
}
function satellite(p,m,id){
 const g=group(p),col=mods[id].color;
 const hi=ink(col,3.15),glaze=steel(col,.23,.36,null,0,{emissive:col,emissiveIntensity:.23});
 if(id===2){
  for(let i=0;i<3;i++){
   let a=i*TAU/3,q=group(g);q.rotation.z=a;
   arc(q,m.iron,0,0,0,.525,.628,.04,1.92,.069,.006);
   arc(q,glaze,0,0,.034,.545,.613,.07,1.53,.047,.006);
   arc(q,hi,0,0,.066,.562,.579,.16,1.36,.005,.002);
   arc(q,hi,0,0,0,.516,.53,.13,1.96,.076,.002);
   box(q,m.bolt,.581,0,0,.125,.088,.109,.02);
   box(q,hi,.582,0,.059,.062,.041,.013,.005);
   let f=mesh(q,new T.OctahedronGeometry(.067),hi,.4,.489,.02);f.scale.set(1.55,.6,.9);f.rotation.z=.8;
  }
 }else{
  ring(g,m.iron,0,0,0,.54,.036);
  ring(g,hi,0,0,.028,.547,.014);
  for(let i=0;i<9;i++){
    const k=group(g);k.rotation.z=TAU*i/9;
    plate(k,glaze,[[.506,-.08],[.648,-.065],[.711,.114],[.56,.065]],0,.055,.007);
    plate(k,m.edge,[[.517,-.067],[.566,-.067],[.598,.06],[.539,.09]],.036,.02,.005);
    plate(k,hi,[[.585,-.045],[.632,-.047],[.675,.068],[.61,.028]],.044,.006,.001);
  }
 }
 batch(g);return g
}
function wings(p,m,id){
 let g=group(p),hi=ink(mods[id].color,3.1),t=steel(mods[id].color,.41,.46,m.maps.ivory,.009,{emissive:mods[id].color,emissiveIntensity:.125});
 for(let s of [-1,1]){
  const pane=group(g);pane.scale.y=s;
  if(id===4){
   for(let i=0;i<3;i++){
    const b=group(pane,.12*i,.073*i,-.033*i);
    plate(b,m.iron,[[.89,.278],[1.27,.522],[1.97,.622],[1.64,.447],[1.24,.337]],.211,.102,.01);
    plate(b,t,[[1.06,.37],[1.29,.5],[1.912,.595],[1.612,.476]],.274,.052,.006);
    rod(b,hi,[1.365,.496,.31],[1.776,.558,.31],.008);
   }
  }else{
    plate(pane,m.black,[[.84,.202],[1.34,.35],[1.63,.694],[2.275,.704],[1.877,.44],[1.21,.266]],.164,.203,.018);
    plate(pane,t,[[1.1,.292],[1.674,.653],[2.198,.681],[1.782,.447]],.234,.124,.012);
    plate(pane,m.amber,[[1.516,.505],[1.687,.633],[1.809,.641],[1.651,.562]],.303,.018,.004);
    plate(pane,hi,[[1.28,.373],[1.672,.549],[2.022,.614],[1.781,.513]],.307,.006,.001);
    arc(pane,m.iron,1.455,.364,.272,.088,.121,0,TAU,.084);
    box(pane,hi,1.455,.364,.337,.107,.027,.013,.006);
  }
 }
 batch(g);return g
}
export function attachment(p,m,id){return id<2?crystal(p,m,id):id<4?satellite(p,m,id):wings(p,m,id)}
function makeScreen(p){
 const t=paint(384,156,()=>{}),c=t.image.getContext('2d'),mat=new T.MeshBasicMaterial({map:t,color:new T.Color(1.8,2.2,2.4)});
 let q=plane(p,mat,0,0,.046,.368,.142);
 let prev='';
 return function update(cap,n,load,config){
   let k=[cap,n,Math.floor(load*21),config].join(',');
   if(k===prev)return;prev=k;
   c.fillStyle='#07141c';c.fillRect(0,0,384,156);
   let color=load?'#ffa554':n<=5?'#ff7842':'#69efff';
   c.fillStyle=color;c.font='bold 90px Menlo,monospace';c.fillText(('0'+n).slice(-2),9,97);
   c.font='bold 43px Menlo,monospace';c.fillText('/ '+cap,133,95);
   c.font='bold 18px Menlo,monospace';c.fillText(load?'SYNC':'U - 01',145,42);
   for(let j=0;j<21;j++){
    c.fillStyle=j/21<(load||n/cap)?color:'#233741';c.fillRect(12+17*j,118,12,20);
   }
   c.fillStyle=color;
   for(let j=0;j<11;j++){let h=7+Math.abs(Math.sin(n+j*.65))*34*(j===5?1.7:1);c.fillRect(261+j*9,94-h,6,h)}
   t.needsUpdate=true
 }
}
function stamp(){
 return decal(768,264,(c)=>{
   c.fillStyle='#18202b';c.font='900 76px "PingFang SC",sans-serif';c.fillText('脉 冲 投 射 器',20,97);
   c.font='bold 34px Menlo,monospace';c.fillText('PULSE  PROJECTOR',25,159);
   c.fillRect(26,178,463,5);c.font='bold 25px Menlo,monospace';c.fillText('UMBRA   //   EXPEDITION   01',25,223);
   for(let i=0;i<25;i++)c.fillRect(550+i*7,32,1+i%4,127);
   c.font='bold 30px Menlo,monospace';c.fillText('024-148',550,201);
 });
}
function hull(root,m){
 const frame=group(root),print=stamp();
 const tile1=tile(m.maps.ivory,1.86);
 const ivory=steel(0xe1e1db,.31,.51,tile1,.0048),char=steel(0x343a45,.44,.7,tile1,.004);
 const safety=steel(0xff611f,.38,.42,tile1,.005);
 const badge=decal(256,96,c=>{c.fillStyle='#242933';c.font='bold 68px Menlo,monospace';c.fillText('U•01',5,70);c.fillRect(207,19,28,52)});
 const fin=(q,x,y,z,r=.014)=>{
    rod(q,m.bolt,[x,y,z-.004],[x,y,z+.008],r,8);
    rod(q,m.black,[x,y,z+.0081],[x,y,z+.009],r*.54,6);
 };
 for(const s of [-1,1]){
  let side=group(frame);if(s<0)side.rotation.x=P;
  const a=group(side);
  // Floating ceramic shells surround a central opening. Distinct angular bevels catch the rim light.
  plate(a,m.black,[[-2.16,-.052],[-2,.243],[-1.49,.298],[-.8,.366],[-.53,.345],[-.42,.55],[-.26,.576],[-.24,.615],[-.522,.596],[-1.095,.426],[-1.721,.333],[-2.068,.215]],0,.34,.021);
  plate(a,char,[[-2.182,-.08],[-2.02,.211],[-1.386,.274],[-1.207,.116],[-1.36,-.124],[-2.057,-.166]],0,.39,.024);
  plate(a,m.iron,[[.487,.37],[.915,.301],[1.729,.251],[2.123,.089],[1.952,-.037],[1.027,.091],[.761,.182]],0,.32,.024);
  plate(a,char,[[.772,.119],[.94,.277],[1.93,.157],[2.139,.022],[1.954,-.181],[1.292,-.164],[1.02,-.075]],0,.39,.023);
  for(let x of [-1,1]){
    const k=group(a);if(x===1)k.rotation.y=P;
    rod(k,m.bolt,[-1.86,.012,0],[-.632,.012,0],.157,20);
    for(let j=0;j<11;j++){
      let x=-.67-j*.082;
      rod(k,j===1||j===6?m.aqua:j%4===0?m.edge:char,[x,.012,0],[x-.037,.012,0],j%3===1?.164:.175,16);
    }
    for(let s of [-1,1]){
     rod(k,m.iron,[-1.4,.116,s*.15],[-.615,.116,s*.15],.028,8);
     rod(k,m.aqua,[-.99,.116,s*.155],[-.88,.116,s*.155],.031);
    }
  }
  for(let y of [-1,1]){
    let f=group(a);f.scale.y=y;
    // mirrored profile never changes its winding after the shared batch
    plate(f,ivory,[[-2.035,.12],[-1.958,.236],[-1.344,.344],[-1.223,.31],[-1.397,.142],[-1.74,.166]],.208,.083,.011);
    plate(f,ivory,[[-1.301,.331],[-.819,.493],[-.543,.59],[-.235,.628],[-.195,.59],[-.514,.514],[-.722,.34],[-1.146,.246]],.17,.131,.013);
    plate(f,char,[[-1.242,.192],[-1.103,.252],[-.73,.317],[-.586,.435],[-.477,.456],[-.636,.235],[-1.083,.181]],.107,.134,.009);
    plate(f,safety,[[-1.499,.182],[-1.407,.172],[-1.275,.307],[-1.343,.336],[-1.378,.331]],.264,.012,.004);
    plate(f,safety,[[-.989,.425],[-.896,.452],[-.792,.344],[-.872,.324]],.248,.011,.002);
    rod(f,m.aqua,[-.809,.312,.194],[-.661,.349,.194],.012,7);
    for(let [x,j] of [[-1.9,.202],[-1.723,.219],[-1.473,.278],[-1.12,.321],[-.763,.414],[-.558,.541],[-.371,.591]])fin(f,x,j,.253, .011);
    plate(f,char,[[.465,.439],[.811,.344],[1.77,.256],[2.146,.115],[1.933,.033],[.874,.164]],.103,.193,.016);
    plate(f,ivory,[[.452,.456],[.858,.347],[1.605,.27],[1.434,.167],[1.252,.19],[1.08,.145],[.925,.179],[.724,.334]],.205,.084,.013);
    plate(f,ivory,[[.215,.571],[.523,.519],[.727,.411],[1.187,.366],[1.31,.298],[.872,.276],[.793,.328],[.526,.413]],.123,.186,.014);
    plate(f,safety,[[1.474,.146],[1.651,.259],[1.965,.211],[2.17,.031],[1.894,.062],[1.846,.12]],.218,.078,.014);
    plate(f,safety,[[.73,.322],[.812,.331],[.889,.202],[.813,.208]],.261,.011,.003);
    box(f,m.black,1.49,.283,.114,.345,.038,.122,.01).rotation.z=-.095;
    for(let j=0;j<5;j++)box(f,m.edge,1.384+j*.048,.306-j*.0046,.125,.026,.017,.107,.004).rotation.z=-.095;
    for(let [x,j] of [[.673,.397],[.95,.261],[1.341,.237],[1.754,.21],[1.948,.162]])fin(f,x,j,.261,.012);
    rod(f,m.aqua,[1.083,.116,.197],[1.23,.135,.197],.013);
    tube(f,m.rubber,[[-.875,.188,.209],[-.669,.248,.237],[-.553,.374,.172],[-.385,.469,.044]],.021,12);
    tube(f,m.edge,[[.747,.183,.173],[.651,.204,.23],[.572,.329,.142],[.486,.392,.083]],.014,12);
  }
  plate(a,ivory,[[-2.161,-.036],[-2.025,.11],[-1.779,.151],[-1.465,.125],[-1.345,.018],[-1.473,-.121],[-1.927,-.102]],.232,.057,.012);
  plate(a,m.black,[[-2.11,-.036],[-2.021,.081],[-1.834,.109],[-1.9,.006]],.271,.018,.005);
  rod(a,m.aqua,[-2.039,.029,.298],[-1.936,.06,.298],.014);
  plane(a,badge,-1.643,.014,.277,.203,.075);
  for(let i=0;i<3;i++)box(a,m.rubber,-1.255+.046*i,-.02,.212,.022,.232,.076,.008).rotation.z=-.18;
  plate(a,ivory,[[1.181,-.181],[1.288,.104],[1.526,.184],[1.901,.164],[2.076,.012],[1.925,-.143],[1.452,-.217]],.236,.123,.013);
  plate(a,safety,[[1.615,.171],[1.73,.164],[1.924,-.129],[1.799,-.158]],.313,.013,.004);
  plane(a,print,1.479,-.011,.317,.374,.131);
  fin(a,1.292,-.135,.314);fin(a,1.917,-.066,.314);
  plate(a,m.black,[[.706,-.145],[.797,.148],[1.195,.178],[1.288,.111],[1.221,-.189],[.873,-.216]],.21,.165,.019);
  let bay=group(a,.993,-.01,.335);
  bay.rotation.set(-.24,.24,.036);
  box(bay,m.iron,0,0,0,.486,.246,.071,.018);
  box(bay,m.rubber,0,0,.031,.427,.183,.025,.009);
  for(let x of [-1,1])for(let y of [-1,1])fin(bay,x*.218,y*.092,.034,.011);
  if(s>0)root.userData.screen=makeScreen(bay);
  else plane(bay,m.chev,0,0,.048,.225,.101);
  box(a,safety,.721,-.015,.262,.117,.348,.146,.019).rotation.z=-.184;
  for(let i=0;i<3;i++)box(a,m.iron,.7+i*.007,-.063+.043*i,.344,.067,.019,.011,.003).rotation.z=-.165;
  for(let i=0;i<7;i++){
    let x=-1.059+.053*i;
    box(a,m.bolt,x,.007,.174,.032,.277,.08,.004);
    if(i===0||i===4)box(a,m.aqua,x,.052,.217,.02,.077,.011,.003);
  }
 }
 batch(frame);return frame
}
function crown(p,m){
 const rim=group(p);
 for(let i=0;i<8;i++){
  let a=TAU*i/8,b=a+.758;
  arc(rim,m.black,0,0,0,.459,.543,a,b,.148,.004,12);
  arc(rim,i%3===0?m.amber:i%2===0?m.panel:m.ceramic,0,0,.017,.482,.551,a+.04,b-.063,.159,.005,9);
  arc(rim,m.aqua,0,0,.028,.47,.479,a+.132,b-.225,.165,.002,8);
  arc(rim,m.iron,0,0,.086,.513,.553,b-.05,b+.068,.055,.002,3);
  const k=group(rim);k.rotation.z=a+.09;
  box(k,m.grey,.518,0,.101,.062,.063,.014,.006);
  box(k,m.bolt,.518,0,.112,.025,.025,.009,.003);
 }
 ring(rim,m.iron,0,0,-.062,.456,.012);
 ring(rim,m.edge,0,0,.074,.452,.012);
 ring(rim,m.aqua,0,0,.08,.442,.005);
 return batch(rim)
}
function expeditionSuit(root,m){
 // Anchor the wrist, glove and rigid suit details in the same local frame.
 const g=group(root);
 const woven=steel(0x717986,.79,.04,tile(m.maps.metal,2,1),.008);
 const seal=steel(0x202831,.76,.19,tile(m.maps.ivory,3.6),.0036);
 const hide=steel(0x3d454e,.66,.23,tile(m.maps.ivory,2.5),.005);
 const ceramic=steel(0xd6dce1,.38,.44,tile(m.maps.ivory,1.3),.009);
 const signal=steel(0xff6322,.43,.36,tile(m.maps.ivory,2.2),.005);
 const start=new V(-1.02,-.412,.331),elbow=new V(-.039,-1.192,1.867);
 const dir=elbow.clone().sub(start).normalize();
 const pt=d=>start.clone().addScaledVector(dir,d).toArray();
 const band=(mat,lo,hi,r0,r1=r0,n=16)=>rod(g,mat,pt(lo),pt(hi),r0,n,r1);
 band(seal,-.13,.37,.142,.195);
 band(woven,.28,2.76,.183,.434,18);
 for(let i=0;i<6;i++){
   const l=.035*i, r=.153+.005*i;
   band(i%2?seal:hide,l,l+.023,r,r+.01);band(seal,l+.023,l+.035,r+.01,r+.003);
 }
 for(let i=0;i<14;i++){
   const t=.344+i*.082,r=.201+.14*(t-.344)+.006*sin(4*i);
   band(woven,t,t+.039,r,r+.029,14);
   band(i%3===2?hide:woven,t+.039,t+.082,r+.029,r+.012,14)
 }
 for(const [a,b,r,s,mat] of [[.202,.219,.189,.196,m.iron],[.222,.288,.198,.203,seal],[.28,.302,.203,.209,m.bolt],[.306,.354,.213,.212,m.iron],[.365,.393,.224,.225,seal],[.432,.467,.239,.242,m.iron],[.491,.592,.246,.258,ceramic],[.597,.618,.257,.264,m.black],[.626,.694,.259,.268,signal],[.727,.776,.281,.292,m.bolt],[.789,.859,.297,.297,seal],[.898,.945,.305,.318,hide],[1.248,1.31,.352,.361,m.bolt]])band(mat,a,b,r,s);
 const cuff=group(g,...pt(.577));cuff.quaternion.setFromUnitVectors(new V(1,0,0),dir);
 for(let i=0;i<8;i++){
  const q=group(cuff);q.rotation.x=i*P/4+.16;
  const f=group(q);f.rotation.y=-.148;
  plate(f,i%4===2?m.panel:ceramic,[[-.15,-.079],[.114,-.094],[.153,-.055],[.158,.056],[.12,.093],[-.14,.085],[-.163,.06],[-.163,-.047]],.248,.032,.009);
  plate(f,signal,[[-.088,-.078],[-.031,-.081],[.038,.084],[-.022,.083]],.276,.006,.001);
  box(f,m.bolt,.102,.005,.278,.021,.104,.012,.004);
  for(let j of [-1,1])rod(f,m.iron,[-.125,j*.053,.271],[-.125,j*.053,.282],.012,6)
 }
 const sleeve=group(g,...pt(1.241));sleeve.quaternion.copy(cuff.quaternion);
 for(let i=0;i<8;i++){
   const q=group(sleeve);q.rotation.x=i*P/4+.088;
   const f=group(q);f.rotation.y=-.113;
   plate(f,i%3===1?m.panel:ceramic,[[-.202,-.085],[-.122,-.114],[.456,-.13],[.51,.079],[.338,.131],[-.165,.112],[-.207,.076]],.339,.041,.011);
   plate(f,signal,[[-.126,-.096],[-.017,-.111],[.094,.117],[-.021,.113]],.371,.005,.002);
   for(let j=0;j<3;j++)box(f,m.bolt,.177+.047*j,.004,.375,.018,.122,.013,.004).rotation.z=.16
 }
 const palm=group(g,-1.106,-.247,.241);
 palm.rotation.set(-.19,.15,-.119);palm.scale.set(1.21,1.19,1.13);
 box(palm,seal,0,-.024,0,.442,.251,.271,.095);
 box(palm,hide,.025,-.008,.095,.359,.195,.124,.048);
 for(let j=0;j<4;j++){
   let f=group(palm,-.166+j*.101,.013,.012);
   f.rotation.z=.152-j*.065;
   box(f,hide,0,.02,.087,.096,.171,.139,.036);
   box(f,seal,0,.12,.075,.094,.107,.135,.031);
   box(f,m.iron,0,.064,.155,.076,.074,.03,.014);
   box(f,seal,0,.146,.009,.089,.091,.135,.034);
   for(let k=0;k<2;k++)box(f,m.rubber,0,.129+k*.017,.141,.071,.009,.013,.003)
 }
 const thumb=group(palm,.048,.011,.167);thumb.rotation.z=.66;
 box(thumb,seal,-.004,.064,.012,.14,.235,.104,.05);
 box(thumb,hide,-.019,.201,-.004,.121,.137,.101,.038);
 box(thumb,m.panel,.0,.058,.065,.093,.106,.03,.013);
 const other=group(g,1.366,-.304,.018);
 other.rotation.set(-.23,-.19,-.27);
 box(other,seal,.048,-.093,.015,.502,.346,.357,.109);
 for(let j=0;j<4;j++){
   const f=group(other,-.132+j*.115,.008,.112);
   box(f,hide,0,.035,.031,.112,.205,.116,.041);
   box(f,seal,0,.083,.084,.105,.09,.048,.018);
   box(f,m.grey,0,-.071,.064,.101,.071,.041,.015)
 }
 rod(other,woven,[.036,-.148,0],[.909,-.494,-.41],.178,16,.282);
 return batch(g)
}
export function projector(m){
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(53,1,.008,65),body=group(scene),pivot=group(body);
 scene.environment=m.maps.env;scene.environmentIntensity=1.12;
 scene.environmentRotation.y=2.93;
 const fill=new T.HemisphereLight(0xc3d5fb,0x756456,1.41);
 const key=new T.DirectionalLight(0xffdfbd,2.68);key.position.set(-3,4,2);
 const edge=new T.DirectionalLight(0x93cdfd,3.19);edge.position.set(.7,1.8,-2);
 const bounce=new T.PointLight(0x53efff,.82,1.76,1.64);pivot.add(bounce);bounce.position.set(.06,.12,.26);
 scene.add(fill,key,edge);
 hull(pivot,m);
 const gyre=group(pivot),rim=crown(gyre,m),bare=crystal(gyre,m,-1),sleeve=expeditionSuit(pivot,m);
 const mods3d=mods.map(o=>attachment(o.slot===2?pivot:gyre,m,o.id));
 let flash=glow(pivot,0x5cefff,-2.14,.02,0,1.84,1.84,0,m.soft);
 const nose=group(pivot,-2.2,.014,0);
 const pop=group(nose);
 const star=glow(pop,0xf1ffff,-.026,.006,0,.52,.44,0,m.soft);
 const lens=glow(pop,0x6fefff,-.04,.005,.023,1.21,.079,.1,m.soft);
 const jet=mesh(pop,new T.OctahedronGeometry(1),ink(0x7cffff,4.7,{transparent:true,depthWrite:false,blending:T.AdditiveBlending}),-.25,0,.014);
 const halo=ring(pop,ink(0x61fbff,2.7,{transparent:true,depthWrite:false,blending:T.AdditiveBlending}),-.06,0,0,.29,.012,0,TAU,36,5);
 halo.rotation.y=P*.42;
 const beamLight=new T.PointLight(0x55efff,0,2.67,1.84);
 beamLight.position.set(-1.54,.23,.41);pivot.add(beamLight);
 const screen=pivot.userData.screen,hand=new V(-1.088,-.281,.193),tmp=new V();
 const update=({time:t,dt=0,loadout,mode='fp',p,stat,turn=0,tilt=0,recoil=0,spark=0,roll=0,inspect=0,entry=0,bob=1,motionX=0,motionY=0,view=1})=>{
  const bench=mode==='bench',reloading=p.reload?sin(P*clamp(p.reload/stat.refill)):0;
  sleeve.visible=!bench;
  bare.visible=loadout[0]<0;
  for(let i=0;i<mods3d.length;i++){
    const o=mods3d[i];o.visible=loadout[i>>1]===i;
    if(i<2)o.userData.spin.rotation.y=t*1.56;
    else if(i<4){o.rotation.z=t*(i===2?.42:-.27);o.position.z=.138+.009*sin(t)}
    else {o.position.y=.011*sin(t*2);o.position.x=.03*sin(t*1.4)}
  }
  bare.userData.spin.rotation.y=t*1.76;
  let color=loadout[0]<0?0x78deff:mods[loadout[0]].color;
  const flare=bench?0:spark;
  pop.visible=flare>.003;
  flash.material.color.set(color);
  flash.material.opacity=flare*1.27;
  flash.scale.setScalar(.54+flare*1.27);
  beamLight.color.set(color);beamLight.intensity=flare*1.02;
  star.material.opacity=flare*2.28;
  lens.material.color.set(color);lens.material.opacity=flare*1.6;
  lens.scale.set(1.62-.52*flare,.049+.021*flare,1);
  jet.material.color.set(color).multiplyScalar(3.5);jet.material.opacity=flare;
  jet.scale.set(.21+flare*.31,.104*flare,.113*flare);
  halo.material.color.set(color).multiplyScalar(2.04);
  halo.material.opacity=flare*.62;halo.scale.setScalar(.58+(1-flare)*.86);halo.position.x=-.12-(1-flare)*.59;
  bounce.color.set(color);bounce.intensity=(bench?.42:.27)+.04*sin(t*4.2)+Math.max(0,recoil)*1.09;
  rim.rotation.z=t*.085+reloading*1.57+recoil*.18;
  gyre.rotation.set(bench?-.12:-.245,bench?.23:.264,0,'YXZ');
  gyre.scale.setScalar(bench?1:.92+.022*recoil);
  if(bench){
   key.intensity=2.26;edge.intensity=3.46;
   body.scale.setScalar(view);body.position.set(0,sin(t*1.08)*.028,0);
   body.rotation.set(.119+tilt,-.31+turn,.073,'YXZ');
   pivot.rotation.set(0,0,0);
   screen(stat.cap,stat.cap,0,loadout[0]);
  }else{
   key.intensity=1.89;edge.intensity=2.63;
   const sway=sin(p.step)*p.bob*bob,breath=sin(t*1.67)*.004*bob;
   const lift=Math.min(p.dash*7,1),f=p.aim;
   sleeve.rotation.set(.08*recoil,-.061*recoil,.072*recoil);
   sleeve.position.copy(hand).sub(tmp.copy(hand).applyEuler(sleeve.rotation));
   const fpx=Math.min(1,Math.pow(cam.aspect/1.45,.72));
   body.scale.setScalar(.364*fpx);
   body.position.set((.501-.112*f+.012*sway+.108*reloading-.019*lift+motionX+.027*recoil+.009*roll)*fpx,
    -.264-.168*(1-fpx)+.014*f+breath-.009*p.bob*cos(p.step*2)*bob+.014*recoil-.125*lift-.48*entry+motionY-.055*reloading,
    (-1.255+.103*recoil+.021*f+.044*reloading)*(.71+.29*fpx));
   body.rotation.set(-.056+recoil*.052+reloading*.15-.29*entry-motionY*.41,-1.246-.12*(1-fpx)-.039*f-.022*recoil+.012*roll+reloading*.288+motionX*.39,-.103-.012*sway-.028*lift+reloading*.26-.092*recoil+.24*entry,'YXZ');
   pivot.rotation.set(.041+.031*roll+.012*recoil,.002,.006*roll);
   screen(stat.cap,p.charge,p.reload>0?1-p.reload/stat.refill:0,loadout[0]);
  }
  if(inspect>0){pivot.rotation.z=inspect*.2;pivot.rotation.y=inspect*.25}
 };
 function resize(aspect){cam.aspect=aspect;cam.updateProjectionMatrix()}
 return {scene,cam,update,resize,body,nose}
}
