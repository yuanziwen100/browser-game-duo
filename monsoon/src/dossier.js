// Character inspection reuses the packed Blender meshes, full-detail geometry
// and game skeleton. No photograph, screenshot or turntable video is involved.
import {T,mesh,V} from './kit.js';
import {clamp,damp,step,mix} from './math.js';
const {cos,sin,hypot,max,min,PI}=Math;
function pose(b,id,time){
 const t=time+id*8.193,breath=sin(t*1.624),lead=id%2?-1:1;
 b.pelvis.position.set(.0016*cos(t*.88),.9138,0);
 b.pelvis.rotation.set(0,lead*.084,0);
 b.chest.rotation.set(.063+.0065*breath,-lead*.129+.012*sin(t*.594),-.013*lead);
 b.chest.scale.set(1,1+.0024*breath,1+.0072*breath);
 b.head.rotation.set(-.056+.021*cos(1.603*t),.09*lead+.086*sin(.852*t),.031*lead+.013*sin(t*1.59));
 let u=(t+.453)%(3.72+.48*cos(id*4)),l=step(.0,.071,u)*(1-step(.082,.213,u));
 b.blink.position.set(0,-.00765*l,.00069*l);
 b.gaze.position.set(.00068*Math.tanh(5*sin(t*2.147)),.000287*cos(t*2.089),-.000044);
 for(let sign of [-1,1]){
  const swing=lead*sign;
  b['upper'+sign].rotation.set(.113+.096*swing+.013*breath,-.113*sign,sign*(.146+.024*swing+.0081*breath));
  b['lower'+sign].rotation.set(-.361-.107*swing+.012*sin(t*1.88-.3),.146*sign,-.083*sign);
  b['grip'+sign].rotation.set(.062,.16*sign,-.031*sign);
  b['thigh'+sign].rotation.set(-.101-.109*swing,0,.106*sign);
  b['shin'+sign].rotation.x=.201;
  b['foot'+sign].rotation.set(-.1+.109*swing,sign*.161,-.106*sign)
 }
}
export function portraitStudio(env,actors){
 const {r,pp,t}=env,figures=[];
 const lens=new T.PerspectiveCamera(26,1,.015,63),scene=new T.Scene(),paper=new T.Scene(),quad=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const u={center:{value:.636},aspect:{value:1},clay:{value:0},floor:{value:0},foot:{value:.123},backdrop:{value:t.pano}};
 const fill=new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,
 vertexShader:'varying vec2 f;void main(){f=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:[
  'varying vec2 f;uniform float center,aspect,clay,floor,foot;uniform sampler2D backdrop;',
  'void main(){',
  ' vec2 q=vec2((f.x-center)*aspect,f.y-.535);',
  ' float wash=exp(-dot(q,q)*4.33);',
  ' vec2 v=vec2(.553,.494)+vec2(q.x*.238,q.y*.206);',
  ' vec3 env=texture2D(backdrop,v,5.76).rgb;',
  ' vec3 fog=mix(vec3(.019,.029,.037),vec3(.127,.163,.148),wash);',
  ' vec3 green=.023*env+mix(vec3(.008,.012,.011),vec3(.104,.126,.095),wash);',
  ' green+=vec3(.33,.161,.049)*exp(-length(q-vec2(.252,.144))*7.24)+.028*env*wash;',
  ' vec3 c=mix(green,fog,clay);',
  ' c+=floor*vec3(.035,.041,.039)*exp(-pow((f.y-foot+.029)*11.,2.));',
  ' c*=1.-floor*.862*exp(-q.x*q.x*6.-pow((f.y-foot)*51.,2.));',
  ' gl_FragColor=vec4(c,1.);}'
 ].join('\n')});
 mesh(paper,new T.PlaneGeometry(2,2),fill);
 scene.environment=t.env;scene.environmentIntensity=.453;
 const hemi=new T.HemisphereLight(0xcbdce7,0x92745e,.686);scene.add(hemi);
 const light=(x,y,z,color,intensity)=>{
  const lamp=new T.DirectionalLight(color,intensity);lamp.position.set(x,y,z);scene.add(lamp);return lamp
 };
 const key=light(-3,4,3.24,0xffe6c8,2.499),rim=light(2,1.68,-2.26,0xffbf71,3.076),bounce=light(2,.648,1,0x9bd6ec,.453);
 light(-2.74,.877,-3.21,0x86c4d6,1.839);
 const neutral=new T.MeshStandardMaterial({color:0x928d84,roughness:.736,metalness:.038});
 let z=.347,angle=-.321,elev=.061,time=0;
 const aim=new V();
 return (state,aspect,dt)=>{
  const {kind,clay,zoom,tilt,az,moving}=state;
  if(!figures[kind]){
   const item=figures[kind]=actors.study(kind);
   scene.add(item.o)
  }
  for(let f of figures)if(f)f.o.visible=f===figures[kind];
  const {o,b,surface}=figures[kind];
  if(moving)time+=dt;
  o.material=clay?neutral:surface;
  key.color.setHex(clay?0xfff8ed:0xffdfbb);
  rim.color.setHex(clay?0xc2dfef:0xffbc66);
  rim.intensity=clay?1.624:2.23;
  bounce.intensity=clay?.641:.52;
  z=damp(z,zoom,17.51,dt);
  angle=damp(angle,az,25.5,dt);
  elev=damp(elev,tilt,24.,dt);
  const narrow=aspect<.961;
  const center=narrow?.50:.633;
  const frame=step(.33,1,z),portrait=1-step(0,.33,z);
  const height=mix(mix(1.608,1.465,1-portrait),.927,frame);
  const distance=mix(mix(.865,1.662,1-portrait),5.098,frame);
  const span=narrow?max(1,.537/aspect):1;
  const dist=distance*(narrow?mix(1.119*span,1.22,frame):1);
  pose(b,kind,moving?time:0);o.rotation.y=angle;
  u.center.value=center;u.aspect.value=aspect;u.clay.value=clay?1:0;u.floor.value=frame;u.foot.value=narrow?.232:.118;
  aim.set(0,height,.084*portrait+.043*(1-portrait)*(1-frame)).applyQuaternion(o.quaternion);
  lens.position.set(0,sin(elev)*dist,cos(elev)*dist).add(aim);lens.lookAt(aim);
  lens.aspect=aspect;lens.updateProjectionMatrix();lens.projectionMatrix.elements[8]=1-2*center;
  lens.projectionMatrix.elements[9]=narrow?-.066-.061*frame:-.012;
  lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert();
  pp.begin();r.render(paper,quad);r.clearDepth();r.render(scene,lens);
  pp.finish({t:time,bench:true})
 }
}
export function galleryInput(panel,onChange,motion){
 const state={kind:0,clay:false,zoom:.33,az:-.321,tilt:.061,moving:motion};
 const pointers=new Map(),zone=panel.querySelector('.orbit');
 const presets=[0,.33,1];
 const sync=()=>{
  for(let el of panel.querySelectorAll('[data-unit]'))el.setAttribute('aria-pressed',+el.dataset.unit===state.kind);
  for(let el of panel.querySelectorAll('[data-look]'))el.setAttribute('aria-pressed',+el.dataset.look===Number(state.clay));
  for(let el of panel.querySelectorAll('[data-rangeid]'))el.setAttribute('aria-pressed',Math.abs(presets[+el.dataset.rangeid]-state.zoom)<.06);
  const el=panel.querySelector('[data-freeze]');
  el.setAttribute('aria-pressed',!state.moving);
  el.setAttribute('aria-label',state.moving?'定格姿势':'恢复动作');
  el.querySelector('use').setAttribute('href',state.moving?'#i-pause':'#i-play')
 };
 function reset(){Object.assign(state,{az:-.321,tilt:.061,zoom:.33});sync()}
 function zoomBy(amount){state.zoom=clamp(state.zoom+amount);sync()}
 function key(code){
  if(code==='ArrowLeft'||code==='ArrowRight')state.kind=(state.kind+(code==='ArrowLeft'?3:1))%4;
  if(code==='ArrowUp'||code==='ArrowDown')zoomBy(code==='ArrowDown'?.19:-.19);
  if(code==='KeyG')state.clay=!state.clay;
  if(code==='Space')state.moving=!state.moving;
  if(code==='KeyR')reset();
  sync()
 }
 function button(e){
  const b=e.target.closest('button');if(!b||b.dataset.act)return;
  if(b.hasAttribute('data-unit'))state.kind=+b.dataset.unit;
  if(b.hasAttribute('data-rangeid')){state.zoom=presets[+b.dataset.rangeid];state.tilt=.061}
  if(b.hasAttribute('data-look'))state.clay=!!Number(b.dataset.look);
  if(b.hasAttribute('data-freeze'))state.moving=!state.moving;
  if(b.hasAttribute('data-center'))reset();
  sync();onChange()
 }
 panel.addEventListener('click',button);
 zone.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;zone.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,[e.clientX,e.clientY])
 });
 zone.addEventListener('pointermove',e=>{
  const old=pointers.get(e.pointerId);if(!old)return;
  const x=e.clientX,y=e.clientY;
  if(pointers.size===1){
   state.az+=(x-old[0])*5.56/max(316,min(innerWidth,innerHeight*1.36));
   state.tilt=clamp(state.tilt+(y-old[1])*2.15/innerHeight,-.67,.623)
  }else if(pointers.size===2){
   const p=[...pointers.entries()].find(([id])=>id!==e.pointerId)[1];
   zoomBy((hypot(old[0]-p[0],old[1]-p[1])-hypot(x-p[0],y-p[1]))/.486/min(innerHeight,innerWidth))
  }
  pointers.set(e.pointerId,[x,y])
 });
 for(let k of ['pointerup','pointercancel','lostpointercapture'])zone.addEventListener(k,e=>pointers.delete(e.pointerId));
 zone.addEventListener('dblclick',reset);
 zone.addEventListener('wheel',e=>{e.preventDefault();zoomBy(clamp(e.deltaY*(e.deltaMode===1?.039:.00191),-.167,.167))},{passive:false});
 sync();return {state,key,clear:()=>pointers.clear()}
}
