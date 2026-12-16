import {T,V,P,TAU,group,mesh,box,rod,ring,arc,plane,tube,plate,decal,paint,batch,steel,tile,ink,halo,shade,glow} from './kit.js';
import {H,ground,bounds,stations,mods,boxes,walls,bays,clamp,random} from './layout.js';
const {sin,cos,abs,PI}=Math;
export function firmament(scene,m){
 const sky=mesh(scene,new T.BoxGeometry(2,2,2),new T.ShaderMaterial({
  uniforms:{pano:{value:m.maps.pano}},
  vertexShader:[
   'varying vec3 ray;void main(){ray=position;vec4 q=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=q.xyww;}'
  ].join('\n'),
  fragmentShader:[
   'varying vec3 ray;uniform sampler2D pano;',
   'void main(){vec3 d=normalize(ray);float a=atan(d.x,-d.z)-.176;',
   'a=mod(a+3.141593,6.283185)-3.141593;',
   'float u=.5+(a+1.067*sin(a)/(1.+1.83*(1.-cos(a))))/6.283185;',
   'float elev=asin(clamp(d.y,-1.,1.));',
   'float v=.5+.70*sin(elev-.28);',
   'float uv=clamp(v,.02,.99);vec3 sky=textureLod(pano,vec2(u,uv),.0).rgb;',
   'float seam=1.-smoothstep(.0,.024,min(1.-u,u));',
   'sky=mix(sky,textureLod(pano,vec2(1.-u,uv),.0).rgb,.5*seam);',
   'float atmos=smoothstep(.0,.23,elev);',
   'sky=mix(vec3(.188,.248,.324),sky,.58+.42*atmos);',
   'float r=length(vec2(u-.5,(v-.618)*.50));',
   'float sun=exp(-r*12.);sky*=vec3(.82,.89,1.04)*(.89+.6*sun);',
   'sky+=sky*sky*vec3(1.6,1.22,.89)*sun*1.2; sky=mix(sky,vec3(dot(sky,vec3(.3,.59,.11)))*vec3(.78,.876,1.12),.135);',
   'sky=mix(sky,vec3(.026,.04,.064),smoothstep(.94,1.04,v));',
   'gl_FragColor=vec4(sky,1.);',
   '#include <tonemapping_fragment>',
   '#include <colorspace_fragment>',
   '}'
  ].join('\n'),depthWrite:false,side:T.BackSide
 }));sky.frustumCulled=false;sky.renderOrder=-500;
 return sky
}
function sign(o){
 return decal(1408,416,(c,W,h)=>{
   c.save();c.scale(.89,1);
   c.fillStyle='#161c25';c.font='1000 424px Helvetica Neue, Arial Black, sans-serif';c.fillText(o.letter,42,368);
   c.restore();c.fillStyle='#ef5420';c.fillRect(365,74,W-365,84);
   c.fillStyle='#131a24';c.font='900 79px "PingFang SC",sans-serif';c.fillText(o.label.split('').join(' '),373,265);
   c.font='bold 46px Menlo,monospace';c.fillText('LAB  '+o.letter+'     /    0'+(o.id+1),380,342);
   for(let j=0;j<3;j++){c.save();c.translate(1206+50*j,286);c.transform(1,0,-.38,1,0,0);c.fillRect(0,0,30,52);c.restore()}
   let rng=random(1958);c.globalCompositeOperation='destination-out';
   for(let i=0;i<4600;i++){c.globalAlpha=rng()*.91;c.fillRect(rng()*W,rng()*h,rng()*4,rng()*12)}
 },{opacity:.93})
}
function crateDecal(){
 return decal(768,248,c=>{
   c.fillStyle='#17202a';c.fillRect(0,0,768,216);
   c.fillStyle='#b3bec6';c.font='bold 62px Menlo,monospace';c.fillText('U   /   04',23,82);
   c.fillStyle='#f16328';c.fillRect(27,104,121,18);c.fillStyle='#cdd9e2';
   c.font='bold 34px Menlo,monospace';c.fillText('RESEARCH SUPPLY',24,175);
   for(let j=0;j<49;j++)c.fillRect(429+j*6,36,1+j%4,107);
   c.font='25px Menlo,monospace';c.fillText('8  4693  0752  03',432,181)
 })
}
function antenna(p,m,x,y,z,h,bulk=1){
 const g=group(p,x,y,z);
 rod(g,m.black,[0,0,0],[0,h*.9,0],.13*bulk,8,.045);
 for(let i=0;i<3;i++){
  let a=i*TAU/3;
  let dx=.45*bulk*cos(a),dz=.45*bulk*sin(a);
  rod(g,m.iron,[dx,0,dz],[dx*.21,h*.93,dz*.21],.046,5,.025);
  for(let j=1;j<6;j++){
   let r=(1-j/7),h0=h*j/7;
   rod(g,m.grey,[dx*r,h0,dz*r],[-dx*(r+.14),h0-.74,-dz*(r+.14)],.023,4);
  }
 }
 rod(g,m.panel,[0,h*.73,0],[0,h,0],.04,6);
 box(g,m.red,0,h,0,.126,.191,.126);
 for(let i=1;i<4;i++)box(g,i===2?m.amber:m.white,.15,h*(.24+.15*i),0,.205,.16,.21);
 return g
}
function rail(p,m,a,b,height=1,dist=2.45,accent=true){
 const A=new V(...a),B=new V(...b),d=A.distanceTo(B),n=Math.ceil(d/dist);
 for(let j=0;j<=n;j++){
  let u=A.clone().lerp(B,j/n);
  box(p,m.iron,u.x,u.y+height*.47,u.z,.066,height*1.06,.066);
  box(p,m.black,u.x,u.y+.074,u.z,.16,.164,.162)
 }
 for(let i=1;i<4;i++){
   let h=i*height/3;
   rod(p,i===3&&accent?m.amber:m.iron,[a[0],a[1]+h,a[2]],[b[0],b[1]+h,b[2]],i===3?.046:.026,6);
 }
}
function dome(p,m,x,y,z,r){
 let q=group(p,x,y,z);
 rod(q,m.panel,[0,-1,0],[0,.5,0],r*1.04,32);
 rod(q,m.black,[0,.48,0],[0,.81,0],r*1.06,32);
 rod(q,m.amber,[0,.72,0],[0,.83,0],r*1.045,32);
 let domemat=steel(0xc6cbd4,.42,.54,tile(m.maps.ivory,4,1.2),.019);
 mesh(q,new T.SphereGeometry(r,36,15,0,TAU,0,P/2),domemat,0,.79,0);
 for(let j=0;j<8;j++){
  let a=group(q,0,.79,0);a.rotation.y=j*P/8;
  ring(a,m.iron,0,0,0,r+.03,.041,0,P,31,5);
  if(j===4)arc(a,m.grey,0,0,0,r-.06,r+.11,.01,P-.01,.45,.009,32);
 }
 ring(q,m.iron,0,.79+r*.42,0,r*.91,.046,0,TAU,42,5).rotation.x=P/2;
 for(let i=0;i<22;i++){
  const a=TAU*i/22,ox=r*1.042*sin(a),oz=r*1.042*cos(a);
  let block=box(q,m.glass,ox,.024,oz,r*.234,.421,.121);block.rotation.y=a;
  if(i%4===1)box(q,m.aqua,ox*1.014,.063,oz*1.014,.204,.13,.146).rotation.y=a;
 }
}
function laboratory(scene,m,station){
 let s=station.id?1:-1,x=station.x,g=group(scene,x,H,0),t=group(g),rand=random(73+station.id);
 let wall=steel(0xe4e7e5,.61,.18,tile(m.maps.ivory,1.3,2),.048);
 let jet=steel(0x576574,.51,.6,tile(m.maps.metal,2,2),.044);
 const lab=sign(station);
 for(let b of bays.filter(b=>b.skin===s)){
  const u=b.x-x;
  box(t,m.grey,u,-H*.5,b.z,b.w,H+.084,b.d);
  box(t,m.bolt,u,-.31,b.z,b.w+.115,.69,b.d+.119);
  box(t,wall,u,b.h/2,b.z,b.w,b.h,b.d);
  box(t,m.iron,u,.451,b.z,b.w+.113,.92,b.d+.13);
  box(t,m.black,u,8.64,b.z,b.w+.199,.46,b.d+.28);
  box(t,m.snow,u,8.95,b.z,b.w+.28,.19,b.d+.44);
  box(t,m.rust,u,5.91,b.z,b.w+.026,.47,b.d+.037);
  const v=b.f+.05;
  for(let i of [-1,1]){
    let px=u+i*(b.w*.5-.24);
    box(t,m.panel,px,4.16,v,.281,8.25,.176);
    box(t,m.grey,px,.79,v+.04,.356,1.57,.19);
    box(t,m.grey,px,7.43,v+.066,.35,1.54,.175);
  }
  if(b.kind==='bay'){
   for(let j=0;j<3;j++){
    let xx=u+(j-1)*1.32;
    box(t,m.black,xx,7.02,v,1.197,.837,.16);
    box(t,m.glass,xx,7.04,v+.079,1.09,.725,.072);
    box(t,m.iron,xx,7.04,v+.135,.057,.725,.065);
   }
   let side=u-Math.sign(u)*2.612;
   for(let z of [-9.04,-12.48,-15.16]){
    box(t,m.grey,side,2.19,z,.195,4.37,.415);
    box(t,m.amber,side,1.54,z,.259,.25,.45);
    box(t,m.aqua,side,3.63,z,.24,1.034,.135);
   }
   box(t,m.grey,u,3.06,v+.07,2.92,2.61,.24,.09);
   for(let j=0;j<11;j++)box(t,m.black,u,2.11+j*.19,v+.24,2.55,.123,.069);
   for(let z of [-9.8,-12.25,-14.79])box(t,jet,side,2.02,z,.129,3.76,1.67);
  }
 }
 box(t,wall,0,7.075,-14.05,7.72,3.45,13.1);
 box(t,m.black,0,8.86,-14.05,8,.341,13.28);
 box(t,m.snow,0,9.066,-14.05,8.06,.119,13.36);
 for(let d of [1,-1]){
  const door=group(t,0,0,d===1?-7.5:-20.6);if(d<0)door.rotation.y=P;
  box(door,wall,0,7.2,.25,8.95,4.03,.581);
  plane(door,lab,.26,7.14,.562,8.27,2.96);
  for(let i of [-1,1]){
   box(door,m.grey,i*3.649,2.24,.109,.297,4.52,.499);
   box(door,m.iron,i*3.49,2.24,.081,.192,4.39,.71);
   box(door,m.amber,i*3.44,.85,.17,.249,.254,.576);
   rod(door,m.grey,[i*3.569,4.37,.086],[i*2.793,5.239,.086],.26,6);
   for(let k of [0,1,2])box(door,m.lamp,i*3.657,1.2+k*.36,.436,.077,.27,.098);
   rod(door,m.black,[i*4.4,.01,.87],[i*4.4,1.36,.87],.122);
   rod(door,m.hot,[i*4.4,1.06,.87],[i*4.4,1.25,.87],.127);
  }
  box(door,m.black,0,5.13,.185,5.97,.29,.81);
  box(door,m.aqua,0,5.007,.631,2.95,.094,.077);
  box(door,m.grey,0,9.259,.34,9.26,.19,.93);
  box(door,m.snow,0,9.391,.34,9.32,.092,.97);
  rail(door,m,[-8.74,9.15,.2],[8.74,9.15,.2],.94,1.96);
  for(let i=0;i<56;i++){
    const x=-4.51+9*rand(),l=.17+rand()**3*.85;
    rod(door,m.snow,[x,9.31,.782],[x,9.31-l,.782],.032+rand()*.029,4,.001)
  }
 }
 for(let j=0;j<5;j++){
  box(t,jet,0,5.29,-8.6-j*2.61,7.57,.26,.36);
  box(t,m.aqua,0,5.139,-8.6-j*2.61,2.197,.07,.156);
 }
 box(t,m.grey,s*4.6,10.126,-15.25,7.52,2.16,8.53);
 box(t,m.rust,s*4.6,10.52,-15.25,7.56,.23,8.59);
 dome(t,m,s*4.6,11.19,-15.16,3.73);
 antenna(t,m,-s*6.62,9.017,-9.71,6.28,1.3);
 antenna(t,m,-s*5.27,9.02,-12.72,4.26);
 antenna(t,m,s*8.12,9.128,-9.21,9.23,1.24);
 for(let i=0;i<4;i++)box(t,m.grey,-s*2.7,9.75,-11.47-i*1.32,3.53,1.29,.961,.059);
 batch(t,true);
 glow(g,0x44f7ff,0,4.88,-6.82,6.5,1.31,.46,m.soft);
 halo(g,m.soft,0x23dfff,0,.044,-8.26,8.81,9.3,.26);
 for(let d of [-1,1])glow(g,0xff8141,3.7*d,1.46,-6.802,1.83,2.03,.52,m.soft);
 return g
}
function orrery(scene,m){
 const machine=group(scene,0,15.24,-22.9),g=group(machine),rnd=random(878);
 machine.scale.setScalar(1.29);
 const white=steel(0xeae9e7,.54,.26,tile(m.maps.ivory,.225),.042);
 const orange=steel(0xff6420,.47,.38,tile(m.maps.ivory,.236),.037);
 const edge=steel(0x686e78,.43,.62,tile(m.maps.metal,.36),.029);
 const dark=steel(0x3c454f,.38,.61,tile(m.maps.metal,.42),.029);
 const open=[[-.704,.684],[1.811,3.859]];
 for(let [a,b] of open){
  const n=Math.ceil((b-a)/.198),h=(b-a)/n;
  for(let i=0;i<n;i++){
   const l=a+i*h,r=l+h,om=(l+r)*.5;
   const side=om>P*.5?-1:1;
   const backing=group(g);backing.rotation.z=om;
   arc(g,dark,0,0,0,13.66,17.9,l+.001,r,.042+3.4,.036,6);
   arc(g,edge,0,0,.27,14.05,17.26,l+.005,r-.004,3.6,.036,6);
   arc(g,i===1||i===6?edge:white,0,0,.62,14.62,16.95,l+.005,r-.005,3.22,.037,7);
   arc(g,(i===3||i===4||i===7)?orange:white,0,0,2.26,15.43,16.17,l+.006,r-.006,.091,.013,6);
   arc(g,edge,0,0,.18,17.08,17.44,l+.003,r-.002,3.95,.026,6);
   arc(g,edge,0,0,.5,13.36,13.93,l+.004,r-.006,2.72,.028,7);
   if(i%3!==1)arc(g,dark,0,0,.41,13.17,13.51,l+.021,r-.048,2.91,.01,5);
   box(backing,m.grey,13.99,-1.21,2.109,1.16,.433,.351);
   box(backing,m.iron,14.215,-1.23,2.296,.565,.24,.133);
   for(let a of [14.96,16.57,17.26]){
    for(let b of [-1.13,1.12]){
     box(backing,m.iron,a,b,2.247,.156,.128,.073);
     box(backing,m.bolt,a,b,2.301,.071,.071,.048);
    }
   }
   for(let j=0;j<3;j++){
     const u=13.81+j*.201;
     box(backing,m.bolt,u,.14,2.04,.106,1.854,.135);
   }
   if(i%2===0){
    box(backing,m.black,17.54,-.18,1.877,.72,1.581,.562);
    box(backing,m.panel,17.83,-.23,2.13,.24,1.39,.257);
    box(backing,m.hot,17.8,.49,2.259,.154,.11,.107);
    box(backing,m.aqua,13.46,.114,1.954,.079,.98,.121);
   }
   for(let j=0;j<2;j++){
    let x=17.931+rnd()*.85;
    box(backing,m.iron,x-.43,.58*j-1.12,.343,.911,.226,1.592);
    box(backing,m.black,x,.58*j-1.12,1.04,.158,.343,.764);
   }
   if(i===0||i===n-1||i===4){
     box(backing,m.grey,13.31,.21,-.027,1.223,1.089,3.39);
     box(backing,m.black,12.71,.21,-.027,.825,.796,3.819);
     box(backing,m.amber,12.55,.21,1.95,.682,.683,.175);
     for(let j of [-1,1])rod(backing,m.iron,[11.56,.21,j*1.65],[13.8,.21,j*2.02],.124);
   }
  }
  for(let r of [13.8,16.91,18.13])ring(g,m.iron,0,0,r>16?1.79:2.08,r,.072,a-.05,b+.048,80,5);
  for(let j=0;j<3;j++){
    const dir=a<0?1:-1;
    let ang=dir>0?b:a;
    const z=j-.85,rad=14.37+j*1.081;
    let pts=[[rad*cos(ang),rad*sin(ang),z],[(rad+.36)*cos(ang+.025*dir),(rad+.47)*sin(ang+.025*dir),z-.34],[rad*cos(ang+.052*dir),rad*sin(ang+.075*dir)-1.26,z+.27],[rad*cos(ang+.091*dir),rad*sin(ang+.1*dir)-2.1-j*.47,z+.02]];
    tube(g,m.black,pts,.054,16);
  }
 }
 // The observation decks on both rim pylons.
 for(let s of [-1,1]){
  const q=group(g,14.36*s,-4.1,1.76);
  box(q,m.grey,0,0,1.07,6.16,.65,3.216);
  box(q,m.dark,0,-.044,2.71,6.18,.27,.18);
  box(q,m.aqua,-1.54*s,-.023,2.816,1.37,.098,.137);
  box(q,m.snow,0,.38,1.07,6.17,.131,3.239);
  rail(q,m,[-2.97,.36,2.58],[2.97,.36,2.58],.916,1.76);
  for(let h of [0,2])rod(q,m.iron,[0,-2.96,0],[(1.46+h*.52)*s,-.29,2.37],.127);
  antenna(q,m,2.23*s,.314,1.24,3.86,.58);
  glow(machine,0x5bedff,12.8*s,-4.08,4.62,4.84,1.38,.52,m.soft)
 }
 batch(g,true);
 return machine
}
function freight(scene,m){
 let g=group(scene),serial=crateDecal();
 let rand=random(90);
 for(let b of boxes){
  let q=group(g,b.x,b.y,b.z);
  const {h,w,d}=b;
  let shell=b.skin===1?m.amber:b.skin===2?m.panel:m.white;
  shade(q,m,0,.021,0,w*2.2,d*2.33);
  box(q,m.black,0,h*.5,0,w,h-.029,d,.072);
  box(q,shell,0,h*.51,0,w-.12,h*.883,d-.083,.069);
  for(let y of [.126,h-.162]){
   box(q,m.grey,0,y,0,w+.069,.141,d+.064,.021);
  }
  for(let i=0;i<4;i++){
    let q2=group(q),a=i%2===0?w:d,z=i%2===0?d/2:w/2;
    q2.rotation.y=i*P/2;
    box(q2,shell,0,h*.5,z,a-.425,h-.58,.079,.043);
    box(q2,m.bolt,0,h*.77,z+.038,a-.628,.026,.033);
    for(let s of [-1,1]){
     box(q2,m.bolt,s*(a*.5-.121),h*.5,z-.028,.179,h-.088,.178,.029);
     box(q2,m.iron,s*(a*.5-.136),h*.5,z+.071,.054,h*.684,.041);
     for(let y of [.207,h-.206]){
       box(q2,m.grey,s*(a*.5-.129),y,z+.068,.22,.249,.11,.016);
       box(q2,m.black,s*(a*.5-.135),y,z+.136,.074,.074,.03);
     }
     box(q2,m.iron,s*a*.239,h-.259,z+.044,.18,.321,.061,.015);
     box(q2,m.black,s*a*.239,h-.25,z+.081,.117,.089,.032);
     box(q2,m.rust,s*a*.239,h-.305,z+.103,.101,.037,.023);
    }
    plane(q2,b.skin===1?m.chev:m.blackStripe,-a*.182,h*.467,z+.046,Math.min(.714,a*.251),Math.min(.287,h*.207));
    plane(q2,serial,a*.207,h*.342,z+.051,Math.min(.726,a*.254),.211);
    if(b.skin===0)box(q2,m.rust,.076,h*.507,z+.054,.061,h-.625,.017);
  }
  box(q,m.snow,0,h+.021,0,w+.064,.097,d+.067,.048);
  for(let j=0;j<4;j++){
   const qx=(rand()-.5)*w*.89;
   rod(q,m.snow,[qx,h+.035,d*.5+.049],[qx,h-rand()*.23,d*.5+.049],.044,4,.002);
  }
 }
 for(let b of walls){
  const q=group(g,b.x,b.y,b.z),{h,w,d}=b;
  box(q,m.grey,0,(h-b.y)*.5,0,w,h+b.y,d);
  box(q,m.panel,0,h*.52,0,w+.063,h*.79,d+.063);
  box(q,m.rust,0,h*.76,0,w+.081,.223,d+.081);
  box(q,m.snow,0,h+.013,0,w+.159,.136,d+.148,.052);
  for(let j of [-1,1]){
    box(q,m.black,0,h*.51,d*.489*j,w+.15,h,.19);
    box(q,m.iron,0,h*.51,d*.504*j,w*.74,h*.72,.192);
  }
  if(b.kind==='wall'&&d>8){
    rail(q,m,[0,h,-d/2],[0,h,d/2],.93,2.82);
    for(let z of [-4,-1,2,5])box(q,m.lamp,0,h-.481,z,w+.15,.084,.57);
  }
 }
 batch(g,true);
}
function ridge(scene,m){
 const rocks=group(scene);
 const rng=random(994);
 function crag(x,y,z,w,h,d,side){
  let g=new T.IcosahedronGeometry(1,8);
  let p=g.attributes.position,uv=g.attributes.uv;
  for(let j=0;j<p.count;j++){
    let X=p.getX(j),Y=p.getY(j),Z=p.getZ(j),t=sin(X*20.7+Z*25+Y*16)+.45*sin(78.*X-67.*Z+56.*Y);
    let bx=w*X*(1+.058*t),by=h*(Y+.045*t)+Math.abs(bx)*.18,bz=Z*d*(1+.048*t);
    p.setXYZ(j,bx+side*by*.228,by,bz-.26*by);
    uv.setXY(j,.41+(side?bz:bx)/15,.52+by/18)
  }
  g.computeVertexNormals();
  let a=g.attributes.normal;
  for(let k=0;k<a.count;k++){
   let n=new V(a.getX(k),a.getY(k),a.getZ(k));
   n.lerp(new V(p.getX(k)/w,p.getY(k)/h,p.getZ(k)/d).normalize(),.80).normalize();a.setXYZ(k,n.x,n.y,n.z)
  }
  let o=mesh(rocks,g,m.cliff,x,y,z);
 }
 m.cliff=steel(0x96a5b7,.83,.06,tile(m.maps.stone,.96),.19);
 m.cliff.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 rockV; varying vec3 rockN;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n rockV=position; rockN=normal;');
  s.fragmentShader='varying vec3 rockV; varying vec3 rockN;\n'+s.fragmentShader.replace('#include <map_fragment>',[
   'vec3 n=abs(normalize(rockN));n=pow(n,vec3(3.));n/=n.x+n.y+n.z;',
   'vec3 cliff=n.x*texture2D(map,rockV.zy*.103).rgb+n.y*texture2D(map,rockV.xz*.107).rgb+n.z*texture2D(map,rockV.xy*.113).rgb;',
   'diffuseColor.rgb*=cliff;'
  ].join('\n')).replace('#include <normal_fragment_maps>',[
   '#include <normal_fragment_maps>',
   'float upness=dot(inverseTransformDirection(normal,viewMatrix), vec3(0.,1.,0.));',
   'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.51,.61,.759)*(.36+cliff*1.44),smoothstep(.26,.99,upness+cliff.r*.18)*.73);'
  ].join('\n'))
 };
 for(let v of [-1,1]){
  for(let i=0;i<20;i++){
    let x=v*(39+rng()*13),z=35-i*4.3;
    crag(x,-3,z,5+rng()*4.9,7+rng()*(i>4&&i<17?19:12),5+rng()*7,v);
  }
  for(let i=0;i<6;i++)crag(v*(26+i*6.8),-6.3,-42-rng()*6,5+rng()*7,10+rng()*9,5+rng()*5,0);
 }
 for(let j=0;j<11;j++)crag(-38+7.1*j,-2.6,45.5+rng()*7,6+rng()*7,5+rng()*11,6+rng()*5,0);
 batch(rocks);
}
function service(scene,m){
 const g=group(scene),fogLights=[],rng=random(4777);
 const railPath=(points,height,step,accent=true)=>{
  for(let j=1;j<points.length;j++){
    let a=points[j-1],b=points[j];
    rail(g,m,[a[0],ground(...a),a[1]],[b[0],ground(...b),b[1]],height,step,accent)
  }
 };
 function floorLamp(x,z){
  let y=ground(x,z);
  box(g,m.black,x,y+.37,z,.413,.74,.42,.027);
  box(g,m.panel,x,y+.551,z,.47,.193,.47,.028);
  box(g,m.hot,x,y+.753,z,.377,.198,.377,.045);
  box(g,m.lamp,x,y+.76,z,.387,.094,.387);
  box(g,m.iron,x,y+.88,z,.462,.082,.462);
  glow(scene,0xff773a,x,y+.78,z+.154,2.185,1.5,.65,m.soft);
  if(y===0)halo(scene,m.soft,0xff7229,x,y+.024,z+.271,3.233,4.744,.32);
 }
 for(let s of [-1,1]){
  railPath([[0,-29.63],[9*s,-29.63],[16*s,-29.63],[31.5*s,-29.63],[31.5*s,-7],[31.5*s,10],[31.5*s,34],[0,34]],1.12,2.3);
  railPath([[17.1*s,10],[17.1*s,-7]],1.046,2.19);
  railPath([[26.62*s,10],[26.62*s,-7]],1.046,2.19);
  for(let [x,z] of [[4.32,17.35],[16.64,10.54],[26.98,-6.66],[9.16,-16.26],[29.52,24],[30.86,-26.68]])floorLamp(s*x,z);
  // Dish support gantry behind the staging zone.
  const q=group(g,12*s,0,33.91);
  box(q,m.panel,0,2.13,.44,5.57,4.26,1.25);
  box(q,m.iron,0,4.33,.47,5.83,.261,1.46);
  box(q,m.rust,0,3.19,.321,5.71,.533,1.18);
  antenna(q,m,1.1*s,4.51,.5,9.29);
  antenna(q,m,-1.38*s,4.52,.5,5.93);
  for(let i=0;i<3;i++){
    const zz=i*.38;
    tube(g,m.rubber,[[s*27,13.07,-8.76],[s*25.1,11.02,-18.67],[s*23.2,8.67+i,-21.02],[s*17.82,12.441+i,-23.067-zz]],.055+i*.021,28);
    tube(g,m.black,[[s*34,5.5,17],[s*32.37,5.302+i*.45,6.63],[s*31.41,7.22+i*.45,-2],[s*29.884,10.19,-9.436-zz]],.067,26)
  }
  for(let i=0;i<2;i++){
   let x=i*.24;
   tube(g,m.rubber,[[s*(12+x),.074,27.9],[s*(4.72+x),.071,24.65],[s*(3.49+x),.072,20.91],[s*(4.26+x),.075,17.74],[s*(7+x),.064,16.38],[s*11.59,.102,15.95]],.064,52,7);
  }
  for(let k=0;k<8;k++){
   let z=k*5.2-20;
   box(g,m.grey,32.8*s,ground(32,z)-.14,z,2.36,.33,5.37);
  }
  antenna(g,m,7*s,0,-29,6.21,.73);
 }
 for(let i=0;i<3;i++){
  tube(g,m.black,[[-10.99,8.05+i*.58,34],[.48,5.72+i*.52,35.27],[10.79,8.18+i*.48,34]],.057,26);
 }
 const pad=group(g,0,0,-22.4);
 for(let r of [1.86,2.2,3.2]){
  ring(pad,m.iron,0,.042,0,r,.041,0,TAU,64,6).rotation.x=-P*.5;
 }
 for(let j=0;j<16;j++){
  const a=j/16*TAU;
  let o=box(pad,j%3===0?m.amber:m.grey,2.84*sin(a),.035,2.84*cos(a),.511,.061,.473);o.rotation.y=a;
 }
 batch(g,true);
}
export function installation(scene,m){
 firmament(scene,m);ridge(scene,m);
 orrery(scene,m);freight(scene,m);service(scene,m);
 stations.forEach(s=>laboratory(scene,m,s));
}
