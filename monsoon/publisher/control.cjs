'use strict'
// Run on the owner's Mac, never in a game client. A user starts or stops the
// background process explicitly. Nothing is registered at login or on a timer.
const fs=require('node:fs'),path=require('node:path')
const {execFileSync,spawn}=require('node:child_process')
const {setTimeout:delay}=require('node:timers/promises')
const {root,publicKey}=require('./keys.cjs')
const api=require('../desktop/updates.cjs')
const host=path.join(__dirname,'host.cjs')
const manifest=path.join(root,'release','manifest.json')
const file=path.join(root,'channel.json'),pidfile=path.join(root,'service.pid')
const log=path.join(root,'service.log')
function current(){
 try{
  const pid=Number(fs.readFileSync(pidfile,'utf8'))
  if(!Number.isSafeInteger(pid)||pid<2)return null
  const command=execFileSync('/bin/ps',['-ww','-p',String(pid),'-o','command='],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()
  return command.endsWith(' '+host)&&path.basename(command.slice(0,-host.length-1))==='node'?pid:null
 }catch{return null}
}
function readChannel(){
 const raw=fs.readFileSync(file,'utf8')
 const channel=api.verified(raw,'origin')
 return {raw,channel}
}
function matches(){
 return fs.existsSync(manifest)?api.verified(fs.readFileSync(manifest,'utf8'),'resource'):null
}
async function check(){
 if(!current())throw Error('资源服务器未运行。')
 const {channel}=readChannel(),release=matches()
 if(!release)throw Error('本机尚未发布资源，先发布正式版游戏。')
 const result=await api.fetchBytes(channel.url+'/v1/manifest.json',98304,AbortSignal.timeout(28000),channel.hints)
 const remote=api.verified(result.toString(),'resource')
 if(remote.sha256!==release.sha256)throw Error('公网仍未同步到本机最新清单，请稍后再试。')
 const [h,size]=remote.parts.slice().sort((a,b)=>a[1]-b[1])[0]
 const part=await api.fetchBytes(channel.url+'/v1/parts/'+h+'.bin',size,AbortSignal.timeout(32000),channel.hints)
 if(api.hash(part)!==h)throw Error('公网资源校验失败。')
 console.log('已从公网读回本机签名和资源。当前版本',remote.version,'，共',remote.parts.length,'块。')
 return channel.url
}
async function start(){
 if(current()){console.log('资源服务已在运行。');return}
 if(publicKey()!==api.publicKey)throw Error('本机密钥与客户端不匹配。')
 const old=fs.existsSync(file)?fs.statSync(file).ino:0
 fs.mkdirSync(root,{recursive:true,mode:0o700})
 const fd=fs.openSync(log,'a',0o600)
 let err
 const env={HOME:process.env.HOME,LANG:'zh_CN.UTF-8',PATH:'/usr/bin:/bin:/usr/sbin:/sbin'}
 if(process.env.MONSOON_ORIGIN)env.MONSOON_ORIGIN=process.env.MONSOON_ORIGIN
 const child=spawn(process.execPath,[host],{cwd:root,detached:true,stdio:['ignore',fd,fd],env})
 child.once('error',e=>{err=e});child.unref();fs.closeSync(fd)
 console.log('正在连接公网…')
 for(let i=0;i<160;i++){
  await delay(300)
  if(err||child.exitCode!==null||child.signalCode)break
  if(fs.existsSync(file)&&old!==fs.statSync(file).ino&&current()===child.pid){
   readChannel();console.log('本机服务已启动。关闭终端不会关闭服务。');return
  }
 }
 throw Error('未能建立公网服务，请查看 '+log)
}
async function stop(){
 const pid=current()
 if(!pid){console.log('未找到本项目的更新进程。');return}
 process.kill(pid,'SIGTERM')
 for(let i=0;i<48;i++){
  await delay(250)
  if(!current()){console.log('更新服务已关闭，不影响游戏房间。');return}
 }
 throw Error('程序仍在退出，稍后可重新检查。')
}
function publishAddress(){
 const {raw}=readChannel()
 const local=path.join(root,'bin','gh')
 const gh=(args,input)=>execFileSync(fs.existsSync(local)?local:'gh',['api',...args],{
  input,stdio:['pipe','pipe','ignore'],encoding:'utf8',timeout:30000,env:{...process.env,GH_NO_UPDATE_NOTIFIER:'1'}
 })
 const object='repos/yuanziwen100/browser-game-duo/contents/monsoon/channel.json'
 try{
  const data=JSON.parse(gh([object+'?ref=main']))
  const old=Buffer.from(data.content,'base64').toString()
  if(old===raw){console.log('客户端地址已是最新。');return}
  api.verified(old,'origin')
  if(!/^[0-9a-f]{40}$/.test(data.sha))throw Error('缺少上一版地址')
  const body={message:'雨幕行动 · 刷新资源更新地址',branch:'main',content:Buffer.from(raw).toString('base64'),sha:data.sha}
  const put=JSON.parse(gh(['--method','PUT',object,'--input','-'],JSON.stringify(body)))
  if(put.content.path!=='monsoon/channel.json')throw Error('未能核实地址')
  console.log('已发布新地址。旧地址可能会在客户端短暂缓存。')
 }catch{throw Error('本机服务已运行，但新地址尚未登记。请确认 GitHub 登录和网络，重新双击启动即可。')}
}
async function main(command){
 if(command==='stop')return stop()
 if(command==='status')return check()
 if(command!=='start'&&command!=='start-only')throw Error('使用 start、status 或 stop')
 await start()
 if(command==='start-only')return
 let ok=false
 for(let i=0;i<4&&!ok;i++){
  try{await check();ok=true}catch(e){if(i===3)throw e;await delay(2200)}
 }
 publishAddress()
}
if(require.main===module)main(process.argv[2]).catch(e=>{console.error(e.message);process.exitCode=1})
module.exports={current,readChannel,check,start,stop}
