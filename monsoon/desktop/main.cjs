'use strict'
const {app, BrowserWindow, ipcMain, Menu, session, screen}=require('electron')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const bundled=path.join(__dirname,'index.html')
let page=pathToFileURL(bundled).href
app.setName('雨幕行动')
app.enableSandbox()
// All packaged copies, including a second download or Windows temporary
// extraction, share one launch lock. Keep any custom save/profile location.
function acquire(){
 const user=app.getPath('userData')
 const common=path.join(app.getPath('appData'),app.getName())
 if(user===common)return app.requestSingleInstanceLock()
 require('node:fs').mkdirSync(common,{recursive:true})
 app.setPath('userData',common)
 try{return app.requestSingleInstanceLock()}
 finally{app.setPath('userData',user)}
}
let main,ready=false,closing=false
function reveal(){
 if(closing||!ready||!main||main.isDestroyed())return
 if(process.platform==='darwin'&&app.isHidden())app.show()
 if(main.isMinimized())main.restore()
 if(!main.isVisible())main.show()
 main.focus()
}
if(!acquire()){
 app.quit()
}else{
 app.on('before-quit',()=>{closing=true})
 app.on('second-instance',reveal)
 app.on('activate',reveal)
 app.on('open-file',event=>{event.preventDefault();reveal()})
 app.on('window-all-closed',()=>app.quit())
 app.whenReady().then(launch).catch(e=>{console.error(e.message);app.quit()})
}
async function launch(){
 if(closing)return
 const size=screen.getPrimaryDisplay().workAreaSize
 const width=Math.min(1540,Math.ceil(size.width*.91)),height=Math.min(Math.round(width*9/16),Math.round(size.height*.9))
 const w=main=new BrowserWindow({title:'雨幕行动',width,height,minWidth:760,minHeight:460,show:false,backgroundColor:'#0c1210',
   useContentSize:true,autoHideMenuBar:true,fullscreenable:true,
   webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,sandbox:true,
     nodeIntegration:false,webSecurity:true,webviewTag:false,backgroundThrottling:false,devTools:!app.isPackaged}
 })
 const wc=w.webContents
 const folder=path.join(app.getPath('userData'),'signed-resources')
 let updates,watchdog,verifiedBoot=false
 function updater(){
   return updates??=require('./updates.cjs').manager({
     folder,bundled,version:app.getVersion(),
     notify(info){if(!closing&&main===w&&!wc.isDestroyed()&&wc.getURL()===page)wc.send('update:progress',info)}
   })
 }
 // Skip crypto, network and directory creation on a clean installation.
 const fs=require('node:fs')
 if(fs.existsSync(path.join(folder,'active.json'))||fs.existsSync(path.join(folder,'previous.json'))){
   page=pathToFileURL(updater().start()).href
 }

 // Only the local app owns this capability. No general-purpose filesystem, process or network API crosses into the page.
 const owner=e=>!closing&&main===w&&!wc.isDestroyed()&&e.sender===wc&&e.senderFrame===wc.mainFrame&&e.senderFrame?.url===page
 const safeIntent=(c,p)=>c===wc&&c.getURL()===page&&['pointerLock','fullscreen','clipboard-sanitized-write'].includes(p)
 session.defaultSession.setPermissionCheckHandler(safeIntent)
 session.defaultSession.setPermissionRequestHandler((c,p,cb)=>cb(safeIntent(c,p)))
 wc.setWindowOpenHandler(()=>({action:'deny'}))
 wc.on('will-navigate',e=>e.preventDefault())
 wc.on('will-attach-webview',e=>e.preventDefault())
 session.defaultSession.on('will-download',e=>e.preventDefault())
 // No socket or crypto setup on the way to the first frame. Keep the same
 // transport across normal room changes so that old peer IDs stay retired.
 let wire
 function lan(){
   return wire??=require('./lan.cjs').createLan((type,message,peer)=>{
     if(!closing&&main===w&&!wc.isDestroyed()&&wc.getURL()===page)wc.send('room:notice',type,message,peer)
   })
 }
 function cleanup(){wire?.close();wire=undefined;updates?.cancel();clearTimeout(watchdog)}
 wc.on('render-process-gone',()=>{
   cleanup()
   if(!verifiedBoot)fallback().catch(()=>app.quit())
 })
 wc.on('destroyed',cleanup)
 app.on('before-quit',cleanup)
 ipcMain.handle('update:request',async(e,op)=>{
   if(!owner(e)||!['check','apply'].includes(op))return {status:'error',message:'更新请求无效'}
   return updater().request(op)
 })
 ipcMain.on('update:ready',e=>{
   if(owner(e)){verifiedBoot=true;clearTimeout(watchdog)}
 })
 ipcMain.on('update:failed',e=>{
   if(owner(e)&&!verifiedBoot)fallback().catch(()=>app.quit())
 })
 async function fallback(){
   if(closing||verifiedBoot||!updates||w.isDestroyed()||page===pathToFileURL(bundled).href)return
   cleanup()
   page=pathToFileURL(updates.rollback()).href
   await load()
 }
 async function load(){
   const requested=page,usingUpdate=page!==pathToFileURL(bundled).href
   if(usingUpdate)watchdog=setTimeout(()=>fallback().catch(()=>app.quit()),45000)
   try{await w.loadURL(page)}
   catch(e){
    if(closing||w.isDestroyed()||requested!==page)return
    if(!usingUpdate)throw e
    await fallback()
   }
 }
 ipcMain.handle('room:action',async(e,method,param)=>{
   if(!owner(e))return {error:'无法建立连接'}
   try{
     switch(method){
       case 'host': if(Number.isInteger(param)&&param>=1&&param<=9)return {value:await lan().host(param)};break
       case 'join': if(typeof param==='string'&&param.length<=90)return {value:await lan().join(param)};break
       case 'close': wire?.close();return {value:true}
       case 'drop': if(Number.isSafeInteger(param)&&param>0){wire?.drop(param);return {value:true}}break
     }
     return {error:'无效的房间请求'}
   }catch(err){return {error:String(err.message||'无法连接，请重新创建房间').slice(0,128)}}
 })
 ipcMain.on('room:out',(e,data,id)=>{
   if(!owner(e)||typeof data!=='string'||data.length>65536||id!=null&&!(Number.isSafeInteger(id)&&id>0))return
   wire?.send(data,id)
 })
 const apple=process.platform==='darwin'
 // Keep the native window title stable when a resource page changes.
 if(process.platform==='win32')w.on('page-title-updated',e=>e.preventDefault())
 const items=[
  {label:'雨幕行动',submenu:[{role:'about',label:'关于雨幕行动'},{type:'separator'},{role:'hide',label:'隐藏'},{role:'quit',label:'退出雨幕行动'}]},
  {label:'编辑',submenu:[{role:'copy',label:'复制'},{role:'paste',label:'粘贴'},{role:'selectAll',label:'全选'}]},
  {label:'窗口',submenu:[{role:'minimize',label:'最小化'},{role:'togglefullscreen',label:'切换全屏'},{role:'close',label:'关闭窗口'}]}
 ]
 Menu.setApplicationMenu(apple?Menu.buildFromTemplate(items):null)
 wc.on('before-input-event',(e,k)=>{
   if(k.type==='keyDown'&&k.key==='F11'&&!k.isAutoRepeat){e.preventDefault();w.setFullScreen(!w.isFullScreen())}
 })
 // index.html paints its own inline loading screen ahead of the large assets.
 // Reveal that first frame in place, without waiting for loadURL to resolve.
 w.once('ready-to-show',()=>{
   if(closing||w.isDestroyed())return
   ready=true
   w.show()
 })
 w.on('closed',()=>{ready=false;main=null;cleanup()})
 await load()
}
