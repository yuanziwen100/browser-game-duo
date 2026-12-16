// The panoramic photograph is sampled read-only, in linear light. Both shaders
// share the same sun direction, horizon and exposure curve.
import * as THREE from 'three';

const skyFunctions = /* glsl */`
  uniform sampler2D uPanorama;
  uniform vec3 uSun;
  uniform float uFlip;
  const float sunPitch = 0.098646;
  const vec2 imageSize = vec2(1774.,887.);

  vec3 photograph(vec2 pixel, float level) {
    vec2 uv = clamp(pixel/imageSize,vec2(0.0006),vec2(0.9994));
    uv.y = mix(uv.y,1.-uv.y,uFlip);
    return textureLod(uPanorama,uv,level).rgb;
  }

  // The original horizon is at row 527, the solar centre at row 501. Anchor
  // both and use the remaining upper rows to cover the dome up to the zenith.
  vec2 panoramaUV(vec3 ray) {
    vec2 f = normalize(uSun.xz);
    float longitude = atan(dot(ray.xz,vec2(-f.y,f.x)),dot(ray.xz,f));
    float elevation = asin(clamp(ray.y,-1.,1.));
    float dip = clamp((cameraPosition.y+45.)/3900.,.009,.055);
    float v = elevation-sunPitch;
    float y = 501. - v * (v<0. ? 26./(sunPitch+dip) : 351.-7.65*v);
    return vec2(887.+longitude*282.340869,y);
  }

  vec3 clouds(vec3 ray, float level, bool showMoon) {
    vec2 p = panoramaUV(ray);
    vec3 sky = photograph(p,level);
    // Crossfade left and right borders only in the narrow strip behind us.
    float seam = 0.5*(1.-smoothstep(0.,60.,min(p.x,1774.-p.x)));
    // The source photograph puts the moon at 130 degrees. Reuse its own
    // cloud bank at the new bearing, leaving a single satellite in the sky.
    float old = 1.-smoothstep(120.,189.,length(p-vec2(1527.,336.)));
    if (old+seam > .0001)
      sky = mix(sky,photograph(vec2(1774.-p.x,p.y),level),max(old,seam));
    if (showMoon) {
      vec3 moon = vec3(.54874,.35837,-.75529);
      float align = dot(ray,moon);
      if (align>.937) {
        vec3 east = vec3(.809017,0.,.587785);
        vec3 north = cross(east,moon);
        vec2 offset = vec2(dot(ray,east),-dot(ray,north))*868./align;
        // Preserve the photographed shadows crossing the lower lunar limb.
        vec3 satellite = photograph(vec2(1527.,336.)+offset,level);
        float feather = 1.-smoothstep(108.,224.,length(offset*vec2(1.,1.06)));
        sky = mix(sky,satellite*vec3(1.08,1.03,1.),feather);
      }
    }
    sky = mix(sky,vec3(.006,.041,.106),smoothstep(.946,.999,ray.y));
    float highlights = max(sky.r,max(sky.g,sky.b));
    // Recover some scene-referred headroom above the display-referred photo.
    return sky*(1.32+1.18*highlights*highlights*highlights);
  }

  vec3 daylight(vec3 ray) {
    vec3 sky = clouds(ray,0.,true);
    vec3 d = ray-uSun;
    float r2=dot(d,d);
    float disc = 1.-smoothstep(.000318,.000538,r2);
    sky += vec3(8.8,6.4,3.35)*disc;
    sky += vec3(2.4,.98,.155)*exp2(-770.*r2);
    sky += vec3(.38,.095,.018)*exp2(-40.*r2);
    return sky;
  }
`;

