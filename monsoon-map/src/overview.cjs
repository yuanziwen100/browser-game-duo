// A single, indexed top-down layer for cs_monsoon. Drawn from the same
// geography as map.cjs, with no game textures or proprietary artwork.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const sharp = require('sharp')
const {palette} = require('./wad.cjs')
const report = JSON.parse(fs.readFileSync(path.join(__dirname, '../build/report.json'), 'utf8'))
const folder = path.join(__dirname, '../package/cstrike/overviews')
const W = 1024, H = 768, zoom = 1.8, ox = 0, oy = 50
const unit = W * zoom / 8192
// For ROTATED 0, bitmap columns go south (-Y) and rows go west (-X).
// Both axes have the same number of Hammer units per pixel.
const at = (x, y) => [W/2 + (oy-y)*unit, H/2 + (ox-x)*unit]
const rx = x => Math.round((x-8)*22)*2
const ry = z => Math.round((-z-4)*22)*2
const ru = v => Math.round(v*22)*2
const ink = '#112e34', trim = '#244849', walls = '#153535'
const sand = '#ecc271', canvas = '#eedda6', light = '#f3edd4'
const ready = '#69f3d9', amber = '#ffba40', rust = '#ec864d'
const svg = []
const add = s => svg.push(s)
const f = x => Number(x.toFixed(2))
const p = a => a.map(f).join(' ')
const stroke = (color, width) => color ? ' stroke="'+color+'" stroke-width="'+f(width)+'"' : ''
const group = (x,y,angle=0,opacity=1) => add('<g transform="translate('+p([x,y])+') rotate('+angle+')" opacity="'+opacity+'">')
const end = () => add('</g>')
function rect(x,y,w,h,fill,c,sw=1,rad=0){
  add('<rect x="'+f(x-w/2)+'" y="'+f(y-h/2)+'" width="'+f(w)+'" height="'+f(h)+'" rx="'+rad+'" fill="'+fill+'"'+stroke(c,sw) + '/>')
}
function dot(x,y,r,fill,c,sw=1){
  add('<circle cx="'+f(x)+'" cy="'+f(y)+'" r="'+f(r)+'" fill="'+fill+'"'+stroke(c,sw)+'/>')
}
function line(x1,y1,x2,y2,color,width=1,dash=''){
  add('<path d="M'+p([x1,y1])+'L'+p([x2,y2])+'" fill="none"'+stroke(color,width)+(dash?' stroke-dasharray="'+dash+'"':'')+'/>')
}
function shape(d,fill,c,sw=1) {
  add('<path d="'+d+'" fill="'+fill+'"'+stroke(c,sw)+'/>')
}
function pad(x,y,w,d,fill,c,sw=1,rad=0){
  rect(...at(x,y),d*unit,w*unit,fill,c,sw,rad)
}
let seed=0x1e6708
const rng=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
const sea='M30 10L103 8L138 15L204 7L316 10L386 5L528 10L612 11L637 8L793 9L846 15L864 27Q901 42 904 76L916 110Q914 172 955 209L987 251Q1008 270 1008 341L1018 403L1016 524L1003 586Q981 623 953 635L918 698L892 711Q875 752 817 756L656 757L581 752L442 760L375 754L202 758L110 752L31 758L14 751L6 705L11 641L5 521L10 459L7 253L12 202L7 68L15 31Z'
function defs(){
  add('<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="1536" viewBox="0 0 1024 768" stroke-linejoin="round">')
  add('<defs><clipPath id="coast"><path d="'+sea+'"/></clipPath>'+
      '<clipPath id="land"><rect x="25" y="29" width="817" height="710"/></clipPath>'+
      '<linearGradient id="river" x1="0" y1="0" x2=".4" y2="1"><stop stop-color="#0c242f"/><stop offset=".58" stop-color="#17505c"/><stop offset="1" stop-color="#0e2a39"/></linearGradient>'+
      '<linearGradient id="soil" x1=".2" x2="1" y2=".6"><stop stop-color="#879980"/><stop offset=".48" stop-color="#adc0a5"/><stop offset="1" stop-color="#b2b99a"/></linearGradient>'+
      '<pattern id="stripe" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><path d="M0 0V8" stroke="#f2dba2" stroke-width="3" opacity=".4"/></pattern>'+
      '<pattern id="plane" width="38" height="38" patternUnits="userSpaceOnUse"><path d="M38 0H0V38" fill="none" stroke="#f3f5d9" stroke-width="1.1" opacity=".14"/></pattern></defs>')
}
function beach(){
  shape(sea,'url(#river)','#19434a',3)
  add('<g clip-path="url(#coast)">')
  for(let i=0;i<1400;i++){
    const u=rng()*W, v=rng()*H, l=1+rng()*12
    line(u,v,u+l*.3,v-l,rng()<.65?'#225460':'#2a6267',.55+rng()*.9)
  }
  for(const offset of [38,23,10]){
    pad(0,400,3152+offset*2/unit,3632+offset*2/unit,'none','#367679',1.1,offset)
    pad(-352,-1613,847+offset*2/unit,394+offset*2/unit,'none','#367679',.9,offset)
  }
  // Port and island boundary. The darker band is outside the playable railings.
  pad(0,400,3152,3632,'#365c4b','#89aaa0',3)
  add('<g clip-path="url(#land)">')
  for(let i=0;i<3;i++){
    const width=i===2?6:13
    for(let u=17;u<866;u+=7){
      const v=i===2?34:725
      dot(u,v+rng()*14,4+rng()*width,['#3f6954','#567957','#507351'][i])
    }
    for(let v=28;v<738;v+=8)
      dot(29+rng()*12,v,5+rng()*width,['#47654b','#527755','#3a6350'][i])
  }
  end()
  pad(27.5,373,2975,3530,'url(#soil)',ink,3)
  // Narrow sand paths and field marks, far below the contrast of the walls.
  for(let i=0;i<600;i++){
    const u=57+rng()*764, v=60+rng()*635, s=2+rng()*10
    group(u,v,0,.14)
    rect(0,0,s*2,s*.7,rng()>.52?'#6a8866':'#dce1bb',null,0,1.2)
    end()
  }
  pad(27.5,373,2975,3530,'url(#plane)')
  for(let s of [-1460,1515])pad(s,410,20,3600,'#2e4843',ink,1.3)
  pad(24,2138,3000,22,'#2e4843',ink,1.4)
  for(let [a,b] of [[-1460,-775],[71,1515]])pad((a+b)/2,-1392,b-a,20,'#667561',ink,1.6)
  end()
}
function pier() {
  // Quay, rescue apron, tied ferry and the two timber portals.
  pad(-352,-1613,846,394,'#538980',ink,3)
  for(let y=-1802;y<-1417;y+=26)pad(-352,y,816,2,'#396861')
  pad(-352,-1628,798,342,'none',ready,2.7)
  for(let x of [-769,65]){
    pad(x,-1614,13,402,trim,ink,1)
    for(let y=-1792;y<-1388;y+=96)dot(...at(x,y),2.5,trim,ink)
  }
  for(const [x,y,w] of [[-352,-1352,422],[-176,1751,446]]){
    for(const s of [-1,1])pad(x+s*w/2,y,24,30,ink)
    const a=at(x-w*.5,y),b=at(x+w*.5,y)
    line(...a,...b,'#556259',2,'5 4')
  }
  for(let x=-750;x<=66;x+=98)dot(...at(x,-1808),2.5,ink)
  for(let i=0;i<8;i++)pad(-712+103*i,-1454,80,6,ready)
  pad(-190,1918,844,338,'#a78d5c','#654d30',1.7,3)
  pad(-190,1918,816,309,'none','#edc071',2,2)
  for(let [x,y,w,d] of [[-352,-1628,798,342],[-190,1918,816,309]]){
    group(...at(x,y),0,.48)
    rect(0,0,d*unit-7,w*unit-7,'url(#plane)')
    end()
  }
  // Distinctive chevrons stay clear of the actual spawn markers.
  for(const [x,y,angle,c] of [[-352,-1752,180,ready],[-190,2048,0,'#ffdfa0']]){
    group(...at(x,y),angle)
    shape('M-5 -14L4 0L-5 14H0L9 0L0 -14Z',c)
    end()
  }
  group(...at(-316,-2010),0,.92)
  rect(4,5,53,142,'#0d2a32',null,0,9)
  rect(0,0,47,136,'#4f7775','#0d2c38',2.5,5)
  rect(0,-30,39,67,'#416762','#315954',1.6,4)
  for(let i=-53;i<-4;i+=7)line(-15,i,15,i,'#6b8e81',1.5)
  rect(1,23,40,61,'#568d86','#244849',2,3)
  rect(1,23,33,54,'#81aaa1','#325954',1.4,2)
  line(0,13,0,45,'#456761',3)
  line(-12,34,10,34,'#456761',3)
  dot(0,34,4,'#e0bb79',trim,1.5)
  for(let v of [-57,57])line(-21,v,-45,v*1.25,'#75948a',1.2)
  end()
}
function palms(trees){
  for(const [x,z,h] of trees){
    const X=rx(x), Y=ry(z)
    if(Y < -1360||Y>1744||X<-1434||X>1494)continue
    group(...at(X,Y),Math.round(rng()*360))
    const r=Math.min(18,ru(h)*unit*.24)
    for(let i=0;i<9;i++){
      const turn=i*40
      group(0,0,turn,.8)
      const l=r*(.58+.46*rng())
      shape('M0 0Q'+p([l*.46,-6])+' '+p([l,1])+'Q'+p([l*.52,5])+' 0 0',i%2?'#57805c':'#446853')
      line(1,0,l*.76,-.8,'#86a26a',.85)
      end()
    }
    dot(0,0,2.8,trim)
    end()
  }
}
function building(b,house,i){
  const [x,y,w,d,h,room]=house
  const [u,v]=at(x,y)
  const a=d*unit,breadth=w*unit
  const zone=report.actors.some(([xx,yy])=>Math.abs(xx-x)<w/2 && Math.abs(yy-y)<d/2)
  const main=zone?0:b.direction
  if(!room){
    group(u,v,main%2?90:0)
    const len=main%2?a:breadth, span=main%2?breadth:a
    const low=b.style===4?'#3a504e':'#304952',high=b.style===4?'#48655d':'#47636b'
    rect(3,3,span+2,len+2,'#667866',null,0,2)
    rect(0,0,span,len,low,ink,3,1.4)
    rect(-span*.24,0,span*.43,len-5,high)
    for(let y=-len/2+5;y<len/2-3;y+=5.4)line(-span/2+3,y,span/2-3,y,'#203e45',.8)
    line(0,-len/2+1,0,len/2-1,'#193440',3.2)
    line(-1,-len/2+1,-1,len/2-1,'#869990',1.4)
    line(-span/2+2,-len/2+2,-span/2+2,len/2-2,'#91a590',1.2)
    end()
    return
  }
  // Interior floor, door gaps and jambs follow house() in the map generator.
  rect(u,v,a,breadth,zone?'#e7bc65':'#d6d4aa')
  for(let yy=-breadth/2+6;yy<breadth/2-4;yy+=6)
    line(u-a/2+3,v+yy,u+a/2-3,v+yy,zone?'#d6a951':'#c4c398',.8)
  for(let side=0;side<4;side++){
    group(u,v,-side*90)
    const span=(side%2?d:w)*unit
    const door=side===main||side===(main+2)%4||side===(i===4?1:3)
    const gap=(side===main?(i===16?166:112):94)*unit
    const offset=(side%2?w:d)*unit/2-1.6
    if(!door)rect(offset,0,4.8,span+1.7,walls)
    else for(const s of [-1,1]){
      rect(offset,s*(span+gap)/4,4.8,(span-gap)/2+1.5,walls)
      rect(offset,s*(gap/2+1.5),7,3,zone?'#9f4b24':'#517460')
      line(offset-4,s*(gap/2-1),offset+1,s*(gap/2-1),canvas,1.5)
    }
    end()
  }
  if(zone) {
    // The A and B signs belong to the rooms; do not cover either pair of actors.
    const A=i===4
    const [cx,cy]=at(x+(A?1:-1)*(w/2-42),y+84)
    rect(cx,cy,41*unit,49*unit,'#806344',ink,1.4)
    for(const sign of [-1,1])line(cx-3.4,cy+sign*4,cx+3.4,cy-sign*4,'#e1b574',1)
    group(u,v+(A?-6:6))
    dot(0,0,15,ink,canvas,1.7)
    shape(A?'M-10 9L-3 -10H3L10 9H5L3 5H-3L-5 9ZM-2 1H2L0 -5Z':
      'M-7 -10H2Q10 -10 7 -2L5 0Q10 2 7 7Q5 10 1 10H-7ZM-2 -6V-2H1Q4 -2 3 -5L1 -6ZM-2 2V6H2Q5 5 3 2Z',amber)
    end()
  }
}
function prop(b){
  let w=ru(b.d)*unit,h=ru(b.w)*unit
  const [x,y]=at(rx(b.x),ry(b.z))
  if(b.kind==='tent'){
    group(x,y)
    rect(2,2,w,h,'#647962',null,0,4)
    rect(0,0,w,h,'#45664f',ink,2.7,3)
    rect(-w/4+1,0,w/2-2,h-3,'#607d5d')
    line(0,-h/2,0,h/2,ink,2)
    for(const a of [-1,1])for(const c of [-1,1])
      line(a*(w/2-1),c*(h/2-1),0,c*(h/2-6),'#8da479',1.3)
    end()
  }else if(b.kind==='truck'){
    const rotate=b.w>b.d
    if(rotate)[w,h]=[h,w]
    group(x,y,rotate?-90:0)
    for(const k of [-.36,-.2,.36])rect(w*k,0,7,h+2.6,ink,null,0,1.5)
    rect(0,0,w,h-2.8,'#465e54',ink,2,1.7)
    rect(-w*.16,0,w*.58,h-5,'#263f39','#687a60',1)
    for(let i=-w/2+7;i<w*.15;i+=5)line(i,-h/2+4,i,h/2-4,'#50665c',1.3)
    rect(w*.31,0,w*.27,h-5,'#849177',ink,1.3)
    rect(w*.406,0,4,h-7,ink)
    for(const s of [-1,1])rect(w*.48,s*(h/2-4),1.7,3.2,canvas)
    end()
  }else if(b.kind==='crate'){
    rect(x+1.6,y+1.8,w,h,'#718067')
    rect(x,y,w,h,b.idx%5===1?'#566956':'#796047',ink,1.6,1)
    group(x,y)
    for(const s of [-1,1])line(1.5-w/2,s*(h/2-1.5),w/2-1.5,s*(b.idx%5===1?1:-1)*(h/2-1.5),'#bda678',1.23)
    end()
  }else if(b.kind==='tank'||b.kind==='drum'){
    const tank=b.kind==='tank'
    dot(x,y,h/2,tank?'#416169':'#885940',ink,1.7)
    dot(x,y,h*.32,tank?'#617875':'#ad7956',tank?'#2f4d58':undefined,1.3)
    if(tank)dot(x+2,y-2,2.7,ink)
  }else if(['bags','logs','barrier'].includes(b.kind)){
    group(x,y,w<h?90:0)
    const L=Math.max(w,h),t=Math.max(4,Math.min(w,h))
    const wood=b.kind==='logs'
    rect(0,0,L,t,wood?'#80664a':b.kind==='bags'?'#6c7554':'#475956',ink,1.65,wood?1:2.2)
    if(wood)for(let i=-t/2+4;i<t/2-1;i+=5)
      line(-L/2+1,i,L/2-1,i,'#c1a46c',1.6)
    if(b.kind==='bags')for(let i=-L/2+8;i<L/2-3;i+=10)
      line(i,-t/2,i,t/2,'#364938',1)
    else for(const s of [-1,1])line(s*(L/2-5),-t/2+.75,s*(L/2-5),t/2-.75,wood?ink:sand,2.2)
    end()
  }else if(b.kind==='tower'){
    rect(x,y,w,h,ink)
    for(const s of [-1,1])line(x-w/2+1,y+s*(h/2-1),x+w/2-1,y-s*(h/2-1),'#ced4ad',2.3)
    dot(x,y,4,rust,ink,1.6)
  }else if(b.kind==='rail'){
    // Keep openings between adjacent walkways and at ladders visible.
    const wide=w>h
    rect(x,y,wide?w:1.85,wide?1.85:h,'#614929')
    for(const side of [-1,1])dot(x+(wide?side*w/2:0),y+(wide?0:side*h/2),1.1,'#332f23')
  }else if(b.kind==='deck'){
    group(x,y,w<h?90:0)
    const L=Math.max(w,h),t=Math.min(w,h)
    rect(2,3,L,t,'#65725d')
    rect(0,0,L,t,'#d8aa69','#785c36',1.25)
    for(let a=-L/2+5;a<L/2-2;a+=5.5)line(a,-t/2+1,a,t/2-1,'#85623b',1)
    line(-L/2+1,.8-t/2,L/2-1,.8-t/2,canvas,1.35)
    end()
  }
}
function ladder([x,y],b){
  group(...at(x,y),b.anchor.nx?0:90)
  rect(0,0,10.5,16,ink,null,0,1.4)
  for(const side of [-1,1])line(side*4,-7,side*4,7,'#fff5a3',1.5)
  for(const a of [-5,-1.6,1.6,5])line(-4,a,4,a,'#fff5a3',1.3)
  end()
}
function compass(){
  // Raster-facing north points left. The spectator's view may rotate freely.
  group(909,291,0,.93)
  dot(0,0,31,'none','#6a9b9c',1.2)
  for(let i=0;i<36;i++){
    group(0,0,i*10)
    line(28,0,i%9===0?36:31,0,'#78aaa7',i%9===0?1.9:.8)
    end()
  }
  shape('M-24 0L3 -7L0 0L3 7Z',amber)
  shape('M24 0L-2 -7L0 0L-2 7Z','#92b4af')
  shape('M-51 6V-6L-42 6V-6','none',light,2.3)
  end()
}
function validate(world,px){
  // Reconstruct positions independently from the client's 8 x 6 tile grid.
  const stepX=-(8192/zoom)/8, stepY=-(8192/(zoom*4/3))/6
  for(const [x,y] of world) {
    const [u,v]=at(x,y)
    assert(u>=0&&v>=0&&u<W&&v<H)
    const ix=Math.floor(v/128), iy=Math.floor(u/128)
    const X=ox+4096/(zoom*4/3)+(ix+(v%128)/128)*stepX
    const Y=oy+4096/zoom+(iy+(u%128)/128)*stepY
    assert(Math.abs(X-x)<1e-6&&Math.abs(Y-y)<1e-6)
    assert.notEqual(px[Math.floor(v)*W+Math.floor(u)],255)
  }
}
function bmp(table,indices){
  const start=54+256*4
  const out=Buffer.alloc(start+W*H)
  out.write('BM',0,'ascii')
  const set=(offset,value)=>out.writeUInt32LE(value,offset)
  set(2,out.length);set(10,start);set(14,40);set(18,W);set(22,H)
  out.writeUInt16LE(1,26);out.writeUInt16LE(8,28)
  set(34,W*H);set(38,2835);set(42,2835);set(46,256);set(50,256)
  for(let i=0;i<256;i++){
    const o=54+i*4
    out[o]=table[3*i+2];out[o+1]=table[3*i+1];out[o+2]=table[3*i]
  }
  for(let i=0;i<H;i++)indices.copy(out,start+(H-1-i)*W,i*W,(i+1)*W)
  return out
}

