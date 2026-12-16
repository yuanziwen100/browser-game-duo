'use strict'
// Prepare the exact in-game directory tree. The texture archive is embedded by hlcsg.
const path = require('node:path')
const fs = require('node:fs')
const root = path.resolve(__dirname, '..')
const dest = path.join(root, 'package/cstrike')
const data = path.join(root, 'build/cs_monsoon.bsp')
const bsp = fs.readFileSync(data)
function ok(value, message) { if (!value) throw Error(message) }
ok(bsp.readInt32LE(0) === 30, 'Expected BSP version 30')
function lump(i) {
  const p = bsp.readInt32LE(4+i*8), n = bsp.readInt32LE(8+i*8)
  ok(p>=124 && p+n<=bsp.length && n>0, 'Empty or incomplete map lump '+i)
  return bsp.subarray(p,p+n)
}
const text = lump(0).toString('latin1')
for (const [name,count] of Object.entries({
  info_player_start:16,info_player_deathmatch:16,hostage_entity:4,
  func_hostage_rescue:1,func_buyzone:2,func_ladder:10
})) ok(text.split('"classname" "'+name+'"').length-1===count,'Unexpected '+name+' count')
const textures = lump(2), total = textures.readInt32LE(0)
ok(total>0 && total<512, 'Bad texture count')
for (let i=0; i<total; i++) {
  const p = textures.readInt32LE(4+i*4)
  ok(p>=4 && p+40<textures.length && textures.readInt32LE(p+24)>=40,'Missing embedded texture '+i)
}
lump(4);lump(8);lump(9)
const maps = path.join(dest,'maps')
fs.mkdirSync(maps,{recursive:true})
const entries=[
  ...['bk','dn','ft','lf','rt','up'].map(face=>'gfx/env/mlstorm'+face+'.tga'),
  'sound/monsoon/drizzle.wav','overviews/cs_monsoon.bmp','overviews/cs_monsoon.txt','maps/cs_monsoon.txt'
]
fs.copyFileSync(path.join(root,'templates/cs_monsoon.txt'),path.join(maps,'cs_monsoon.txt'))
for (const entry of entries) ok(fs.statSync(path.join(dest,entry)).size>32,'Missing '+entry)
fs.copyFileSync(data,path.join(maps,'cs_monsoon.bsp'))
fs.writeFileSync(path.join(maps,'cs_monsoon.res'),entries.join('\r\n')+'\r\n')
fs.copyFileSync(path.join(root,'templates/README.md'),path.join(dest,'../README.md'))
console.log('cs_monsoon,',total,'embedded textures,',entries.length,'resources,',bsp.length,'bytes')
