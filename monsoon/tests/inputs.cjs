const {chromium}=require('playwright'),{pathToFileURL}=require('url'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  let p=await b.newPage({viewport:{width:1280,height:720},offline:true}),errs=[];
  p.on('pageerror',e=>errs.push(e.message.slice(0,360)));
  p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,300))});
  await p.goto(pathToFileURL('dist/dev.html').href);await p.waitForFunction(()=>window.lab);
  await p.click('#start');
  await p.waitForFunction(()=>lab.state.mode==='play');
  await p.waitForTimeout(210);
  if(!await p.evaluate(()=>lab.control.lock))await p.mouse.click(640,360);
  await p.waitForTimeout(137);
  const read=async(label,t)=>{
   await p.waitForTimeout(t);
   const v=await p.evaluate(()=>{let {state:{mode,page},control:{aim,fire,lock},g:{score,p}}=lab;return {mode,page,aim,fire,lock,shots:score.casts,hits:score.hits,view:[p.yaw,p.pitch].map(n=>+n.toFixed(3)),a:+p.aim.toFixed(2)}});
   console.log(label,JSON.stringify(v));return v
  };
  const before=await read('start',40);
  await p.mouse.down({button:'right'});const aim=await read('aim',244);
  await p.mouse.down({button:'left'});const both=await read('both',252);
  await p.mouse.up({button:'left'});const stop=await read('hold right',176);
  await p.mouse.up({button:'right'});const rest=await read('rest',262);
  await p.mouse.down({button:'left'});const fire=await read('fire',74);
  await p.mouse.down({button:'right'});const both2=await read('both reverse',122);
  await p.mouse.up({button:'right'});const noAim=await read('hold left',176);
  await p.mouse.up({button:'left'});const done=await read('done',203);
  await p.keyboard.press('Escape');const paused=await read('escape',181);
  await p.keyboard.press('p');const resumed=await read('resume',182);
  assert(aim.aim&&aim.a===1&&!aim.fire); assert(both.fire&&both.aim&&both.shots>=before.shots+2);
  assert(!stop.fire&&stop.aim);assert(!rest.aim&&!rest.fire&&rest.shots===stop.shots);
  assert(fire.fire&&!fire.aim&&both2.aim&&both2.fire);assert(noAim.fire&&!noAim.aim);
  assert(!done.aim&&!done.fire);assert(paused.mode==='panel'&&resumed.mode==='play');
  assert.deepEqual(errs,[]);console.log('PASSED')
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,500));process.exitCode=1})
