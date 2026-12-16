// Run the production main process against a window adapter; no GUI or profile is opened.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {EventEmitter}=require('node:events')
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const main=fs.readFileSync(path.join(__dirname,'../desktop/main.cjs'),'utf8')
function launch(machine,platform,profile,executable='player'){
 const app=new EventEmitter()
 let ready
 const state={app,opened:[],profile,quit:0,lan:0,shown:0,stopped:0}
 const empty=()=>{}
 const started=new Promise(resolve=>{ready=resolve})
 const common='/app-data'
 Object.assign(app,{
  enableSandbox:empty,setName(name){this.name=name},getName(){return this.name},
  getPath(key){return key==='appData'?common:state.profile},
  setPath(key,value){assert.equal(key,'userData');state.profile=value},
  isHidden(){return !!state.hidden},show(){state.hidden=false;state.shown++},
  requestSingleInstanceLock(){
   const old=machine.get(state.profile)
   if(old){old.emit('second-instance',{},[executable],'/');return false}
   machine.set(state.profile,app);return true
  },
  isPackaged:true,whenReady(){state.scheduled=true;return started},
  quit(){
   app.emit('before-quit');state.quit++
   for(const [k,owner] of machine)if(owner===app)machine.delete(k)
  }
 })
 class Window extends EventEmitter{
  constructor(opts){
   super();this.visible=opts.show;this.focused=0;this.loaded=0
   this.webContents=Object.assign(new EventEmitter(),{setWindowOpenHandler:empty})
   state.opened.push(this)
  }
  isDestroyed(){return !!this.done}
  isMinimized(){return !!this.mini}
  restore(){this.mini=false}
  isVisible(){return this.visible}
  show(){this.visible=true}
  focus(){this.focused++}
  async loadURL(){this.loaded++}
 }
 const electron={app,BrowserWindow:Window,ipcMain:{on:empty,handle:empty},Menu:{buildFromTemplate:empty,setApplicationMenu:empty},
  session:{defaultSession:{setPermissionCheckHandler:empty,setPermissionRequestHandler:empty,on:empty}},
  screen:{getPrimaryDisplay:()=>({workAreaSize:{width:1920,height:1080}})}}
 const mocked=id=>{
  if(id==='electron')return electron
  if(id==='node:fs')return {mkdirSync:empty}
  if(id==='./lan.cjs')return {createLan(){state.lan++;return {close(){state.stopped++}}}}
  if(['node:path','node:url'].includes(id))return require(id)
  throw Error(id)
 }
 vm.runInNewContext(main,{require:mocked,__dirname:'/application/'+executable,process:{platform},console},{filename:'desktop/main.cjs'})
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
  w.emit('ready-to-show')
  assert.equal(w.visible,true)
  w.mini=true;w.visible=false;first.hidden=true
  await blocked('/temporary/two','temporary3')
  assert.equal(w.mini,false);assert.equal(w.visible,true)
  if(platform==='darwin')assert.equal(first.shown,1)
  assert.equal(w.focused,1)
  w.mini=true;first.app.emit('activate')
  assert.equal(w.mini,false);assert.equal(w.focused,2)
  for(let i=0;i<12;i++)await blocked(profile,'copy'+i)
  assert.equal(first.opened.length,1);assert.equal(w.loaded,1)
  assert.equal(first.stopped,0);assert.equal(first.lan,1)
  w.done=true;w.emit('closed');first.app.emit('window-all-closed')
  first.app.emit('activate')
  assert.equal(locks.size,0);assert.equal(first.quit,1)
  const next=launch(locks,platform,'/temporary/game')
  assert(await next.ready());assert.equal(next.profile,'/temporary/game')
  assert.equal(locks.size,1);assert.equal(next.opened.length,1)
 })
}
