const assert=require('node:assert/strict'),{chromium}=require('playwright'),{pathToFileURL}=require('url');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
 const errors=[];
 for(const type of ['none','deny','touch']){
   const mobile=type==='touch';
   const p=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1080,height:608},hasTouch:mobile,offline:true});
   p.on('pageerror',e=>errors.push(e.message.slice(0,171)));
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
   await p.addInitScript(k=>{if(k!=='touch')Object.defineProperty(Element.prototype,'requestPointerLock',{configurable:true,value:k==='none'?undefined:()=>Promise.reject(new Error('unsupported'))})},type);
   await p.goto(pathToFileURL('dist/dev.html').href);await p.waitForFunction(()=>window.lab);
   await p.locator('#start')[mobile?'tap':'click']();await p.waitForSelector('body[data-mode=play]');
   await p.waitForFunction(()=>lab.state.mode==='play');await p.waitForTimeout(156);
   const status=async()=>p.evaluate(()=>{let {g,control:c}=lab;return {lock:c.lock,tip:c.showTip,shots:g.score.casts,yaw:g.p.yaw,aim:c.aim,fire:c.fire,pos:g.p.z}});
   let before=await status();console.log(type,before);assert(!before.lock&&!before.shots);
   if(!mobile){
    assert(before.tip);
    await p.mouse.move(585,317);await p.mouse.down();await p.mouse.move(645,317,{steps:4});await p.mouse.up();
    await p.waitForTimeout(95);let moved=await status();
    assert(Math.abs(moved.yaw)>.06);assert(!moved.shots);
    await p.mouse.click(587,317);await p.waitForTimeout(206);
    let after=await status();assert.equal(after.shots,1);
    await p.mouse.down();await p.waitForTimeout(432);await p.mouse.up();
    await p.waitForTimeout(64);let burst=await status();assert(burst.shots>after.shots+1&&!burst.fire);
    await p.keyboard.down('v');await p.waitForTimeout(159);await p.keyboard.up('v');let alt=await status();
    console.log(type,'tap / hold / V',after.shots,burst.shots,alt.shots);assert(alt.shots>burst.shots);
   }else{
    const cdp=await p.context().newCDPSession(p);
    const center=async(s,id)=>{const a=await p.locator(s).boundingBox();return {x:a.x+a.width/2,y:a.y+a.height/2,id}};
    const send=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    await p.tap('[data-pad=use]');await p.waitForSelector('body[data-mode=bench]');await p.tap('#equip');await p.tap('#equip');
    await p.waitForSelector('body[data-mode=play]');
    const stick=await center('#stick',3),fire=await center('.touchCast',4),aim=await center('.touchAim',5);
    stick.y-=36;
    await send('touchStart',stick);await send('touchStart',stick,aim);await send('touchStart',stick,aim,fire);
    await p.waitForTimeout(179);
    aim.x-=23;await send('touchMove',stick,aim,fire);await p.waitForTimeout(116);
    const both=await status();console.log('touch controls',both);
    assert(both.aim&&both.fire&&both.shots>=2&&both.pos<before.pos-.14&&Math.abs(both.yaw)>.02);
    await send('touchEnd');await p.waitForTimeout(178);
    const end=await status();assert(!end.aim&&!end.fire);
    await p.tap('.touchPause');await p.waitForSelector('body[data-mode=panel]');await p.tap('[data-act=map]');
    assert.equal(await p.textContent('#sheetTitle'),'行动地图');
    await p.screenshot({path:'tests/touch-map.jpg',quality:96})
   }
   await p.close()
 }
 assert.deepEqual(errors,[]);console.log('FALLBACK AND TOUCH PASSED')
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack?.slice(0,720));process.exitCode=1})
