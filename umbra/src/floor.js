import {T,V,P,TAU,mesh,group,plane,box,rod,ink,steel,tile,paint,batch,halo} from './kit.js';
import {ground,clamp,random} from './layout.js';
// A ridged, wind-scoured icy service deck with inset steel grates.
function noiseTex(){
 const n=256,data=new Uint8Array(n*n),rand=random(829);
 for(let i=0;i<n*n;i++)data[i]=rand()*255;
 const tex=new T.DataTexture(data,n,n,T.RedFormat);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
 tex.generateMipmaps=true;tex.needsUpdate=true;return tex
}
export function terrace(scene,m){
 const g=new T.PlaneGeometry(65,65,130,130).rotateX(-P/2);
 let pos=g.attributes.position;
 for(let i=0;i<pos.count;i++){
   let x=pos.getX(i),z=pos.getZ(i)+2;
   pos.setXYZ(i,x,ground(x,z),z)
 }
 g.computeVertexNormals();
 const floorMap=tile(m.maps.deck,9.4,9.4,true);
 const mat=steel(0x9ba2ae,.39,.27,floorMap,.045);
 const reflectMap=new T.WebGLRenderTarget(576,324,{type:T.UnsignedByteType,depthBuffer:true});
 const mirrorCamera=new T.PerspectiveCamera();
 const u={
    frostNoise:{value:noiseTex()},wetMap:{value:reflectMap.texture},
    wetMatrix:{value:new T.Matrix4()},wetEnable:{value:0}
 };
 mat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,u);
   shader.vertexShader='varying vec3 wp;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n wp=position;');
   shader.fragmentShader=[
    'varying vec3 wp; uniform sampler2D frostNoise; uniform sampler2D wetMap; uniform mat4 wetMatrix; uniform float wetEnable;',
    'float n2(vec2 uv){return texture2D(frostNoise,uv/256.).r;}',
    'float sq(float x){return x*x;}',
    'float line(float q,float w){return 1.-smoothstep(w,w+max(fwidth(q),.001),abs(q));}',
    shader.fragmentShader].join('\n');
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',[
    '#include <map_fragment>',
    'vec2 q=wp.xz;float ax=abs(q.x);',
    'float nf=n2(q*.55)*.56+n2(q*1.86)*.23+n2(q*5.)*.127+n2(q*23.)*.083;',
    'float grain=n2(q*91.145);',
    'float rand=n2(floor(q*.53)+.5);',
    'float channel=line(ax-1.16,.067);',
    'float grating=1.-smoothstep(1.04,1.10,ax);',
    'float snow=smoothstep(.613,.742,nf+.1*grain+.125*smoothstep(22.,31.,ax)+.09*smoothstep(19.,28.,-q.y)-grating*.17);',
    'vec4 rock=texture2D(map,q*vec2(.073,.088)*mat2(.64,.76,-.76,.64));',
    'float wet=(1.-smoothstep(.42,.58,nf+.075*rock.r))*(1.-snow);',
    'diffuseColor.rgb=mix(diffuseColor.rgb,rock.rgb*vec3(.36,.43,.5),.36)*(.83+rand*.32);',
    'vec2 cell=abs(fract(q*vec2(11.,8.))-.5);',
    'float hole=(1.-smoothstep(.22,.39,cell.x))*(1.-smoothstep(.22,.36,cell.y));',
    'float hf=smoothstep(.0,.016,fwidth(q.x)+fwidth(q.y)*.3);',
    'float grid=mix(hole,.32,hf);',
    'float frame=line(fract(q.y*.5)-.5,.018);',
    'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.116,.135,.154)*(1.-grid*.98+grain*.18-frame*.51),grating*.83);',
    'diffuseColor.rgb*=1.-channel*.7;',
    'float paint=line(ax-1.81,.074)*(1.-step(.73,fract(q.y*.29)))+line(ax-8.55,.052);',
    'float side=step(9.,q.y)*line(abs(q.y-10.15),.067)*(1.-step(1.4,ax));',
    'float ramp=(line(abs(ax-22.)-3.68,.085)+line(abs(ax-22.)-3.92,.027))*(1.-step(10.,q.y));',
    'float stripes=clamp(paint+side+ramp,0.,1.)*smoothstep(.34,.76,grain*.61+.43*n2(q*4.8));',
    'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.61,.41),stripes*.9);',
    'float seam=line(fract(ax*.26)-.5,.004)+line(fract(q.y*.26)-.5,.005);',
    'diffuseColor.rgb*=1.-clamp(seam,0.,1.)*.65*(1.-grating);',
    'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.61,.695,.78)*(.68+.41*grain),snow);',
    'float glossWet=wet*(1.-grating*.7)*(1.-stripes*.55);'
   ].join('\n')).replace('#include <roughnessmap_fragment>',[
    '#include <roughnessmap_fragment>',
    'roughnessFactor=clamp(.42+grain*.13-glossWet*.31+snow*.43,.12,1.);'
   ].join('\n')).replace('#include <normal_fragment_maps>',[
    '#include <normal_fragment_maps>',
    'normal=normalize(mix(normal,normalize(vNormal),glossWet*.44));'
   ].join('\n')).replace('#include <opaque_fragment>',[
    'if(wetEnable>.5&&wp.y<.13){',
    ' vec4 pRef=wetMatrix*vec4(wp,1.);',
    ' vec2 mirrorUV=pRef.xy/pRef.w;',
    ' float fade=smoothstep(0.,.036,min(min(mirrorUV.x,mirrorUV.y),min(1.-mirrorUV.x,1.-mirrorUV.y)));',
    ' float f=1.-max(0.,dot(normalize(vViewPosition),normal));',
    ' vec2 wig=vec2(n2(q*9.6),grain)-.5;',
    ' vec3 reflectLight=texture2D(wetMap,mirrorUV+wig*vec2(.009,.026)).rgb;',
    ' float rWeight=fade*(.09+f*f*.40)*(.16+.65*glossWet+.06*grating)*(1.-snow);',
    ' outgoingLight=mix(outgoingLight,reflectLight*vec3(.64,.74,.81),clamp(rWeight,0.,.7));',
    '}',
    '#include <opaque_fragment>'
   ].join('\n'))
 };
 const floor=mesh(scene,g,mat);floor.receiveShadow=true;
 const inset=group(scene);
 // recessed service lines with crossing panels
 for(let s of [-1,1]){
   for(let x of [1.03,1.25])box(inset,m.bolt,x*s,.006,2,.028,.014,64.6);
   for(let z=-29;z<34;z+=2){
     box(inset,m.iron,1.14*s,.01,z,.107,.025,.029);
     if((z+1)%6===0)box(inset,m.panel,1.14*s,.012,z+.09,.064,.022,.124);
   }
 }
 batch(inset);
 function reflect(r,cam,on){
   u.wetEnable.value=on?1:0;if(!on)return;
   floor.visible=false;inset.visible=false;
   cam.updateMatrixWorld();
   const a=mirrorCamera;
   a.projectionMatrix.copy(cam.projectionMatrix);
   a.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
   a.position.copy(cam.position);a.position.y*=-1;
   const dir=cam.getWorldDirection(new V());dir.y=-dir.y;
   a.up.set(0,1,0).applyQuaternion(cam.quaternion);a.up.y*=-1;
   a.lookAt(dir.add(a.position));a.updateMatrixWorld();
   u.wetMatrix.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(a.projectionMatrix).multiply(a.matrixWorldInverse);
   // Clip below the deck. Keeps the cliff foundations out of puddles.
   const pl=new T.Plane(new V(0,1,0),-.015).applyMatrix4(a.matrixWorldInverse);
   const clip=new T.Vector4(pl.normal.x,pl.normal.y,pl.normal.z,pl.constant);
   const M=a.projectionMatrix.elements,q=new T.Vector4((Math.sign(clip.x)+M[8])/M[0],(Math.sign(clip.y)+M[9])/M[5],-1,(1+M[10])/M[14]);
   clip.multiplyScalar(2/clip.dot(q));
   M[2]=clip.x;M[6]=clip.y;M[10]=clip.z+1;M[14]=clip.w;
   a.layers.set(0);
   r.setRenderTarget(reflectMap);r.clear();r.render(scene,a);
   floor.visible=true;inset.visible=true;
 }
 return {floor,reflect}
}
