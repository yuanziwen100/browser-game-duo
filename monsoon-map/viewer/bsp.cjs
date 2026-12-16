'use strict';
// GoldSrc v30, little endian. Convert Hammer (east, north, up) to Three (east, up, south).
// Keep the compiled polygon boundaries; no reconstruction from the editor's boxes.
const { createHash } = require('node:crypto');
const { floor, ceil, abs, max, min, fround } = Math;
const hidden = /^(?:sky|aaatrigger|clip|origin|null|hint|skip|bevel|solidhint|contentempty|contentwater)$/i;
const invisibleModel = /^(?:trigger_|func_(?:buyzone|hostage_rescue|bomb_target|escapezone|vip_safetyzone|ladder|clip|monsterclip|friction))/;
const prop = (s, def) => {
  const v = (s || '').trim().split(/\s+/).map(Number);
  return v.length === 3 && v.every(Number.isFinite) ? v : def;
};
function entities(bytes) {
  return Array.from(bytes.toString('latin1').matchAll(/\{([^{}]*)\}/g), m =>
    Object.fromEntries(Array.from(m[1].matchAll(/"([^"]*)"\s*"([^"]*)"/g), p => [p[1], p[2]])));
}
function assert(value, message) { if (!value) throw new Error(message); }
function decodeTexture(bytes, k) {
  if (k < 0) return null;
  const name = bytes.toString('latin1', k, k + 16).split('\0')[0].toLowerCase();
  const w = bytes.readUInt32LE(k + 16), h = bytes.readUInt32LE(k + 20);
  const start = bytes.readUInt32LE(k + 24);
  if (hidden.test(name)) return null;
  assert(start && w && h && w <= 4096 && h <= 4096, 'Expected embedded WAD3 texture: ' + name);
  const palette = k + bytes.readUInt32LE(k + 36) + (w >> 3) * (h >> 3);
  const colors = bytes.readUInt16LE(palette);
  assert(colors && colors <= 256 && palette + 2 + colors * 3 <= bytes.length, 'Invalid palette: ' + name);
  // Keep the original 8-bit indices, including transparent palette index 255.
  const indices = bytes.subarray(k + start, k + start + w * h);
  const rgb = bytes.subarray(palette + 2, palette + 2 + colors * 3);
  return { name, w, h, rgb, indices, mask:name[0] === '{', water:name[0] === '!', faces:[] };
}

