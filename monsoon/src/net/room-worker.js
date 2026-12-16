import {Server} from './server.js'
const send=(link,message)=>postMessage({link,message:link?JSON.stringify(message):message})
const drop=link=>{if(link>0)setTimeout(()=>postMessage({drop:link}),110)}
let world,last,balance=0
onmessage=({data:m})=>{
 if(m.op==='start'){
  if(world)return
  world=new Server(m.settings,send,drop);world.add(0);world.receive(0,m.hello)
  last=performance.now();return
 }
 if(!world)return
 if(m.op==='add')world.add(m.link)
 else if(m.op==='remove')world.remove(m.link)
 else if(m.op==='message'){
  if(m.link!==0&&(typeof m.body!=='string'||m.body.length>1700))return
  try{world.receive(m.link,m.link?JSON.parse(m.body):m.body)}catch(e){if(m.link===0)throw e;drop(m.link)}
 }
}
setInterval(()=>{
 if(!world)return
 const now=performance.now();balance+=Math.min(.15,(now-last)*.001);last=now
 while(balance>=1/60){world.step(1/60);balance-=1/60}
},8)
