// Encode a GoldSrc WAD3 archive. Texture colors are quantized per entry.
// Nearest palette colors are cached by 5-bit RGB cell for all four mip levels.
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp')
const signature=(s,b,i)=>b.write(s,i,Math.min(15,Buffer.byteLength(s)), 'ascii')
const cell=(r,g,b)=>(r>>3)*1024+(g>>3)*32+(b>>3)
function palette(bytes,mask){
 const hist=new Map()
 for(let i=0;i<bytes.length;i+=4){
  const r=bytes[i],g=bytes[i+1],b=bytes[i+2]
  if(mask&&bytes[i+3]<115)continue
  const id=cell(r,g,b);let q=hist.get(id)
  if(!q)hist.set(id,q=[0,0,0,0])
  q[0]+=r;q[1]+=g;q[2]+=b;q[3]++
 }
 const pts=Array.from(hist.values(),v=>[v[0]/v[3],v[1]/v[3],v[2]/v[3],v[3]])
 function group(points){
  let n=0,m=[0,0,0],v=[0,0,0]
  for(const p of points){n+=p[3];for(let j=0;j<3;j++){m[j]+=p[3]*p[j];v[j]+=p[3]*p[j]**2}}
  m=m.map(i=>i/n)
  v=v.map((a,j)=>(a/n-m[j]*m[j])*[1,1.26,.8][j])
  let k=v.indexOf(Math.max(...v))
  return {points,axis:k,weight:points.length<2?-1:Math.sqrt(n)*v[k],color:m.map(Math.round)}
 }
 let bins=[group(pts)]
 while(bins.length<(mask?255:256)){
  let biggest=0
  for(let i=1;i<bins.length;i++)if(bins[i].weight>bins[biggest].weight)biggest=i
  const {points,axis,weight,color}=bins[biggest]
  if(weight<0)break
  points.sort((p,q)=>p[axis]-q[axis])
  let n=1
  while(n<points.length-1&&points[n][axis]<color[axis])n++
  if(n===1||n===points.length-1)n=Math.ceil(points.length/2)
  bins[biggest]=group(points.slice(0,n));bins.push(group(points.slice(n)))
 }
 const table=Buffer.alloc(768),cache=new Int16Array(32768).fill(-1)
 for(let i=0;i<256;i++)table.set(mask&&i===255?[0,0,255]:bins[i%bins.length].color,i*3)
 function encode(level){
  let data=Buffer.alloc(level.length/4)
  for(let j=0,i=0;j<level.length;j+=4,i++){
   if(mask&&level[j+3]<115){data[i]=255;continue}
   const r=level[j],g=level[j+1],b=level[j+2],key=cell(r,g,b)
   let color=cache[key];if(color>=0){data[i]=color;continue}
   let best=Infinity
   for(let k=0;k<bins.length;k++){
    let d=(r-table[k*3])**2+1.26*(g-table[k*3+1])**2+.8*(b-table[k*3+2])**2
    if(d<best){best=d;color=k}
   }
   data[i]=cache[key]=color
  }
  return data
 }
 return {encode,table}
}
async function miptex(name,source,w,h,opts){
 if(!/^[!{A-Za-z_0-9-]{1,15}$/.test(name)||w%16||h%16)throw Error('bad texture '+name)
 const mask=name.startsWith('{')
 const raster=await sharp(source).resize(w,h,{fit:'fill'}).toColourspace('srgb').ensureAlpha().raw().toBuffer()
 if(opts.tint)for(let i=0;i<raster.length;i+=4)for(let c=0;c<3;c++)raster[i+c]=Math.max(0,Math.min(255,Math.round(raster[i+c]*opts.tint[c]+(opts.lift||0))))
 const {encode,table}=palette(raster,mask),head=Buffer.alloc(40),chunks=[],end=Buffer.alloc(772)
 signature(name,head,0);head.writeUInt32LE(w,16);head.writeUInt32LE(h,20)
 let off=40
 for(let j=0;j<4;j++){
  head.writeUInt32LE(off,24+j*4)
  const pixels=j?await sharp(raster,{raw:{width:w,height:h,channels:4}}).resize(w>>j,h>>j,{fit:'fill'}).raw().toBuffer():raster
  const data=encode(pixels);chunks.push(data);off+=data.length
 }
 end.writeUInt16LE(256);end.set(table,2)
 return Buffer.concat([head,...chunks,end])
}
async function wad(list,file){
 const header=Buffer.alloc(12),dir=Buffer.alloc(list.length*32),contents=[],sizes={}
 header.write('WAD3');header.writeUInt32LE(list.length,4);let pos=12
 for(let [i,t] of list.entries()){
  const [name,source,width=256,height=width,opts={}]=t
  if(sizes[name])throw Error('duplicate '+name)
  let b=await miptex(name,source,width,height,opts)
  let row=i*32
  dir.writeUInt32LE(pos,row);dir.writeUInt32LE(b.length,row+4);dir.writeUInt32LE(b.length,row+8);dir[row+12]=0x43
  signature(name,dir,row+16);contents.push(b);pos+=b.length;sizes[name]=[width,height]
 }
 header.writeUInt32LE(pos,8);fs.writeFileSync(file,Buffer.concat([header,...contents,dir]))
 return sizes
}
module.exports={wad,palette}
