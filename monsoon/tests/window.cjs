// Run the production main process against a window adapter; no GUI or profile is opened.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {EventEmitter}=require('node:events')
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const main=fs.readFileSync(path.join(__dirname,'../desktop/main.cjs'),'utf8')
function launch(machine,platform,profile,executable='player',cache=false){
 const app=new EventEmitter()
 let ready
 const state={app,opened:[],profile,quit:0,imports:0,lan:0,shown:0,stopped:0,messages:[],sent:[]}
 const empty=()=>{}
 const started=new Promise(resolve=>{ready=resolve})
 const common='/app-data'
 Object.assign(app,{
  enableSandbox(){state.sandbox=true},setName(name){this.name=name},getName(){return this.name},
  getPath(key){return key==='appData'?common:state.profile},
  setPath(key,value){assert.equal(key,'userData');state.profile=value},
  isHidden(){return !!state.hidden},show(){state.hidden=false;state.shown++},
  requestSingleInstanceLock(){
   const old=machine.get(state.profile)
   if(old){old.emit('second-instance',{},[executable],'/');return false}
   machine.set(state.profile,app);return true
  },
  getVersion:()=>'1.5.0',isPackaged:true,whenReady(){state.scheduled=true;return started},
  quit(){
   app.emit('before-quit');state.quit++
   for(const [k,owner] of machine)if(owner===app)machine.delete(k)
  }
 })
 class Window extends EventEmitter{
  constructor(opts){
   super();this.opts=opts;this.visible=opts.show;this.focused=0;this.loaded=0
   this.webContents=Object.assign(new EventEmitter(),{
    setWindowOpenHandler(fn){this.open=fn},
    getURL(){return this.mainFrame.url},
    isDestroyed:()=>this.isDestroyed(),
    send(...args){state.messages.push(args)}
   })
   state.opened.push(this)
  }
  isDestroyed(){return !!this.done}
  isMinimized(){return !!this.mini}
  restore(){this.mini=false}
  isVisible(){return this.visible}
  show(){this.visible=true}
  focus(){this.focused++}
  loadURL(url){
   this.loaded++
   this.webContents.mainFrame={url}
   return new Promise(resolve=>{this.finish=resolve})
  }
 }
 const ipcMain=state.ipc=Object.assign(new EventEmitter(),{handle(name,fn){this[name]=fn}})
 const electron={app,BrowserWindow:Window,ipcMain,Menu:{buildFromTemplate:empty,setApplicationMenu:empty},
  session:{defaultSession:{setPermissionCheckHandler(fn){state.permission=fn},setPermissionRequestHandler:empty,on:empty}},
  screen:{getPrimaryDisplay:()=>({workAreaSize:{width:1920,height:1080}})}}
 const mocked=id=>{
  if(id==='electron')return electron
  if(id==='node:fs')return {mkdirSync:empty,existsSync:()=>cache}
  if(id==='./updates.cjs')return {manager({bundled,version,notify}){
   assert.equal(version,'1.5.0')
   state.updateNotify=notify;state.ops=[]
   return {
    start:()=>'/cache/current.html',
    request(op){state.ops.push(op);return {status:'ok'}},
    cancel(){state.cancelled=true},
    rollback(){
     state.rollbacks=(state.rollbacks||0)+1
     return state.rollbacks===1?'/cache/old.html':bundled
    }
   }
  }}
  if(id==='./lan.cjs'){
   state.imports++
   return {createLan(notify){
    state.lan++;state.notify=notify
    return {
     host(limit){state.limit=limit;return {codes:['test']}},
     join(code){state.joined=code},
     send(...args){state.sent.push(args)},
     drop(id){state.dropped=id},
     close(){state.stopped++}
    }
   }}
  }
  if(['node:path','node:url'].includes(id))return require(id)
  throw Error(id)
 }
 vm.runInNewContext(main,{require:mocked,__dirname:'/application/'+executable,process:{platform},console,clearTimeout,setTimeout},{filename:'desktop/main.cjs'})
 state.ready=async()=>{ready();await new Promise(setImmediate);return state.opened[0]}
 return state
}
for(const platform of ['darwin','win32']){
 test(platform+' · one owner, repeated launches during startup and after hiding, relaunch after quit',async()=>{
  const locks=new Map(),profile=path.join('/app-data','雨幕行动')
  const first=launch(locks,platform,profile)
  assert(first.scheduled&&locks.size===1)
  const blocked=async(name,instance)=>{
   const other=launch(locks,platform,name,instance)
   assert.equal(other.quit,1)
   assert.equal(other.scheduled,undefined)
   assert.equal(other.profile,name)
   assert.equal(await other.ready(),undefined)
   assert.equal(other.lan,0)
  }
  await blocked('/temporary/one','temporary1')
  const w=await first.ready()
  await blocked(profile,'temporary2')
  assert.equal(w.visible,false)
  assert.equal(w.opts.backgroundColor,'#0c1210')
  assert.equal(new URL(w.webContents.mainFrame.url).protocol,'file:')
  assert.equal(w.opts.title,require('../desktop/package.json').productName)
  let titlePinned=false
  w.emit('page-title-updated',{preventDefault(){titlePinned=true}},'page title')
  assert.equal(titlePinned,platform==='win32')
  assert.equal(first.imports,0)
  // The first frame must be visible while the rest of the HTML is still loading.
  w.emit('ready-to-show')
  assert.equal(w.visible,true)
  w.finish()
  w.mini=true;w.visible=false;first.hidden=true
  await blocked('/temporary/two','temporary3')
  assert.equal(w.mini,false);assert.equal(w.visible,true)
  if(platform==='darwin')assert.equal(first.shown,1)
  assert.equal(w.focused,1)
  w.mini=true;first.app.emit('activate')
  assert.equal(w.mini,false);assert.equal(w.focused,2)
  for(let i=0;i<12;i++)await blocked(profile,'copy'+i)
  assert.equal(first.opened.length,1);assert.equal(w.loaded,1)
  assert.equal(first.stopped,0);assert.equal(first.lan,0)
  w.done=true;w.emit('closed');first.app.emit('window-all-closed')
  first.app.emit('activate')
  assert.equal(locks.size,0);assert.equal(first.quit,1)
  const next=launch(locks,platform,'/temporary/game')
  assert(await next.ready());assert.equal(next.profile,'/temporary/game')
  assert.equal(locks.size,1);assert.equal(next.opened.length,1)
 })
}