async function main(){
  const {houses,solids,palms:trees}=await import('../../monsoon/src/layout.js')
  const ladders=solids.filter(b=>b.kind==='ladder')
  assert.equal(report.houses.length,houses.length)
  assert.equal(report.ladders.length,ladders.length)
  defs()
  beach()
  pier()
  palms(trees)
  report.houses.forEach((h,i)=>{
    assert.deepEqual(h.slice(0,2),[rx(houses[i].x),ry(houses[i].z)])
    building(houses[i],h,i)
  })
  for(const kind of ['tent','truck','tower','tank','drum','crate','bags','logs','barrier','deck','rail'])
    for(const b of solids)if(b.kind===kind)prop(b)
  report.ladders.forEach((h,i)=>{
    assert.deepEqual(h.slice(0,2),[rx(ladders[i].x),ry(ladders[i].z)])
    ladder(h,ladders[i])
  })
  compass()
  add('</svg>')
  const rgba=await sharp(Buffer.from(svg.join(''))).resize(W,H).ensureAlpha().raw().toBuffer()
  const {table,encode}=palette(rgba,true)
  const bytes=encode(rgba)
  table.set([0,255,0],765)
  const points=[...report.teams.flat(),...report.houses,...report.actors,...report.ladders,...report.viewpoints]
  validate(points,bytes)
  const bitmap=bmp(table,bytes)
  const config=['global','{','    ZOOM '+zoom.toFixed(4),'    ORIGIN '+ox+' '+oy+' 0','    ROTATED 0','}',
    'layer','{','    IMAGE "overviews/cs_monsoon.bmp"','    HEIGHT 0','}',''].join('\r\n')
  fs.mkdirSync(folder,{recursive:true})
  fs.writeFileSync(path.join(folder,'cs_monsoon.bmp'),bitmap)
  fs.writeFileSync(path.join(folder,'cs_monsoon.txt'),config,'ascii')
  console.log('Overview',W,H,bitmap.length,'bytes, checked',points.length,'world positions')
}
main().catch(err=>{console.error(err);process.exitCode=1})
