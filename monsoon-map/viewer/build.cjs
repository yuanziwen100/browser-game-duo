#!/usr/bin/env node
'use strict';
// node viewer/build.cjs --bsp build/cs_monsoon.bsp --out preview.html --assets package/cstrike
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { parseArgs } = require('node:util');
const { readBsp, packLights } = require('./bsp.cjs');
const resolve = require('./resolve.cjs');
const esbuild = require(resolve('esbuild'));
let sharp;
try { sharp = require(resolve('sharp')); } catch {}
const THREE = resolve('three');
const read = p => fs.readFileSync(path.join(__dirname,p),'utf8');
const {values:args} = parseArgs({options:{
  bsp:{type:'string'},out:{type:'string'},assets:{type:'string'},
  quiet:{type:'boolean'},silent:{type:'boolean'}
}});

function png(width,height,rgb) {
  // Lossless fallback for installations without a native WebP encoder.
  function chunk(tag,data) {
    const bytes=Buffer.alloc(12+data.length);
    bytes.writeUInt32BE(data.length);bytes.write(tag,4);data.copy(bytes,8);
    let sum=0xffffffff;
    for (const byte of bytes.subarray(4,-4)) {
      sum^=byte;
      for(let k=0;k<8;k++)sum=(sum>>>1)^((sum&1)?0xedb88320:0);
    }
    bytes.writeUInt32BE((sum^0xffffffff)>>>0,bytes.length-4);
    return bytes;
  }
  const info=Buffer.alloc(13);
  info.writeUInt32BE(width);info.writeUInt32BE(height,4);
  info[8]=8;info[9]=2;
  const stride=width*3, scan=Buffer.alloc((stride+1)*height);
  for(let y=0;y<height;y++){
    scan[y*(stride+1)]=1;
    for(let x=0;x<stride;x++){
      const n=y*stride+x;
      scan[y*(stride+1)+x+1]=rgb[n]-(x<3?0:rgb[n-3]);
    }
  }
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',info),
    chunk('IDAT',zlib.deflateSync(scan,{level:8})),chunk('IEND',Buffer.alloc(0))]);
}

async function skyImages(assets, name) {
  const pairs = await Promise.all(['rt','lf','ft','bk','up','dn'].map(async dir=>{
    const file = path.join(assets,'gfx','env',name+dir+'.tga');
    if (!fs.existsSync(file)) return null;
    const b=fs.readFileSync(file);
    const width=b.readUInt16LE(12), height=b.readUInt16LE(14), stride=b[16]/8;
    const offset=18+b[0];
    if (b[2]!==2 || b[1] || ![3,4].includes(stride) || offset+width*height*stride>b.length) {
      throw Error('Expected an uncompressed RGB sky image: '+file);
    }
    // Keep the GoldSrc left-bottom coordinate convention on all six faces.
    const rgb=Buffer.alloc(width*height*3);
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const i=offset+((b[17]&32?height-1-y:y)*width+(b[17]&16?width-1-x:x))*stride;
      const j=3*(y*width+x);
      rgb[j]=b[i+2];rgb[j+1]=b[i+1];rgb[j+2]=b[i];
    }
    if(!sharp)return [dir,'data:image/png;base64,'+png(width,height,rgb).toString('base64')];
    const webp=await sharp(rgb,{raw:{width,height,channels:3}}).webp({quality:94,effort:4}).toBuffer();
    return [dir,'data:image/webp;base64,'+webp.toString('base64')];
  }));
  if (pairs.some(Boolean) && !pairs.every(Boolean)) throw Error('Missing sky faces for '+name);
  return pairs.every(Boolean)? Object.fromEntries(pairs):{};
}

// Rasterize upper surfaces for the rain shader. Sheltered interiors stay dry.
// This field is separate from the navigation and collision data of the game.
function roofField(map) {
  const width=512, span=5632, step=width/span, field=Buffer.alloc(width*width);
  for(const texture of map.textures) {
    if(texture.mask || texture.water) continue;
    for(const {polygon,normal} of texture.faces) {
      if(normal[2]<.05) continue;
      const points=polygon.map(([x,y,z])=>[x*step+width/2-.5,y*step+width/2-.5,z]);
      const a=points[0];
      for(let j=2;j<points.length;j++){
        const b=points[j-1],c=points[j];
        const u=b[0]-a[0],v=b[1]-a[1],w=c[0]-a[0],h=c[1]-a[1],det=u*h-v*w;
        if(det<1e-6)continue;
        const x0=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0])));
        const x1=Math.min(width-1,Math.floor(Math.max(a[0],b[0],c[0])));
        const y0=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1])));
        const y1=Math.min(width-1,Math.floor(Math.max(a[1],b[1],c[1])));
        for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
          const i=((x-a[0])*h-(y-a[1])*w)/det, k=((y-a[1])*u-(x-a[0])*v)/det;
          if(i<0 || k<0 || i+k>1) continue;
          const level=Math.ceil((a[2]+i*(b[2]-a[2])+k*(c[2]-a[2])+40)/4);
          const at=y*width+x;
          field[at]=Math.min(255,Math.max(field[at],level));
        }
      }
    }
  }
  return {width,span,field};
}

