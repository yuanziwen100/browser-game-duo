'use strict'
const path=require('node:path'),fs=require('node:fs'),{spawn}=require('node:child_process')
const {root,publicKey,envelope}=require('./keys.cjs')
const {createServer}=require('./serve.cjs')
const origin=require('./publish.cjs').root
const api=require('../desktop/updates.cjs')
if(publicKey()!==api.publicKey)throw Error('更新服务密钥不匹配')
const cloudflared=path.join(root,'bin','cloudflared')
const address=path.join(root,'channel.json')
const server=createServer(origin)
let tunnel
const pid=path.join(root,'service.pid')
function halt(){
 if(tunnel&&!tunnel.killed)tunnel.kill('SIGTERM')
 server.close()
 if(fs.existsSync(pid)&&fs.readFileSync(pid,'utf8')===String(process.pid))fs.unlinkSync(pid)
}
process.once('SIGTERM',halt);process.once('SIGINT',halt)
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'更新服务器已运行或端口被占用':e.message);process.exitCode=1})
server.listen(31764,'127.0.0.1',()=>{
 fs.writeFileSync(pid,String(process.pid),{mode:0o600})
 console.log('本机资源服务已就绪')
 const sign=url=>require('./address.cjs').announce(url).catch(e=>{console.error(e.message);halt()})
 if(process.env.MONSOON_ORIGIN){sign(process.env.MONSOON_ORIGIN);return}
 tunnel=spawn(cloudflared,['tunnel','--no-autoupdate','--protocol','http2','--edge-ip-version','4','--url','http://127.0.0.1:31764'],{stdio:['ignore','ignore','pipe']})
 let printed=false
 tunnel.stderr.on('data',data=>{
  const msg=data.toString()
  const m=msg.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/)
  if(m&&!printed){printed=true;sign(m[0])}
  if(/Registered tunnel connection/.test(msg))console.log('公网通道已连接')
  if(/ ERR |error=|failed to/i.test(msg))console.error(msg.slice(0,260))
 })
 tunnel.on('error',e=>{console.error(e.message);halt();process.exitCode=1})
 tunnel.on('exit',(code,signal)=>{console.log('公网通道已停止',code,signal);halt();process.exitCode=code||0})
})
