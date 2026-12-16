import * as T from 'three';
import {castShadows,rain,lamps,wetSurfaces} from './weather.js';

function unpack(text) {
  const raw=atob(text), bytes=new Uint8Array(raw.length);
  for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i);
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

function paletteTexture(material, array, filter) {
  const {w,h,mask}=material;
  const index=array(material.pixels), palette=array(material.rgb);
  const pixels=new Uint8Array(w*h*4);
  for(let i=0;i<index.length;i++){
    if(mask && index[i]===255)continue;
    const p=index[i]*3;
    pixels[i*4]=palette[p];pixels[i*4+1]=palette[p+1];pixels[i*4+2]=palette[p+2];pixels[i*4+3]=255;
  }
  // Extend leaf RGB under the transparent texels before filtering. Index 255
  // in the WAD is blue, which otherwise produces a fringe on every leaf.
  if(mask) {
    const queue=new Uint32Array(w*h);
    let count=0;
    for(let i=0;i<index.length;i++)if(index[i]!==255)queue[count++]=i;
    for(let k=0;k<count;k++){
      const i=queue[k];
      for(let j of [i%w?i-1:-1,(i+1)%w?i+1:-1,i-w,i+w]){
        if(index[j]!==255)continue;
        index[j]=index[i];
        pixels.set(palette.subarray(index[i]*3,index[i]*3+3),j*4);
        queue[count++]=j;
      }
    }
  }
  const texture=new T.DataTexture(pixels,w,h);
  texture.generateMipmaps=true; texture.minFilter=T.LinearMipmapLinearFilter;
  texture.magFilter=T.LinearFilter; texture.anisotropy=filter;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.needsUpdate=true;
  return texture;
}

const vertexShader = [
 'attribute vec2 sampleAt;',
 'attribute float slope;',
 'varying vec2 paint, patchUV;',
 'varying vec3 where;',
 'varying float up;',
 'void main(){',
 '  paint=uv; patchUV=sampleAt; where=position; up=slope;',
 '  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);',
 '}'
].join('\n');

