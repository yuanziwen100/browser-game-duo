'use strict'
const fs=require('node:fs'),path=require('node:path')
const {root,envelope,publicKey}=require('./keys.cjs')
const api=require('../desktop/updates.cjs')
async function announce(url){
 if(publicKey()!==api.publicKey)throw Error('签名密钥不符')
 const hints=[]
 if(/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(url)){
  // Resolve just the public edge hostname, never the publisher's local IP.
  const host=new URL(url).hostname
  const take=ip=>{if(api.edgeAddress(ip)&&!hints.includes(ip)&&hints.length<2)hints.push(ip)}
  for(let i=0;i<3&&!hints.length;i++){
   if(i)await require('node:timers/promises').setTimeout(1500*i)
   try{
    for(const {address} of await require('node:dns').promises.lookup(host,{family:4,all:true}))take(address)
   }catch{}
   if(hints.length<2)try{
    const response=await fetch('https://dns.alidns.com/resolve?type=A&name='+host,{redirect:'error',signal:AbortSignal.timeout(5500)})
    const {Answer}=await response.json()
    for(const r of Answer||[])if(r.type===1)take(r.data)
   }catch{}
  }
 }
 const address=path.join(root,'channel.json')
 const signed=envelope({product:api.product,kind:'origin',url,hints})
 api.verified(signed,'origin')
 fs.writeFileSync(address+'.tmp',signed,{mode:0o600})
 fs.renameSync(address+'.tmp',address)
 console.log('已生成签名地址，备用入口数量',hints.length)
}
module.exports={announce}
