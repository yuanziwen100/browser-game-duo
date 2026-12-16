// Test the isolated page bridge and Windows launcher contract without starting Electron.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {EventEmitter}=require('node:events')
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const read=name=>fs.readFileSync(path.join(__dirname,'../desktop',name),'utf8')

test('the preload exposes fixed room and update operations, with no requests at startup',async()=>{
 const requests=[],messages=[],page={}
 const ipcRenderer=Object.assign(new EventEmitter(),{
  async invoke(...args){requests.push(args);return args[1]==='join'?{error:'邀请码有误'}:{value:true}},
  send(...args){requests.push(args)}
 })
 const contextBridge={exposeInMainWorld(name,api){page[name]=api}}
 vm.runInNewContext(read('preload.cjs'),{require(id){
  assert.equal(id,'electron')
  return {contextBridge,ipcRenderer}
 }},{filename:'desktop/preload.cjs'})
 assert.deepEqual(Object.keys(page),['monsoonLan','monsoonUpdates'])
 const updates=page.monsoonUpdates
 assert.deepEqual(Object.keys(updates).sort(),['apply','check','failed','listen','ready'])
 assert.equal(requests.length,0)
 let progress=0;updates.listen(info=>progress=info.done)
 ipcRenderer.emit('update:progress',{}, {done:4,total:12})
 assert.equal(progress,4)
 await updates.check('ignore');await updates.apply('ignore');updates.ready();updates.failed('ignored')
 assert.deepEqual(requests.splice(0),[['update:request','check'],['update:request','apply'],['update:ready'],['update:failed']])
 const room=page.monsoonLan
 assert.deepEqual(Object.keys(room).sort(),['close','drop','host','join','listen','send'])
 room.listen((...args)=>messages.push(args))
 assert.equal(requests.length,0)
 await room.host(9)
 ipcRenderer.emit('room:notice',{sender:'private'},'open',undefined,3)
 assert.deepEqual(messages,[['open',undefined,3]])
 room.send('{}',3)
 await room.drop(3)
 await room.close()
 room.listen(null)
 ipcRenderer.emit('room:notice',{},'data','{}',3)
 assert.equal(messages.length,1)
 await assert.rejects(room.join('bad'),/邀请码有误/)
 assert.deepEqual(requests,[
  ['room:action','host',9],['room:out','{}',3],['room:action','drop',3],
  ['room:action','close',undefined],['room:action','join','bad']
 ])
})

test('Windows setup installs the game once and shortcuts start it directly',()=>{
 const script=read('pack/portable.nsi').replace(/^\s*;.*$/gm,'')
 assert.match(script,/^CRCCheck force$/m)
 assert.match(script,/^RequestExecutionLevel user$/m)
 assert.doesNotMatch(script,/SilentInstall silent|ExecWait|\$PLUGINSDIR\\Monsoon|Banner::|Splash::/i)
 assert.match(script,/^!insertmacro MUI_PAGE_COMPONENTS$/m)
 assert.match(script,/^!define MUI_FINISHPAGE_RUN "\$INSTDIR\\Monsoon.exe"$/m)
 assert.match(script,/CreateShortCut .*"\$INSTDIR\\Monsoon.exe"/)
 assert.match(script,/CreateMutexW[\s\S]*ERROR_ALREADY_EXISTS/)
 assert.match(read('main.cjs'),/requestSingleInstanceLock\(\)/)
})