const fragmentShader = `
varying vec2 paint, patchUV;
varying vec3 where;
varying float up;
uniform sampler2D pigments,lightData,shadows,roofs;
uniform float air,seconds,exposure,pixel,span,enhance;
uniform vec3 haze;
uniform mat4 lightSpace,mirrorSpace;
uniform sampler2D reflectedView;
uniform float showMirror,surface;
uniform int kind;
float visibility(vec3 p,float facing) {
  vec3 q=(lightSpace*vec4(p,1.)).xyz*.5+.5;
  float bias=.00024+.00019*(1.-facing);
  float sum=0.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
    vec2 i=q.xy+vec2(float(x),float(y))*pixel;
    sum+=step(q.z-bias,texture2D(shadows,i).r);
  }
  return sum/9.;
}
float occlusion(vec2 p,float h){
  float z=texture2D(roofs,p).r*1020.-40.;
  return smoothstep(6.,76.,z-h);
}
void main(){
  if(showMirror<-.5 && where.y<=surface+.4)discard;
  vec3 delta=where-cameraPosition;
  vec3 normal=normalize(cross(dFdx(where),dFdy(where)));
  float depth=length(delta);
  vec2 st=paint;
  if(enhance>.5 && kind==2)st+=0.024*sin(st.yx*5.0+vec2(seconds,-seconds)*1.4);
  vec4 color=texture2D(pigments,st);
  if(color.a<.39)discard;
  vec3 illumination=patchUV.x<0.?vec3(.09+.045*up):texture2D(lightData,patchUV).rgb;
  vec3 c=color.rgb*(.15+.81*pow(max(vec3(.0),illumination*1.56),vec3(1.01)));
  if(enhance>.5) {
    float facing=max(dot(normal,vec3(-.382,.826,-.415)),0.);
    float sun=visibility(where,facing);
    float direct=facing*sun;
    vec3 shade=mix(vec3(.58,.70,.78),vec3(1.06,1.07,1.04),direct);
    if(up>.9 && kind!=2 && kind!=1) {
      vec2 p=vec2(where.x,-where.z)/span+.5;
      vec2 k=vec2(24./span,0.);
      float ao=occlusion(p+k,where.y)+occlusion(p-k,where.y)+occlusion(p+k.yx,where.y)+occlusion(p-k.yx,where.y);
      shade*=1.-ao*.079;
    }
    c*=shade;
    float warm=smoothstep(.115,.36,illumination.r-illumination.b);
    c+=vec3(1.,.55,.27)*color.rgb*.42*warm;
    if(kind==1)c*=vec3(1.03,.99,1.05);
    if(kind==2){
      float f=1.-abs(delta.y)/max(depth,1.0);
      float k=texture2D(pigments,st.yx*.76+vec2(seconds*.009,seconds*.032)).g;
      c=mix(c*vec3(.55,.97,1.1),haze,.15+.44*f*f)+vec3(.4,.66,.63)*pow(k,3.);
    }
    if(kind==3)c=max(color.rgb,c);
    if(kind==4)c=max(color.rgb*vec3(.94,.83,.73),c);
    if(kind==5)c=max(color.rgb*.61,c);
    if(showMirror>.5 && up>.98 && (kind==2||kind==6||kind==7) && abs(where.y-surface)<36.){
      vec4 clip=mirrorSpace*vec4(where,1.);
      vec2 uv=clip.xy/clip.w*.5+.5;
      vec2 tangent=texture2D(pigments,st*2.).rb-.35;
      float grazing=clamp(1.-abs(delta.y)/max(depth,1.),0.,1.);
      float gloss=pow(grazing,2.2);
      float ripple=sin(where.x*.080+where.z*.052+seconds*.7)*sin(where.z*.067-seconds*.66);
      float wet=clamp(.55-1.25*(color.g-.34),.08,.96);
      float strength=(.065+.38*gloss)*wet;
      if(kind==2) {
        tangent+=.24*ripple;
        strength=.23+.43*gloss;
      } else if(kind==7)strength*=.70;
      uv+=tangent*vec2(.018,.055)+vec2(0.,ripple*.002);
      vec3 mirror=texture2D(reflectedView,clamp(uv,vec2(.004),vec2(.996)),1.0).rgb;
      strength*=smoothstep(.0,.095,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
      c=mix(c,mirror,strength)+max(vec3(0.),mirror-.5)*strength*.48;
    }
    float value=dot(c,vec3(.27,.63,.10));
    c=mix(vec3(value),c,.91);
    c=c*vec3(.98,1.01,1.00)+vec3(.011,.029,.032);
  }
  c*=exposure;
  float mist=1.-exp(-pow(depth*air,2.));
  float edge=smoothstep(2230.,2660.,max(abs(where.x),abs(where.z)));
  c=mix(c,haze,max(mist,edge));
  gl_FragColor=vec4(c,1.);
}
`;

async function addSky(scene, sky, uniforms) {
  const group=new T.Group(), loader=new T.TextureLoader();
  const face = {
    rt:(s,t)=>[1,t,s],lf:(s,t)=>[-1,t,-s],
    ft:(s,t)=>[-s,t,1],bk:(s,t)=>[s,t,-1],
    up:(s,t)=>[-t,1,s],dn:(s,t)=>[t,-1,s]
  };
  await Promise.all(Object.entries(sky).map(async ([side,url])=>{
    const texture=await loader.loadAsync(url);
    texture.flipY=false;texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;
    const geo=new T.BufferGeometry();
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].flatMap(([s,t])=>face[side](s,t));
    const inset=.5/texture.image.width;
    geo.setAttribute('position',new T.Float32BufferAttribute(corners,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute([inset,inset,1-inset,inset,1-inset,1-inset,inset,1-inset],2));
    geo.setIndex([0,1,2,0,2,3]);
    const material=new T.ShaderMaterial({
      uniforms:{ imageMap:{value:texture}, haze:uniforms.haze },
      vertexShader:'varying vec2 coord;varying vec3 ray;void main(){coord=uv;ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 coord;varying vec3 ray;uniform vec3 haze;uniform sampler2D imageMap;void main(){float h=normalize(ray).y;vec3 c=texture2D(imageMap,coord).rgb;gl_FragColor=vec4(mix(c,haze,.08+.92*(1.-smoothstep(-.32,.16,h))),1.);}',
      side:T.DoubleSide,depthWrite:false,depthTest:false
    });
    const obj=new T.Mesh(geo,material);
    obj.renderOrder=-10;obj.frustumCulled=false;group.add(obj);
  }));
  group.scale.setScalar(6000);scene.add(group);return group;
}

