import * as T from 'three';

// One static depth pass for the browser preview. The CS map's original
// RGB light samples stay on the surfaces and are not re-baked by this code.
export function castShadows(renderer,geo,materials,uniforms) {
  const width=matchMedia('(pointer:coarse)').matches?1536:3072;
  const depth=new T.DepthTexture(width,width,T.UnsignedIntType);
  depth.type=T.UnsignedIntType;
  depth.minFilter=depth.magFilter=T.NearestFilter;
  const target=new T.WebGLRenderTarget(width,width,{depthTexture:depth,format:T.RedFormat});
  const sun=new T.OrthographicCamera(-3520,3520,3520,-3520,.1,11100);
  sun.position.set(-2480,5350,-2690);
  sun.lookAt(0,0,0);sun.updateMatrixWorld(true);
  const casters=materials.map(m=>new T.ShaderMaterial({
    uniforms:{pigments:m.uniforms.pigments},
    vertexShader:'varying vec2 paint; void main(){paint=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform sampler2D pigments;varying vec2 paint; void main(){if(texture2D(pigments,paint).a<.5)discard;gl_FragColor=vec4(1.);}',
    side:T.DoubleSide
  }));
  const scene=new T.Scene();
  scene.add(new T.Mesh(geo,casters));
  renderer.setRenderTarget(target);
  renderer.render(scene,sun);
  renderer.setRenderTarget(null);
  for(const material of casters)material.dispose();
  uniforms.shadows.value=depth;
  uniforms.lightSpace.value=new T.Matrix4().multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse);
  uniforms.pixel.value=1/width;
  return target;
}

export function rain(scene,uniforms){
  const count=matchMedia('(pointer:coarse)').matches?780:1350;
  const seeds=new Float32Array(count*6),ends=new Float32Array(count*2);
  let seed=83572;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let n=0;n<count;n++){
    const p=[rand(),rand(),rand()];
    seeds.set(p,n*6);seeds.set(p,n*6+3);
    ends[n*2+1]=1;
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(seeds,3));
  geo.setAttribute('end',new T.BufferAttribute(ends,1));
  const material=new T.ShaderMaterial({
    uniforms,
    vertexShader:[
      'attribute float end;',
      'uniform float seconds,span;',
      'uniform sampler2D roofs;',
      'varying float alpha;',
      'void main(){',
      ' vec3 size=vec3(666.,480.,666.);',
      ' vec3 v=vec3(31.,-683.,-42.)*(.88+position.x*.25);',
      ' vec3 r=mod(position*size+seconds*v-cameraPosition,size)-size*.5;',
      ' vec3 p=cameraPosition+r+v*end*(.012+.009*position.z);',
      ' float floorZ=texture2D(roofs,.5+vec2(p.x,-p.z)/span).r*1020.-40.;',
      ' float d=length(r);',
      ' alpha=(.13+.07*position.y)*(.31+.69*end)*smoothstep(34.,94.,d)*(1.-smoothstep(166.,334.,d));',
      ' alpha*=smoothstep(floorZ+1.,floorZ+13.,p.y)*(1.-smoothstep(333.,630.,p.y));',
      ' gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);',
      '}'
    ].join('\n'),
    fragmentShader:'varying float alpha;void main(){gl_FragColor=vec4(.59,.73,.72,alpha);}',
    transparent:true,depthWrite:false
  });
  const rain=new T.LineSegments(geo,material);
  rain.frustumCulled=false;rain.renderOrder=2;scene.add(rain);
}

export function lamps(scene,records,indices,vertices,uniforms) {
  const positions=[],color=[];
  for(const material of records){
    if(!['mn_lamp','mn_amber','mn_cool','mn_warm'].includes(material.name))continue;
    const cells=new Map();
    const cold=material.name==='mn_cool',window=material.name==='mn_warm';
    for(let n=material.start;n<material.start+material.count;n+=3){
      const points=[0,1,2].map(k=>new T.Vector3().fromArray(vertices,indices[n+k]*8));
      const normal=points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0]));
      if(normal.lengthSq()<1)continue;
      normal.normalize();
      const center=points[0].add(points[1]).add(points[2]).multiplyScalar(1/3);
      const id=center.toArray().map(n=>Math.floor(n/25)).join(',');
      if(cells.has(id))continue;
      center.addScaledVector(normal,2);
      cells.set(id,center);
      positions.push(...center.toArray());
      color.push(...(cold?[.06,.3,.27]:[.87,.39,.1]),window?.31:.63);
    }
  }
  if(!positions.length)return;
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('lamp',new T.Float32BufferAttribute(color,4));
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:[
      'attribute vec4 lamp;',
      'uniform float viewHeight,air;',
      'varying vec4 glow;',
      'void main(){',
      ' vec4 p=modelViewMatrix*vec4(position,1.);',
      ' gl_Position=projectionMatrix*p;',
      ' gl_PointSize=clamp(96.*viewHeight*projectionMatrix[1][1]/(-2.*p.z),3.,viewHeight*.42);',
      ' glow=lamp;',
      ' glow.a*=smoothstep(17.,65.,-p.z)*exp(-pow(max(0.,-p.z)*air,2.));',
      '}'
    ].join('\n'),
    fragmentShader:[
      'varying vec4 glow;',
      'void main(){',
      ' float v=max(0.,1.-2.*length(gl_PointCoord-.5));',
      ' gl_FragColor=vec4(glow.rgb,glow.a*(.17*v*v+.28*pow(v,6.)));',
      '}'
    ].join('\n')
  });
  const mesh=new T.Points(geo,material);
  mesh.renderOrder=1;scene.add(mesh);
}

// The map floor and south pier are coplanar. Render one small reflected
// camera view, reuse it until the viewpoint changes, then perturb it locally.
export function wetSurfaces(renderer,scene,camera,sky,uniforms){
  const reflected=new T.PerspectiveCamera(), dir=new T.Vector3();
  const target=new T.WebGLRenderTarget(1,1,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  const last=new T.Matrix4();
  const projection=new T.Matrix4();
  renderer.domElement.addEventListener('webglcontextrestored',()=>last.identity());
  return function update(){
    camera.updateMatrixWorld();
    const visible=camera.position.y>3 && camera.position.y<950;
    uniforms.showMirror.value=visible?1:0;
    if(!visible)return;
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(last.equals(projection))return;
    last.copy(projection);
    const height=matchMedia('(pointer:coarse)').matches?216:352;
    target.setSize(Math.min(960,Math.round(camera.aspect*height)),height);
    camera.getWorldDirection(dir);
    const overWater=(camera.position.z>1720 && dir.z>0)||(Math.abs(camera.position.x)>1440)||(camera.position.z<-2130);
    const heightOfPlane=overWater?-35:0;
    uniforms.surface.value=heightOfPlane;
    reflected.position.copy(camera.position);
    reflected.position.y=2*heightOfPlane-camera.position.y;
    reflected.rotation.copy(camera.rotation);
    reflected.rotation.x=-reflected.rotation.x;
    reflected.projectionMatrix.copy(camera.projectionMatrix);
    reflected.updateMatrixWorld();
    uniforms.mirrorSpace.value.multiplyMatrices(reflected.projectionMatrix,reflected.matrixWorldInverse);
    uniforms.reflectedView.value=null;
    uniforms.showMirror.value=-1;
    sky.position.copy(reflected.position);
    renderer.setRenderTarget(target);
    renderer.render(scene,reflected);
    renderer.setRenderTarget(null);
    uniforms.reflectedView.value=target.texture;
    uniforms.showMirror.value=1;
  };
}
