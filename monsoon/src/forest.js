import {T,V,P,TAU,mesh,group,box,rod,tube,steel,tile,batch,shade} from './kit.js';
import {clamp,random,mix} from './math.js';
import {palms,solids,solidAt,stations,mods} from './layout.js';
export function forest(scene,m){
 const r=random(96524),{sin,cos,abs,max,min}=Math,pick=arr=>arr[Math.floor(r()*arr.length)];
 let time={value:0};
 const sheets={};let chunks=new Map();
 for(let key of ['palm','banana','rubber','oak','bush','grass','fern','leaf']){
  let tree=key==='rubber'||key==='oak',big=key==='palm'||key==='banana',lit=key==='grass';
  let pic=key==='grass'?m.maps.tuft||m.maps.fern:key==='bush'?m.maps.hedge||m.maps.leaf:m.maps[key];
  let mat=new T.MeshLambertMaterial({map:pic,vertexColors:true,alphaTest:tree?.33:.42,side:T.DoubleSide,shadowSide:T.DoubleSide});
  mat.onBeforeCompile=s=>{
   s.uniforms.sway=time;
   s.vertexShader='uniform float sway;\n'+s.vertexShader.replace('#include <begin_vertex>',[
    '#include <begin_vertex>',
    'float wind=sin(sway*1.37+position.z*.51+.38*position.x)+.4*cos(sway*.83+position.x*1.7);',
    'transformed.x+=wind*uv.y*(.026+.008*position.y);transformed.y+=.012*sin(position.x*2.3+sway*2.7)*uv.y;'
   ].join('\n'));
   s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',[
    'outgoingLight+=diffuseColor.rgb*vec3(.132,.167,.123);',
    '#include <opaque_fragment>'
   ].join('\n'))
  };
  sheets[key]={mat,tree,big}
 }
 function add(key,x,y,z,w,h,az,depth=0,bow=0,cup=0,amount=1,far=0){
  let {tree,big}=sheets[key],id=key+':'+far;
  if(!chunks.has(id))chunks.set(id,{key,far,xyz:[],uv:[],rgb:[],indices:[]});
  let {xyz,uv,rgb,indices}=chunks.get(id),n=xyz.length/3;
  let a=sin(az),b=cos(az),brightness=(.68+r()*.43)*amount;
  let C=new T.Color(tree?0xb3b6a9:key==='palm'?0xa89771:key==='banana'?0x9e9978:key==='bush'?0xada27b:key==='fern'?0x9e9467:0xa99d74);
  C.multiplyScalar(brightness);
  let nx=big?4:tree?2:1,ny=big?9:tree?3:2;
  let bend=big?(r()-.5)*w*.46:0,twist=(r()-.5)*.5;
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
   let v=j/ny,u=i/nx,offset=(u-.5)*w,forward=depth*v;
   let f=sin(v*P);
   let ht=y+h*v+f*bow-cup*(Math.pow(abs(2*u-1),1.53)+twist*(u-.5))*(.48+f*.52);
   let X=x+a*forward+b*(offset+bend*v*v),Z=z+b*forward-a*(offset+bend*v*v);
   xyz.push(X,ht,Z);uv.push(u,v);
   let ao=tree?.68+.38*v:big?.56+.54*v:.26+.74*Math.sqrt(v);
   rgb.push(C.r*ao,C.g*ao,C.b*ao);
   if(j<ny&&i<nx){let k=n+j*(nx+1)+i;indices.push(k,k+1,k+1+nx,k+1,k+2+nx,k+1+nx)}
  }
 }
 const trunks=group(scene),roots=group(scene),bark=steel(0x645348,.85,0,tile(m.maps.board,2,6),.062),ridge=steel(0x564330,.85,.035,tile(m.maps.rock,1,1),.051);
 function palm(x,z,h,w,dx,background=false){
  let dz=(r()-.52)*1.22,dy=0;
  let steps=background?3:9,pt=t=>[x+dx*(t+.23*sin(t*P)),dy+h*t,z+dz*t];
  for(let i=0;i<steps;i++){
    let t=i/steps,rad=w*(.57-t*.241+.17*Math.exp(-t*12));
    rod(trunks,bark,pt(t-.006),pt((i+1)/steps+.006),rad,background?7:11,rad*.941);
    if(!background&&i>0)for(let j=0;j<3;j++)rod(trunks,ridge,pt(t+.031*j),pt(t+.031*j+.004),rad*1.07,9,rad*1.13)
  }
  if(!background){
   shade(roots,m,x,.021,z,w*5,w*4);
   for(let i=0;i<7;i++){
    let az=i*.891,L=w*(1.21+1.31*r());
    tube(trunks,ridge,[[x,.89*w,z],[x+w*.71*cos(az),w*.4,z+w*.71*sin(az)],[x+L*cos(az),-.12,z+L*sin(az)]],w*(.103+r()*.09),6,6)
   }
   for(let i=0;i<11;i++){
     let q=r()*TAU,t=r()*.6,[a,b,c]=pt(t);add('leaf',a+sin(q)*w*.29,b-.18,c+cos(q)*w*.29,.41+r()*.48,.45+r()*.81,q,.16+r()*.14,0,0,.89)
   }
   for(let i=0;i<7;i++){
    let a=i*2.401;
    rod(trunks,ridge,[x+dx,h-.68,z+dz],[x+dx+.48*sin(a),h+.095,z+dz+.48*cos(a)],.125,6,.063);
   }
  }
  let count=background?10:18;
  for(let i=0;i<count;i++){
   let a=i*2.39986,x0=x+dx+.146*sin(a),z0=z+dz+.146*cos(a),f=i/count,season=.78+.44*r();
   let len=min(5.7,h*.49)*season*(1-f*.49);
   add('palm',x0,h-.62+f*.66,z0,len*(.36+r()*.14),(-.62+f*1.45)*len,a,len*(1-.26*f),len*(.24-.04*f),len*(.106+.03*r()),f<.23?.45:1.05,background?1:0)
  }
 }
 for(let a of palms)palm(...a);
 const randBush=(x,z,size,num=4,y=-.1,far=0)=>{
   let q=r()*TAU;
   for(let i=0;i<num;i++){
    let h=size*(.6+.46*r());
    add(i%2===0?'bush':'leaf',x+sin(q)*size*r()*.24,y,z+cos(q)*size*r()*.24,h*(1.03+.64*r()),h,q,h*r()*.35,h*.056,0,.82+r()*.53,far);q+=1.678;
   }
 };
 function plant(x,z,h){
  let N=8+Math.floor(3*r());
  let az=r()*TAU;
  rod(trunks,m.green,[x,-.16,z],[x+.06,h*.65,z-.04],h*.048,8,h*.027);
  for(let i=0;i<N;i++){
    let a=az+i*2.4,f=i/N,s=sin(a),c=cos(a),K=h*(.67+.34*r());
    let start=[x+.06,h*(.46+f*.2),z-.04],to=[x+.06+.13*h*s,start[1]+h*f*.23,z-.04+.13*h*c];
    rod(trunks,m.rain,start,to,h*.014,5,h*.009);
    add('banana',...to,K*.47,K*(-.29+f*1.27),a,K*(1-.53*f),K*.248,K*.082,.91+f*.26)
  }
 }
 // A receding wall of native trees, with the river kept open in the south and west.
 for(let edge=0;edge<4;edge++){
   let side=edge%2===0?1:-1,hori=edge>1;
   const place=(u,v)=>hori?[u,v*side]:[v*side,u];
   let start=[45.86,43.5,51.72,46.38][edge];
   for(let i=0;i<76;i++){
    let u=-60+i*1.65+r()*.92,v=start+r()*3.5;
    let [x,z]=place(u,v);
    if(!hori&&z>28.4&&z<49.5)continue;
    if(hori&&x<-22.69&&x>-43)continue;
    if(i%2===0)randBush(x,z,3.1+r()*2.62,2,-.79,1);
    if(i%4===0){
      let [a,b]=place(u,v+2.1),h=9.7+r()*9;
      add(i%8?'oak':'rubber',a,-1.2,b,h*1.07,h,hori?0:P/2,0,0,0,.84,1);
      add('rubber',a,-1,b,h*.92,h,r()*2.18,0,0,0,.9,1)
    }
    if(i%9===1)palm(x,z,8+r()*7,.42+r()*.23,r()*2.2-1.1,true);
    if(i%6===0){
      let [a,b]=place(u-3,v+11+r()*5);let h=14.5+r()*14;
      add(i%2?'oak':'rubber',a,-2,b,h*1.43,h,hori?0:P/2,0,0,0,.8,1)
    }
   }
 }
 for(let [x,z,h] of [[-5.83,24.34,2.42],[-3.19,24.63,.85],[5.23,23.3,1.42],[6.92,20.1,2.13],[-6.35,18.95,1.54],[-10.87,23.35,2.12],[-20.29,20.9,1.62],[-16.1,9.47,1.63],[-19.17,1.48,1.59],[-6.28,8.84,1.61],[-12.36,-4.85,1.65],[16.74,-6.3,1.38],[14.36,14.78,1.91],[22.14,22,2.12],[10.91,-2.62,1.25],[6.26,3.08,1.32],[2.97,-13.3,1.68],[-6.49,-17.84,1.77],[-12.78,25.44,1.85],[-20.2,-17.35,2.22],[21,-15.55,1.47]]){plant(x,z,h);randBush(x,z,h*.51)}
 for(let i=0;i<86;i++){
   let x=r()*64-22,z=r()*71-43;
   if(abs(x)<5||abs(x-26)<1.66||abs(z+29)<1.62||solidAt(x,0,z,.65))continue;
   if(i%5===0)plant(x,z,.89+r()*.93);else randBush(x,z,.54+.69*r())
 }
 for(let i=0;i<57;i++){
  let h=1.39+r()*2.2;
  randBush(42.81+r(),i*1.28-43,h,2);randBush(i*1.18-22,-44.17,h*.73,2);
  if(i%3===0)plant(42.79,i*1.28-43,h*.58)
 }
 for(let [x,z,h] of [[41.7,6,1.98],[25.46,17.86,2.45],[32.73,25.51,2.48],[35.18,3.16,2.3],[28.74,-5.78,1.73],[39.45,-14.37,2.7],[24.07,-22.77,1.7],[36.47,-32.81,2.5],[14.87,-36.55,2.34],[1.62,-37.3,2.06],[-9.36,-36.13,2.05],[-20.7,-38.1,2.3],[-12.46,-21.75,2.61],[21.21,-9.31,2.17],[25.67,-42.28,2.17],[29.18,18.62,1.87]]){plant(x,z,h);randBush(x,z,h*.52)}
 // Small plants, ground cover and irregular grass near obstacles.
 function tuft(x,z,h=.61,sz=1){
   let az=r()*TAU,key=pick(['leaf','fern','grass','grass','fern']);
   for(let q=0;q<2;q++)add(key,x,-.077,z,h*(.97+r()*.69),h,az+q*1.51,.084,.0,0,sz*(.72+.44*r()))
 }
 for(let [x,z] of palms)for(let i=0;i<15;i++){
   let az=r()*TAU,j=.18+r()*1.03;tuft(x+sin(az)*j,z+cos(az)*j,.231+.68*r(),.87)
 }
 for(let b of solids){
   if(['station','loot','tree','ladder','deck','rail'].includes(b.kind))continue;
   let n=(b.w+b.d)*1.9;
   for(let i=0;i<n;i++){
    let sx=r()>.5?1:-1,sz=r()>.5?1:-1,A=r()<.5;
    let x=b.x+sx*b.w*.5*(A?1:r())+r()*.29,z=b.z+sz*b.d*.5*(A?r():1)+r()*.26;
    tuft(x,z,.155+r()*.54)
   }
 }
 for(let i=0;i<2280;i++){
   let x=-21.75+r()*64.2,z=r()*72-43.5;
   if(solidAt(x,0,z,.018)||abs(x)<1.73&&r()>.12)continue;
   tuft(x,z,.075+r()**1.5*(abs(x)>4?.33:.189))
 }
 for(let s of [-1,1])for(let i=0;i<(s<0?63:104);i++){
   let x=s*(2.59+r()*(s<0?18.2:38.8));tuft(x,27.48+r()*1.31,.38+r()*.65);if(r()>.85)randBush(x,28,.55+r()*.66,3)
 }
 // Overhanging foreground at the landing.
 for(let [x,y,z,a,h] of [[-3.25,3.96,23.27,1.52,2.45],[-4.29,3.04,22.83,1.54,1.95],[-3.46,3.68,22.17,1.61,2.15],[5.28,4.44,20.83,-1.35,3.43],[5.76,5.39,20.85,-1.6,4.99]]){
   add('palm',x,y,z,h*.47,-h*.34,a,h,.14*h,.09*h,.62)
 }
 for(let i=0;i<11;i++)tuft(-2.46-r()*.7,23.68+r()*.55,.56+r()*.37,.82);
 // Broad ferns on the wet side of the landing, clear of the first patrol.
 plant(-2.47,24.11,.996);
 for(let i=0;i<12;i++){
   let f=r(),x=-2.31+.69*f,z=23.81+.92*r();
   add('fern',x,-.02,z,.68+.54*r(),.52+.48*r()-.29*f,.62-.86*r(),.225,.08,0,1.146)
 }
 for(let {key,far,xyz,uv,rgb,indices} of chunks.values()){
  let g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setIndex(indices);g.computeVertexNormals();
  let o=mesh(scene,g,sheets[key].mat);o.receiveShadow=!far;o.castShadow=!far;
  if(!far&&['grass','fern'].includes(key))o.layers.set(1)
 }
 // A single draw each for rain-darkened leaf clusters and pebbles.
 if(m.maps.litter){
   const litter=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-P*.5),
    new T.MeshLambertMaterial({map:m.maps.litter,color:0xa79784,alphaTest:.48,side:T.DoubleSide}),395);
   const gravel=new T.InstancedMesh(new T.DodecahedronGeometry(.5),new T.MeshStandardMaterial({color:0x675a4c,roughness:.35}),1640);
   const scratch=new T.Object3D(),tint=new T.Color();
   for(let entry of [litter,gravel]){
    let n=entry.count,k=0;const leaves=entry===litter;
    for(let i=0;i<n;i++){
     let x=r()*63.54-21.44,z=r()*71.5-43.03;
     if(i<n*.21){x=(r()<.5?-1:1)*(.84+2.1*r());z=28-r()*47}
     if(solidAt(x,0,z,.034)||(Math.abs(x)<.96&&r()<.69))continue;
     let w=leaves?.368+r()*.612:.029+Math.pow(r(),2.1)*.114;
     scratch.position.set(x,leaves?.009+.009*r():-.002,z);
     scratch.rotation.set(leaves?0:.56*r(),r()*TAU,leaves?0:.24*r());
     scratch.scale.set(w,leaves?1:w*(.23+.423*r()),w*(.42+.51*r()));
     scratch.updateMatrix();entry.setMatrixAt(k,scratch.matrix);
     tint.setScalar(.43+.74*r());entry.setColorAt(k++,tint)
    }
    entry.count=k;entry.receiveShadow=true;entry.layers.set(1);scene.add(entry)
   }
 }
 batch(trunks,true);batch(roots);
 return t=>time.value=t
}
