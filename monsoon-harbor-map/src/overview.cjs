// Generate a north-up native CS 8x6-tile overview and a matching high-resolution tour chart.
const fs=require('node:fs'),assert=require('node:assert/strict')
const sharp=require('../../monsoon-map/node_modules/sharp')
const {palette}=require('../../monsoon-map/src/wad.cjs')
const {blocks,sites,streets,teams,floors,cameras}=require('../build/report.json')
const W=1024,H=768,zoom=2,ox=0,oy=0,u=W*zoom/8192
const at=([x,y])=>[W/2+(x-ox)*u,H/2+(oy-y)*u]
const out='package/cstrike/overviews/'
const ink='#102d34',sea='#183a41',straw='#e3daba',milk='#f3efd9'
const svg=[]
const add=s=>svg.push(s)
const num=n=>+n.toFixed(2)
const attrs=(o)=>Object.entries(o).map(([k,v])=>k+'="'+(typeof v==='number'?num(v):v)+'"').join(' ')
function shape(tag,props){add('<'+tag+' '+attrs(props)+'/>' )}
function rect(x,y,w,h,fill,stroke='none',sw=0,rx=0){
 shape('rect',{x:x-w/2,y:y-h/2,width:w,height:h,fill,stroke,'stroke-width':sw,rx})
}
function circle(cx,cy,r,fill,stroke='none',sw=0){shape('circle',{cx,cy,r,fill,stroke,'stroke-width':sw})}
function line(x1,y1,x2,y2,stroke,width=1){shape('line',{x1,y1,x2,y2,stroke,'stroke-width':width})}
function words(x,y,text,fill,size,weight=700,spacing=.3){
 add('<text '+attrs({x,y,fill,'text-anchor':'middle','font-size':size,'font-weight':weight,'letter-spacing':spacing})+'>'+text+'</text>')
}
function start(x,y,degrees=0){add('<g transform="translate('+x+' '+y+') rotate('+degrees+')">')}
function end(){add('</g>')}
function ground(){
 add('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 768" width="2048" height="1536" font-family="PingFang SC, STHeiti, Arial, sans-serif">')
 add('<defs><pattern id="paving" patternUnits="userSpaceOnUse" width="25" height="25"><rect width="25" height="25" fill="#ded7b7"/><path d="M0 0H25M0 0V25" fill="none" stroke="#cec7a7" stroke-width="1.25"/></pattern>')
 add('<pattern id="slats" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#d5b57e"/><path d="M0 1H6" stroke="#ae8f61" stroke-width="1.1"/></pattern>')
 add('<pattern id="roof" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 1H5" stroke="#86aaa3" opacity=".32" stroke-width="1"/></pattern></defs>')
 rect(512,384,767,746,sea,'#467275',1.5,8)
 for(let x=142;x<=882;x+=20){
  const h=(x-142)%100===0?8:4
  for(const y of [18,750])line(x,y-h/2,x,y+h/2,'#6a8a80',1.2)
 }
 for(let y=24;y<=744;y+=20)for(const x of [136,888])line(x-2,y,x+2,y,'#64857d',1.2)
 for(const f of floors){
  const [x,y]=at([(f.x0+f.x1)*.5,(f.y0+f.y1)*.5])
  const skin={stone:'url(#paving)',mud:'#ccb58c',wood:'url(#slats)',metal:'#85a3a3'}[f.kind]
  rect(x,y,(f.x1-f.x0)*u+.3,(f.y1-f.y0)*u+.3,skin)
 }
 for(const b of blocks.filter(b=>b.kind==='lintel')){
  const [x,y]=at([b.x,b.y])
  add('<g opacity=".52" stroke-dasharray="4 3">')
  rect(x,y,b.w*u,b.d*u,'none','#355853',1.5)
  end()
 }
}
function block(b){
 const [x,y]=at([b.x,b.y]),w=b.w*u,d=b.d*u
 if(b.kind==='house'){
  const shell=['#445d61','#28545f','#485e56','#825746','#315965'][b.s]
  const roof=['#637b78','#476e73','#6b7d69','#9e6e53','#537579'][b.s]
  rect(x+2,y+3,w+1,d+1,'#867e65')
  rect(x,y,w,d,shell,ink,2.7,1.8)
  rect(x-w*.23,y,w*.48-2,d-4,roof)
  rect(x,y,w-5,d-5,'url(#roof)')
  line(x,y-d*.5+1,x,y+d*.5-1,ink,2.7)
  line(x-1.8,y-d*.5+1,x-1.8,y+d*.5-1,'#95a28f',1.1)
  line(x-w/2+2,y-d/2+1.1,x+w/2-2,y-d/2+1.1,'#afb59f',1.4)
  if(b.id===4){
   circle(x,y,23,ink,'#ceaa67',2)
   circle(x,y,17,'#64736a','#9ba590',1.2)
   circle(x,y,11,'#839486','#b2b79e',1.1)
   circle(x,y,4,ink)
  }else if(b.id===1){
   rect(x-26,y,21,28,ink,'#d6ae69',2)
   rect(x-11,y+1,81,9,ink,'#d6ae69',2)
   line(x-36,y-4,x-9,y-16,'#d6ae69',1.8)
   line(x-9,y-16,x+23,y-4,'#d6ae69',1.8)
  }
 }else if(b.kind==='wall'){
  rect(x,y,w+.4,d+.4,'#324e54',ink,2,1)
  if(w>d)line(x-w/2+1,y-d/2+1,x+w/2-1,y-d/2+1,'#849087',1)
  else line(x-w/2+1,y-d/2+1,x-w/2+1,y+d/2-1,'#849087',1)
 }else if(b.kind!=='lintel'){
  const bags=b.kind==='bags'
  rect(x+1.4,y+1.4,w,d,'#81785d','none',0,bags?3:1)
  rect(x,y,w,d,bags?'#7b815e':b.s?'#536970':'#896849',ink,1.65,bags?3:1)
  for(const k of [-1,1]){
   if(bags)line(x+w*k*.21,y-d*.5,x+w*k*.21,y+d*.5,'#313f38',1.3)
   else if(b.s)line(x-w*.3,y+k*d*.33,x+w*.3,y+k*d*.33,'#a1b0a5',1.5)
   else line(x-w/2+1.5,y+k*(d/2-1.5),x+w/2-1.5,y-k*(d/2-1.5),'#d6b679',1.5)
  }
 }
}
function wayfinding(){
 for(const {pos,code,name,r,color} of sites){
  const [x,y]=at(pos)
  start(x,y)
  circle(0,0,r*u,color,ink,2.6)
  add('<g stroke-dasharray="9 4">')
  circle(0,0,r*u-4,'none',ink,1.4)
  end()
  words(0,8,code,ink,47,900)
  words(0,24,name,ink,12.5,800)
  end()
 }
 for(const [i,{pos,name}] of streets.entries()){
  const [x,y]=at(pos)
  const label=i<2?name.slice(0,2):name
  start(x+(i===5?13:i===6?8:0),y+(i===0?-57:i===1?44:i===6?6:0),i===2||i===6?-90:0)
  const w=i<2?68:[2,3,6,7].includes(i)?63:45
  rect(0,0,w,22,i<2?ink:'#ede5c8',i<2?milk:'#95896c',1.15,4)
  words(0,5,label,i<2?milk:ink,14,700,.1)
  end()
 }
 for(const side of teams)for(const point of side)circle(...at(point),2.4,ink,'#f5f1d9',.7)
 // North points up in both renderers. Leave empty margins transparent in the BMP.
 start(68,106)
 circle(0,0,37,sea,'#62817b',1.4)
 for(let i=0;i<36;i++){
  start(0,0,i*10)
  line(0,-35,0,i%9===0?-27:-32,'#b3c9bd',i%9===0?1.8:.8)
  end()
 }
 words(0,-46,'N',milk,18,900)
 shape('path',{d:'M0 -28 L-10 11 L0 4 L10 11Z',fill:'#ffd16c'})
 shape('path',{d:'M0 27 L-9 14 L0 8 L9 14Z',fill:'#7ba5a1'})
 end()
 words(67,197,'灰渡港',milk,22,800,2)
 words(67,216,'GREYWATER', '#92b6b0',10,700,1.3)
 for(const [k,title] of ['可通行','建筑','掩体'].entries()){
  const y=598+32*k
  rect(35,y,16,16,[straw,'#37555b','#8a6847'][k],'#94b6a6',1.1,2)
  words(78,y+4.5,title,milk,13)
 }
 line(19,712,119,712,milk,2)
 for(const x of [19,69,119])line(x,706,x,716,milk,2)
 words(69,702,'10 m',milk,14)
 add('</svg>')
}
function bitmap(table,indices){
 const start=54+4*256,raw=Buffer.alloc(start+W*H)
 raw.write('BM',0,'ascii')
 for(const [i,v] of [[2,raw.length],[10,start],[14,40],[18,W],[22,H],[34,W*H],[38,2835],[42,2835],[46,256],[50,256]])raw.writeUInt32LE(v,i)
 raw.writeUInt16LE(1,26);raw.writeUInt16LE(8,28)
 for(let j=0;j<256;j++)for(let i=0;i<3;i++)raw[54+4*j+i]=table[j*3+2-i]
 for(let row=0;row<H;row++)indices.copy(raw,start+(H-row-1)*W,row*W,(row+1)*W)
 return raw
}
function validate(pixels){
 const sx=(8192/zoom)/8,sy=-(8192/(zoom*4/3))/6
 for(const [x,y] of [...teams.flat(),...sites.map(p=>p.pos),...streets.map(p=>p.pos),...blocks.map(b=>[b.x,b.y]),...cameras]){
  const [a,b]=at([x,y])
  assert(a>=0&&a<W&&b>=0&&b<H)
  const X=ox-4096/zoom+(Math.floor(a/128)+(a%128)/128)*sx
  const Y=oy+4096/(zoom*4/3)+(Math.floor(b/128)+(b%128)/128)*sy
  assert(Math.abs(X-x)<1e-6&&Math.abs(Y-y)<1e-6)
  assert.notEqual(pixels[Math.floor(b)*W+Math.floor(a)],255)
 }
}
async function main(){
 ground()
 for(const kind of ['house','wall','bags','crate'])blocks.filter(b=>b.kind===kind).forEach(block)
 wayfinding()
 const input=Buffer.from(svg.join(''))
 fs.mkdirSync(out,{recursive:true})
 fs.writeFileSync('build/overview.svg',input)
 fs.writeFileSync('build/chart.json',JSON.stringify({zoom,ox,oy}))
 await sharp(input).png({palette:true,colours:192}).toFile('build/overview.png')
 const raw=await sharp(input).resize(W,H).ensureAlpha().raw().toBuffer()
 const {table,encode}=palette(raw,true),pixels=encode(raw)
 table.set([0,255,0],765)
 validate(pixels)
 fs.writeFileSync(out+'de_monsoon.bmp',bitmap(table,pixels))
 fs.writeFileSync(out+'de_monsoon.txt',['global','{','    ZOOM '+zoom.toFixed(4),'    ORIGIN '+ox+' '+oy+' 0','    ROTATED 1','}',
   'layer','{','    IMAGE "overviews/de_monsoon.bmp"','    HEIGHT 0','}',''].join('\r\n'),'ascii')
 console.log('Overview 1024×768, north up, checked',teams.flat().length+sites.length+streets.length+blocks.length+cameras.length,'points')
}
main().catch(e=>{console.error(e);process.exitCode=1})
