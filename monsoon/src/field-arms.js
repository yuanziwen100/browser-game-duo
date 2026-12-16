// Gloves in the same local space as the held object. Bake the two postures of
// the open hand only once, then interpolate the vertex positions on release.
import {T,V,TAU,group,mesh,tube,box,egg,form,batch} from './kit.js';
import {mix} from './math.js';
const {cos,sin}=Math;

function finger(root,m,points,r,bind,id){
 // The last rings close the tip, and the wider rings follow the knuckles.
 const path=new T.CatmullRomCurve3(points.map(p=>new V(...p)));
 const profile=[1.06,1.08,1.065,1.04,1.035,1.06,1.01,.94,.915,.97,1,.96,.935,.965,.952,.942,.934,.916,.781,.008];
 const n=profile.length-1,k=12,frames=path.computeFrenetFrames(n,false);
 // Align each cross-section to its previous tangent. Independent Frenet
 // frames can differ by half a turn and collapse the fingers during release.
 if(bind){
  const rest=bind[id];
  if(!rest)bind[id]=frames;
  else{
   const q=new T.Quaternion();
   for(let i=0;i<=n;i++){
    q.setFromUnitVectors(rest.tangents[i],frames.tangents[i]);
    frames.normals[i].copy(rest.normals[i]).applyQuaternion(q);
    frames.binormals[i].copy(rest.binormals[i]).applyQuaternion(q)
   }
  }
 }
 const point=new V(),pos=new V();
 for(const [mat,first,last,width] of [[m.palm,0,n,1],[m.suede,1,5,1.013],[m.pad,8,9,1.012],[m.pad,14,n,1.018]]){
  const xyz=[],idx=[],uv=[];
  for(let i=first;i<=last;i++){
   path.getPointAt(i===n-1?.985:i/n,point);
   for(let j=0;j<=k;j++){
    const a=j*TAU/k,rad=r*profile[i]*width;
    pos.copy(point).addScaledVector(frames.normals[i],rad*cos(a)).addScaledVector(frames.binormals[i],rad*sin(a)*.969);
    xyz.push(pos.x,pos.y,pos.z);uv.push(j/k,i/n);
    const u=(i-first)*(k+1)+j;
    if(i<last&&j<k)idx.push(u,u+1,u+k+1,u+1,u+k+2,u+k+1)
   }
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geom.setIndex(idx);geom.computeVertexNormals();mesh(root,geom,mat)
 }
}

function cup(m,open,bind){
 const hand=group(null);
 // Palm, heel, thumb pad and the web below the first finger.
 egg(hand,m.palm,.057,-.045,-.016,.037,.066,.035,22,14).rotation.z=-.13;
 egg(hand,m.palm,.057,-.075,.012,.046,.042,.045,20,12).rotation.y=-.43;
 egg(hand,m.palm,.013,-.071,.022,.048,.031,.029,20,12).rotation.z=-.33;
 egg(hand,m.palm,open?.032:.048,open?-.042:-.055,-.013,open?.059:.032,.05,.037,22,12).rotation.z=-.34;
 egg(hand,m.pad,.054,-.086,.024,.043,.021,.034,18,10).rotation.y=-.2;
 egg(hand,m.suede,.053,-.084,.041,.034,.019,.021,16,10).rotation.y=.27;
 tube(hand,m.seam,[[.02,-.075,.047],[.037,-.073,.057],[.064,-.075,.057],[.081,-.081,.047]],.0011,12,5);
 const angles=[.43,.067,-.287,-.624];
 for(let i=0;i<4;i++){
  const a=angles[i],c=cos(a),s=sin(a),r=[.0124,.0127,.0121,.0111][i];
  const base=open?[.015+.021*i,-.033-.008*i,-.008]:[.057-.001*i,-.014-.0175*i,-.028];
  const mid=[.074*c,.067*s-.005,-.024];
  const end=[.040,.036,.042,.047][i];
  const path=open?
   [base,[.005+.025*i,-.012-.007*i,-.024],[-.007+.032*i,.012-.005*i,-.041],[-.014+.037*i,.039-.009*i,-.058],[-.019+.044*i,[.065,.071,.055,.03][i],-.068+.005*i]]:
   [base,mid,[.077*c,.077*s,.004],[.071*c,.074*s,.025],[.058*c,.064*s,.0335],[end*c,(end+.014)*s,.035]];
  finger(hand,m,path,r,bind,i)
 }
 finger(hand,m,open?
  [[.037,-.077,.032],[.009,-.067,.04],[-.026,-.055,.039],[-.049,-.039,.034],[-.062,-.021,.018],[-.069,-.009,.008]]:
  [[.04,-.077,.032],[.01,-.069,.038],[-.019,-.057,.041],[-.034,-.043,.044],[-.042,-.028,.04],[-.043,-.015,.036]],.0162,bind,4);
 return batch(hand)
}

function fist(m){
 const hand=group(null);
 egg(hand,m.palm,.036,-.007,.003,.031,.057,.046,22,14).rotation.x=-.194;
 egg(hand,m.palm,.027,-.019,.044,.042,.044,.037,22,14).rotation.y=-.33;
 egg(hand,m.pad,.046,-.002,.001,.024,.045,.035,18,12).rotation.x=.145;
 egg(hand,m.suede,.047,-.003,.026,.023,.043,.028,18,12).rotation.x=.3;
 for(let i=0;i<4;i++){
  const y=.037-i*.0236,r=.01255-.00054*i;
  const points=[[.045,y-.003,.002],[.034,y,-.024],[.015,y+.001,-.032],[-.014,y-.001,-.031],[-.029,y-.005,-.01],[-.029,y-.003,.007],[-.016+.003*i,y-.004,.024-.002*i]];
  finger(hand,m,points,r);
  egg(hand,m.pad,.045,y,-.017,.013,r*.922,.022,12,8).rotation.y=.47
 }
 // The thumb sits across the flexed index finger. A curved seam follows
 // the thenar pad back towards the wrist instead of ending at the grip.
 egg(hand,m.palm,.007,.003,.041,.036,.04,.024,18,12).rotation.z=.41;
 finger(hand,m,[[.031,-.016,.053],[.003,.005,.048],[-.019,.02,.037],[-.038,.028,.02],[-.042,.028,-.002],[-.037,.025,-.02]],.016);
 tube(hand,m.seam,[[.031,-.025,.057],[.016,-.011,.064],[.001,.003,.064],[-.012,.013,.06],[-.021,.023,.05]],.0008,12,5);
 return batch(hand)
}

function sleeve(root,m){
 const arm=group(root);
 const folds=[[-.037,.029],[-.024,.041],[-.009,.043],[.022,.04],[.036,.039],[.041,.043],[.048,.046],[.055,.044],[.065,.050],[.077,.049],[.088,.056],[.098,.054],[.108,.05],[.113,.056],[.129,.064],[.145,.062],[.163,.058],[.172,.063],[.183,.068],[.206,.066],[.216,.062],[.224,.065],[.232,.072],[.254,.069],[.28,.071],[.302,.076],[.36,.078],[.42,.079],[.49,.086],[.58,.081],[.68,.083],[.78,.092]];
 form(arm,m.sleeve,folds.map(([y,r],i)=>[.002*cos(i*.5),y,.002*sin(i*.56),r,r*1.064,.19*cos(i*.39)]),22,.94,.057);
 const band=(material,base,top,r)=>form(arm,material,[[0,base,0,r-.002,r],[0,base+.001,0,r,r+.002],[0,top-.001,0,r+.001,r+.003],[0,top,0,r,r+.002]],22,.87,.018);
 band(m.palm,-.032,.05,.043);band(m.pad,-.013,.029,.046);band(m.webbing,-.008,.022,.048);
 band(m.pad,.039,.049,.044);band(m.suede,.05,.061,.046);band(m.webbing,.067,.081,.051);
 for(let side of [-1,1]){
  box(arm,m.pad,side*.048,.008,0,.006,.027,.05,.002);
  box(arm,m.suede,side*.051,.006,0,.004,.019,.036,.0015);
  for(let j=-1;j<=1;j++)box(arm,m.seam,side*.053,.006+.004*j,0,.002,.001,.029)
 }
 return batch(arm)
}

export function fieldArms(root,grip,m){
 const bind=[],curled=cup(m,false,bind),spread=cup(m,true,bind),closed=fist(m),arm=sleeve(root,m);
 for(const mesh of curled.children){
  const open=spread.children.find(o=>o.material===mesh.material).geometry;
  for(const name of ['position','normal'])mesh.geometry.morphAttributes[name]=[open.getAttribute(name)];
  mesh.updateMorphTargets();open.dispose()
 }
 grip.add(curled,closed);
 const elbow=new V(),line=new V(),up=new V(0,1,0);
 return (baton,open,breadth)=>{
  closed.visible=baton;curled.visible=!baton;
  if(!baton)for(const o of curled.children)o.morphTargetInfluences[0]=open;
  const wrist=arm.position;
  if(baton)wrist.set(.049,-.039,.064);
  else wrist.set(.069,-.092,.025);
  wrist.applyQuaternion(grip.quaternion).add(grip.position);
  elbow.set(.393*breadth,-.351,.14);
  line.copy(elbow).sub(wrist);
  arm.quaternion.setFromUnitVectors(up,line.normalize());
  arm.rotateY(mix(.14,-.49,open))
 }
}
