'use strict'
// Fetch only published, signed game data from the internet. The temporary
// directory emulates a compatible desktop client with an empty resource cache.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict')
const api=require('../desktop/updates.cjs')
const {readChannel}=require('./control.cjs')
const client=require('../desktop/package.json').version
async function inspect(registered=false){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'monsoon-public-readback-'))
 try{
  const bundled=path.join(dir,'empty.html'),folder=path.join(dir,'resources')
  fs.writeFileSync(bundled,'')
  const channel=readChannel()
  const actual=api.verified(fs.readFileSync(path.join(require('./publish.cjs').root,'manifest.json'),'utf8'),'resource')
  if(!registered)fs.writeFileSync(path.join(dir,'channel.json'),channel.raw)
  let downloaded=0,requested=new Set(),metadata=0,locations=new Set()
  const read=async(url,max,signal,hints)=>{
   const bytes=await api.fetchBytes(url,max,signal,hints)
   if(url.endsWith('/channel.json'))metadata++
   else locations.add(new URL(url).origin)
   if(url.endsWith('.bin')){
    requested.add(url);downloaded+=bytes.length
    if(requested.size%10===0)console.log('公网读回',requested.size,'块，',downloaded,'字节')
   }
   return bytes
  }
  const opts={bundled,folder,read,version:'0.0.0',clientVersion:client,...registered?{}:{sources:[]}}
  const first=api.manager(opts)
  assert.equal(first.start(),bundled)
  const info=await first.request('check')
  assert.equal(info.status,'available',info.message||'Unable to check published version')
  assert.equal(info.version,actual.version)
  const applied=await first.request('apply')
  assert.equal(applied.status,'installed',applied.message||'Unable to download the release')
  const second=api.manager(opts),after=second.start()
  assert.equal(api.hash(fs.readFileSync(after)),actual.sha256)
  assert.equal(applied.bytes,downloaded);assert.equal(info.bytes,downloaded)
  assert.equal(second.current,actual.version)
  assert.equal((await second.request('check')).status,'latest')
  assert.equal(locations.size,1);assert(locations.has(channel.channel.url))
  if(registered)assert(metadata>=2)
  console.log(JSON.stringify({via:registered?'public channel':'signed initial address',version:second.current,blocks:requested.size,bytes:downloaded,sha256:actual.sha256,resourceServers:locations.size,reopened:true,latest:true}))
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
if(require.main===module)inspect(process.argv.includes('--registered')).catch(e=>{console.error(e.message.slice(0,180));process.exitCode=1})
module.exports={inspect}