export async function setup(canvas, map, query) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.setClearColor(0x556e6c);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(57,1,1.5,14000);
  camera.rotation.order='YXZ';
  const air=query.has('fog')?Math.max(0,Math.min(.002,Number(query.get('fog'))||0)):map.environment.density;
  const enhanced=query.get('raw')!=='1';
  const uniforms={
    reflectedView:{value:null},mirrorSpace:{value:new T.Matrix4()},showMirror:{value:0},surface:{value:0},
    shadows:{value:null},lightSpace:{value:new T.Matrix4()},pixel:{value:0},enhance:{value:enhanced?1:0},
    span:{value:map.shelter.span},roofs:{value:null},viewHeight:{value:innerHeight},
    air:{value:air},seconds:{value:0},exposure:{value:Math.max(.25,Math.min(2.5,Number(query.get('light'))||1))},
    haze:{value:new T.Vector3(...map.environment.fog).multiplyScalar(1/255)}
  };
  const [bytes,sky]=await Promise.all([unpack(map.binary),addSky(scene,map.sky,uniforms)]);
  const array=([offset,n],Type=Uint8Array)=>new Type(bytes,offset,n);
  const surface=new T.DataTexture(array(map.shelter.pixels),map.shelter.width,map.shelter.width,T.RedFormat);
  surface.minFilter=surface.magFilter=T.LinearFilter;surface.needsUpdate=true;
  uniforms.roofs.value=surface;
  const atlas=new T.DataTexture(array(map.lights.pixels),map.lights.w,map.lights.h);
  atlas.minFilter=atlas.magFilter=T.LinearFilter;atlas.needsUpdate=true;
  const vertices=new T.InterleavedBuffer(array(map.vertices,Float32Array),8);
  const geo=new T.BufferGeometry();
  for(const [attr,size,start] of [['position',3,0],['uv',2,3],['sampleAt',2,5],['slope',1,7]]){
    geo.setAttribute(attr,new T.InterleavedBufferAttribute(vertices,size,start));
  }
  geo.setIndex(new T.BufferAttribute(array(map.indices,Uint32Array),1));
  const materials=map.materials.map((m,i)=>{
    const kind=m.mask?1:m.water?2:['mn_lamp','mn_amber','mn_cool'].includes(m.name)?3:
      m.name==='mn_mud'?6:m.name==='mn_pier'?7:m.name==='mn_warm'?4:/^mn_(?:signed|pierid|ferry|arrow)/.test(m.name)?5:0;
    const tex=paletteTexture(m,array,Math.min(renderer.capabilities.getMaxAnisotropy(),8));
    geo.addGroup(m.start,m.count,i);
    return new T.ShaderMaterial({name:m.name,
      uniforms:{...uniforms,pigments:{value:tex},lightData:{value:atlas},kind:{value:kind}},
      vertexShader,fragmentShader});
  });
  let shadow=enhanced?castShadows(renderer,geo,materials,uniforms):null;
  if(enhanced)canvas.addEventListener('webglcontextrestored',()=>{
    shadow.dispose();
    shadow=castShadows(renderer,geo,materials,uniforms);
  });
  scene.add(new T.Mesh(geo,materials));
  if(enhanced){
    lamps(scene,map.materials,array(map.indices,Uint32Array),vertices.array,uniforms);
    if(map.environment.rain && query.get('rain')!=='0')rain(scene,uniforms);
  }
  const mirror=enhanced && query.get('reflection')!=='0'?wetSurfaces(renderer,scene,camera,sky,uniforms):null;
  function resize(){
    const density=Math.min(2,devicePixelRatio,Math.sqrt(4600000/(innerWidth*innerHeight)));
    uniforms.viewHeight.value=innerHeight*density;
    renderer.setPixelRatio(density);
    renderer.setSize(innerWidth,innerHeight,false);
    camera.aspect=innerWidth/innerHeight;
    camera.updateProjectionMatrix();
  }
  resize();
  function draw(time){
    uniforms.seconds.value=time;
    uniforms.air.value=air*(1-.66*T.MathUtils.smoothstep(camera.position.y,450,2150));
    mirror?.();
    sky.position.copy(camera.position);
    renderer.render(scene,camera);
  }
  return {renderer,camera,resize,draw};
}