const skyVertex = /* glsl */`
  varying vec3 vRay;
  void main() {
    // Full-screen triangle; camera translation has no effect on the sky.
    vec2 view = (position.xy+projectionMatrix[2].xy) /
                vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
    vRay = (vec4(view,-1.,0.)*viewMatrix).xyz;
    gl_Position = vec4(position.xy,1.,1.);
  }
`;
const skyFragment = /* glsl */`
  varying vec3 vRay;
  ${skyFunctions}
  void main() {
    gl_FragColor = vec4(daylight(normalize(vRay)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// A periodic wind spectrum. XYZ encode the two surface derivatives and
// crest elevation. Multiple advected samples provide sub-metre capillary waves
// without a full-screen procedural noise loop or a secondary render pass.
function rippleTexture(renderer) {
  const n=256, field=new Float32Array(n*n*3);
  const phase=new Float32Array(n), slope=new Float32Array(n);
  let seed=468311;
  function rand() {
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/4294967296;
  }
  for(let k=0;k<38;k++) {
    const frequency=3.4*Math.pow(17,k/37);
    const angle=(rand()-.5)*2.44;
    const x=Math.round(Math.sin(angle)*frequency);
    const z=Math.round(Math.cos(angle)*frequency);
    const inv=1/Math.hypot(x,z), initial=rand()*Math.PI*2;
    for(let i=0;i<n;i++) {
      const theta=i*2*Math.PI/n+initial;
      const strength=.57+.55*(1-k/38);
      phase[i]=Math.sin(theta)*strength;
      slope[i]=Math.cos(theta)*strength;
    }
    for(let j=0,idx=0;j<n;j++) {
      for(let i=0;i<n;i++,idx+=3) {
        const q=(i*x+j*z)&(n-1);
        field[idx]+=slope[q]*x*inv;
        field[idx+1]+=slope[q]*z*inv;
        field[idx+2]+=phase[q];
      }
    }
  }
  const bytes=new Uint8ClampedArray(n*n*4);
  for(let i=0,j=0;i<field.length;i+=3,j+=4) {
    bytes[j]=127.5+field[i]*15;
    bytes[j+1]=127.5+field[i+1]*12;
    bytes[j+2]=127.5+field[i+2]*10;
    bytes[j+3]=255;
  }
  const tex=new THREE.DataTexture(new Uint8Array(bytes.buffer),n,n,THREE.RGBAFormat);
  tex.name='Wind spectrum';
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.magFilter=THREE.LinearFilter;
  tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;
  tex.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),2);
  tex.needsUpdate=true;
  return tex;
}

// Camera-centred, exponentially spaced concentric rings. All waves are
// evaluated in world coordinates so they do not travel along with the camera.
function seaGeometry() {
  const rings=109, sectors=160;
  const points=[0,0,0], indices=[];
  for(let i=1;i<=rings;i++) {
    const r=4250*Math.expm1(4.4*i/rings)/Math.expm1(4.4);
    for(let j=0;j<sectors;j++) {
      const a=2*Math.PI*j/sectors;
      points.push(r*Math.sin(a),0,r*Math.cos(a));
      const start=1+(i-1)*sectors,b=start+j,c=start+((j+1)%sectors);
      if(i===1) indices.push(0,b,c);
      else indices.push(b-sectors,b,c,b-sectors,c,c-sectors);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geometry.setIndex(indices);
  return geometry;
}

const seaVertex = /* glsl */`
  uniform float uTime;
  varying vec3 vWorld;
  varying vec3 vSwell;
  void swell(inout vec3 sum, vec2 p, vec2 dir, float k, float amp, float phase) {
    float t = k*dot(dir,p) - sqrt(9.81*k)*uTime + phase;
    // A gentle second harmonic produces steeper crests and broad troughs.
    float s = sin(t), c = cos(t);
    sum += vec3(dir*(k*amp*c*(1.+.44*s)),amp*(s+.22*s*s-.11));
  }
  void main() {
    vec2 p=position.xz+cameraPosition.xz;
    float dist=length(position.xz);
    vec3 sum=vec3(0.);
    swell(sum,p,vec2(.2425,.9701),.054,1.02,.5);
    swell(sum,p,vec2(-.5547,.8321),.080,.61,3.1);
    swell(sum,p,vec2(.9048,.4258),.096,.41,5.);
    swell(sum,p,vec2(-.084,.996),.142,.39,.85);
    vec3 detail=vec3(0.);
    swell(detail,p,vec2(.409,.912),.224,.24,2.44);
    swell(detail,p,vec2(-.793,.609),.291,.16,1.85);
    sum += detail*(1.-smoothstep(90.,380.,dist));
    vSwell=sum*(1.-smoothstep(500.,1900.,dist));
    vWorld=vec3(p.x,-45.+vSwell.z,p.y);
    gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
  }
