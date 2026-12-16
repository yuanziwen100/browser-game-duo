import {T} from './kit.js';
const full='varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}';
export function post(renderer){
 let hdr=renderer.extensions.has('EXT_color_buffer_float'),type=hdr?T.HalfFloatType:T.UnsignedByteType;
 const target=new T.WebGLRenderTarget(8,8,{type}),brights=new T.WebGLRenderTarget(4,4,{type,depthBuffer:false});
 const camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const vars={src:{value:target.texture},shine:{value:brights.texture},px:{value:new T.Vector2()},tick:{value:0},hurt:{value:0},boost:{value:0},flash:{value:0},cine:{value:0},focus:{value:0},colorBleed:{value:.4},bench:{value:0},sun:{value:new T.Vector2()}};
 const filter=fragmentShader=>new T.ShaderMaterial({uniforms:vars,vertexShader:full,fragmentShader,depthWrite:false,depthTest:false});
 const brightMat=filter([
   'uniform sampler2D src;uniform vec2 px;varying vec2 st;',
   'void main(){vec3 glow=vec3(0.);',
   'for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){',
   ' vec3 c=texture2D(src,st+vec2(float(i),float(j))*px*1.62).rgb;',
   ' glow+=c*smoothstep(.55,1.54,max(max(c.r,c.g),c.b));',
   '}gl_FragColor=vec4(glow/9.,1.);}'
 ].join('\n'));
 const result=filter([
  'varying vec2 st; uniform sampler2D src,shine;uniform vec2 px,sun;uniform float tick,hurt,boost,flash,cine,focus,colorBleed,bench;',
  'float hash(vec2 s){vec3 d=fract(s.xyx*0.1031);d+=dot(d,d.yzx+33.33);return fract((d.x+d.y)*d.z);}',
  'void main(){',
  'vec2 v=st-.5;float r=dot(v,v);float edge=smoothstep(.024,.395,r);',
  'vec3 c=texture2D(src,st).rgb;',
  'vec2 grav=vec2(px.x/px.y,1.);',
  'float amt=edge*(.058*boost+.016*hurt+.007*focus);',
  'if(amt>.001){c+=texture2D(src,st-v*amt*.28).rgb+texture2D(src,st-v*amt*.65).rgb+texture2D(src,st-v*amt).rgb;c*=.25;}',
  'vec3 aura=vec3(0.);',
  'for(int i=0;i<13;i++){float n=float(i);vec2 dir=vec2(cos(n*2.40),sin(n*2.4));',
  'aura+=texture2D(shine,st+dir*px*(2.+n*1.69)).rgb;',
  '}',
  'c+=aura*colorBleed/13.;',
  'float ratio=px.y/px.x;',
  'if(sun.x>=0.&&sun.y>0.&&sun.x<1.&&sun.y<1.&&bench<.5){',
  ' vec2 to=(st-sun)*vec2(ratio,1.);float d=length(to);vec2 u=(sun-.5)*vec2(ratio,1.);',
  ' float val=texture2D(src,sun+vec2(.0,.043)).r+texture2D(src,sun-vec2(.0,.047)).r;',
  ' float bright=smoothstep(.51,1.97,val);',
  ' vec3 amber=vec3(1.,.384,.063);',
  ' c+=amber*exp(-d*7.82)*(.057+.098*cine)*bright;',
  ' c+=amber*(.116+.121*cine)*exp(-abs(to.y)*267.-abs(to.x)*6.)*bright;',
  ' c+=bright*vec3(.82,.31,.12)*(.025+.054*cine)*pow(max(0.,1.-length(to+u*1.62)/.107),2.);',
  ' c+=bright*vec3(.09,.25,.31)*(.087+.061*cine)*pow(max(0.,1.-length(to+u*1.36)/.024),1.53);',
  '}',
  'float vig=1.-r*(.615+.416*cine+.385*focus+.25*bench);c*=max(.22,vig);',
  'vec3 cold=vec3(.010,.015,.019);',
  'c+=cold*(1.-smoothstep(.0,.19,c.b))*.178;',
  'c+=edge*(vec3(1.42,.036,.005)*hurt+vec3(.055,.061,.036)*boost);',
  'c=mix(c,vec3(1.98,1.014,.64),flash);',
  'gl_FragColor=vec4(c,1.);',
  '#include <tonemapping_fragment>',
  '#include <colorspace_fragment>',
  'float noise=hash(gl_FragCoord.xy+fract(tick*.1)*179.311)-.5;',
  'vec3 graded=gl_FragColor.rgb;',
  'float luma=dot(graded,vec3(.242,.636,.122));',
  'graded=mix(vec3(luma),graded, .972);',
  'graded=mix(graded,graded*graded*(3.-2.*graded),.15);',
  'gl_FragColor.rgb=graded+noise*(.012+.009*cine);',
  '}'
 ].join('\n'));
 const screen=new T.Mesh(new T.PlaneGeometry(2,2),brightMat);screen.frustumCulled=false;
 function resize(w,h,mode){
  const samples=mode>=2&&hdr?Math.min(4,renderer.capabilities.maxSamples):0;
  if(samples!==target.samples){target.dispose();target.samples=samples}
  target.setSize(w,h);brights.setSize(Math.ceil(w/5),Math.ceil(h/5));
  vars.px.value.set(1/w,1/h);vars.colorBleed.value=hdr?.214:.21
 }
 return {
  resize,begin(){renderer.setRenderTarget(target);renderer.clear()},
  finish({t,hurt=0,dash=0,flash=0,cine=0,focus=0,bench=false,sun}){
   vars.tick.value=t;vars.hurt.value=hurt;vars.boost.value=dash;vars.flash.value=flash;vars.cine.value=cine;vars.focus.value=focus;vars.bench.value=bench?1:0;
   vars.sun.value.set(sun?.x??-1,sun?.y??-1);
   screen.material=brightMat;renderer.setRenderTarget(brights);renderer.clear();renderer.render(screen,camera);
   screen.material=result;renderer.setRenderTarget(null);renderer.clear();renderer.render(screen,camera);
  }
 }
}