function serialize(map) {
  const atlas=packLights(map),roof=roofField(map);
  const blocks=[];
  let size=0;
  function append(bytes) {
    const start=size, pad=(4-bytes.byteLength%4)%4;
    blocks.push(Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength));
    if(pad)blocks.push(Buffer.alloc(pad));
    size+=bytes.byteLength+pad;
    return [start,bytes.length];
  }
  const materials=[];
  const count=map.textures.reduce((v,tx)=>v+tx.faces.reduce((a,f)=>a+f.polygon.length,0),0);
  const vertices=new Float32Array(8*count);
  const indices=new Uint32Array(map.stats.triangles*3);
  let v=0,i=0;
  for (const {name,w,h,indices:pixels,rgb,mask,water,faces} of map.textures) {
    const start=i;
    for (const p of faces) {
      const first=v/8;
      for (const [x,y,z,u,t] of p.polygon) {
        vertices[v++]=x; vertices[v++]=z; vertices[v++]=-y;
        vertices[v++]=u/w; vertices[v++]=t/h;
        vertices[v++]=p.x===undefined?-1:(p.x+.5+u/16-p.du)/atlas.w;
        vertices[v++]=p.y===undefined?-1:(p.y+.5+t/16-p.dv)/atlas.h;
        vertices[v++]=p.normal[2];
      }
      for(let j=2;j<p.polygon.length;j++){
        indices[i++]=first; indices[i++]=first+j-1; indices[i++]=first+j;
      }
    }
    materials.push({name,w,h,mask,water,start,count:i-start,pixels:append(pixels),rgb:append(rgb)});
  }
  if(v!==vertices.length || i!==indices.length) throw Error('Invalid geometry packing');
  const scene={stats:map.stats,environment:map.environment,materials,
    vertices:append(vertices),indices:append(indices),
    lights:{w:atlas.w,h:atlas.h,pixels:append(atlas.rgba)},
    shelter:{width:roof.width,span:roof.span,pixels:append(roof.field)}
  };
  scene.binary=zlib.gzipSync(Buffer.concat(blocks),{level:8,mtime:0}).toString('base64');
  return scene;
}

async function main() {
  if(!args.bsp || !args.out || !args.assets) throw Error('Required: --bsp <map.bsp> --out <single.html> --assets <cstrike>');
  const map=readBsp(fs.readFileSync(args.bsp));
  if(map.stats.mismatches)throw Error('Overlapping lightmap data: '+map.stats.mismatches+' faces');
  if(!map.stats.lit && !args.quiet) console.warn('Map has no light samples; using provisional lighting.');
  const root=path.resolve(args.assets);
  const sky=await skyImages(root,map.environment.sky);
  if(map.environment.sky==='mlstorm' && map.stats.models>1 && !Object.keys(sky).length){
    throw Error('Missing mlstorm sky images. Check --assets and its gfx/env folder.');
  }
  const scene=serialize(map);
  scene.sky=sky;
  scene.clean=!!args.quiet;
  const audio=path.join(root,'sound/monsoon/drizzle.wav');
  if(!args.silent&&fs.existsSync(audio))scene.audio='data:audio/wav;base64,'+fs.readFileSync(audio).toString('base64');
  const bundle=esbuild.buildSync({
    entryPoints:[path.join(__dirname,'app.js')],bundle:true,minify:true,write:false,
    alias:{three:path.join(path.dirname(THREE),'three.module.js')},target:'es2020',legalComments:'none'
  }).outputFiles[0].text;
  const license=fs.readFileSync(path.join(path.dirname(THREE),'../LICENSE'),'utf8');
  const html=read('shell.html')
    .replace('/*STYLE*/',()=>read('style.css'))
    .replace('/*SCENE*/',()=> 'const MAP_DATA='+JSON.stringify(scene).replace(/</g,'\\u003c')+';')
    .replace('/*JS*/',()=> bundle.replace(/<\/script/gi,'<\\/script')+'\n/*'+license+'*/');
  const file=path.resolve(args.out);
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,html);
  if(!args.quiet)console.log(JSON.stringify({...map.stats,skyFaces:Object.keys(sky).length,materials:map.textures.length,
    atlas:[scene.lights.w,scene.lights.h],outputBytes:Buffer.byteLength(html)}));
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
