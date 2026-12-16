'use strict'
// No installer, archive extraction, user-supplied URL or shell command is
// accepted. Only a signed game page can take the place of the bundled page.
const fs=require('node:fs'),path=require('node:path')
const crypto=require('node:crypto')
const publicKey='MCowBQYDK2VwAyEADeFq7gE25yX7cB+jmoWyC449AIlvSHUk3OfL0ECiYtg='
const product='monsoon-greywater-v1'
const locator=['https://yuanziwen100.github.io/browser-game-duo/monsoon/channel.json',
 'https://raw.githubusercontent.com/yuanziwen100/browser-game-duo/main/monsoon/channel.json']
const maxSize=64*1024*1024, maxDoc=98304
const validVersion=v=>typeof v==='string'&&/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/.test(v)
function compare(a,b){
 if(!validVersion(a)||!validVersion(b))throw Error('版本号不正确')
 const x=a.split('.'),y=b.split('.')
 for(let i=0;i<3;i++)if(+x[i]!==+y[i])return +x[i]-y[i]
 return 0
}
const hash=b=>crypto.createHash('sha256').update(b).digest('hex')
const validHash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s)
function verified(text,kind,key=publicKey){
 if(typeof text!=='string'||text.length>maxDoc)throw Error('清单大小不正确')
 const {payload,signature}=JSON.parse(text)
 if(typeof payload!=='string'||typeof signature!=='string'||signature.length!==88)throw Error('更新签名缺失')
 const data=Buffer.from(payload,'base64'),sig=Buffer.from(signature,'base64')
 if(data.toString('base64')!==payload||sig.toString('base64')!==signature||
    !crypto.verify(null,data,{key:Buffer.from(key,'base64'),type:'spki',format:'der'},sig))throw Error('更新签名无效')
 const m=JSON.parse(data)
 if(m.product!==product||m.kind!==kind)throw Error('更新来源不正确')
 if(kind==='origin'){
  if(m.hints!==undefined&&(!Array.isArray(m.hints)||m.hints.length>2||!m.hints.every(edgeAddress)))throw Error('备用更新地址无效')
  if(typeof m.url!=='string'||!/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(m.url))throw Error('更新地址无效')
 }else if(!validVersion(m.version)||!validVersion(m.minimum)||!validHash(m.sha256)||!Number.isSafeInteger(m.bytes)||m.bytes<1||m.bytes>maxSize||
  !Array.isArray(m.parts)||!m.parts.length||m.parts.length>360||!m.parts.every(v=>Array.isArray(v)&&v.length===2&&validHash(v[0])&&Number.isSafeInteger(v[1])&&v[1]>0&&v[1]<=maxSize)||
  m.parts.reduce((a,v)=>a+v[1],0)!==m.bytes)throw Error('资源清单无效')
 return m
}
// Build inserts boundaries between embedded assets. Splitting at boundaries
// keeps unchanged textures reusable after a change to the game code or UI.
function parts(bytes){
 const marker=Buffer.from('\n/*MS-ASSET*/'),limit=1024*1024,rows=[]
 for(let at=0;at<bytes.length;){
  const next=bytes.indexOf(marker,at+1)
  const stop=Math.min(next<0?bytes.length:next,at+limit)
  const slice=bytes.subarray(at,stop)
  rows.push([hash(slice),slice]);at=stop
 }
 return rows
}
// Signed hints refer only to Cloudflare's public proxy. The request keeps the
// original hostname, server name, normal trust store and certificate validation.
function edgeAddress(value){
 if(typeof value!=='string'||require('node:net').isIP(value)!==4)return false
 const [a,b]=value.split('.').map(Number)
 return a===104&&b>=16&&b<=31||a===172&&b>=64&&b<=71||a===188&&b===114
}
function viaEdge(url,address,max,signal){
 return new Promise((resolve,reject)=>{
  const req=require('node:https').get(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(22000)]),agent:false,
   family:4,lookup:(name,opts,cb)=>cb(null,address,4)},res=>{
    if(res.statusCode!==200||Number(res.headers['content-length'])>max){
     res.destroy();reject(Error('服务繁忙'));return
    }
    const blocks=[];let n=0
    res.on('error',reject);res.on('data',part=>{
     n+=part.length;if(n>max){res.destroy();reject(Error('资源长度不正确'));return}
     blocks.push(part)
    })
    res.once('end',()=>resolve(Buffer.concat(blocks)))
   })
  req.once('error',reject)
 })
}
async function fetchBytes(url,max,signal,hints){
 let res
 try{res=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(max<=maxDoc?13500:60000)]),redirect:'error',cache:'no-store',credentials:'omit'})}
 catch(e){
  if(!signal.aborted&&['ENOTFOUND','EAI_AGAIN'].includes(e.cause?.code)&&new URL(url).hostname.endsWith('.trycloudflare.com')&&Array.isArray(hints)){
   for(const ip of hints.slice(0,2))if(edgeAddress(ip))try{return await viaEdge(url,ip,max,signal)}catch{}
  }
  throw e
 }
 if(res.status!==200||!res.body||Number(res.headers.get('content-length'))>max)throw Error('更新服务器暂时不可用')
 let n=0
 const buffers=[]
 for await(const data of res.body){
  n+=data.length;if(n>max)throw Error('资源长度异常')
  buffers.push(data)
 }
 return Buffer.concat(buffers)
}
function save(file,bytes){
 const temp=file+'.'+crypto.randomBytes(9).toString('hex')+'.pending'
 try{
  fs.writeFileSync(temp,bytes,{flag:'wx',mode:0o600,flush:true})
  fs.renameSync(temp,file)
 }finally{try{fs.unlinkSync(temp)}catch{}}
}
function manager({folder,bundled,version,clientVersion=version,key=publicKey,read=fetchBytes,notify=()=>{},sources=locator}){
 if(!validVersion(version)||!validVersion(clientVersion))throw Error('客户端版本号无效')
 const active=path.join(folder,'active.json'),prior=path.join(folder,'previous.json')
 const filename=d=>path.join(folder,d.sha256+'.html')
 const original={version,file:bundled}
 let running=original,offer,controller
 function cached(file){
  try{
   if(!fs.existsSync(file)||fs.lstatSync(file).size>maxDoc)return
   const text=fs.readFileSync(file,'utf8'),m=verified(text,'resource',key)
   const f=filename(m)
   if(compare(m.minimum,clientVersion)>0||compare(m.version,version)<=0||!fs.lstatSync(f).isFile()||
      fs.statSync(f).size!==m.bytes||hash(fs.readFileSync(f))!==m.sha256)return
   return {version:m.version,file:f,text}
  }catch{}
 }
 function start(){
  running=cached(active)||cached(prior)||original
  return running.file
 }
 function rollback(){
  const before=cached(prior)
  if(before&&before.file!==running.file){
   running=before;save(active,before.text)
  }else{
   running=original
   for(const f of [active,prior])try{fs.unlinkSync(f)}catch{}
  }
  offer=null;return running.file
 }
 async function check(signal){
  offer=null
  const seen=new Set()
  // The installation includes the first signed address. That remains usable
  // if a lookup site is offline. A fresh lookup takes precedence after a move.
  const fallback=path.join(path.dirname(bundled),'channel.json')
  for(const address of [...sources,null]){
   try{
    const rawAddress=address?await read(address,maxDoc,signal):
      fs.existsSync(fallback)&&fs.lstatSync(fallback).isFile()&&fs.statSync(fallback).size<=maxDoc?fs.readFileSync(fallback):null
    if(!rawAddress)continue
    const entry=verified(rawAddress.toString(),'origin',key)
    if(seen.has(entry.url))continue
    seen.add(entry.url)
    const raw=(await read(entry.url+'/v1/manifest.json',maxDoc,signal,entry.hints)).toString()
    const m=verified(raw,'resource',key)
    if(compare(m.version,running.version)<=0)return {status:'latest',version:running.version}
    if(compare(m.minimum,clientVersion)>0)return {status:'installer',version:m.version}
    const local=new Map(parts(fs.readFileSync(running.file)))
    const need=new Map(m.parts.filter(([h])=>!local.has(h)))
    const download=[...need.values()].reduce((a,b)=>a+b,0)
    offer={raw,m,url:entry.url,hints:entry.hints}
    return {status:'available',version:m.version,bytes:download,total:m.bytes}
   }catch(e){if(signal.aborted)throw e}
  }
  throw Error('无法获取可信更新，请确认 Mac 更新服务器在线')
 }
 async function apply(signal){
  if(!offer)throw Error('请先检查更新')
  const {raw,m,url,hints}=offer
  const chunks=new Map(parts(fs.readFileSync(running.file)))
  const need=[...new Map(m.parts.filter(([h])=>!chunks.has(h)))]
  const total=need.reduce((a,v)=>a+v[1],0)
  let done=0
  async function download(){
   while(need.length){
    const [h,size]=need.shift()
    const source=url+'/v1/parts/'+h+'.bin'
    let body
    try{body=await read(source,size,signal,hints)}
    catch(e){
     if(signal.aborted||read!==fetchBytes)throw e
     body=await read(source,size,signal,hints)
    }
    if(body.length!==size||hash(body)!==h)throw Error('更新块校验失败')
    chunks.set(h,body);done+=size;notify({done,total})
   }
  }
  await Promise.all([download(),download(),download()])
  if(signal.aborted)throw Error('更新已中止')
  const bytes=Buffer.concat(m.parts.map(([h])=>chunks.get(h)))
  if(bytes.length!==m.bytes||hash(bytes)!==m.sha256)throw Error('更新文件校验失败')
  fs.mkdirSync(folder,{recursive:true,mode:0o700})
  save(filename(m),bytes)
  if(running.text)save(prior,running.text)
  save(active,raw)
  offer=null
  return {status:'installed',version:m.version,bytes:done}
 }
 async function request(action){
  if(controller)return {status:'busy'}
  controller=new AbortController()
  const job=controller
  try{
   if(action==='check')return await check(job.signal)
   if(action==='apply')return await apply(job.signal)
   throw Error('操作不受支持')
  }catch(e){
   job.abort();return {status:'error',message:action==='check'?'无法获取可信更新，请确认 Mac 更新服务器在线。':'下载未完成或文件校验失败，已保留当前版本。'}
  }finally{controller=null}
 }
 return {start,request,rollback,cancel(){controller?.abort()},get current(){return running.version}}
}
module.exports={edgeAddress,fetchBytes,hash,manager,parts,compare,verified,product,publicKey,validVersion,validHash}
