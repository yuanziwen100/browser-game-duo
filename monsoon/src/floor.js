import {T,V,P,TAU,mesh,group,plane,box,rod,ink,steel,tile,paint,batch,halo} from './kit.js';
import {random} from './math.js';
export const sunVector=new V(.475,.53,-.873).normalize();
export function sky(scene,m){
 const geo=new T.SphereGeometry(260,40,26);
 const s=new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{pic:{value:m.maps.pano},sun:{value:sunVector}},
  vertexShader:[
   'varying vec3 ray;',
   'void main(){ray=position;vec4 v=viewMatrix*vec4(position+cameraPosition,1.);gl_Position=projectionMatrix*v;gl_Position.z=gl_Position.w*.999999;}'
  ].join('\n'),
  fragmentShader:[
   'uniform sampler2D pic;uniform vec3 sun;varying vec3 ray;',
   'void main(){vec3 d=normalize(ray);',
   'float u=.5+atan(d.x,-d.z)/6.283185;float v=.447+asin(clamp(d.y,-.99999,.99999))*.486;',
   'vec3 c=texture2D(pic,vec2(u,clamp(v,.03,.99))).rgb;',
   'float sep=smoothstep(.476,.5,abs(u-.5));',
   'c=mix(c,texture2D(pic,vec2(1.0-u,v)).rgb,sep*.5);',
   'float l=smoothstep(.29,.62,v);',
   'c=c*mix(vec3(.891,.937,.916),vec3(.939,1.097,1.155),l);',
   'float S=pow(max(0.,dot(d,sun)),43.);',
   'c+=vec3(1.,.70,.37)*(.119*S+.76*pow(S,12.)+2.05*pow(S,80.));',
   'c+=vec3(.009,.017,.015)*(1.-l);',
   'gl_FragColor=vec4(c,1.);}'
  ].join('\n')
 });
 const o=mesh(scene,geo,s);o.frustumCulled=false;o.renderOrder=-18
}
function noiseTex(){
 const n=256,data=new Uint8Array(n*n),rand=random(829);
 for(let i=0;i<n*n;i++)data[i]=rand()*255;
 const tex=new T.DataTexture(data,n,n,T.RedFormat);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
 tex.generateMipmaps=true;tex.needsUpdate=true;return tex
}
export function terrain(scene,m){
 const floorMap=tile(m.maps.mud,19.29,19.3,true);floorMap.anisotropy=12;
 const mat=steel(0xbbaea1,.56,.025,floorMap,.074);
 const reflectMap=new T.WebGLRenderTarget(688,388,{type:T.UnsignedByteType,depthBuffer:true});
 const mirrorCamera=new T.PerspectiveCamera();
 const u={wake:{value:new T.Vector4(0,37,0,0)},noiseMap:{value:noiseTex()},wetMap:{value:reflectMap.texture},clock:{value:0},
   wetMatrix:{value:new T.Matrix4()},wetEnable:{value:0},skyTex:{value:m.maps.pano},grassTex:{value:tile(m.maps.rock,1)}};
 let shared=[
    'varying vec3 wp; uniform vec4 wake;uniform sampler2D noiseMap;uniform sampler2D grassTex;uniform sampler2D skyTex; uniform sampler2D wetMap; uniform mat4 wetMatrix; uniform float wetEnable,clock;',
    'float n2(vec2 uv){return texture2D(noiseMap,uv/256.).r;}',
    'float line(float q,float w){return 1.-smoothstep(w,w+max(fwidth(q),.014),abs(q));}',
    'float drips(vec2 u){',
    'vec2 g=floor(u);float seed=n2(g+.5);vec2 q=fract(u)-.25-.45*vec2(fract(seed*144.4),fract(seed*655.2));',
    'float phase=fract(clock*1.44+seed*8.3);float r=length(q);',
    'return sin((phase*.32-r)*126.)*(1.-smoothstep(.004,.052,abs(r-phase*.317)))*(1.-phase);}',
    'vec3 panorama(vec3 d){return texture2D(skyTex,vec2(.5+atan(d.x,-d.z)/6.283185,.447+asin(clamp(d.y,-.9999,.9999))*.486)).rgb;}'
 ].join('\n');
 mat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,u);
   shader.vertexShader='varying vec3 wp;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n wp=position;');
   shader.fragmentShader=shared+'\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',[
    '#include <map_fragment>',
    'vec2 q=wp.xz;float ax=min(abs(q.x-.48*sin(q.y*.36)),min(abs(q.x-26.24+.7*sin(q.y*.17)),abs(q.y+28.62+.45*sin(.28*q.x))));',
    'float nf=n2(q*.64)*.51+n2(q*1.63)*.25+n2(q*6.1)*.143+n2(q*45.)*.097;',
    'float grain=n2(q*86.7);',
    'float tyre=1.-smoothstep(.055,.25,abs(ax-1.08));',
    'float path=(1.-smoothstep(1.85,3.8,ax));',
    'vec4 gravel=texture2D(map,q*vec2(.19,.105)*mat2(.64,.76,-.76,.64));',
    'vec3 grass=texture2D(grassTex,q*.226).rgb;',
    'float banks=smoothstep(.59,.73,nf+.27*max(smoothstep(37.,43.,q.x),smoothstep(18.,24.,-q.x))+.074*step(23.,q.y)-path*.17);',
    'float wet=(1.-smoothstep(.441,.476,nf+.105*gravel.r+.047*grain-.043*tyre-.041*path))*(1.-banks);',
    'diffuseColor.rgb=mix(diffuseColor.rgb,gravel.rgb*vec3(.55,.55,.49),.29)*(.58+nf*.86)*(1.-.19*tyre);',
    'diffuseColor.rgb=mix(diffuseColor.rgb,grass*vec3(.19,.235,.079),banks*.77);',
    'diffuseColor.rgb*=1.-wet*.47;',
    'float drops=drips(q*1.95)*.53+drips(q*2.8+47.9)*.27;'
   ].join('\n')).replace('#include <roughnessmap_fragment>',[
    '#include <roughnessmap_fragment>',
    'roughnessFactor=clamp(.555+grain*.162-wet*.464+banks*.31,.081,1.);'
   ].join('\n')).replace('#include <normal_fragment_maps>',[
    '#include <normal_fragment_maps>',
    'normal=normalize(mix(normal,normalize(vNormal),wet*.965));'
   ].join('\n')).replace('#include <opaque_fragment>',[
    'vec4 pRef=wetMatrix*vec4(wp,1.);vec2 refUV=pRef.xy/pRef.w;',
    'float rw=smoothstep(0.,.036,min(min(refUV.x,refUV.y),min(1.-refUV.x,1.-refUV.y)))*wetEnable;',
    'float f=1.-max(0.,dot(normalize(vViewPosition),normal));',
    'vec2 wig=vec2(n2(q*12.6),grain)-.5;',
    'vec2 ripple=vec2(.012,.019)*drops;',
    'vec3 sky=panorama(normalize((wp-cameraPosition)*vec3(1.,-1.,1.)));',
    'vec3 reflectLight=mix(sky,texture2D(wetMap,refUV+wig*vec2(.005,.017)+ripple).rgb,rw);',
    'float rWeight=(.18+f*f*.68)*(.049+.79*wet)*(1.-banks);',
    'outgoingLight=mix(outgoingLight,reflectLight*vec3(.748,.748,.61),clamp(rWeight,.0,.695));',
    'outgoingLight+=vec3(.22,.215,.21)*abs(drops)*wet;',
    '#include <opaque_fragment>'
   ].join('\n'))
 };
 const g=new T.PlaneGeometry(76,82.5,1,1).rotateX(-P/2).translate(16.05,0,-12.75);
 const floor=mesh(scene,g,mat);floor.receiveShadow=true;
 const water=mesh(scene,new T.PlaneGeometry(210,206,1,1).rotateX(-P/2).translate(0,-.155,0),
   new T.ShaderMaterial({uniforms:u,
   vertexShader:'varying vec3 wp; void main(){wp=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:shared+'\n'+[
   'void main(){vec2 q=wp.xz;float t=clock*.77;',
   'float a=n2(q*vec2(1.7,6.4)+vec2(t*1.13,-t*1.95));float b=n2(q*vec2(9.,20.)+vec2(t*2.4,t*3.2));',
   'float w=n2(q*vec2(6.,27.)+a*2.+t*3.3)*.17+b*.33+a*.5;',
   'vec3 d=normalize(wp-cameraPosition);float f=pow(1.-abs(d.y),2.7);',
   'float drops=drips(q*2.3);',
   'vec4 R=wetMatrix*vec4(wp.x,0.,wp.z,1.);vec2 uv=R.xy/R.w;',
   'float fade=smoothstep(.0,.122,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)))*wetEnable;',
   'vec2 off=(vec2(a,w)-.5)*vec2(.057,.195)+vec2(.03*drops);',
   'vec3 refl=mix(panorama(normalize(vec3(d.x,-d.y+(w-.5)*.46,d.z))),texture2D(wetMap,uv+off).rgb,fade);',
   'vec3 c=mix(vec3(.062,.05,.021)*(.62+w),refl*vec3(.75,.737,.63),.26+.52*f);',
   'float stripe=pow(max(0.,dot(normalize(d.xz),normalize(vec2(.475,-.873)))),41.);',
   'c+=vec3(1.,.66,.31)*(.16*stripe+smoothstep(.62,.89,w)*stripe*1.7);',
   'c+=vec3(.097,.093,.076)*abs(drops);',
   'if(wake.w>.001){',
   ' vec2 uv=q-wake.xy;vec2 v=vec2(cos(wake.z),-sin(wake.z));vec2 local=vec2(dot(uv,v),dot(uv,vec2(-v.y,v.x)));',
   ' float trail=-local.x;float fwd=clamp(2.85+trail,0.,2.);float dist=abs(local.y);',
   ' float behind=max(trail-2.8,0.);float crest=abs(dist-(.73+.21*fwd+behind*.224+(w-.46)*.68));',
   ' float choppy=n2(vec2(trail-clock*3.7,local.y)*vec2(16.4,23.2))*.45+n2(local*39.+a*3.5+clock*.71)*.55;',
   ' float white=(1.-smoothstep(.019,.38+.126*behind,crest))*smoothstep(-2.8,-1.,trail);',
   ' float churn=smoothstep(2.55,3.73,trail)*(1.-smoothstep(.42,1.33+.17*behind,dist));',
   ' float foam=max(churn*(.79+.61*choppy),white)*smoothstep(.28,.69,choppy+w*.37)*(1.-smoothstep(3.8,19.,trail))*wake.w;',
   ' if(wake.x>0.)foam*=(.67+.18*choppy)*(1.-smoothstep(wake.x+3.,wake.x+5.6,trail));',
   ' c=mix(c,vec3(.87,.817,.702)*(.24+choppy*choppy*1.68),clamp(foam,0.,.917));}',

   'c=mix(c,vec3(.147,.197,.161),smoothstep(30.,145.,length(wp-cameraPosition)));gl_FragColor=vec4(c,1.);}'
   ].join('\n')}));
 function reflect(r,cam,mode,t,boat){
   u.wake.value.set(boat.position.x,boat.position.z,boat.rotation.y,Math.min(1,Math.abs(boat.position.x)*.52));
   u.clock.value=t;u.wetEnable.value=mode>0?1:0;if(mode===0)return;
   floor.visible=water.visible=false;
   cam.updateMatrixWorld();
   const a=mirrorCamera;
   a.projectionMatrix.copy(cam.projectionMatrix);
   a.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
   a.position.copy(cam.position);a.position.y*=-1;
   const dir=cam.getWorldDirection(new V());dir.y=-dir.y;
   a.up.set(0,1,0).applyQuaternion(cam.quaternion);a.up.y*=-1;
   a.lookAt(dir.add(a.position));a.updateMatrixWorld();
   u.wetMatrix.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(a.projectionMatrix).multiply(a.matrixWorldInverse);
   const pl=new T.Plane(new V(0,1,0),-.014).applyMatrix4(a.matrixWorldInverse);
   const clip=new T.Vector4(pl.normal.x,pl.normal.y,pl.normal.z,pl.constant);
   const M=a.projectionMatrix.elements,q=new T.Vector4((Math.sign(clip.x)+M[8])/M[0],(Math.sign(clip.y)+M[9])/M[5],-1,(1+M[10])/M[14]);
   clip.multiplyScalar(2/clip.dot(q));M[2]=clip.x;M[6]=clip.y;M[10]=clip.z+1;M[14]=clip.w;
   a.layers.set(0);
   r.setRenderTarget(reflectMap);r.clear();r.render(scene,a);
   floor.visible=water.visible=true;
 }
 return {floor,water,reflect}
}
