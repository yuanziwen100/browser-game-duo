// Exercise the actual visible UI and updater together. The fixture issuer is
// specific to this run. Neither the signing key nor these pages are published.
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto')
const assert=require('node:assert/strict')
const {manager,hash,product}=require('../desktop/updates.cjs')
const {document:buildResource}=require('../publisher/publish.cjs')
const {envelope}=require('../publisher/keys.cjs')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'monsoon-ui-'))
const output=path.resolve('tests/preview15'),bundled=path.resolve('dist/monsoon.html')
const current=JSON.parse(fs.readFileSync('desktop/package.json','utf8')).version
const next=current.replace(/\d+$/,v=>String(+v+1))
const base=fs.readFileSync(bundled,'utf8')
const replacement=Buffer.from(base.replaceAll(current,next))
const {privateKey,publicKey}=crypto.generateKeyPairSync('ed25519')
const key=publicKey.export({type:'spki',format:'der'}).toString('base64')
const sign=data=>Buffer.from(envelope(data,privateKey))
const {chunks,body}=buildResource(replacement,next,current)
const issuer='https://release.example.test',source='https://channel.example.test'
const files=new Map(chunks.map(([s,b])=>[issuer+'/v1/parts/'+s+'.bin',b]))
files.set(source,sign({product,kind:'origin',url:issuer}))
files.set(issuer+'/v1/manifest.json',sign(body))
let invalid=false,readCount=0,amount=0
const seen=new Set()
async function read(url,max,signal){
 readCount++
 assert(!signal.aborted)
 const data=files.get(url);assert(data&&data.length<=max)
 if(url.endsWith('.bin')){
  await new Promise(resolve=>setTimeout(resolve,490))
  if(invalid)throw Error('connection interrupted')
  assert(!seen.has(url),'unexpected duplicate transfer')
  seen.add(url)
  amount+=data.length
 }
 return data
}
async function run(){
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--mute-audio']})
 try{
 fs.mkdirSync(output,{recursive:true})
 const page=await browser.newPage({viewport:{width:1280,height:720},offline:true})
 const errors=[],requests=[]
 page.on('pageerror',e=>errors.push(e.message.slice(0,160)))
 page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url().slice(0,120))})
 page.setDefaultTimeout(16000)
 const create=()=>manager({folder:path.join(dir,'cache'),version:current,bundled,key,read,sources:[source],notify:o=>page.evaluate(msg=>window.callback?.(msg),o)})
 let state=create()
 await page.exposeFunction('checkForResource',op=>state.request(op))
 await page.addInitScript(()=>{
  window.monsoonUpdates={check:()=>checkForResource('check'),apply:()=>checkForResource('apply'),
   listen:fn=>{window.callback=fn},ready:()=>{window.started=true}}
 })
 const title=async s=>page.waitForFunction(q=>document.querySelector('#updateTitle').textContent.includes(q),s)
 const shot=async label=>page.screenshot({quality:94,path:path.join(output,'update-'+label+'.jpg')})
 const click=id=>page.click('#'+id)
 const open=async()=>{await page.goto(pathToFileURL(state.start()).href);await page.waitForFunction(()=>window.started)}
 await open()
 assert.equal(readCount,0)
 await click('checkUpdate');await title('发现新资源')
 await shot('offer')
 invalid=true
 await click('updateAction');await title('无法更新')
 assert.equal(create().start(),bundled);assert.equal(state.current,current)
 await shot('retry')
 invalid=false
 await click('updateAction');await title('发现新资源')
 await click('updateAction');await title('正在下载')
 await shot('loading')
 await page.keyboard.press('Escape')
 await page.waitForSelector('body[data-mode=menu]')
 await page.waitForFunction(()=>document.querySelector('#checkUpdate span').textContent==='更新就绪')
 await click('checkUpdate');await title('更新已就绪');await shot('success')
 assert.equal(state.current,current)
 assert(amount>0&&amount<body.bytes/2)
 const before=readCount
 state=create();await open()
 assert.equal(state.current,next);assert.equal(readCount,before)
 assert.equal(hash(fs.readFileSync(state.start())),body.sha256)
 assert.equal(await page.getAttribute('meta[name=monsoon-version]','content'),next)
 await click('checkUpdate');await title('已是最新版本');await shot('latest')
 await page.keyboard.press('Escape');await click('bomb');await click('startDrill');await page.waitForSelector('body[data-mode=play]')
 assert.deepEqual(requests,[]);assert.deepEqual(errors,[])
 console.log('PASS full page, interrupted update, retry, background completion, verified new game, clean reload, latest and offline play')
 console.log('Fixture download',amount,'of',body.bytes,'bytes,',chunks.length,'blocks,',seen.size,'changed')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e.stack.slice(0,750));process.exitCode=1}).finally(()=>fs.rmSync(dir,{recursive:true,force:true}))
