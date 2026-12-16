// Extract native objects and embedded texture records from the compiled map itself.
'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict')
const report=require('../build/report.json')
const root='package/cstrike/',game='maps/de_monsoon'
const extras=[
 ...['bk','dn','ft','lf','rt','up'].map(side=>'gfx/env/mlstorm'+side+'.tga'),
 'sound/monsoon/drizzle.wav','overviews/de_monsoon.bmp','overviews/de_monsoon.txt',game+'.txt'
]
function inspect(bsp){
 assert.equal(bsp.readInt32LE(0),30,'Expected a BSP 30 file')
 function lump(index) {
  const pos=bsp.readInt32LE(4+8*index),length=bsp.readInt32LE(8+8*index)
  assert(pos>=124&&length>0&&pos+length<=bsp.length,'Invalid BSP section '+index)
  return bsp.subarray(pos,pos+length)
 }
 const entities=Array.from(lump(0).toString('latin1').matchAll(/\{([^{}]*)\}/g),m=>
  Object.fromEntries(Array.from(m[1].matchAll(/"([^"]+)"\s+"([^"]*)"/g),p=>[p[1],p[2]])))
 function find(name,n){
  const list=entities.filter(e=>e.classname===name)
  assert.equal(list.length,n,name+' count')
  return list
 }
 const models=lump(14)
 function bounds({model}){
  assert.match(model,/^\*\d+$/)
  const p=Number(model.slice(1))*64
  assert(p>0&&p+64<=models.length)
  return Array.from({length:6},(_,i)=>models.readFloatLE(p+4*i))
 }
 assert.equal(find('worldspawn',1)[0].skyname,'mlstorm')
 assert.equal(find('ambient_generic',1)[0].message,'monsoon/drizzle.wav')
 find('hostage_entity',0)
 find('func_hostage_rescue',0)
 const targets=find('func_bomb_target',2).map(bounds)
 for(const {code,pos:[x,y],r} of report.sites){
  const radius=Math.round(r*Math.cos(Math.PI/16))
  const goal=targets.find(([a,b,,c,d])=>x===(a+c)/2&&y===(b+d)/2)
  assert.deepEqual(goal,[x-radius,y-radius,0,x+radius,y+radius,106],code+' bounds')
 }
 const coords=e=>e.origin.trim().split(/\s+/).map(Number)
 const shops=find('func_buyzone',2)
 for(const [t,name] of ['info_player_deathmatch','info_player_start'].entries()){
  const starts=find(name,16).map(coords)
  assert.deepEqual(starts,report.teams[t],name+' origins')
  const zone=bounds(shops.find(s=>Number(s.team)===t+1))
  for(const p of starts)assert(p.every((v,i)=>v>zone[i]&&v<zone[3+i]),name+' outside home zone')
 }
 assert.deepEqual(find('info_intermission',4).map(coords),report.cameras)
 // Visibility, face lighting and collision must survive the compile.
 for(const i of [4,8,9])lump(i)
 const textures=lump(2),n=textures.readInt32LE(0)
 assert(n>0&&n<512)
 for(let i=0;i<n;i++){
  const start=textures.readInt32LE(4+4*i)
  assert(start>=4+4*n&&start+40<textures.length,'Texture header '+i)
  const w=textures.readUInt32LE(start+16),h=textures.readUInt32LE(start+20)
  assert(w>0&&h>0&&w%16===0&&h%16===0,'Texture size '+i)
  for(let level=0;level<4;level++){
   const offset=textures.readUInt32LE(start+24+4*level)
   assert(offset>=40&&start+offset+w*h/4**level<=textures.length,'Missing embedded texture '+i)
  }
 }
 return n
}
if(require.main===module){
 const bsp=fs.readFileSync('build/de_monsoon.bsp')
 const count=inspect(bsp)
 fs.mkdirSync(root+'maps',{recursive:true})
 fs.writeFileSync(root+game+'.txt',fs.readFileSync('templates/de_monsoon.txt','ascii').replace(/\r?\n/g,'\r\n'))
 for(const entry of extras)assert(fs.statSync(root+entry).size>32,'Missing '+entry)
 fs.writeFileSync(root+game+'.bsp',bsp)
 fs.writeFileSync(root+game+'.res',extras.join('\r\n')+'\r\n')
 fs.copyFileSync('templates/README.md','package/README.md')
 console.log('Compiled map verified,',count,'embedded textures,',extras.length,'resources,',bsp.length,'bytes')
}
module.exports={inspect,root,game,extras}
