// Static drawing tools for Greywater. World-space UVs keep neighbouring
// façades to the same scale. A surface finish is submitted only once.
import {T,TAU,V,mesh,paint,tile} from './kit.js';
import {random} from './math.js';
import {sites,streets} from './harbor-layout.js';
const {sin,cos,floor}=Math;
const unit=[0,0,1,1];
export const REFLECTION=5;

function signage(){
 const lookup={},r=random(6714),labels=[];
 function add(key,draw){labels.push([key,draw])}
 const text=(c,str,x,y,w,h,weight=800)=>{
  c.font=weight+' '+h+'px "Arial Black","PingFang SC","Microsoft YaHei",sans-serif';
  c.textAlign='center';c.textBaseline='middle';c.fillText(str,x,y,w)
 };
 function arrow(c,x,y,k,dir){
  c.save();c.translate(x,y);c.scale(dir*k,k);
  c.beginPath();c.moveTo(0,-14);c.lineTo(46,-14);c.lineTo(46,-39);c.lineTo(95,0);
  c.lineTo(46,39);c.lineTo(46,14);c.lineTo(0,14);c.fill();c.restore()
 }
 function stencil(c,letter,x,y,h,ink){
  c.save();c.fillStyle=ink;text(c,letter,x,y,h*.84,h,950);
  c.globalCompositeOperation='destination-out';c.fillRect(x-h*.012,y-h*.48,h*.023,h*.94);c.restore()
 }
 for(let site of sites){
  const {code,color,name}=site;
  add(code,c=>{
   stencil(c,code,256,139,294,color)
  });
  add('route'+code,c=>{
   c.fillStyle=code==='A'?'#582e13':'#06373c';c.fillRect(0,9,512,238);
   c.strokeStyle=color;c.lineWidth=7;c.strokeRect(10,19,492,218);
   stencil(c,code,257,119,202,color);
   c.fillStyle=color;text(c,name,256,212,192,30)
  });
  for(let dir of [-1,1])add(code+dir,c=>{
   stencil(c,code,256-dir*104,138,275,color);
   c.fillStyle=color;arrow(c,256+dir*22,126,2.11,dir)
  })
 }
 const signs=[
  ['customs','灰 渡 港','GREYWATER  /  CUSTOMS'],
  ['quay','河 口 船 务','ESTUARY   •   FERRIES'],
  ['warehouse','保 税 货 仓','BONDED  FREIGHT   08'],
  ['transit','港 区 车 站','QUAYSIDE   /   TRANSIT'],
  ['power','泵 站','HYDRAULICS    16'],
  ['office','船 检 处','PORT   AUTHORITY'],
  ['store','海 风 商 行','HARBOUR   TRADING'],
  ['hotel','白 鹭 旅 店','THE   EGRET    INN'],
  ['tea','榕 荫 茶 室','BANYAN   TEAHOUSE']
 ];
 const streetEN=['SOUTH QUAY','NORTH QUAY','EAST PARADE','TOWER CUT','CENTRAL GATE','COURTYARD','CARGO HALL','WEST ALLEY','THE SLUICE'];
 streets.forEach((s,i)=>signs.push(['street'+i,s.name,streetEN[i]]));
 signs.forEach(([key,cn,en],i)=>add(key,c=>{
  c.fillStyle=['#10474d','#194454','#6c3322','#254e48'][i%4];c.fillRect(0,0,512,256);
  const metal='#ddb77b';c.strokeStyle=metal;c.lineWidth=6;c.strokeRect(10,10,492,236);c.lineWidth=2;c.strokeRect(19,19,474,218);
  c.save();c.translate(256,103);c.scale(.67,1.04);
  c.fillStyle='#ffebc4';text(c,cn,0,0,548,92,850);
  c.fillStyle=metal;text(c,en,0,87,537,37,800);c.restore();
  for(const dir of [-1,1]){
   c.fillRect(dir===1?411:44,99,57,4);
   c.beginPath();c.arc(256+dir*153,101,6,0,TAU);c.fill()
  }
  for(const x of [32,480])for(const y of [32,224]){c.beginPath();c.arc(x,y,4,0,TAU);c.fill()}
 }));
 add('freight',c=>{
  c.fillStyle='#f6dfb8';c.fillRect(0,0,512,256);c.fillStyle='#292b29';
  text(c,'GW  407   /   5',256,53,454,65);
  for(let i=30;i<483;i+=5+floor(r()*7))c.fillRect(i,96,2+floor(r()*5),86);
  text(c,'CHECKED     G • W     TRANSIT',256,215,451,30)
 });
 add('port',c=>{
  c.fillStyle='#ecd2a2';text(c,'GREYWATER',256,126,476,103);
  for(let i=0;i<3;i++)c.fillRect(27,184+i*13,458,4)
 });
 add('arrow',c=>{c.fillStyle='#fff';arrow(c,28,128,4.75,1)});
 add('stripes',c=>{
  c.fillStyle='#f5bf4d';c.fillRect(0,0,512,256);c.fillStyle='#201f1f';
  for(let i=-3;i<8;i++){
   c.beginPath();c.moveTo(i*120,256);c.lineTo(i*120+61,256);c.lineTo(i*120+188,0);c.lineTo(i*120+127,0);c.fill()
  }
 });
 const map=paint(2048,2048,c=>{
  labels.forEach(([key,draw],i)=>{
   const x=i%4*512,y=floor(i/4)*256;
   c.save();c.translate(x+5,y+5);c.scale(502/512,246/256);
   c.beginPath();c.rect(0,0,512,256);c.clip();draw(c);
   c.globalCompositeOperation='destination-out';
   for(let j=0;j<970;j++){
    c.globalAlpha=.18+r()*.56;c.fillRect(r()*511,r()*255,.5+r()*5,.53+r()*2)
   }
   c.restore();lookup[key]=[(x+5)/2048,1-(y+251)/2048,(x+507)/2048,1-(y+5)/2048]
  })
 });
 return {map,lookup}
}
function finishes(m){
 const maps=m.maps,{map,lookup}=signage(),tex=(name,rough=.67,metal=.04,bump=.025,light=1)=>{
  const pic=tile(maps[name]),color=new T.Color(0xffffff).multiplyScalar(light);
  return new T.MeshStandardMaterial({map:pic,color,bumpMap:pic,bumpScale:bump,roughness:rough,metalness:metal,vertexColors:true})
 };
 const basic=opts=>new T.MeshBasicMaterial({vertexColors:true,...opts});
 const lit=(roughness,metalness)=>new T.MeshStandardMaterial({roughness,metalness,vertexColors:true});
 const materials={
  stone:tex('stone',.73,.02,.039,2.68),wood:tex('board',.58,.047,.027,2.15),
  tin:tex('tin',.46,.41,.028,1.65),cargo:tex('cargo',.62,.06,.018,1.27),
  case:tex('case',.5,.21,.02,1.57),shutter:tex('shutters',.54,.06,.016,1.86),
  door:tex('door',.51,.07,.019,1.69),cloth:tex('canvas',.76,.03,.019,1.92),
  metal:lit(.38,.57),paint:lit(.57,.08),
  glass:new T.MeshStandardMaterial({roughness:.19,metalness:.47,vertexColors:true,envMapIntensity:1.36}),
  light:basic({color:new T.Color(2.88,2.3,1.74)}),
  sign:basic({map,alphaTest:.37,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),
  wash:basic({map:m.soft,transparent:true,depthWrite:false,opacity:.57,blending:T.AdditiveBlending,side:T.DoubleSide}),
  shade:basic({map:m.soft,transparent:true,depthWrite:false,opacity:.86,polygonOffset:true,polygonOffsetFactor:-1}),
  stoneHill:tex('rock',.93,.01,.61,1.09)
 };
 materials.stone.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   vec2 plasterUV=vMapUv+.057*texture2D(map,vMapUv*.79+.43).rb;
   vec3 flecks=mix(texture2D(map,plasterUV).rgb,texture2D(map,vMapUv*1.57+1.427).rgb,.31);
   diffuseColor.rgb*=mix(flecks,vec3(.273,.263,.244),.43);`)
 };
 materials.wash.forceSinglePass=true;
 for(let k of ['palm','hedge','tuft','fern','oak','rubber']){
  materials[k]=new T.MeshLambertMaterial({map:maps[k]||maps.leaf,vertexColors:true,alphaTest:.4,side:T.DoubleSide,shadowSide:T.DoubleSide})
 }
 return {materials,lookup}
}
export function directional(f,x,y,n,key,w,h){
 const gold=key[0]==='A',edge=gold?0xb58545:0x368889;
 f.box('stone',gold?0x63513b:0x3d5756,x,y,n-.063,w+.116,h+.11,.121,1.41);
 f.label(key,x,y,n,w,h);
 for(let s of [-1,1]){
  f.box('metal',edge,x,y+s*(h*.5+.028),n+.007,w+.124,.046,.043);
  f.box('metal',edge,x+s*(w*.5+.035),y,n+.007,.041,h+.105,.043);
  for(let side of [-1,1])f.box('metal',0xe1c196,x+side*(w*.5-.076),y+s*(h*.5-.076),n+.004,.047,.047,.021)
 }
}
const cached=new Map();
function rgb(c){
 if(c?.isColor)return c;
 let color=cached.get(c);if(!color)cached.set(c,color=new T.Color(c));return color
}
export function tint(c,s){return rgb(c).clone().multiplyScalar(s)}
function quad(stream,tint,a,b,c,d,uv=unit,lower=1,upper=1){
 const {pos,col,tex,indices}=stream,i=pos.length/3;
 pos.push(...a,...b,...c,...d);
 const {r,g,b:blue}=rgb(tint);
 for(let v of [lower,lower,upper,upper])col.push(r*v,g*v,blue*v);
 if(uv.length===8)tex.push(...uv);
 else{const [u0,v0,u1,v1]=uv;tex.push(u0,v0,u1,v0,u1,v1,u0,v1)}
 indices.push(i,i+1,i+2,i,i+2,i+3)
}
// Each frame has +U to the viewer's right and +N towards the street.
export function workshop(parent,m){
 const bins={},rng=random(20261108),{materials,lookup}=finishes(m);
 function stream(key){return bins[key]??={pos:[],col:[],tex:[],indices:[]}}
 function frame(x=0,z=0,yaw=0){
  const c=cos(yaw),s=sin(yaw);
  const pt=(u,y,n)=>[x+c*u+s*n,y,z-s*u+c*n];
  const sub=(u,n,angle=0)=>frame(x+c*u+s*n,z-s*u+c*n,yaw+angle);
  const panel=(mat,color,u,y,n,w,h,uv=unit,l=1,a=1)=>{
   const left=u-w/2,right=u+w/2,bottom=y-h/2,top=y+h/2;
   quad(stream(mat),color,pt(left,bottom,n),pt(right,bottom,n),pt(right,top,n),pt(left,top,n),uv,l,a)
  };
  const flat=(mat,color,u,y,n,w,d,uv=unit)=>{
   const left=u-w/2,right=u+w/2,front=n+d/2,back=n-d/2;
   quad(stream(mat),color,pt(left,y,front),pt(right,y,front),pt(right,y,back),pt(left,y,back),uv)
  };
  const label=(key,u,y,n,w,h,col=0xffffff)=>panel('sign',col,u,y,n,w,h,lookup[key]);
  const glyph=(key,u,y,n,w,d,col=0xffffff)=>flat('sign',col,u,y,n,w,d,lookup[key]);
  function box(mat,color,u,y,n,w,h,d,scale=0,shade=1){
   const a=u-w/2,b=u+w/2,j=y-h/2,k=y+h/2,F=n+d/2,B=n-d/2;
   const a0=pt(a,j,F),b0=pt(b,j,F),a1=pt(a,k,F),b1=pt(b,k,F);
   const d0=pt(a,j,B),c0=pt(b,j,B),d1=pt(a,k,B),c1=pt(b,k,B);
   const g=stream(mat),front=scale?[0,0,w/scale,h/scale]:unit;
   const side=scale?[0,0,d/scale,h/scale]:unit,top=scale?[0,0,w/scale,d/scale]:unit;
   quad(g,color,a0,b0,b1,a1,front,shade);quad(g,color,c0,d0,d1,c1,front,shade);
   quad(g,color,b0,c0,c1,b1,side,shade);quad(g,color,d0,a0,a1,d1,side,shade);
   quad(g,color,a1,b1,c1,d1,top);quad(g,color,d0,c0,b0,a0,top,shade,shade)
  }
  function pole(mat,color,from,to,r,n=6,r2=r,closed=false){
   const g=stream(mat),a=new V(...pt(...from)),b=new V(...pt(...to)),axis=b.clone().sub(a).normalize();
   const right=new V().crossVectors(axis,Math.abs(axis.y)>.9?new V(0,0,1):new V(0,1,0)).normalize();
   const up=new V().crossVectors(axis,right),v=new V();
   const p=a.toArray(),q=b.toArray();
   let c,d;
   for(let i=0;i<=n;i++){
    v.copy(right).multiplyScalar(cos(i*TAU/n)).addScaledVector(up,sin(i*TAU/n));
    const e=[a.x+r*v.x,a.y+r*v.y,a.z+r*v.z],f=[b.x+r2*v.x,b.y+r2*v.y,b.z+r2*v.z];
    if(i>0){
     quad(g,color,c,e,f,d,[(i-1)/n,0,i/n,1]);
     if(closed){quad(g,color,p,e,c,p);quad(g,color,q,d,f,q)}
    }
    c=e;d=f
   }
  }
  const sheet=(mat,col,a,b,c,d,uv=unit,lo=1,hi=1)=>quad(stream(mat),col,pt(...a),pt(...b),pt(...c),pt(...d),uv,lo,hi);
  return {pt,sub,panel,flat,box,pole,label,glyph,sheet}
 }
 const world=frame();
 function finish(){
  for(const [name,s] of Object.entries(bins)){
   const geo=new T.BufferGeometry();
   for(let [k,a,n] of [['position',s.pos,3],['uv',s.tex,2],['color',s.col,3]])geo.setAttribute(k,new T.Float32BufferAttribute(a,n));
   geo.setIndex(s.indices);
   const material=materials[name];
   if(!material.isMeshBasicMaterial)geo.computeVertexNormals();
   const o=mesh(parent,geo,material);o.name='greywater-'+name;
   if(name!=='shade'&&name!=='wash')o.layers.enable(REFLECTION);
   if(!material.isMeshBasicMaterial&&name!=='stoneHill'){
    o.castShadow=!['fern','tuft','hedge','glass','shutter','door','case','cargo'].includes(name);
    o.receiveShadow=true
   }
   delete bins[name]
  }
 }
 return {frame,world,rng,lookup,finish}
}
