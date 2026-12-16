const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),fs=require('node:fs'),path=require('node:path')
const out=path.resolve('tests/net'),errors=[]
fs.mkdirSync(out,{recursive:true})
const viaLan=process.argv.includes('--lan'),prod=process.argv.includes('--prod'),story=process.argv.includes('--story')
const full=process.argv.includes('--full'),bomb=process.argv.includes('--bomb')
const remote=process.env.GAME_URL
if(remote&&viaLan)throw Error('LAN bridge tests are for the local file only')
const tag=(viaLan?'lan':'chrome')+(prod?'-out':'')+(story?'-duo':bomb?'-bomb':'')+(full?'-match':'')+(remote?'-web':'')
const file=path.resolve('dist/'+(prod?'monsoon':'dev')+'.html')
const shots=async(p,what,delay=200)=>{await p.waitForTimeout(delay);await p.screenshot({path:path.join(out,tag+'-'+what+'.jpg'),quality:92})}
let browser
const adapters=[]
// Tests use headless windows. Reuse the desktop program's LAN implementation.
// No desktop app, user profile or Dock icon is created for either test player.
async function create(i){
 const p=await browser.newPage({viewport:{width:1440,height:810},offline:viaLan})
 if(viaLan){
  const {createLan}=require('../desktop/lan.cjs')
  const wire=createLan((event,msg,id)=>{
   if(!p.isClosed())p.evaluate(args=>window.onLanNotice(...args),[event,msg,id]).catch(()=>{})
  })
  adapters.push(wire)
  await p.exposeFunction('localRoomAction',(method,a,b)=>{
   if(!['host','join','send','drop','close'].includes(method))throw Error('Unexpected room action')
   return wire[method](a,b)
  })
  await p.addInitScript(()=>{
   let listener
   window.onLanNotice=(...args)=>listener?.(...args)
   window.monsoonLan={listen(fn){listener=fn},host:n=>localRoomAction('host',n),join:k=>localRoomAction('join',k),
    send(text,id){localRoomAction('send',text,id);return true},drop:id=>localRoomAction('drop',id),close:()=>localRoomAction('close')}
  })
 }
 p.setDefaultTimeout(30000)
 p.on('pageerror',e=>{errors.push(e.message.slice(0,240));console.log('PAGEERROR',i,e.stack?.split('\n').slice(0,4).map(l=>l.slice(0,155)))})
 p.on('console',m=>{if(['error','warning'].includes(m.type())&&!m.text().match(/GPU stall|deprecated|Electron Security Warning|Extension.*not supported/i)){
    const note=m.text().slice(0,224)
    if(m.type()==='error'||note.includes('Dropped malformed state'))errors.push(note)
    if(errors.length<5)console.log('console',i,note)
  }})
 await p.goto(remote||pathToFileURL(file).href,{timeout:75000})
 if(!prod)await p.waitForFunction(()=>window.lab?.state.ready)
 await p.waitForSelector('#online')
 return p
}
const waitMode=(p,mode,ms=17000)=>p.waitForFunction(m=>document.body?.dataset.mode===m,mode,{timeout:ms,polling:80})
const key=(p,k)=>p.keyboard.press(k)
const click=(p,sel)=>p.locator(sel).first().click()
const inspect=p=>p.evaluate(()=>({mode:document.body?.dataset.mode,error:document.getElementById('roomError').textContent.slice(0,90),players:document.querySelectorAll('[data-player]').length,details:window.lab?.g?.net?[lab.g.net.mode,lab.g.net.frame,lab.g.p.x,lab.g.p.z,lab.g.net.pause,lab.g.net.stage,lab.g.net.players.map(p=>p[1]),lab.g.foes.length]:[]}))
;(async()=>{
 const players=[]
 try{
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']})
 const a=await create(0)
 players.push(a)
 await shots(a,'main')
 await click(a,'#online');await waitMode(a,'room');await a.fill('#alias','南风')
 await shots(a,'setup')
 if(story)await click(a,'[data-room=story]')
 else if(!bomb)await click(a,'[data-room=relay]')
 else assert.equal(await a.getAttribute('[data-room=bomb]','aria-pressed'),'true')
 if(!viaLan){
  await a.setViewportSize({width:390,height:844});await shots(a,'mobile')
  await a.setViewportSize({width:896,height:414});await shots(a,'short')
  await a.setViewportSize({width:1440,height:810})
 }
 await click(a,'#openRoom')
 await a.waitForSelector('#roomCode',{timeout:28000})
 const v=await a.locator('#roomCode').inputValue()
 assert(v.length>=10)
 console.log('Created room, code length',v.length)
 const b=await create(1)
 players.push(b)
 await click(b,'#online');await waitMode(b,'room');await b.fill('#alias','秋水')
 await b.fill('#invite',v);await click(b,'#joinRoom')
 await b.waitForSelector('[data-player="1"]',{timeout:40000})
 await a.waitForSelector('#beginRound:enabled')
 await a.evaluate(()=>{document.querySelector('#roomCode').value='已隐藏邀请码'})
 await shots(a,'lobby')
 console.log('lobby verified',await inspect(a),await inspect(b))
 await click(a,'#beginRound')
 await Promise.all(players.map(p=>waitMode(p,'play')))
 await shots(a,'countdown',450)
 if(!prod)await a.waitForFunction(()=>lab.g.net?.stage==='active')
 else await a.waitForTimeout(3300)
 console.log('both play',await inspect(a),await inspect(b))
 if(!prod){
  const playersNum=story?34:1
  for(let p of players){
   const count=await p.evaluate(()=>lab.g.foes.length)
   assert.equal(count,playersNum)
  }
 }
 await a.keyboard.down('n');await shots(a,'score');await a.keyboard.up('n')
 await key(a,'m');await waitMode(a,'panel');await shots(a,'map')
 await key(a,'m');await waitMode(a,'play')
 await a.keyboard.down('w');await a.keyboard.down('q');await a.waitForTimeout(490)
 await a.keyboard.up('q');await a.keyboard.up('w');await a.waitForTimeout(300)
 if(!prod){
  const coord=await a.evaluate(()=>[lab.g.p.x,lab.g.p.z])
  const other=await b.evaluate(()=>{const m=lab.g.foes.find(e=>e.id===1000);return m&&[m.x,m.z]})
  console.log('walk sync',coord,other)
  assert(other&&Math.abs(other[1]-coord[1])<.58&&coord[1]<(bomb?28.6:25.7))
 }
 await shots(b,'play')
 if(bomb&&!prod){
  const {buildSync}=require('esbuild')
  const body=buildSync({entryPoints:['tests/port-route.js'],bundle:true,format:'iife',write:false}).outputFiles[0].text
  assert.equal(await a.evaluate(()=>lab.g.net.core.carrier),0)
  assert.equal(await b.evaluate(()=>lab.g.net.core.carrier),-1)
  await key(a,'i');await waitMode(a,'bag')
  const stamp=await a.evaluate(()=>lab.g.time)
  await click(a,'[data-bag=move]');await click(a,'[data-pocket="4"]')
  await a.waitForFunction(()=>lab.g.bag[4]===1&&lab.g.time>0)
  await click(a,'[data-bag=pass]');await a.waitForFunction(()=>lab.g.net.core.state==='drop')
  assert.equal(await b.evaluate(()=>lab.g.net.core.state),'carry')
  assert(await a.evaluate(t=>lab.g.time>t,stamp))
  await key(a,'i');await key(a,'f');await a.waitForFunction(()=>lab.g.net.core.carrier===0)
  await key(a,'5');await b.waitForFunction(()=>lab.g.foes.some(o=>o.id===1000&&o.tool===2))
  await key(a,'1');await b.waitForFunction(()=>lab.g.foes.some(o=>o.id===1000&&!o.tool))
  console.log('Bag, shared objective, actor sync and private information passed')
  if(full){
   for(let p of [a,b])await p.addScriptTag({content:body})
   await a.evaluate(()=>portTest.go(0))
   await a.waitForFunction(()=>portTest.atGoal,null,{timeout:46000})
   await a.keyboard.down('f');await a.waitForFunction(()=>lab.g.net.core.progress>.22)
   await a.keyboard.up('f');await a.waitForFunction(()=>!lab.g.net.core.progress)
   await a.keyboard.down('f');await a.waitForFunction(()=>lab.g.net.core.progress>.38)
   await shots(a,'plant',50)
   await b.waitForFunction(()=>lab.g.net.core.state==='armed')
   await a.keyboard.up('f');await a.evaluate(()=>portTest.stop())
   assert.equal(await b.evaluate(()=>lab.g.net.core.site),0)
   await b.evaluate(()=>portTest.go('core'))
   await b.waitForFunction(()=>portTest.atGoal,null,{timeout:25000})
   await b.keyboard.down('f');await b.waitForFunction(()=>lab.g.net.core.progress>.27)
   await shots(b,'disarm',105)
   await Promise.all(players.map(p=>p.waitForFunction(()=>lab.g.net.stage==='break'&&lab.g.net.wins[1]===1&&lab.g.net.core.state==='defused',null,{timeout:8000})))
   await b.keyboard.up('f');await b.evaluate(()=>portTest.stop())
   console.log('Verified real A plant, cancellation, defuse and 0:1 on both peers')
   await shots(b,'defused')
   await a.waitForFunction(()=>lab.g.net.round===2&&lab.g.net.stage==='active')
  }
 }
 if(full&&!bomb){
  assert(!story&&!prod)
  const {buildSync}=require('esbuild')
  const body=buildSync({entryPoints:['tests/relay-route.js'],bundle:true,format:'iife',write:false}).outputFiles[0].text
  await a.addScriptTag({content:body})
  for(let i=1;i<=5;i++){
   await a.waitForFunction(round=>lab.g.net?.round===round&&lab.g.net.owner===0,i,{timeout:29000})
   await b.waitForFunction(round=>lab.g.net?.round===round&&lab.g.net.owner===0,i)
   const history=await a.evaluate(()=>routeStatus.history)
   console.log('Relay connected',JSON.stringify(history.at(-1)))
   await shots(a,'signal'+i,360)
   await Promise.all(players.map(p=>p.waitForFunction(round=>lab.g.net?.round===round&&lab.g.net.stage==='break'&&lab.g.net.wins[0]===round,i,{timeout:17500})))
   await shots(a,'point'+i)
  }
  await Promise.all(players.map(p=>waitMode(p,'room')))
  const expected=await Promise.all(players.map(p=>p.locator('#roomTitle').textContent()))
  assert.deepEqual(expected,['灰鹭队胜利','灰鹭队胜利'])
  console.log('5-0, both windows show',expected)
  await a.evaluate(()=>routeStatus.stop());await shots(b,'result')
  await click(a,'#beginRound')
  await Promise.all(players.map(p=>waitMode(p,'play')))
  await a.waitForFunction(()=>lab.g.net.stage==='active'&&lab.g.net.round===1&&lab.g.net.wins[0]===0)
  await a.keyboard.down('w');await a.waitForTimeout(430);await a.keyboard.up('w')
  await b.waitForFunction(()=>lab.g.foes.some(v=>v.id===1000&&v.z<25.7))
  console.log('Rematch playable')
 }
 await key(a,'p');await waitMode(a,'panel');await shots(a,'pause')
 await click(a,'[data-act=exit]');await click(a,'[data-act=stopMatch]')
 await Promise.all(players.map(p=>waitMode(p,'room')))
 assert.equal(await b.locator('[data-player]').count(),2)
 await click(a,'#roomReturn');await click(a,'#roomReturn');await waitMode(a,'menu')
 await b.waitForSelector('#roomSetup');assert((await b.innerText('#roomError')).length>0)
 console.log('PASS host closed, client returned',tag)
 assert.deepEqual(errors,[])
 }catch(e){
  console.error('test',tag,e.message.slice(0,550),e.stack?.split('\n').slice(-2).join('\n').slice(-225))
  for(let i=0;i<players.length;i++)try{console.log(await inspect(players[i]),await players[i].evaluate(()=>window.portTest?.point));await players[i].screenshot({path:path.join(out,tag+'-fail'+i+'.jpg'),timeout:7000})}catch{}
  process.exitCode=1
 }finally{
  for(const a of adapters)a.close()
  if(browser)await browser.close()
 }
})()
