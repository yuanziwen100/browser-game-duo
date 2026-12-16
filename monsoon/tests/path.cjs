const {chromium}=require('playwright'),fs=require('fs'),{pathToFileURL}=require('url'),assert=require('node:assert/strict'),{buildSync}=require('esbuild');
const js=buildSync({bundle:true,stdin:{contents:'import {campaign} from "./tests/route.js";window.walk=campaign;',resolveDir:process.cwd()},target:'es2020',format:'iife',write:false}).outputFiles[0].text;
const src=fs.readFileSync('dist/dev.html','utf8').replace(/requestAnimationFrame\(frame\d*\);/g,'').replace('</style>','*{transition:none!important;animation:none!important}</style>');
fs.writeFileSync('dist/path.html',src);
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  let p=await b.newPage({viewport:{width:1280,height:720},offline:true}),errs=[];
  p.on('pageerror',e=>{errs.push(e.message);console.log(e.stack?.slice(0,480))});
  p.on('console',m=>{if(m.type()==='error'){errs.push(m.text());console.log(m.text().slice(0,380))}});
  await p.goto(pathToFileURL('dist/path.html').href);await p.waitForFunction(()=>window.lab);
  await p.addScriptTag({content:js});
  for(let first of [0,1]){
   await p.evaluate(first=>{
    lab.settings.kind=first;lab.settings.level=1;lab.settings.muted=true;
    lab.act('again');window.it=walk(lab.g,first);window.pendingStep=null;window.frames=0;
    window.redraw=dt=>{lab.stage.draw(lab.g,dt);lab.overlay.draw(lab.g,lab.stage,dt,{lock:true,touch:false})}
   },first);
   for(let n=0;n<32;n++){
    let info=await p.evaluate(async()=>{
     const g=lab.g;
     let step,rounds=0;
     for(;;){
      const q=it.next();if(q.done)break;
      step=q.value;
      if(step.use||step.swap!==undefined)break;
      g.advance(step.dt,step.input);rounds++;frames++;
      if(frames%8===0){
       redraw(1/30);
       if(frames%104===0)await new Promise(requestAnimationFrame)
      }
     }
     if(lab.state.mode==='play')redraw(1/30);
     return {step,mode:lab.state.mode,page:lab.state.page,near:g.nearby()?.kind,score:g.score,t:g.time,life:g.p.hp,phase:g.phase}
    });
    console.log(first,info.t.toFixed(1),info.step?.kind,info.step?.id,info.mode,info.score.kills,'health',info.life.toFixed(0));
    if(info.mode==='panel'&&info.page==='won')break;
    if(!info.step)break;
    assert.equal(info.mode,'play');
    if(info.step.swap!==undefined){
     await p.keyboard.press(String(info.step.swap+1));continue;
    }
    if(info.step.kind==='station'||info.step.kind==='gate'){
     await p.screenshot({path:'tests/p'+first+'-'+info.step.kind+(info.step.id??'')+'.jpg',quality:95});
    }
    await p.keyboard.press('f');
    if(info.step.kind==='loot'){
     assert.equal(await p.evaluate(()=>lab.state.mode),'bench');
     assert.equal(await p.evaluate(()=>lab.editor.index),info.step.id);
     if(first===0&&[2,5].includes(info.step.id)){
      await p.evaluate(()=>lab.stage.draw(lab.g,.033,'bench',lab.editor.update(.033)));
      await p.screenshot({path:'tests/kit-'+info.step.id+'.jpg',quality:92})
     }
     await p.keyboard.press('f');assert.ok(await p.evaluate(id=>lab.g.gear.includes(id),info.step.id));
     await p.keyboard.press('f');assert.equal(await p.evaluate(()=>lab.state.mode),'play');
    }else if(info.step.kind==='gate')break
   }
   const end=await p.evaluate(()=>({order:lab.g.order,flags:lab.g.flags,received:lab.g.owned,score:lab.g.score,mode:lab.state.mode,page:lab.state.page}));
   console.log('extracted',end);assert.deepEqual(end.order,[first,1-first]);assert.equal(end.page,'won');assert.equal(end.mode,'panel');assert.ok(end.received.every(Boolean));
   await p.screenshot({path:'tests/p'+first+'-final.jpg',quality:93});
  }
  assert.deepEqual(errs,[]);console.log('BOTH ROUTES PASSED')
 }finally{await b.close()}
})();
