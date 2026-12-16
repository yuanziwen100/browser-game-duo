'use strict'
const {app, BrowserWindow, ipcMain, Menu, session, screen}=require('electron')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const {createLan}=require('./lan.cjs')
const page=pathToFileURL(path.join(__dirname,'index.html')).href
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
 const size=screen.getPrimaryDisplay().workAreaSize
 const width=Math.min(1540,Math.ceil(size.width*.91)),height=Math.min(Math.round(width*9/16),Math.round(size.height*.9))
 const w=main=new BrowserWindow({title:'雨幕行动',width,height,minWidth:760,minHeight:460,show:false,backgroundColor:'#0c1210',
   useContentSize:true,autoHideMenuBar:true,fullscreenable:true,
   webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,sandbox:true,
     nodeIntegration:false,webSecurity:true,webviewTag:false,backgroundThrottling:false,devTools:!app.isPackaged}
 })
 const wc=w.webContents
 // Only the local app owns this capability. No general-purpose filesystem, process or network API crosses into the page.
 const owner=e=>!wc.isDestroyed()&&e.sender===wc&&e.senderFrame===wc.mainFrame&&e.senderFrame.url===page
 const safeIntent=(c,p)=>c===wc&&c.getURL()===page&&['pointerLock','fullscreen','clipboard-sanitized-write'].includes(p)
 session.defaultSession.setPermissionCheckHandler(safeIntent)
 session.defaultSession.setPermissionRequestHandler((c,p,cb)=>cb(safeIntent(c,p)))
 wc.setWindowOpenHandler(()=>({action:'deny'}))
 wc.on('will-navigate',e=>e.preventDefault())
 wc.on('will-attach-webview',e=>e.preventDefault())
 session.defaultSession.on('will-download',e=>e.preventDefault())
 const wire=createLan((type,message,peer)=>{
   if(!wc.isDestroyed()&&wc.getURL()===page)wc.send('room:notice',type,message,peer)
 })
 function cleanup(){wire.close()}
 wc.on('render-process-gone',cleanup)
 wc.on('destroyed',cleanup)
 app.on('before-quit',cleanup)
 ipcMain.handle('room:action',async(e,method,param)=>{
   if(!owner(e))return {error:'无法建立连接'}
   try{
     switch(method){
       case 'host': if(Number.isInteger(param)&&param>=1&&param<=9)return {value:await wire.host(param)};break
       case 'join': if(typeof param==='string'&&param.length<=90)return {value:await wire.join(param)};break
       case 'close': wire.close();return {value:true}
       case 'drop': if(Number.isSafeInteger(param)&&param>0){wire.drop(param);return {value:true}}break
     }
     return {error:'无效的房间请求'}
   }catch(err){return {error:String(err.message||'无法连接，请重新创建房间').slice(0,128)}}
 })
 ipcMain.on('room:out',(e,data,id)=>{
   if(!owner(e)||typeof data!=='string'||data.length>65536||id!=null&&!(Number.isSafeInteger(id)&&id>0))return
   wire.send(data,id)
 })
 const apple=process.platform==='darwin'
 const items=[
  {label:'雨幕行动',submenu:[{role:'about',label:'关于雨幕行动'},{type:'separator'},{role:'hide',label:'隐藏'},{role:'quit',label:'退出雨幕行动'}]},
  {label:'编辑',submenu:[{role:'copy',label:'复制'},{role:'paste',label:'粘贴'},{role:'selectAll',label:'全选'}]},
  {label:'窗口',submenu:[{role:'minimize',label:'最小化'},{role:'togglefullscreen',label:'切换全屏'},{role:'close',label:'关闭窗口'}]}
 ]
 Menu.setApplicationMenu(apple?Menu.buildFromTemplate(items):null)
 wc.on('before-input-event',(e,k)=>{
   if(k.type==='keyDown'&&k.key==='F11'&&!k.isAutoRepeat){e.preventDefault();w.setFullScreen(!w.isFullScreen())}
 })
 w.once('ready-to-show',()=>{
   if(closing||w.isDestroyed())return
   ready=true
   w.show()
 })
 w.on('closed',()=>{ready=false;main=null;cleanup()})
 await w.loadURL(page)
}