`;

const seaFragment = /* glsl */`
  uniform sampler2D uRipples;
  uniform float uTime;
  varying vec3 vWorld;
  varying vec3 vSwell;
  ${skyFunctions}
  void main() {
    vec3 delta=vWorld-cameraPosition;
    float dist=length(delta);
    vec3 ray=delta/dist;
    vec2 p=vWorld.xz;
    vec3 a=texture2D(uRipples,(p-vec2(.48,2.74)*uTime)/92.).xyz-.5;
    vec3 b=texture2D(uRipples,(p+vec2(.59,-1.72)*uTime)/38.).xyz-.5;
    vec3 c=texture2D(uRipples,(p+vec2(-.26,-.81)*uTime)/13.).xyz-.5;
    vec2 gradient=vSwell.xy + (.47*a.xy+.34*b.xy+.24*c.xy) *
      (1.-smoothstep(680.,2400.,dist));
    vec3 normal=normalize(vec3(-gradient.x,1.,-gradient.y));
    float mu=clamp(dot(-ray,normal),.015,1.);
    float fresnel=.025+.94*pow(1.-mu,5.);
    vec3 reflected=reflect(ray,normal);
    // Occluded facets see their neighbours instead of the distant sky.
    float exposed=smoothstep(-.065,.095,reflected.y);
    vec3 skyRay=normalize(vec3(reflected.x,max(.006,reflected.y),reflected.z));
    vec3 reflection=clouds(skyRay,1.7,false);
    vec3 depth=vec3(.003,.018,.032) + vec3(.002,.012,.014)*
      clamp(.6+.32*vSwell.z+a.z,0.,1.);
    vec3 water=mix(depth,reflection*.65,exposed*(.055+.69*fresnel));

    // High-intensity sun glints sit inside a broader rough reflection.
    vec3 difference=reflected-uSun;
    float angle2=dot(difference,difference);
    float glints=exp2(-1220.*angle2);
    float broad=exp2(-126.*angle2);
    water+=vec3(1.,.47,.112)*exposed*(.18+.82*fresnel)*(10.8*glints+1.34*broad);
    float crest=clamp(.37*vSwell.z+.96*a.z+.57*b.z+.36*c.z,0.,1.);
    float foam=smoothstep(.69,.97,crest)*(.52+.67*c.z);
    water=mix(water,vec3(.54,.64,.68),foam*(1.-smoothstep(180.,680.,dist)));
    // The thin layer of sea mist dies into the exact colour of the panorama.
    float haze=1.-exp2(-.00000117*dist*dist);
    water=mix(water,vec3(.256,.22,.23)+.19*reflection,.47*haze);
    if (dist>1100.) water=mix(water,daylight(ray),smoothstep(1100.,3680.,dist));
    gl_FragColor=vec4(water,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createSky(scene,renderer,texture) {
  const time={value:0};
  const common={
    uPanorama:{value:texture},
    uSun:{value:new THREE.Vector3(-.145,.10,-1).normalize()},
    uFlip:{value:texture.flipY ? 1 : 0}
  };
  const triangle=new THREE.BufferGeometry();
  triangle.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const sky=new THREE.Mesh(triangle,new THREE.ShaderMaterial({
    uniforms:common,vertexShader:skyVertex,fragmentShader:skyFragment,
    depthWrite:false,depthTest:true,depthFunc:THREE.LessEqualDepth
  }));
  sky.name='Sunset panorama';
  sky.frustumCulled=false;
  sky.renderOrder=102;
  const water=new THREE.Mesh(seaGeometry(),new THREE.ShaderMaterial({
    uniforms:{...common,uTime:time,uRipples:{value:rippleTexture(renderer)}},
    vertexShader:seaVertex,fragmentShader:seaFragment
  }));
  water.name='Open sea';
  water.frustumCulled=false;
  water.renderOrder=101;
  scene.add(sky,water);
  return function updateSky(timeSeconds,camera) {
    // The renderer supplies the active camera's position and view in each pass.
    time.value=timeSeconds;
  };
}
