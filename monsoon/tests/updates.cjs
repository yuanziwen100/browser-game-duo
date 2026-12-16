const {test}=require('node:test')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),assert=require('node:assert/strict')
const {manager,product,hash,verified,compare}=require('../desktop/updates.cjs')
const {document}=require('../publisher/publish.cjs')
const {envelope}=require('../publisher/keys.cjs')
const {createServer}=require('../publisher/serve.cjs')
function fixture(t){
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'monsoon-test-'))
 t.after(()=>fs.rmSync(temp,{recursive:true,force:true}))
 const pair=crypto.generateKeyPairSync('ed25519')
 const key=pair.publicKey.export({type:'spki',format:'der'}).toString('base64')
 const signed=o=>envelope(o,pair.privateKey)
 const folder=path.join(temp,'cache'),bundled=path.join(temp,'index.html')
 const make=v=>Buffer.from('Header '+v+'\n/*MS-ASSET*/'+('original-picture'.repeat(900))+'\n/*MS-ASSET*/Sound')
 fs.writeFileSync(bundled,make('1.5.0'))
 const source='https://public.example.org',locator='https://channel.example.org/channel.json'
 let store=new Map(),counts={get:0,download:0}
 const read=async url=>{
  counts.get++
  const b=store.get(url)
  if(!b)throw Error('missing')
  if(url.endsWith('.bin'))counts.download+=b.length
  return b
 }
 const set=(version,minimum='1.5.0',change={})=>{
  const {chunks,body}=document(make(version),version,minimum)
  store.set(locator,Buffer.from(signed({product,kind:'origin',url:source})))
  store.set(source+'/v1/manifest.json',Buffer.from(signed({...body,...change})))
  for(const [id,b] of chunks)store.set(source+'/v1/parts/'+id+'.bin',b)
  return body
 }
 const m=opts=>manager({folder,bundled,version:'1.5.0',sources:[locator],read,key,...opts})
 return {temp,folder,bundled,make,source,locator,store,counts,read,set,m,signed,key}
}
test('monotonic versions, issuer, product, sizes and exact manifest signatures',t=>{
 const f=fixture(t),m=f.set('1.5.1')
 assert(compare('1.10.0','1.9.5')>0)
 assert.throws(()=>compare('1.01.1','1.0.1'))
 const raw=f.signed(m)
 assert.deepEqual(verified(raw,'resource',f.key),m)
 const forged=JSON.parse(raw);forged.payload=Buffer.from(JSON.stringify({...m,version:'9.9.9'})).toString('base64')
 assert.throws(()=>verified(JSON.stringify(forged),'resource',f.key))
 assert.throws(()=>verified(raw,'resource'))
 for(const change of [{product:'other'},{bytes:999999999},{kind:'origin'},{parts:[['../../secret',m.bytes]]}]){
  assert.throws(()=>verified(f.signed({...m,...change}),'resource',f.key))
 }
 for(const url of ['file:///etc','https://endpoint.com/attack','http://endpoint.com','https://example.com:99']){
  assert.throws(()=>verified(f.signed({product,kind:'origin',url}),'origin',f.key))
 }
})
test('only changed bytes, atomic switch after reopening, no network at startup and local rollback',async t=>{
 const f=fixture(t),state=f.m(),v=f.set('1.5.1')
 assert.equal(state.start(),f.bundled);assert.equal(f.counts.get,0)
 const info=await state.request('check')
 assert.equal(info.status,'available');assert(info.bytes<v.bytes/100)
 assert.equal((await state.request('apply')).status,'installed')
 assert.equal(info.bytes,f.counts.download)
 assert.equal(state.current,'1.5.0')
 const app=f.m();assert.deepEqual(fs.readFileSync(app.start()),f.make('1.5.1'))
 assert.equal(app.current,'1.5.1')
 f.set('1.6.1')
 await app.request('check');await app.request('apply')
 const next=f.m();const file=next.start();assert.equal(next.current,'1.6.1')
 fs.writeFileSync(file,'broken')
 assert.deepEqual(fs.readFileSync(f.m().start()),f.make('1.5.1'))
 assert.deepEqual(fs.readFileSync(next.rollback()),f.make('1.5.1'))
 fs.writeFileSync(path.join(f.folder,'active.json'),'broken')
 fs.writeFileSync(path.join(f.folder,'previous.json'),'broken')
 assert.equal(f.m().start(),f.bundled)
})
test('reject partial, corrupted, stale or incompatible resource packs without altering the working edition',async t=>{
 const f=fixture(t),app=f.m()
 for(const version of ['1.5.0','1.4.0']){
  f.set(version);assert.equal((await app.request('check')).status,'latest')
 }
 f.set('1.7.0','2.0.0');assert.equal((await app.request('check')).status,'installer')
 assert.equal((await app.request('apply')).status,'error')
 for(const bad of [undefined,Buffer.from('corrupt'),Buffer.from('Header 1.6.1')]){
  const v=f.set('1.5.1')
  await app.request('check')
  f.store.set(f.source+'/v1/parts/'+v.parts[0][0]+'.bin',bad)
  assert.equal((await app.request('apply')).status,'error')
  assert(!fs.existsSync(path.join(f.folder,'active.json')))
 }
 f.set('1.6.1','1.5.0',{sha256:'e'.repeat(64)});await app.request('check')
 assert.equal((await app.request('apply')).status,'error')
 f.store.set(f.locator,Buffer.from('invalid'));assert.equal((await app.request('check')).status,'error')
 assert.equal(f.m().start(),f.bundled)
})
test('real HTTP origin only exposes listed verified blocks and manifest to read-only requests',async t=>{
 const f=fixture(t),body=f.set('1.5.1')
 for(const [url,data] of f.store)fs.writeFileSync(path.join(f.temp,url.split('/').at(-1)),data)
 fs.writeFileSync(path.join(f.temp,'secret.pem'),'test-only')
 const server=createServer(f.temp,f.key)
 await new Promise(res=>server.listen(0,'127.0.0.1',res));t.after(()=>server.close())
 const base='http://127.0.0.1:'+server.address().port
 const manifest=await fetch(base+'/v1/manifest.json')
 assert.equal(manifest.status,200)
 const doc=verified(await manifest.text(),'resource',f.key)
 assert.equal(doc.sha256,body.sha256)
 for(const [id] of doc.parts){
  const b=await fetch(base+'/v1/parts/'+id+'.bin')
  assert.equal(hash(Buffer.from(await b.arrayBuffer())),id)
 }
 assert.equal((await fetch(base+'/v1/manifest.json',{method:'POST'})).status,405)
 for(const bad of ['/','/readme','/secret.pem','/v1/manifest.json?file=secret','/v1/parts/'+('c'.repeat(64))+'.bin','/v1/%2e%2e/secret.pem'])
  assert.equal((await fetch(base+bad)).status,404)
 fs.writeFileSync(path.join(f.temp,doc.parts[0][0]+'.bin'),'tampered')
 assert.equal((await fetch(base+'/v1/parts/'+doc.parts[0][0]+'.bin')).status,503)
})
test('bundled signed address only as fallback, update compatibility checks the app independently',async t=>{
 const f=fixture(t)
 const v=f.set('1.5.1','1.5.1'),channel=path.join(f.temp,'channel.json')
 fs.writeFileSync(channel,f.store.get(f.locator))
 f.store.delete(f.locator)
 assert.equal((await f.m().request('check')).status,'installer')
 const app=f.m({clientVersion:'1.5.1'})
 assert.equal((await app.request('check')).status,'available')
 assert.equal((await app.request('apply')).status,'installed')
 assert.equal(hash(fs.readFileSync(f.m({clientVersion:'1.5.1'}).start())),v.sha256)
 assert.equal(f.m().start(),f.bundled)
 fs.writeFileSync(channel,'{}')
 assert.equal((await f.m().request('check')).status,'error')
})
test('address fallback hints are signed and confined to the public proxy',t=>{
 const f=fixture(t)
 const sign=hints=>f.signed({product,kind:'origin',url:f.source,hints})
 for(const bad of [['127.0.0.1'],['172.20.1.1'],['192.168.1.1'],['104.15.23.2'],['not an address'],['104.16.1.1','104.16.1.2','104.16.1.3'],'invalid']){
  assert.throws(()=>verified(sign(bad),'origin',f.key))
 }
 assert.equal(verified(sign(['104.16.1.1']),'origin',f.key).hints.length,1)
})
