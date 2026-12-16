import {T,V,P,TAU,mesh,group,box,rod,tube,steel,tile,batch,shade,plane,plate,ink,halo,glow,egg,paint,decal,form,ring} from './kit.js';
import {random} from './math.js';
export function motorboat(scene,m){
 const craft=group(scene),a=group(craft);
 form(a,m.jeep,[[0,-.37,0,2.63,.79],[0,-.096,0,3.07,1.03],[.137,.328,0,3.27,1.194],[.26,.538,0,3.36,1.24]],25,.52);
 form(a,m.rubber,[[.24,.393,0,3.36,1.24],[.3,.529,0,3.416,1.267],[.28,.582,0,3.405,1.258]],25,.52);
 box(a,m.board,0,.579,0,5.89,.06,2.11);
 for(let s of [-1,1]){
  tube(a,m.green,[[-3.02,.554,.86*s],[-2.3,.537,1.183*s],[.6,.533,1.242*s],[2.33,.612,1.176*s],[3.38,.792,.59*s],[3.61,.87,0]],.129,16,9);
  tube(a,m.steeltube,[[1.68,.613,1.113*s],[1.95,1.061,1.101*s],[3.07,1.16,.773*s],[3.46,1.2,0]],.032,9,6);
  for(let i=0;i<3;i++){
   let x=-2.19+i*1.76;rod(a,m.iron,[x,.512,s*.945],[x,2.317,s*.989],.041);
   rod(a,m.black,[x,.622,s*.852],[x-.146,2.317,s*.998],.021);
   box(a,m.pad,x+.164,.726,s*.483,.489,.266,.854,.061);
   ring(a,m.rubber,x,.375,s*1.271,.267,.092,0,TAU,21,7);
   rod(a,m.hessian,[x,.474,s*1.354],[x,.709,s*1.166],.022);
   box(a,m.jeep,x,.642,s*1.199,.12,.191,.073)
  }
  box(a,m.olive,-.37,2.384,s*.528,4.08,.103,1.15).rotation.x=s*.136;
  box(a,m.jeep,-.33,2.314,s*1.084,4.19,.145,.069);
  box(a,m.black,-3.16,.573,.544*s,.457,.775,.473,.075);
  box(a,m.iron,-3.27,.888,s*.541,.545,.223,.515,.042);
  rod(a,m.black,[-3.25,-.405,.54*s],[-3.24,.551,.54*s],.094);
  box(a,m.lamp,1.631,2.322,.88*s,.118,.097,.093)
 }
 box(a,m.jeep,1.29,1,.56,.371,.87,.734);
 const wheel=group(a,1.065,1.452,.545);wheel.rotation.y=P*.5;wheel.rotation.x=-.09;
 ring(wheel,m.black,0,0,0,.168,.017,0,TAU,29,8);
 for(let i of [0,P,P*1.5])rod(wheel,m.iron,[0,0,0],[.155*Math.cos(i),.155*Math.sin(i),0],.013,7);
 rod(wheel,m.rubber,[0,0,-.015],[0,0,.196],.037,12);
 for(let sign of [-1,1]){
  rod(a,m.jeep,[1.38,1.26,.56+.344*sign],[1.312,1.81,.56+.355*sign],.021);
  rod(a,m.steeltube,[-3.032,.79,.567*sign],[-2.961,.569,.563*sign],.047);
  box(a,m.iron,-3.517,.971,.544*sign,.076,.028,.374,.009);
  for(let i=0;i<5;i++)box(a,m.black,-3.531,.828-i*.031,.544*sign,.029,.016,.319,.003)
 }
 box(a,m.warn,1.144,1.44,.272,.067,.041,.094,.009);
 box(a,m.jeep,1.31,1.799,.561,.045,.037,.755,.006);
 box(a,m.glass,1.36,1.56,.56,.061,.408,.698).rotation.z=.176;
 box(a,m.case,-2.417,.828,.375,.75,.481,.497);
 box(a,m.iron,-2.076,2.509,0,.068,.771,.069);
 rod(a,m.black,[-2.045,2.591,0],[-2.489,4.498,0],.018);
 box(a,m.warn,-2.105,2.931,0,.127,.161,.145);
 box(a,m.pad,2.56,.652,0,.916,.28,1.38,.082);
 batch(a);
 // Foam flecks over the moving bow wave. Each follows a short arc before landing.
 const rnd=random(9553),seeds=[],count=429,bf=new T.BufferGeometry();
 const pos=new T.BufferAttribute(new Float32Array(count*3),3);
 for(let i=0;i<count;i++){
   const aft=i%3===0;
   seeds.push([rnd(),rnd()+1.29,(aft?-3.21:2.16)-rnd()*(aft?.29:4.49),i%2?1:-1,
    aft?.55+.83*rnd():1.08+rnd()*.143,.17+rnd()*.68,.081+.218*rnd()**2])
 }
 bf.setAttribute('position',pos);
 const spritz=new T.Points(bf,new T.PointsMaterial({size:.031,color:0xffedd2,transparent:true,opacity:.6,map:m.soft,depthWrite:false}));
 spritz.frustumCulled=false;spritz.layers.set(1);craft.add(spritz);
 craft.userData.travel=t=>{
   const speed=Math.min(1,Math.abs(craft.position.x)*.68);
   spritz.visible=speed>.04;
   if(!spritz.visible)return;
   spritz.material.opacity=speed*.714;
   for(let i=0;i<count;i++){
    let [phase,v,x,s,z,spread,h]=seeds[i],f=(t*v+phase)%1;
    pos.setXYZ(i,x-f*1.48,4*f*(1-f)*h*speed-.045,s*(z+spread*f))
   }
   pos.needsUpdate=true
 };
 return craft
}
