'use strict'
const {contextBridge,ipcRenderer}=require('electron')
let receive=null
ipcRenderer.on('room:notice',(_event,type,message,id)=>receive?.(type,message,id))
async function action(key,value){
 const reply=await ipcRenderer.invoke('room:action',key,value)
 if(reply?.error)throw new Error(reply.error)
 return reply?.value
}
contextBridge.exposeInMainWorld('monsoonLan',{
 listen(fn){receive=typeof fn==='function'?fn:null},
 host(limit=1){return action('host',limit)},
 join(code){return action('join',code)},
 send(data,id){ipcRenderer.send('room:out',data,id);return true},
 drop(id){return action('drop',id)},
 close(){return action('close')}
})

let progress
ipcRenderer.on('update:progress',(_event,info)=>progress?.(info))
contextBridge.exposeInMainWorld('monsoonUpdates',{
 check(){return ipcRenderer.invoke('update:request','check')},
 apply(){return ipcRenderer.invoke('update:request','apply')},
 listen(fn){progress=typeof fn==='function'?fn:null},
 ready(){ipcRenderer.send('update:ready')},
 failed(){ipcRenderer.send('update:failed')}
})
