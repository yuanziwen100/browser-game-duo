'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const {inspect,root,game,extras}=require('./bundle.cjs')
const layout=require('../../monsoon/src/harbor-layout.js')
const built=require('../build/report.json')
const {zoom,ox,oy}=require('../build/chart.json')
const read=file=>fs.readFileSync(file),ascii=file=>read(file).toString('ascii')
const X=x=>Math.round((x-layout.ORIGIN)*built.unit)||0,Y=z=>Math.round(-z*built.unit)||0
const xy=p=>[X(p.x),Y(p.z)]
assert.equal(built.unit,40)
assert.equal(built.origin,layout.ORIGIN)
assert.equal(built.blocks.length,layout.blocks.length)
for(const b of layout.blocks){
 const a=built.blocks[b.idx],U=n=>Math.round(n*built.unit)
 assert.deepEqual([a.kind,a.s,a.x0,a.x1,a.y0,a.y1,a.z,a.top],[b.kind,b.style,X(b.l),X(b.r),Y(b.f),Y(b.n),U(b.y),U(b.top)])
}
const {west,east,far,near}=layout.harborBounds
// Sample the interior of a slab. Shared edges belong to both adjoining floors.
for(let x=west+.125;x<east;x+=.5)for(let z=far+.125;z<near;z+=.5){
 const [u,v]=xy({x,z})
 const cover=built.floors.filter(f=>f.x0<=u&&u<f.x1&&f.y0<=v&&v<f.y1)
 assert.equal(cover.length,1,'Gap or overlap in the quay')
 assert.equal(cover[0].kind,layout.portSurface(x,z))
}
for(const [i,t] of layout.berths.entries())assert.deepEqual(built.teams[i].slice(0,t.length),t.map(p=>[...xy(p),38]))
assert.deepEqual(built.sites,layout.sites.map(s=>({code:s.code,name:s.name,color:s.color,r:Math.round(s.radius*built.unit),pos:xy(s)})))
assert.deepEqual(built.streets,layout.streets.map(p=>({pos:xy(p),name:p.name})))
const bsp=read(root+game+'.bsp')
assert(bsp.equals(read('build/de_monsoon.bsp')))
const count=inspect(bsp)
assert.equal(ascii(root+game+'.res'),extras.join('\r\n')+'\r\n')
for(const f of extras){
 const bytes=read(root+f)
 assert(bytes.length>32)
 if(f.endsWith('.tga')){
  assert.equal(bytes.readUInt16LE(12),512)
  assert.equal(bytes.readUInt16LE(14),512)
  assert.equal(bytes[16],24)
 }
 if(f.endsWith('.wav'))assert.equal(bytes.toString('ascii',8,12),'WAVE')
}
const bmp=read(root+'overviews/de_monsoon.bmp')
assert.equal(bmp.toString('ascii',0,2),'BM')
assert.deepEqual([bmp.readInt32LE(18),bmp.readInt32LE(22),bmp.readUInt16LE(28)],[1024,768,8])
assert.equal(bmp.readUInt32LE(10)+1024*768,bmp.length)
assert.deepEqual(Array.from(bmp.subarray(54+255*4,54+255*4+3)),[0,255,0])
const config=ascii(root+'overviews/de_monsoon.txt')
for(const text of ['ROTATED 1','ZOOM '+zoom.toFixed(4),'ORIGIN '+ox+' '+oy+' 0','HEIGHT 0','IMAGE "overviews/de_monsoon.bmp"'])assert(config.includes(text))
const wad=read('build/greywater.wad')
assert.equal(wad.toString('ascii',0,4),'WAD3')
assert(wad.readUInt32LE(4)>=count)
const source=ascii('build/de_monsoon.map')
assert(source.includes('"wad" "greywater.wad;"'))
assert(!source.includes('/Users/'))
const html='build/monsoon-harbor.html'
const tour=read(html).toString('utf8')
assert.equal(built.views.length,5)
for(const text of ['灰渡港','id="chart"','id="sector"','id="openMap"',...built.views.map(v=>v.label)])assert(tour.includes(text),text)
assert(!/湄岚河口|cs_monsoon|<(?:script|img|link)\b[^>]*(?:src|href)=["']https?:/i.test(tour))
assert(tour.includes(read('build/overview.png').toString('base64')))
execFileSync(process.execPath,['../monsoon-map/viewer/test.cjs','--bsp','build/de_monsoon.bsp','--html',html],{stdio:'inherit'})
console.log('PASS translated',built.blocks.length,'blocks,',count,'textures, 32 starts, 2 sites, 4 native views, 5 tour views')
