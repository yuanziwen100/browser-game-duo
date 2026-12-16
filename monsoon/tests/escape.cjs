const {chromium}=require('playwright'),{pathToFileURL}=require('url'),assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
 let errs=[],p=await b.newPage({viewport:{width:1584,height:891},offline:true});
 p.on('pageerror',e=>errs.push(e.message.slice(0,260)));p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,260))});
 await p.goto(pathToFileURL('dist/dev.html').href);await p.waitForFunction(()=>window.lab);
 await p.click('#start');
 await p.waitForFunction(()=>lab.state.mode==='play');
 // Isolate UI and camera timing. The unmodified dual-route test independently reaches this endpoint.
 await p.evaluate(()=>{
   let g=lab.g;
   g.foes.forEach(e=>{e.dead=true;e.down=4});
   Object.assign(g.p,{x:.01,z:32.1,yaw:Math.PI});Object.assign(g,{flags:[true,true],order:[0,1],time:243,boss:{dead:true}})
 });
 await p.keyboard.press('f');await p.waitForFunction(()=>lab.state.mode==='panel'&&lab.state.page==='won');
 const mark=Date.now();
 const snap=async (s,n)=>{await p.waitForTimeout(Math.max(10,mark+s*1000-Date.now()));await p.screenshot({path:'tests/end-'+n+'.jpg',quality:96});console.log('exit',n,await p.evaluate(()=>[lab.state.mode,lab.stage.env.camp.boat.position.x]))};
 await snap(.41,'start');await snap(2.5,'mid');await snap(5.5,'end');await snap(9.02,'stop');
 await p.setViewportSize({width:390,height:844});await snap(9.59,'mobile');
 await p.setViewportSize({width:1536,height:864});
 assert((await p.evaluate(()=>lab.stage.env.camp.boat.position.x))>=13.88);
 await p.click('[data-act=again]');await p.waitForFunction(()=>lab.state.mode==='play');
 await p.waitForTimeout(241);
 assert.deepEqual(await p.evaluate(()=>[lab.g.foes.length,lab.g.phase,lab.g.score.kills,lab.stage.env.camp.boat.position.x,lab.g.state]),[33,0,0,0,'live']);
 await p.keyboard.press('p');await p.waitForTimeout(311);await p.screenshot({path:'tests/end-reenter.jpg',quality:96});
 assert.deepEqual(errs,[]);console.log("FINAL CAMERA AND RESTART PASSED")
}finally{await b.close()}
})().catch(e=>{console.error(e.stack?.slice(0,580));process.exitCode=1})
