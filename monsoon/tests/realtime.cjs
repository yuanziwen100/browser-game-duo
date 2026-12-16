const {chromium}=require('playwright'),{pathToFileURL}=require('url'),assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
 let errs=[],p=await b.newPage({viewport:{width:1536,height:864},offline:true});
 p.on('pageerror',e=>{errs.push(e.message);if(errs.length<4)console.log(e.stack?.slice(0,500))});p.on('console',m=>{if(m.type()==='error'){errs.push(m.text());if(errs.length<4)console.log(m.text().slice(0,300))}});
 await p.goto(pathToFileURL('dist/dev.html').href);
 await p.waitForFunction(()=>window.lab);
 console.log('gpu',await p.evaluate(()=>{const gl=document.querySelector('#world').getContext('webgl2');return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}));
 await p.click('#start');
 const stop=await p.evaluate(async()=>{
  let a=[],prev=performance.now(),start=prev,frames=[],dur=0,voice=[];
  while(performance.now()-start<25000){
    let ts=await new Promise(requestAnimationFrame),dt=ts-prev;
    prev=ts;dur=ts-start;frames.push(dt);
    if(frames.length%50===0)voice.push(lab.audio.decoded.filter(Boolean).length);
    if(lab.state.mode!=='play')throw Error('unexpected mode '+lab.state.mode);if(frames.length>=91&&lab.audio.decoded.filter(Boolean).length===8)break
  }
  frames.sort((a,b)=>a-b);
  return {mode:lab.state.mode,lock:lab.control.lock,dur,frames:frames.length,mid:frames[frames.length>>1],slow:frames[Math.floor(frames.length*.95)],voice:voice.at(-1)}
 });
 console.log('DIRECT START',stop);assert.equal(stop.voice,8);assert.equal(stop.mode,'play');
 await p.screenshot({path:'tests/directgame.jpg',quality:95});
 if(!stop.lock)await p.mouse.click(689,396);await p.waitForTimeout(201);
 await p.keyboard.down('w');await p.waitForTimeout(1078);await p.keyboard.up('w');
 console.log('MOVE',await p.evaluate(()=>[lab.control.lock,lab.g.p.x,lab.g.p.z,lab.stage.quality,lab.g.state]));
 await p.mouse.down();await p.waitForTimeout(375);await p.mouse.up();
 console.log('CAST',await p.evaluate(()=>[lab.g.p.charge,lab.g.score.casts,lab.g.time]));
 await p.mouse.move(857,427);await p.waitForTimeout(370);console.log('NEW VIEW',await p.evaluate(()=>[lab.g.p.yaw,lab.g.p.pitch]));
 await p.waitForFunction(()=>lab.state.page==='lost',null,{timeout:65000});
 await p.screenshot({path:'tests/defeat.jpg',quality:94});
 await p.click('[data-act=respawn]');await p.waitForTimeout(300);console.log('RESUME',await p.evaluate(()=>[lab.g.state,lab.g.score.deaths,lab.g.p.hp,lab.g.kind,lab.state.mode]));
 assert.deepEqual(errs,[])
}finally{await b.close()}
})()
