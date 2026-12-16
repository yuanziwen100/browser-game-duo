// One continuous deck, with changes in material at the same boundaries as
// the footstep surfaces. The reflector sees only the static district layer.
import {T,P,V,mesh,tile} from './kit.js';
import {ORIGIN,harborBounds as bounds} from './harbor-layout.js';
import {random} from './math.js';
import {REFLECTION} from './harbor-art.js';

function grain(){
 const a=new Uint8Array(256*256),r=random(5892);
 for(let i=0;i<a.length;i++)a[i]=r()*256;
 const tex=new T.DataTexture(a,256,256,T.RedFormat);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
 tex.generateMipmaps=true;tex.needsUpdate=true;
 return tex
}
const common=`
varying vec3 worldPoint;
uniform float now, origin, enabled;
uniform mat4 wetProjection;
uniform sampler2D noiseField, quayside, wharf, metalPlate, sky, wetPicture;
float rn(vec2 p) { return texture2D(noiseField,p/256.).r; }
float seam(float q,float width) {
 float a=max(fwidth(q),.0005);
 return 1.-smoothstep(width,width+a,abs(q));
}
float drizzle(vec2 p) {
 vec2 cell=floor(p);float h=rn(cell+.5);
 vec2 d=fract(p)-.25-.5*fract(vec2(h*113.,h*325.));
 float r=length(d),t=fract(now*1.44+12.*h);
 return (1.-smoothstep(.006,.049,abs(r-.295*t)))*sin(122.*(r-.295*t))*(1.-t);
}
`;
const surface=`
vec2 q=worldPoint.xz-vec2(origin,0.);
float noise=rn(q*.59)*.52+rn(q*1.29)*.27+rn(q*6.7)*.133+rn(q*36.)*.077;
float grain=rn(q*95.);
vec2 tilePos=q*vec2(.96,1.62);
tilePos.x+=mod(floor(tilePos.y),2.)*.5;
vec2 cell=fract(tilePos)-.5;
float crack=max(seam(abs(cell.x)-.5,.004),seam(abs(cell.y)-.5,.008));
float chip=rn(floor(tilePos)+.5);
float fade=1.-smoothstep(7.,33.,length(worldPoint-cameraPosition));
vec3 stone=texture2D(map,(q+.14*chip)*.291+vec2(.327,.628)).rgb;
vec3 street=stone*vec3(1.19,1.22,1.24)*(.89+.29*chip)*(1.-.33*crack*fade);
vec2 dirtUV=mat2(.912,.411,-.411,.912)*q;
vec3 clay=mix(texture2D(quayside,dirtUV*vec2(.176,.28)+vec2(.236,.488)).rgb,
              texture2D(quayside,q.yx*vec2(.181,-.166)+vec2(.527,.296)).rgb,.326);
float track=1.-smoothstep(.095,.22,abs(abs(mod(q.x+.066*sin(q.y*1.85),3.75)-1.875)-.96));
vec3 sand=clay*vec3(1.18,1.26,1.18)*(.88+.25*noise)*(1.-.09*track);
float beach=smoothstep(-.52,.45,max(q.y-22.,max(q.x-27.,-31.-q.x))+(noise-.5)*1.66);
float deck=step(q.x,-24.)*step(-4.3,q.y)*step(q.y,11.);
float canal=step(abs(q.y+24.),1.25)*step(abs(q.x),11.5);
vec3 planks=texture2D(wharf,q.yx*vec2(.446,.232)).rgb*vec3(1.61,1.45,1.18);
vec3 drain=texture2D(metalPlate,q*vec2(.391,.46)).rgb*vec3(1.28,1.44,1.52);
float bars=seam(abs(fract(q.x*5.1)-.5),.049);
drain*=1.-.54*bars*fade;
vec3 paving=mix(mix(mix(street,sand,beach),planks,deck),drain,canal);
float nwet=noise+.066*grain+.061*paving.r-.023*track;
float wet=(1.-smoothstep(.412,.491,nwet))*(1.-.54*deck-.36*canal);
float rain=.53*drizzle(q*1.69)+.34*drizzle(q*2.75+.48);
diffuseColor.rgb=paving*(.762+noise*.43)*(1.-.42*wet);
`;
const puddles=`
vec3 d=normalize(worldPoint-cameraPosition);d.y=-d.y;
vec3 backdrop=texture2D(sky,vec2(.5+atan(d.x,-d.z)/6.283185,.447+asin(clamp(d.y,-.99,.99))*.486)).rgb;
vec4 location=wetProjection*vec4(worldPoint,1.);
vec2 st=location.xy/max(.01,location.w);
float visible=enabled*smoothstep(0.,.042,min(min(st.x,st.y),min(1.-st.x,1.-st.y)));
vec2 wobble=vec2(rn(q*15.)-.5,grain-.5)*vec2(.005,.013)+rain*vec2(.012,.022);
vec4 mirror=texture2D(wetPicture,st+wobble);
vec3 lit=mix(backdrop*.68,mirror.rgb,visible*mirror.a);
float fresnel=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
float weight=(.14+.74*fresnel*fresnel)*(.049+.818*wet);
outgoingLight=mix(outgoingLight,lit*vec3(.79,.81,.75),weight);
outgoingLight+=abs(rain)*wet*vec3(.208,.229,.231);
#include <opaque_fragment>
`;
export function harborGround(parent,m){
 const map=tile(m.maps.stone),u={
  noiseField:{value:grain()},wharf:{value:tile(m.maps.board)},quayside:{value:tile(m.maps.mud)},
  metalPlate:{value:tile(m.maps.tin)},sky:{value:m.maps.pano},origin:{value:ORIGIN},
  wetProjection:{value:new T.Matrix4()},enabled:{value:0},now:{value:0},wetPicture:{value:m.maps.pano}
 };
 const mat=new T.MeshStandardMaterial({map,roughness:.63,metalness:.052});
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,u);
  s.vertexShader='varying vec3 worldPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nworldPoint=position;');
  s.fragmentShader=common+s.fragmentShader.replace('#include <map_fragment>',surface)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(.516+.177*grain-.425*wet,.084,1.);')
   .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(normal+vec3(dFdx(paving.r),dFdy(paving.r),0.)*.276*(1.-wet));')
   .replace('#include <opaque_fragment>',puddles)
 };
 const plane=new T.PlaneGeometry(bounds.east-bounds.west+1,bounds.near-bounds.far+1);
 plane.rotateX(-P/2).translate((bounds.east+bounds.west)*.5,0,(bounds.near+bounds.far)*.5);
 const base=mesh(parent,plane,mat);base.receiveShadow=true;base.name='greywater-paving';
 const mirror=new T.PerspectiveCamera(),dir=new V(),up=new V(0,1,0);
 const cut=new T.Plane(),clip=new T.Vector4(),q=new T.Vector4();
 const oldColor=new T.Color(),rect=new T.Vector4(),scissor=new T.Vector4();
 const view=new T.Matrix4(),previous=new T.Matrix4();
 let target;
 const lights=[];
 function reflect(r,cam,quality,t){
  u.now.value=t;u.enabled.value=quality>0?1:0;
  if(!quality||!parent.visible||!parent.parent)return;
  cam.updateMatrixWorld();
  const w=quality>1?704:480,h=Math.max(196,Math.min(620,Math.round(w/cam.aspect)));
  if(!target){
   target=new T.WebGLRenderTarget(w,h,{depthBuffer:true});
   u.wetPicture.value=target.texture
  }else if(w===target.width&&h===target.height&&previous.equals(view.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)))return;
  target.setSize(w,h);
  previous.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
  mirror.projectionMatrix.copy(cam.projectionMatrix);
  mirror.position.copy(cam.position);mirror.position.y*=-1;
  cam.getWorldDirection(dir);dir.y*=-1;
  mirror.up.copy(up).applyQuaternion(cam.quaternion);mirror.up.y*=-1;
  mirror.lookAt(dir.add(mirror.position));mirror.updateMatrixWorld();mirror.layers.set(REFLECTION);
  u.wetProjection.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1)
   .multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
  cut.set(up,-.014).applyMatrix4(mirror.matrixWorldInverse);
  clip.set(cut.normal.x,cut.normal.y,cut.normal.z,cut.constant);
  const A=mirror.projectionMatrix.elements;
  q.set((Math.sign(clip.x)+A[8])/A[0],(Math.sign(clip.y)+A[9])/A[5],-1,(1+A[10])/A[14]);
  clip.multiplyScalar(2/clip.dot(q));A[2]=clip.x;A[6]=clip.y;A[10]=clip.z+1;A[14]=clip.w;
  mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
  const prior=r.getRenderTarget(),alpha=r.getClearAlpha(),test=r.getScissorTest();
  const activeFace=r.getActiveCubeFace(),level=r.getActiveMipmapLevel();
  r.getClearColor(oldColor);r.getViewport(rect);r.getScissor(scissor);
  lights.length=0;
  for(const light of parent.parent.children){
   if(light.isDirectionalLight||light.isHemisphereLight){
    if(!light.layers.isEnabled(REFLECTION)){light.layers.enable(REFLECTION);lights.push(light)}
   }
  }
  try{
   r.setRenderTarget(target);r.setClearColor(0,0);r.clear();
   r.render(parent.parent,mirror)
  }finally{
   for(const light of lights)light.layers.disable(REFLECTION);
   r.setClearColor(oldColor,alpha);r.setRenderTarget(prior,activeFace,level);
   if(!prior){r.setViewport(rect);r.setScissor(scissor);r.setScissorTest(test)}
  }
 }
 return {reflect,update(t){u.now.value=t},dispose(){target?.dispose();base.geometry.dispose();mat.dispose()}}
}
