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