function readBsp(bytes) {
  assert(bytes.length >= 124 && bytes.readInt32LE(0) === 30, 'A compiled BSP v30 map is required');
  const lengths = [1,20,1,12,1,24,40,20,1,8,28,2,4,4,64];
  const lumps = lengths.map((size,n) => {
    const offset = bytes.readInt32LE(4 + n * 8), count = bytes.readInt32LE(8 + n * 8);
    assert(offset >= 0 && count >= 0 && offset + count <= bytes.length && count % size === 0, 'Invalid BSP section ' + n);
    return bytes.subarray(offset, offset + count);
  });
  const [text, planes, tm, points, , , info, faces, lighting, , , , edges, refs, models] = lumps;
  assert(faces.length && models.length && points.length, 'No compiled polygons. Wait until the BSP stage is complete.');
  const entitiesList = entities(text);
  const owner = new Map(entitiesList.filter(e=>e.model?.[0] === '*').map(e => [Number(e.model.slice(1)), e]));
  const world = entitiesList.find(e=>e.classname === 'worldspawn') || {};
  const fog = entitiesList.find(e=>e.classname === 'env_fog') || {};
  const spawn = entitiesList.find(e=>e.classname === 'info_player_start');
  const environment = {
    sky: /^[a-z0-9_-]{1,32}$/i.test(world.skyname) ? world.skyname : 'mlstorm',
    fog:prop(fog.rendercolor,[85,110,108]), density:Number(fog.density) || .00032,
    rain:entitiesList.some(e=>e.classname === 'env_rain'), spawn:prop(spawn?.origin,[0,0,50])
  };
  const nTex = tm.readInt32LE(0);
  assert(nTex > 0 && nTex < 4096, 'Map must include embedded textures');
  const textures = Array.from({length:nTex},(_,i)=>decodeTexture(tm, tm.readInt32LE(4+i*4)));
  const stats = {
    bspVersion:30, sha256:createHash('sha256').update(bytes).digest('hex'),
    faces:faces.length / 20, models:models.length/64, usedModels:0, skipped:0,
    lit:0, unlit:0, lightBytes:lighting.length, mismatches:0,
    visible:0, triangles:0, masked:0, water:0
  };
  const patches = [], spans = new Map();
  const vec = (buffer, off) => [0,4,8].map(x=>buffer.readFloatLE(off + x));
  const coords = Array.from({ length:points.length/12 },(_,i)=>vec(points, i*12));
  const axes = Array.from({ length:info.length/40 },(_,n)=>{
    const offset = 40*n;
    return {s:vec(info,offset).concat(info.readFloatLE(offset+12)),
      t:vec(info,offset+16).concat(info.readFloatLE(offset+28)),
      texture:textures[info.readInt32LE(offset+32)]};
  });
  // Match the compiler's GetFaceExtents: double intermediates, a single
  // rounding to float before floor/ceil. This matters on shared lamp edges.
  const uv = (p, a) => fround(p[0]*a[0] + p[1]*a[1] + p[2]*a[2] + a[3]);
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  for (let model=0; model<stats.models; model++) {
    const ent = owner.get(model);
    const first = models.readInt32LE(model*64+56), count=models.readInt32LE(model*64+60);
    assert(first>=0 && count>=0 && first+count<=stats.faces,'Invalid model range');
    if (model && (invisibleModel.test(ent?.classname) || (ent?.rendermode !== '0' && ent?.renderamt === '0'))) continue;
    if (!count) continue;
    stats.usedModels++;
    const origin = prop(ent?.origin,vec(models,model*64+24));
    for (let face=first; face<first+count; face++) {
      const k=face*20;
      const {s,t,texture} = axes[faces.readUInt16LE(k+10)];
      if (!texture) continue;
      const firstEdge = faces.readInt32LE(k+4), n=faces.readUInt16LE(k+8);
      if (n<3) continue;
      const normal = vec(planes,faces.readUInt16LE(k)*20);
      if (faces.readUInt16LE(k+2)) for(let j=0;j<3;j++) normal[j]*=-1;
      const polygon = [];
      let u0=Infinity,v0=Infinity,u1=-Infinity,v1=-Infinity;
      for (let j=0; j<n; j++) {
        const edge = refs.readInt32LE((firstEdge+j)*4);
        const point = coords[edges.readUInt16LE(abs(edge)*4+(edge<0?2:0))];
        const a=uv(point,s), b=uv(point,t);
        u0=min(u0,a);u1=max(u1,a);v0=min(v0,b);v1=max(v1,b);
        polygon.push([point[0]+origin[0],point[1]+origin[1],point[2]+origin[2],a,b]);
      }
      // Convex faces may start with collinear edges at T-junctions.
      let signed=0;
      for(let j=0;j<n;j++){
        const [x,y,z]=polygon[j], [a,b,c]=polygon[(j+1)%n];
        signed += dot(normal,[y*c-z*b,z*a-x*c,x*b-y*a]);
      }
      if (signed < 0) polygon.reverse();
      const du=floor(u0/16), dv=floor(v0/16);
      const w=ceil(u1/16)-du+1, h=ceil(v1/16)-dv+1;
      const start = faces.readInt32LE(k+16);
      const styles = [...faces.subarray(k+12,k+16)].filter(x=>x!==255);
      const patch={polygon,du,dv,w,h,normal,model};
      if (start>=0 && lighting.length && styles.length) {
        const size=w*h*3;
        assert(start+size*styles.length<=lighting.length, 'Truncated light samples on face ' + face);
        spans.set(start,size*styles.length);
        patch.offset=start+max(0,styles.indexOf(0))*size;
        patches.push(patch);
        stats.lit++;
      } else stats.unlit++;
      stats.triangles+=n-2;
      if(texture.mask)stats.masked++;
      if(texture.water)stats.water++;
      texture.faces.push(patch);
      stats.visible++;
    }
  }
  stats.skipped=stats.faces-stats.visible;
  const offsets=[...spans.keys()].sort((a,b)=>a-b);
  stats.unusedLightBytes = lighting.length;
  for(let i=0; i<offsets.length; i++){
    const end=offsets[i]+spans.get(offsets[i]);
    stats.unusedLightBytes -= spans.get(offsets[i]);
    if(end > (offsets[i+1] ?? lighting.length)) stats.mismatches++;
  }
  return {textures:textures.filter(t=>t?.faces.length), environment, stats, lighting, patches};
}

// A separate non-repeating atlas. Replicate the edge texels around each face
// so bilinear interpolation never samples an unrelated surface.
function packLights({patches,lighting}) {
  const w=patches.length<128?512:2048;
  let x=1,y=1,row=0;
  patches.sort((a,b)=>b.h-a.h||b.w-a.w);
  for(const p of patches){
    if(x+p.w+1>w){y+=row+2;x=1;row=0;}
    p.x=x;p.y=y;x+=p.w+2;row=max(row,p.h);
  }
  const h=max(2,y+row+1);
  assert(h<=8192,'Light atlas is too large');
  const rgba=Buffer.alloc(w*h*4);
  for(const p of patches)for(let v=-1;v<=p.h;v++)for(let u=-1;u<=p.w;u++){
    const a=p.offset+3*(max(0,min(v,p.h-1))*p.w+max(0,min(u,p.w-1)));
    const b=4*((p.y+v)*w+p.x+u);
    rgba[b]=lighting[a];rgba[b+1]=lighting[a+1];rgba[b+2]=lighting[a+2];rgba[b+3]=255;
  }
  return {w,h,rgba};
}
module.exports={readBsp,packLights};
