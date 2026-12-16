const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('url');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 let errors=[];
 try{
 for(const touch of [false,true]){
 const p=await b.newPage({viewport:touch?{width:844,height:390}:{width:1366,height:768},hasTouch:touch,offline:true});
 p.on('pageerror',e=>errors.push(e.message.slice(0,320)));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,165))});
 await p.goto(pathToFileURL('dist/dev.html').href);await p.waitForFunction(()=>window.lab);p.setDefaultTimeout(8200);
 const click=s=>touch?p.tap(s):p.click(s);
 const mode=v=>p.waitForSelector('body[data-mode='+v+']');
 const press=k=>p.keyboard.press(k);
 const shot=n=>p.screenshot({path:'tests/move-'+(touch?'touch-':'')+n+'.jpg',quality:94});
 await click('#start');await mode('play');
 assert(!await p.locator('#skip').count());assert.equal(await p.evaluate(()=>lab.g.time<1),true);
 await p.evaluate(()=>{lab.g.foes=[]});
 const cd=await p.context().newCDPSession(p);
 const send=async(type,points=[])=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:points});
 const hold=async key=>{
  if(!touch)return p.keyboard.down(key);
  const r=await p.locator(key==='q'?'.touchLeft':'.touchRight').boundingBox();await send('touchStart',[{x:r.x+r.width/2,y:r.y+r.height/2,id:1}])
 };
 const release=k=>touch?send('touchEnd'):p.keyboard.up(k);
 const leaning=s=>p.waitForFunction(s=>Math.abs(lab.g.p.lean-s)<.028,s);
 for(let [key,sign] of [['q',-1],['e',1]]){
  await hold(key);await leaning(sign);await shot(key);
  let v=await p.evaluate(()=>[lab.stage.cam.position.x-lab.g.p.x,lab.stage.cam.rotation.z,lab.g.owned[0],lab.state.mode]);
  console.log(touch,key,v);assert(v[0]*sign>.44);assert(v[1]*sign<-.05);assert.equal(v[2],false);assert.equal(v[3],'play');
  if(!touch&&sign===-1){await hold('e');await leaning(0);await release('e');await leaning(-1)}
  await release(key);await leaning(0)
 }
 const jump=()=>touch?click('.touchJump'):press('Space');
 const next=async([x,z,yaw,pitch],kind)=>{
  const v=await p.evaluate(({x,z,yaw,pitch})=>{
    const {g}=lab;g.resetPlayer();Object.assign(g.p,{x,z,yaw,pitch,eye:1.633});
    const a=g.climbHint();return a?[a.kind,a.short,a.to]:null
  },{x,z,yaw,pitch});
  assert.equal(v[0],kind);
  if(touch)await p.waitForFunction(label=>document.querySelector('.touchJump').textContent===label,v[1]);
  await jump();await p.waitForFunction(()=>lab.g.p.climb?.t>.165);await shot(kind);
  if(kind==='ladder'&&!touch){
   await press('p');await mode('panel');const paused=await p.evaluate(()=>lab.g.p.climb?.t);
   assert(paused>0&&paused<1);
   await p.waitForTimeout(134);assert.equal(await p.evaluate(()=>lab.g.p.climb?.t),paused);
   await press('p');await mode('play');await press('Space');await press('c');assert(!await p.evaluate(()=>lab.g.p.low));
  }
  await p.waitForFunction(()=>!lab.g.p.climb&&lab.g.p.grounded);
  const L=await p.evaluate(()=>{const {x,y,z}=lab.g.p;return {x,y,z}});
  for(const k of ['x','y','z'])assert(Math.abs(v[2][k]-L[k])<.005);
  console.log(kind,L);
 };
 await next([5.58,25.68,-Math.PI*.5,.08],'ladder');await shot('atop');
 await next([3.51,24.1,0,-.12],'mantle');
 await next([-4.15,23.56,0,-.12],'vault');
 await p.evaluate(()=>{lab.g.resetPlayer()});
 await jump();await p.waitForFunction(()=>!lab.g.p.grounded&&lab.g.p.y>.24&&!lab.g.p.climb);
 await p.waitForFunction(()=>lab.g.p.grounded);
 assert.equal(await p.evaluate(()=>lab.g.p.y),0);
 if(touch)await click('.touchUse');else await press('f');await mode('bench');
 if(!touch)await press('Tab');else await click('#bench .back');
 await mode('play');
 await p.waitForFunction(()=>lab.audio.decoded.filter(Boolean).length===8);
 await p.close()
 }
 assert.deepEqual(errors,[]);console.log('PASS desktop and touch movement, contextual climbing, radio');
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,940));process.exitCode=1})