test('closing during startup cannot open or revive a window',async()=>{
 const early=launch(new Map(),'darwin','/test')
 early.app.quit()
 assert.equal(await early.ready(),undefined)
 const later=launch(new Map(),'win32','/test')
 const w=await later.ready()
 later.app.quit()
 w.emit('ready-to-show')
 later.app.emit('activate')
 assert.equal(w.visible,false)
 assert.equal(later.imports,0)
 w.finish()
})

test('only the game page can start LAN, and its transport is reused between rooms',async()=>{
 const state=launch(new Map(),'win32','/test')
 const w=await state.ready(),wc=w.webContents
 const local={sender:wc,senderFrame:wc.mainFrame},act=state.ipc['room:action']
 assert.ok(state.sandbox)
 const prefs=w.opts.webPreferences
 assert.ok(prefs.contextIsolation&&prefs.sandbox&&prefs.webSecurity)
 assert.ok(!prefs.nodeIntegration&&!prefs.webviewTag&&!prefs.devTools)
 assert.equal(wc.open().action,'deny')
 assert.ok(state.permission(wc,'pointerLock'))
 assert.ok(!state.permission(wc,'media'))
 for(const event of ['will-navigate','will-attach-webview']){
  let blocked=false
  wc.emit(event,{preventDefault(){blocked=true}})
  assert.ok(blocked)
 }
 for(const event of [{...local,sender:{}},{...local,senderFrame:{...wc.mainFrame}},{...local,senderFrame:null}]){
  assert.ok((await act(event,'host',9)).error)
 }
 for(const limit of [0,10,1.5,'1'])assert.ok((await act(local,'host',limit)).error)
 assert.ok((await act(local,'join','x'.repeat(91))).error)
 await act(local,'close')
 await act(local,'drop',1)
 state.ipc.emit('room:out',local,'{}')
 assert.equal(state.imports,0)
 assert.equal((await act(local,'host',9)).value.codes[0],'test')
 assert.equal(state.limit,9)
 state.notify('open',undefined,7)
 assert.deepEqual(state.messages,[['room:notice','open',undefined,7]])
 state.ipc.emit('room:out',local,'{}',7)
 state.ipc.emit('room:out',local,'{}',-1)
 state.ipc.emit('room:out',local,'x'.repeat(65537))
 assert.deepEqual(state.sent,[['{}',7]])
 await act(local,'drop',7)
 assert.equal(state.dropped,7)
 await act(local,'close')
 await act(local,'join','invitation')
 assert.equal(state.joined,'invitation')
 assert.equal(state.imports,1)
 assert.equal(state.lan,1)
 assert.equal(state.stopped,1)
 state.app.quit()
 wc.emit('destroyed')
 w.emit('closed')
 assert.equal(state.stopped,2)
 assert.ok((await act(local,'host',1)).error)
 assert.equal(state.lan,1)
 w.finish()
})

