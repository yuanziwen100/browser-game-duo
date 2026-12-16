'use strict'
// Only two types of immutable, signed game resources are readable. No fallback
// filesystem paths, directory listing, uploads, local console or private key.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const {verified,hash}=require('../desktop/updates.cjs')
function createServer(folder,key){
 let cached,manifest,hashes
 const server=http.createServer((req,res)=>{
  const end=code=>{res.writeHead(code,{'Content-Length':0});res.end()}
  if(req.method!=='GET'&&req.method!=='HEAD')return end(405)
  const target=req.url,part=/^\/v1\/parts\/([a-f0-9]{64})\.bin$/.exec(target)
  if(!part&&target!=='/v1/manifest.json')return end(404)
  try{
   const name=path.join(folder,'manifest.json')
   const stat=fs.lstatSync(name,{bigint:true})
   if(!stat.isFile()||stat.size>98304n)return end(503)
   if(cached!==stat.ino+':'+stat.mtimeNs){
    const bytes=fs.readFileSync(name)
    const doc=verified(bytes.toString(),'resource',key)
    manifest=bytes;hashes=new Map(doc.parts);cached=stat.ino+':'+stat.mtimeNs
   }
   let bytes=manifest
   if(part){
    const id=part[1]
    if(!hashes.has(id))return end(404)
    const f=path.join(folder,id+'.bin')
    const st=fs.lstatSync(f)
    if(!st.isFile()||st.size!==hashes.get(id))return end(503)
    bytes=fs.readFileSync(f)
    if(hash(bytes)!==id)return end(503)
   }
   res.writeHead(200,{'Content-Length':bytes.length,'Content-Type':part?'application/octet-stream':'application/json; charset=utf-8',
    'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"})
   res.end(req.method==='HEAD'?undefined:bytes)
  }catch{end(503)}
 })
 server.maxConnections=64;server.maxHeadersCount=40;server.requestTimeout=15000;server.headersTimeout=10000
 return server
}
if(require.main===module)createServer(require('./publish.cjs').root).listen(31764,'127.0.0.1',()=>console.log('更新源已启动'))
module.exports={createServer}
