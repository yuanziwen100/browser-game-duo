// Explicitly headless and muted. Files and the temporary browser profile stay local.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {chromium}=require('../../monsoon-map/node_modules/playwright')
const {views}=require('../build/report.json')
const {zoom,ox,oy}=require('../build/chart.json')
const trial=process.argv.includes('--trial')
const dir=path.resolve('qa',trial?'views':'screens')
fs.mkdirSync(dir,{recursive:true})
process.env.TMPDIR=path.resolve('qa/tmp')
fs.mkdirSync(process.env.TMPDIR,{recursive:true})
const href=pathToFileURL(path.resolve('build/monsoon-harbor.html')).href
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--no-first-run','--no-default-browser-check','--disable-background-networking']})
 try{
  const sizes=trial?[[1280,720]]:[[1440,900],[390,844],[844,390],[320,568],[568,320]]
  for(const [width,height] of sizes){
   const touch=width<1000
   const page=await browser.newPage({offline:true,viewport:{width,height},isMobile:touch,hasTouch:touch,deviceScaleFactor:1})
   const issues=[]
   page.on('pageerror',e=>issues.push(e.message))
   page.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,180))})
   page.on('request',r=>{if(/^https?:/.test(r.url()))issues.push(r.url())})
   const button=s=>touch?page.locator(s).tap():page.locator(s).click()
   const photo=tag=>page.screenshot({path:path.join(dir,width+'-'+tag+'.jpg'),type:'jpeg',quality:93,animations:'disabled'})
   await page.goto(href+'?time=1.9')
   await page.waitForFunction(()=>window.__MONSOON_VIEWER__?.ready||window.__MONSOON_VIEWER__?.error,null,{timeout:25000})
   assert.deepEqual(issues,[])
   const starts=await page.evaluate(()=>window.__MONSOON_VIEWER__.views)
   assert.deepEqual(starts,views.map(x=>[x.pos,x.look,x.fov]))
   const bounds=await page.locator('button:visible').evaluateAll(buttons=>buttons.map(b=>{const {x,y,right,bottom}=b.getBoundingClientRect();return [x,y,right,bottom,b.id]}))
   assert(bounds.every(([x,y,r,b])=>x>=0&&y>=0&&r<=width+1&&b<=height+1),JSON.stringify(bounds))
   for(let k=0;k<5;k++){
    await button('[data-view="'+k+'"]')
    const state=await page.evaluate(()=>window.__MONSOON_VIEWER__.state())
    assert.equal(state.view,k)
    if(trial||width===1440||width===390||k===1)await photo('p'+k)
   }
   if(!trial){
    await button('#openMap')
    assert.ok(await page.locator('#chart').isVisible())
    const pin=await page.evaluate(()=>{
     const box=s=>document.querySelector(s).getBoundingClientRect()
     const {x,y,width,height}=box('#chart img'),p=box('#here'),c=box('#chart')
     return {u:(p.x+p.width/2-x)/width,v:(p.y+p.height/2-y)/height,
      inside:c.left>=0&&c.top>=0&&c.right<=innerWidth+1&&c.bottom<=innerHeight+1}
    })
    const [x,y]=views[4].pos
    assert(pin.inside&&Math.abs(pin.u-.5-(x-ox)*zoom/8192)<.001&&Math.abs(pin.v-.5+(y-oy)*zoom/6144)<.001)
    await photo('chart')
    await button('#dismiss')
    assert.ok(!await page.locator('#chart').isVisible())
    if(!touch){
     await page.keyboard.press('m')
     assert.ok(await page.locator('#chart').isVisible())
     await page.keyboard.press('Escape')
     await page.keyboard.press('1')
     const get=()=>page.evaluate(()=>window.__MONSOON_VIEWER__.state().pos)
     const before=await get()
     await page.keyboard.down('w')
     await page.waitForFunction(y=>window.__MONSOON_VIEWER__.state().pos[1]>y,before[1])
     await page.keyboard.up('w')
     assert.ok((await get())[1]>before[1])
    }
    await button('#collapse')
    assert.ok(!await page.locator('#hud').isVisible())
    await button('#reveal')
   }
   assert.deepEqual(issues,[])
   console.log('PASS',width,height,'offline, 5 views',trial?'':'and overview')
   await page.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