test('joining directly loads LAN once, and a renderer exit releases its room',async()=>{
 const state=launch(new Map(),'darwin','/test')
 const w=await state.ready(),wc=w.webContents
 await state.ipc['room:action']({sender:wc,senderFrame:wc.mainFrame},'join','first')
 assert.equal(state.joined,'first')
 assert.equal(state.imports,1)
 wc.emit('render-process-gone')
 wc.emit('destroyed')
 w.emit('closed')
 state.app.quit()
 assert.equal(state.stopped,1)
 w.finish()
})
test('download capability is restricted to the main frame, a failed update rolls back in the same window',async()=>{
 const st=launch(new Map(),'darwin','/profiles/15','tester',true)
 const w=await st.ready(),wc=w.webContents
 const here=()=>({sender:wc,senderFrame:wc.mainFrame}),oldEvent=here()
 const request=st.ipc['update:request']
 try{
  assert.equal(wc.getURL(),'file:///cache/current.html')
  const spoof={sender:wc,senderFrame:{url:wc.getURL()}}
  for(const e of [spoof,{sender:{},senderFrame:wc.mainFrame}])assert.equal((await request(e,'apply')).status,'error')
  assert.equal((await request(here(),'install-anything')).status,'error')
  assert.equal(st.ops.length,0)
  assert.equal((await request(here(),'check')).status,'ok')
  st.updateNotify({done:2,total:5});assert.equal(st.messages.at(-1)[0],'update:progress')
  st.ipc.emit('update:ready',spoof)
  st.ipc.emit('update:failed',here())
  assert.equal(wc.getURL(),'file:///cache/old.html')
  st.ipc.emit('update:failed',oldEvent)
  assert.equal(st.rollbacks,1)
  wc.emit('render-process-gone')
  assert.equal(wc.getURL(),'file:///application/tester/index.html')
  assert.equal(st.opened.length,1);assert.equal(st.rollbacks,2)
  assert.equal((await request(oldEvent,'apply')).status,'error')
  st.ipc.emit('update:ready',here());st.ipc.emit('update:failed',here())
  assert.equal(w.loaded,3)
 }finally{st.app.quit()}
})
test('valid resource handshake prevents later rollback or duplicate launch',async()=>{
 const st=launch(new Map(),'win32','/profiles/15','tester',true)
 const w=await st.ready(),wc=w.webContents
 try{
  const event={sender:wc,senderFrame:wc.mainFrame}
  st.ipc.emit('update:ready',event)
  st.ipc.emit('update:failed',event)
  assert.equal(w.loaded,1)
  assert.equal(st.opened.length,1)
 }finally{st.app.quit()}
})
